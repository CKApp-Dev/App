// The canvas engine's geometry: bounds, hit tests, erasing, the lasso and
// 停筆成形 (shape recognition). Pure, in page units, so it is unit-tested.
import type { NoteItem, ShapeItem, StrokeItem } from '../model';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type InkItem = StrokeItem | ShapeItem;

export function pointsRect(pts: readonly number[]): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]);
    x1 = Math.max(x1, pts[i]);
    y0 = Math.min(y0, pts[i + 1]);
    y1 = Math.max(y1, pts[i + 1]);
  }
  return x1 < x0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function inflate(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, w: rect.w + 2 * by, h: rect.h + 2 * by };
}

export function union(a: Rect | null, b: Rect | null): Rect | null {
  if (!a || !b) return a ?? b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function contains(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

const boundsCache = new WeakMap<NoteItem, Rect>();

/** What an item covers, its line width included. Items are immutable, so it is worked out once. */
export function itemRect(item: NoteItem): Rect {
  let rect = boundsCache.get(item);
  if (!rect) {
    rect =
      item.type === 'text' || item.type === 'image'
        ? { x: item.x, y: item.y, w: item.w, h: item.h }
        : inflate(pointsRect(item.pts), item.width / 2 + 1);
    boundsCache.set(item, rect);
  }
  return rect;
}

export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy;
  const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / length2));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function cross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

type Segment = readonly [number, number, number, number];

function segmentDistance(a: Segment, b: Segment): number {
  const crossing =
    cross(a[0], a[1], a[2], a[3], b[0], b[1]) * cross(a[0], a[1], a[2], a[3], b[2], b[3]) < 0 &&
    cross(b[0], b[1], b[2], b[3], a[0], a[1]) * cross(b[0], b[1], b[2], b[3], a[2], a[3]) < 0;
  if (crossing) return 0;
  return Math.min(
    distanceToSegment(a[0], a[1], ...b),
    distanceToSegment(a[2], a[3], ...b),
    distanceToSegment(b[0], b[1], ...a),
    distanceToSegment(b[2], b[3], ...a),
  );
}

/** The outline as an open polyline: a closed shape ends where it starts. */
function polyline(item: { pts: number[]; closed?: boolean }): number[] {
  return item.closed ? [...item.pts, item.pts[0], item.pts[1]] : item.pts;
}

/** Whether a round eraser of `radius` moved along `path` touches the item's line. */
export function touchesLine(item: Exclude<NoteItem, { type: 'text' | 'image' }>, path: Segment, radius: number): boolean {
  const reach = radius + item.width / 2;
  if (!intersects(itemRect(item), inflate(pointsRect(path), radius))) return false;
  const pts = polyline(item);
  if (pts.length === 2) return distanceToSegment(pts[0], pts[1], ...path) <= reach;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    if (segmentDistance([pts[i], pts[i + 1], pts[i + 2], pts[i + 3]], path) <= reach) return true;
  }
  return false;
}

/**
 * What is left of a line after an eraser of `radius` moved along `path`: the
 * pieces outside it, `[item]` itself when it was missed. Long segments (a
 * straightened shape) are cut finely so only the part under the eraser goes.
 */
export function eraseLine(item: InkItem, path: Segment, radius: number, id: () => string): InkItem[] {
  if (!touchesLine(item, path, radius)) return [item];
  const reach = radius + item.width / 4;
  const source = polyline(item);
  const pressures = item.type === 'stroke' ? item.pressures : undefined;
  const step = Math.max(1, radius / 3);
  const pieces: { pts: number[]; pressures: number[] }[] = [];
  let piece: { pts: number[]; pressures: number[] } | null = null;
  let cut = false;
  const visit = (x: number, y: number, pressure: number, keep: boolean) => {
    if (distanceToSegment(x, y, ...path) <= reach) {
      piece = null;
      cut = true;
      return;
    }
    if (!keep) return;
    if (!piece) pieces.push((piece = { pts: [], pressures: [] }));
    piece.pts.push(round1(x), round1(y));
    piece.pressures.push(pressure);
  };
  const count = source.length / 2;
  for (let i = 0; i < count; i += 1) {
    const x = source[2 * i];
    const y = source[2 * i + 1];
    const pressure = pressures?.[i] ?? 0.5;
    visit(x, y, pressure, true);
    if (i + 1 === count) break;
    const nx = source[2 * i + 2];
    const ny = source[2 * i + 3];
    const length = Math.hypot(nx - x, ny - y);
    const parts = Math.ceil(length / step);
    // Points are only added next to the eraser, so far segments stay whole.
    const near = parts > 1 && segmentDistance([x, y, nx, ny], path) <= reach + step;
    for (let k = 1; near && k < parts; k += 1) {
      const px = x + ((nx - x) * k) / parts;
      const py = y + ((ny - y) * k) / parts;
      visit(px, py, pressure, distanceToSegment(px, py, ...path) <= reach + 2 * step);
    }
  }
  if (!cut) return [item];
  // A closed shape cut once is one line: its last piece runs on into its first.
  if (item.type === 'shape' && item.closed && pieces.length > 1 && distanceToSegment(source[0], source[1], ...path) > reach) {
    const last = pieces.pop()!;
    pieces[0] = { pts: [...last.pts, ...pieces[0].pts.slice(2)], pressures: [...last.pressures, ...pieces[0].pressures.slice(1)] };
  }
  return pieces
    .filter((part) => part.pts.length >= 4)
    .map((part): InkItem =>
      item.type === 'shape'
        ? { ...item, id: id(), pts: part.pts, closed: false }
        : { ...item, id: id(), pts: part.pts, ...(pressures ? { pressures: part.pressures } : {}) },
    );
}

export function insidePolygon(polygon: readonly number[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 2; i < polygon.length; j = i, i += 2) {
    const yi = polygon[i + 1];
    const yj = polygon[j + 1];
    if (yi > y !== yj > y && x < ((polygon[j] - polygon[i]) * (y - yi)) / (yj - yi) + polygon[i]) inside = !inside;
  }
  return inside;
}

/** Whether a lasso picks the item: most of a line's points, or a box's middle, are inside. */
export function lassoed(item: NoteItem, polygon: readonly number[]): boolean {
  if (item.type === 'text' || item.type === 'image') return insidePolygon(polygon, item.x + item.w / 2, item.y + item.h / 2);
  let inside = 0;
  for (let i = 0; i < item.pts.length; i += 2) if (insidePolygon(polygon, item.pts[i], item.pts[i + 1])) inside += 1;
  return inside / (item.pts.length / 2) >= 0.6;
}

/** Whether a tap at (x, y) is on the item, within `slop`. */
export function hit(item: NoteItem, x: number, y: number, slop: number): boolean {
  if (item.type === 'text' || item.type === 'image') return contains(inflate(itemRect(item), slop / 2), x, y);
  return touchesLine(item, [x, y, x, y], slop);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** The item scaled by `scale` about (ox, oy), then moved by (dx, dy); it keeps its id. */
export function transformItem<T extends NoteItem>(item: T, scale: number, ox: number, oy: number, dx: number, dy: number): T {
  const tx = (x: number) => round1(ox + (x - ox) * scale + dx);
  const ty = (y: number) => round1(oy + (y - oy) * scale + dy);
  if (item.type === 'text') {
    return { ...item, x: tx(item.x), y: ty(item.y), w: round1(item.w * scale), h: round1(item.h * scale), size: round1(item.size * scale) };
  }
  if (item.type === 'image') return { ...item, x: tx(item.x), y: ty(item.y), w: round1(item.w * scale), h: round1(item.h * scale) };
  return { ...item, pts: item.pts.map((v, i) => (i % 2 ? ty(v) : tx(v))), width: scale === 1 ? item.width : Math.max(0.3, round1(item.width * scale)) };
}

/** Ramer–Douglas–Peucker: the points that matter for a line's outline. */
export function simplify(pts: readonly number[], tolerance: number): number[] {
  const last = pts.length / 2 - 1;
  if (last < 2) return [...pts];
  const keep = new Set([0, last]);
  const stack: [number, number][] = [[0, last]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let far = -1;
    let most = tolerance;
    for (let i = a + 1; i < b; i += 1) {
      const d = distanceToSegment(pts[2 * i], pts[2 * i + 1], pts[2 * a], pts[2 * a + 1], pts[2 * b], pts[2 * b + 1]);
      if (d > most) {
        most = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep.add(far);
      stack.push([a, far], [far, b]);
    }
  }
  return [...keep].sort((a, b) => a - b).flatMap((i) => [pts[2 * i], pts[2 * i + 1]]);
}

export type RecognizedShape = Pick<ShapeItem, 'pts' | 'closed' | 'smooth'> & { kind: 'line' | 'ellipse' | 'polygon' };

const DEG = 180 / Math.PI;
/** A line this close (degrees) to level or upright becomes exactly so. */
const LINE_SNAP = 5;
const ELLIPSE_POINTS = 72;

/** The end of a line from (x0, y0), level or upright when it nearly is. */
export function snapLine(x0: number, y0: number, x1: number, y1: number, degrees = LINE_SNAP): number[] {
  const angle = Math.abs(Math.atan2(y1 - y0, x1 - x0) * DEG);
  if (angle < degrees || angle > 180 - degrees) return [x0, y0, x1, y0];
  if (Math.abs(angle - 90) < degrees) return [x0, y0, x0, y1];
  return [x0, y0, x1, y1];
}

/** An ellipse turned by `angle` (radians). Finer than round1, or a zoomed-in circle is visibly uneven. */
export function ellipsePoints(cx: number, cy: number, rx: number, ry: number, angle = 0): number[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return Array.from({ length: ELLIPSE_POINTS }, (_, i) => {
    const t = (i / ELLIPSE_POINTS) * 2 * Math.PI;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    return [cx + x * cos - y * sin, cy + x * sin + y * cos].map((v) => Math.round(v * 1000) / 1000);
  }).flat();
}

/** `count` points evenly spaced along a line, so a slow or paused pen weighs no more than a fast one. */
export function resample(pts: readonly number[], count: number): number[] {
  const along = [0];
  for (let i = 2; i < pts.length; i += 2) along.push(along[i / 2 - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
  const total = along[along.length - 1];
  const out: number[] = [];
  let k = 0;
  for (let i = 0; i < count; i += 1) {
    const at = (total * i) / (count - 1);
    while (k < along.length - 2 && along[k + 1] < at) k += 1;
    const t = along.length < 2 || along[k + 1] === along[k] ? 0 : Math.min(1, (at - along[k]) / (along[k + 1] - along[k]));
    const j = Math.min(pts.length - 2, 2 * k + 2);
    out.push(pts[2 * k] + (pts[j] - pts[2 * k]) * t, pts[2 * k + 1] + (pts[j + 1] - pts[2 * k + 1]) * t);
  }
  return out;
}

/** Points the recognition works on; a closed outline wraps around. */
const SAMPLES = 96;
/** The fewest samples a side covers: a polygon's shortest side is about 4% of its outline. */
const MIN_SIDE = 4;
const MAX_SIDES = 6;

/** An outline without the tails where its end ran past its start, or crossed it. */
function trimTails(pts: readonly number[], size: number): number[] {
  const n = pts.length / 2;
  const step = pts.length < 4 ? 0 : Math.hypot(pts[2] - pts[0], pts[3] - pts[1]);
  const reach = Math.floor(n / 5);
  let best = Infinity;
  let from = 0;
  let to = n - 1;
  for (let i = 0; i <= reach; i += 1) {
    for (let j = n - 1; j >= n - 1 - reach; j -= 1) {
      const gap = Math.hypot(pts[2 * i] - pts[2 * j], pts[2 * i + 1] - pts[2 * j + 1]);
      // Cutting has a price, so that a plain gap is not "closed" by cutting away a corner.
      const cost = gap + (i + n - 1 - j) * step * 0.3;
      if (cost < best) [best, from, to] = [cost, i, j];
    }
  }
  return best < size ? pts.slice(2 * from, 2 * to + 2) : [...pts];
}

/** Sums over the samples up to each one, twice around, so any run of them is fitted in one step. */
function runningSums(pts: readonly number[], cx: number, cy: number): Float64Array[] {
  const n = pts.length / 2;
  const sums = Array.from({ length: 5 }, () => new Float64Array(2 * n + 1));
  for (let i = 0; i < 2 * n; i += 1) {
    const x = pts[2 * (i % n)] - cx;
    const y = pts[2 * (i % n) + 1] - cy;
    [x, y, x * x, x * y, y * y].forEach((v, k) => (sums[k][i + 1] = sums[k][i] + v));
  }
  return sums;
}

interface Side {
  x: number;
  y: number;
  /** Direction in radians. */
  angle: number;
  /** Sum of squared distances of its samples. */
  error: number;
  length: number;
}

/** The straight line that fits samples `from` to `to` (inclusive) best. */
function fitSide(sums: Float64Array[], from: number, to: number): Side {
  const count = to - from + 1;
  const [x, y, xx, xy, yy] = sums.map((s) => s[to + 1] - s[from]);
  const a = xx - (x * x) / count;
  const b = xy - (x * y) / count;
  const c = yy - (y * y) / count;
  const spread = Math.hypot(a - c, 2 * b);
  return { x: x / count, y: y / count, angle: Math.atan2(2 * b, a - c) / 2, error: Math.max(0, (a + c - spread) / 2), length: to - from };
}

/**
 * The best places for 3 to 6 corners on a closed outline: for every number of
 * corners, the samples that split it into the straightest sides.
 */
function bestCorners(sums: Float64Array[], n: number): number[][] {
  const cost = new Float64Array(n * (n + 1)).fill(Infinity);
  for (let i = 0; i < n; i += 1) for (let len = MIN_SIDE; len <= n - 2 * MIN_SIDE; len += 1) cost[i * (n + 1) + len] = fitSide(sums, i, i + len).error;
  const best = Array.from({ length: MAX_SIDES + 1 }, () => ({ error: Infinity, at: [] as number[] }));
  for (let first = 0; first < n; first += 1) {
    let row = new Float64Array(n + 1).fill(Infinity);
    row[0] = 0;
    const back: Int16Array[] = [];
    for (let k = 1; k <= MAX_SIDES; k += 1) {
      const next = new Float64Array(n + 1).fill(Infinity);
      const came = new Int16Array(n + 1);
      for (let to = k * MIN_SIDE; to <= n; to += 1) {
        for (let from = (k - 1) * MIN_SIDE; from <= to - MIN_SIDE; from += 1) {
          const error = row[from] + cost[((first + from) % n) * (n + 1) + to - from];
          if (error < next[to]) {
            next[to] = error;
            came[to] = from;
          }
        }
      }
      back.push(came);
      row = next;
      if (k >= 3 && row[n] < best[k].error) {
        const at: number[] = [];
        for (let m = k, to = n; m > 0; m -= 1) {
          to = back[m - 1][to];
          at.unshift(first + to);
        }
        best[k] = { error: row[n], at };
      }
    }
  }
  return best.slice(3).map((b) => b.at);
}

/** The angle from `b` to `a` between two undirected lines, within ±90°. */
function between(a: number, b: number): number {
  const turn = a - b;
  return turn - Math.PI * Math.round(turn / Math.PI);
}

/** The corners where neighbouring sides meet; null when two are nearly parallel. */
function meet(sides: readonly Side[]): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < sides.length; i += 1) {
    const a = sides[(i + sides.length - 1) % sides.length];
    const b = sides[i];
    const sin = Math.sin(b.angle - a.angle);
    if (Math.abs(sin) < 0.3) return null;
    const t = ((b.x - a.x) * Math.sin(b.angle) - (b.y - a.y) * Math.cos(b.angle)) / sin;
    out.push(a.x + t * Math.cos(a.angle), a.y + t * Math.sin(a.angle));
  }
  return out;
}

/** The mean square distance of samples from a closed outline. */
function missBy(pts: readonly number[], outline: readonly number[]): number {
  const n = outline.length;
  let sum = 0;
  for (let i = 0; i < pts.length; i += 2) {
    let near = Infinity;
    for (let j = 0; j < n; j += 2) {
      near = Math.min(near, distanceToSegment(pts[i], pts[i + 1], outline[j], outline[j + 1], outline[(j + 2) % n], outline[(j + 3) % n]));
    }
    sum += near * near;
  }
  return sum / (pts.length / 2);
}

/** The ellipse with the outline's area, middle and spread, at any slant. */
function fitEllipse(pts: readonly number[], ox: number, oy: number) {
  let [area, mx, my, xx, xy, yy] = [0, 0, 0, 0, 0, 0];
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [x0, y0, x1, y1] = [pts[j] - ox, pts[j + 1] - oy, pts[i] - ox, pts[i + 1] - oy];
    const c = x0 * y1 - x1 * y0;
    area += c / 2;
    mx += (c * (x0 + x1)) / 6;
    my += (c * (y0 + y1)) / 6;
    xx += (c * (x0 * x0 + x0 * x1 + x1 * x1)) / 12;
    yy += (c * (y0 * y0 + y0 * y1 + y1 * y1)) / 12;
    xy += (c * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0)) / 24;
  }
  if (area === 0) return null;
  const x = mx / area;
  const y = my / area;
  const a = xx / area - x * x;
  const b = xy / area - x * y;
  const c = yy / area - y * y;
  const spread = Math.hypot(a - c, 2 * b);
  const short = (a + c - spread) / 2;
  if (!(short > 0)) return null;
  return { x: x + ox, y: y + oy, rx: 2 * Math.sqrt((a + c + spread) / 2), ry: 2 * Math.sqrt(short), angle: Math.atan2(2 * b, a - c) / 2 };
}

/** `angle` (radians), or the nearest level or upright one within `degrees`. */
function upright(angle: number, degrees: number): number {
  const quarter = (Math.PI / 2) * Math.round(angle / (Math.PI / 2));
  return Math.abs(angle - quarter) * DEG < degrees ? quarter : angle;
}

/** Equal, for two lengths: within a tenth of the longer. */
const alike = (a: number, b: number, by = 0.1) => Math.abs(a - b) <= by * Math.max(a, b);

/** Sides turned to what was meant: level, upright, parallel or square to each other. */
function tidySides(sides: readonly Side[]): Side[] {
  const n = sides.length;
  const turned = (angles: number[]) => sides.map((side, i) => ({ ...side, angle: angles[i] }));
  const angles = sides.map((side) => side.angle);
  const square = (i: number) => Math.abs(90 - Math.abs(between(angles[i], angles[(i + 1) % n])) * DEG);
  if (n === 4) {
    if ([0, 1, 2, 3].every((i) => square(i) < 14)) {
      // All four at once: one slant for the whole rectangle, longer sides counting more.
      let sin = 0;
      let cos = 0;
      for (const side of sides) {
        sin += side.length * Math.sin(4 * side.angle);
        cos += side.length * Math.cos(4 * side.angle);
      }
      const slant = upright(Math.atan2(sin, cos) / 4, 10);
      return turned(angles.map((angle) => slant + (Math.PI / 2) * Math.round((angle - slant) / (Math.PI / 2))));
    }
    for (const i of [0, 1]) {
      const off = between(angles[i + 2], angles[i]);
      if (Math.abs(off) * DEG > 10) continue;
      const share = sides[i + 2].length / (sides[i].length + sides[i + 2].length);
      angles[i] = upright(angles[i] + off * share, 7);
      angles[i + 2] = angles[i];
    }
  }
  const level = angles.map((angle) => upright(angle, 6));
  if (n === 3) {
    const i = [0, 1, 2].find((k) => square(k) < 7);
    if (i !== undefined) {
      // A right angle: the side that is level or upright, else the longer one, keeps its slant.
      const j = (i + 1) % 3;
      const flat = [i, j].filter((k) => level[k] !== angles[k]);
      const keep = flat.length === 1 ? flat[0] : sides[i].length >= sides[j].length ? i : j;
      const other = keep === i ? j : i;
      level[other] = level[keep] + Math.sign(between(angles[other], angles[keep])) * (Math.PI / 2);
    }
  }
  return turned(level);
}

/** A regular polygon near `pts`, standing on a level side when it nearly does. */
function regular(pts: readonly number[]): number[] {
  const n = pts.length / 2;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    cx += pts[2 * i] / n;
    cy += pts[2 * i + 1] / n;
  }
  const way = cross(pts[0], pts[1], pts[2], pts[3], pts[4], pts[5]) > 0 ? 1 : -1;
  const turn = (way * 2 * Math.PI) / n;
  let [r, sin, cos] = [0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const at = Math.atan2(pts[2 * i + 1] - cy, pts[2 * i] - cx) - i * turn;
    r += Math.hypot(pts[2 * i] - cx, pts[2 * i + 1] - cy) / n;
    sin += Math.sin(at);
    cos += Math.cos(at);
  }
  let first = Math.atan2(sin, cos);
  for (let i = 0; i < n; i += 1) {
    const side = first + (i + 0.5) * turn + Math.PI / 2;
    const snapped = upright(side, 10);
    if (snapped !== side) {
      first += snapped - side;
      break;
    }
  }
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos(first + i * turn), cy + r * Math.sin(first + i * turn)]).flat();
}

/** Corners evened out where nearly so: a square, a rhombus, an isosceles or equilateral triangle, a regular pentagon. */
function tidyCorners(pts: number[]): number[] {
  const n = pts.length / 2;
  const at = (i: number) => [pts[2 * (i % n)], pts[2 * (i % n) + 1]] as const;
  const lengths = Array.from({ length: n }, (_, i) => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]));
  const longest = Math.max(...lengths);
  const shortest = Math.min(...lengths);
  if (n === 4) {
    const [a, b, c, d] = [at(0), at(1), at(2), at(3)];
    const parallelogram = Math.hypot(a[0] + c[0] - b[0] - d[0], a[1] + c[1] - b[1] - d[1]) < longest * 0.02;
    if (!parallelogram || !alike(longest, shortest)) return pts;
    // Equal sides: the diagonals cross at right angles.
    const cx = (a[0] + c[0]) / 2;
    const cy = (a[1] + c[1]) / 2;
    let p = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2;
    let q = Math.hypot(d[0] - b[0], d[1] - b[1]) / 2;
    if (alike(p, q)) p = q = (p + q) / 2;
    const one = Math.atan2(a[1] - cy, a[0] - cx);
    const two = Math.atan2(b[1] - cy, b[0] - cx);
    const way = Math.sin(two - one) > 0 ? Math.PI / 2 : -Math.PI / 2;
    const off = two - way - one;
    let slant = one + (off - 2 * Math.PI * Math.round(off / (2 * Math.PI))) / 2;
    slant = upright(slant, 7);
    if (p === q) slant = upright(slant - Math.PI / 4, 7) + Math.PI / 4;
    const [ux, uy, vx, vy] = [p * Math.cos(slant), p * Math.sin(slant), q * Math.cos(slant + way), q * Math.sin(slant + way)];
    return [cx + ux, cy + uy, cx + vx, cy + vy, cx - ux, cy - uy, cx - vx, cy - vy];
  }
  if (n === 3) {
    if (alike(longest, shortest)) return regular(pts);
    for (let i = 0; i < 3; i += 1) {
      if (!alike(lengths[i], lengths[(i + 2) % 3], 0.07)) continue;
      // Two equal sides: their corner moves above the middle of the third.
      const [x, y] = at(i);
      const [bx, by] = at(i + 1);
      const [cx, cy] = at(i + 2);
      const base = Math.hypot(cx - bx, cy - by);
      const along = ((x - (bx + cx) / 2) * (cx - bx) + (y - (by + cy) / 2) * (cy - by)) / (base * base);
      const moved = [...pts];
      moved[2 * i] = x - along * (cx - bx);
      moved[2 * i + 1] = y - along * (cy - by);
      return moved;
    }
    return pts;
  }
  const even = regular(pts);
  const off = Math.max(...Array.from({ length: n }, (_, i) => Math.hypot(even[2 * i] - pts[2 * i], even[2 * i + 1] - pts[2 * i + 1])));
  return off < longest * 0.22 ? even : pts;
}

/** The corners clockwise from the top left one. */
function inOrder(pts: readonly number[]): number[] {
  const n = pts.length / 2;
  let area = 0;
  let first = 0;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    area += pts[2 * j] * pts[2 * i + 1] - pts[2 * i] * pts[2 * j + 1];
    if (pts[2 * i] + pts[2 * i + 1] < pts[2 * first] + pts[2 * first + 1]) first = i;
  }
  return Array.from({ length: n }, (_, i) => {
    const k = (first + (area < 0 ? n - i : i)) % n;
    return [pts[2 * k], pts[2 * k + 1]];
  }).flat();
}

/** Whether an outline goes round once without crossing itself. */
function isSimple(pts: readonly number[]): boolean {
  const n = pts.length / 2;
  const side = (i: number): Segment => [pts[2 * i], pts[2 * i + 1], pts[2 * ((i + 1) % n)], pts[2 * ((i + 1) % n) + 1]];
  for (let i = 0; i < n; i += 1) for (let j = i + 2; j < n; j += 1) if ((j + 1) % n !== i && segmentDistance(side(i), side(j)) === 0) return false;
  return true;
}

function isConvex(pts: readonly number[]): boolean {
  const n = pts.length;
  let left = 0;
  for (let i = 0; i < n; i += 2) {
    if (cross(pts[i], pts[i + 1], pts[(i + 2) % n], pts[(i + 3) % n], pts[(i + 4) % n], pts[(i + 5) % n]) > 0) left += 1;
  }
  return left === 0 || left === n / 2;
}

/** How far off (of its size) a shape may be from what was drawn. */
const MAX_MISS = 0.05;
/** The same for an outline with a dent, or a heart would become a hexagon. */
const MAX_MISS_DENTED = 0.018;
/** The unsteadiness of a hand, of the size: fitting closer than this proves nothing. */
const SHAKE = 0.01;
/** What every further number a shape is described by has to improve the fit by. */
const PRICE = 0.12;

/**
 * The shape a hand-drawn line was meant to be: a straight line, a circle or
 * ellipse, or a triangle, rectangle or other polygon of up to six corners;
 * null when it looks like none of them, e.g. handwriting.
 *
 * Every candidate is fitted to the whole line, and the one that misses it
 * least wins, simpler ones first. So rounded corners, a shaky side, a gap or
 * an end that ran past the start change neither the shape nor its place.
 */
export function recognizeShape(pts: readonly number[]): RecognizedShape | null {
  if (pts.length < 4) return null;
  const n = pts.length;
  const box = pointsRect(pts);
  const size = Math.hypot(box.w, box.h);
  if (size < 16) return null;
  const chord = Math.hypot(pts[n - 2] - pts[0], pts[n - 1] - pts[1]);
  let length = 0;
  let bend = 0;
  for (let i = 0; i < n; i += 2) {
    if (i > 0) length += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    bend = Math.max(bend, distanceToSegment(pts[i], pts[i + 1], pts[0], pts[1], pts[n - 2], pts[n - 1]));
  }
  if (bend < chord * 0.07 && length < chord * 1.15) {
    return { kind: 'line', pts: snapLine(pts[0], pts[1], pts[n - 2], pts[n - 1]).map(round1), closed: false, smooth: false };
  }
  // Once round: anything longer is a scribble.
  if (length > size * 4 || Math.min(box.w, box.h) < size * 0.08) return null;
  const trimmed = trimTails(resample(pts, SAMPLES), size);
  const m = trimmed.length;
  if (Math.hypot(trimmed[m - 2] - trimmed[0], trimmed[m - 1] - trimmed[1]) > size * 0.25) return null;

  const ring = resample(trimmed, SAMPLES);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let best = Infinity;
  let found: RecognizedShape | null = null;

  const ellipse = fitEllipse(ring, cx, cy);
  // A thin outline is judged more finely, or a long rectangle would pass for an ellipse.
  const scale2 = ellipse ? Math.min(size * size, size * 2 * Math.SQRT2 * ellipse.ry) : size * size;
  const score = (miss: number, numbers: number) => Math.log(miss / scale2 + SHAKE * SHAKE) + PRICE * numbers;
  if (ellipse) {
    const miss = missBy(ring, ellipsePoints(ellipse.x, ellipse.y, ellipse.rx, ellipse.ry, ellipse.angle));
    if (miss < (MAX_MISS * size) ** 2) {
      best = score(miss, 5);
      const round = alike(ellipse.rx, ellipse.ry, 0.14);
      const r = Math.sqrt(ellipse.rx * ellipse.ry);
      const pts = round
        ? ellipsePoints(ellipse.x, ellipse.y, r, r)
        : ellipsePoints(ellipse.x, ellipse.y, ellipse.rx, ellipse.ry, upright(ellipse.angle, 12));
      found = { kind: 'ellipse', pts, closed: true, smooth: true };
    }
  }

  const sums = runningSums(ring, cx, cy);
  for (const at of bestCorners(sums, SAMPLES)) {
    const k = at.length;
    if (k === 0) continue;
    const sides = at.map((from, i) => {
      const to = i + 1 < k ? at[i + 1] : at[0] + SAMPLES;
      // Without the ends, which a quick hand rounds off.
      const skip = Math.floor((to - from) * 0.12);
      const side = fitSide(sums, (from % SAMPLES) + skip, (from % SAMPLES) + to - from - skip);
      return { ...side, x: side.x + cx, y: side.y + cy };
    });
    const raw = meet(sides);
    if (!raw || !isSimple(raw)) continue;
    const miss = missBy(ring, raw);
    const worth = score(miss, 2 * k);
    if (miss > (MAX_MISS * size) ** 2 || worth >= best) continue;
    if (!isConvex(raw) && miss > (MAX_MISS_DENTED * size) ** 2) {
      // Nearest to a dented outline it does not really follow: no shape, rather than a worse one.
      best = worth;
      found = null;
      continue;
    }
    const tidy = meet(tidySides(sides)) ?? raw;
    best = worth;
    found = { kind: 'polygon', pts: inOrder(tidyCorners(tidy)).map(round1), closed: true, smooth: false };
  }
  return found;
}

const MORPH_POINTS = 120;

/**
 * The outline `t` (0 to 1) of the way from a hand-drawn line to the shape it
 * became, as an open line of evenly spread points. Both are followed from
 * where the pen began, in the direction it went, so nothing turns on the way.
 */
export function morph(drawn: readonly number[], shape: Pick<ShapeItem, 'pts' | 'closed'>, t: number): number[] {
  const from = resample(drawn, MORPH_POINTS);
  let to = resample(shape.pts, MORPH_POINTS);
  if (shape.closed) {
    const area = (pts: readonly number[]) => {
      let sum = 0;
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) sum += pts[j] * pts[i + 1] - pts[i] * pts[j + 1];
      return sum;
    };
    const ring = resample(polyline({ pts: [...shape.pts], closed: true }), MORPH_POINTS).slice(0, -2);
    const count = ring.length / 2;
    const way = area(from) * area(ring) < 0 ? -1 : 1;
    let first = 0;
    for (let i = 1; i < count; i += 1) {
      const d = (k: number) => Math.hypot(ring[2 * k] - from[0], ring[2 * k + 1] - from[1]);
      if (d(i) < d(first)) first = i;
    }
    to = Array.from({ length: MORPH_POINTS }, (_, i) => {
      const k = (((first + way * i) % count) + count) % count;
      return [ring[2 * k], ring[2 * k + 1]];
    }).flat();
  }
  return from.map((v, i) => v + (to[i] - v) * t);
}
