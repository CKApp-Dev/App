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

export function ellipsePoints(cx: number, cy: number, rx: number, ry: number): number[] {
  return Array.from({ length: ELLIPSE_POINTS }, (_, i) => {
    const t = (i / ELLIPSE_POINTS) * 2 * Math.PI;
    return [round1(cx + rx * Math.cos(t)), round1(cy + ry * Math.sin(t))];
  }).flat();
}

/** The corners of a closed outline, without the ones on a nearly straight edge. */
function corners(pts: readonly number[], size: number): number[] {
  // Start at the point furthest from the middle, which is on a corner, so the
  // place the pen first touched is not taken for one.
  const box = pointsRect(pts);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let start = 0;
  let most = -1;
  for (let i = 0; i < pts.length; i += 2) {
    const d = Math.hypot(pts[i] - cx, pts[i + 1] - cy);
    if (d > most) {
      most = d;
      start = i;
    }
  }
  const ring = [...pts.slice(start), ...pts.slice(0, start), pts[start], pts[start + 1]];
  let found = simplify(ring, size * 0.07).slice(0, -2);
  for (let changed = true; changed && found.length > 6; ) {
    changed = false;
    const n = found.length / 2;
    for (let i = 0; i < n; i += 1) {
      const p = ((i + n - 1) % n) * 2;
      const q = ((i + 1) % n) * 2;
      const ax = found[p] - found[2 * i];
      const ay = found[p + 1] - found[2 * i + 1];
      const bx = found[q] - found[2 * i];
      const by = found[q + 1] - found[2 * i + 1];
      const angle = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * DEG);
      if (angle > 152 || Math.hypot(bx, by) < size * 0.1) {
        found = [...found.slice(0, 2 * i), ...found.slice(2 * i + 2)];
        changed = true;
        break;
      }
    }
  }
  return found;
}

/**
 * The shape a hand-drawn line was meant to be: a straight line, a circle or
 * ellipse, or a triangle, rectangle or other polygon of up to six corners;
 * null when it looks like none of them, e.g. handwriting.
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
  // Closed, once round: anything longer is a scribble.
  if (chord > size * 0.25 || length > size * 4 || Math.min(box.w, box.h) < size * 0.08) return null;

  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let off = 0;
  for (let i = 0; i < n; i += 2) off += Math.abs(Math.hypot((pts[i] - cx) / (box.w / 2), (pts[i + 1] - cy) / (box.h / 2)) - 1);
  if (off / (n / 2) < 0.085) {
    const circle = Math.abs(box.w - box.h) < 0.14 * Math.max(box.w, box.h);
    const r = (box.w + box.h) / 4;
    return { kind: 'ellipse', pts: ellipsePoints(cx, cy, circle ? r : box.w / 2, circle ? r : box.h / 2), closed: true, smooth: true };
  }

  const found = corners(pts, size);
  const count = found.length / 2;
  if (count < 3 || count > 6) return null;
  if (count === 4) {
    const upright = [0, 1, 2, 3].every((i) => {
      const j = ((i + 1) % 4) * 2;
      const angle = Math.abs(Math.atan2(found[j + 1] - found[2 * i + 1], found[j] - found[2 * i]) * DEG) % 90;
      return Math.min(angle, 90 - angle) < 12;
    });
    if (upright) {
      const xs = [found[0], found[2], found[4], found[6]].sort((a, b) => a - b);
      const ys = [found[1], found[3], found[5], found[7]].sort((a, b) => a - b);
      const [x0, x1] = [(xs[0] + xs[1]) / 2, (xs[2] + xs[3]) / 2].map(round1);
      const [y0, y1] = [(ys[0] + ys[1]) / 2, (ys[2] + ys[3]) / 2].map(round1);
      return { kind: 'polygon', pts: [x0, y0, x1, y0, x1, y1, x0, y1], closed: true, smooth: false };
    }
  }
  return { kind: 'polygon', pts: found.map(round1), closed: true, smooth: false };
}
