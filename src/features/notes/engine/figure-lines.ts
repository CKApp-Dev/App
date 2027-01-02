// What the figures of 圖形 are made of: lines, curves and arrows, and the
// helpers to draw with them. Pure, in page units.
import type { ShapeItem } from '../model';
import { ellipsePoints, pointsRect } from './geometry';

/** One line of a figure; a figure has one or more. */
export interface Outline extends Pick<ShapeItem, 'pts' | 'closed' | 'smooth' | 'dashed'> {
  /** How thick beside the tool's line, if not as thick: detail inside the figure. */
  weight?: number;
}

interface Base {
  /** At most seven characters, or the angles: it is a button in the toolbar. */
  label: string;
}
/** Dragged from corner to corner. */
interface BoxFigure extends Base {
  kind: 'box';
  /** Width over height, when it is fixed. */
  ratio?: number;
  /** Mirrored when dragged leftwards ('x'), and when dragged upwards too ('xy'). */
  flips?: 'x' | 'xy';
  /** Its size when tapped, if not the usual one. */
  tap?: readonly [number, number];
  /** Its lines in a box from (0, 0) to (w, h); `head` is the size of an arrowhead. */
  draw: (w: number, h: number, head: number) => Outline[];
}
/** Dragged from end to end, at any angle. */
interface LineFigure extends Base {
  kind: 'line';
  /** Its lines along the x axis from 0 to `length`. */
  draw: (length: number, head: number) => Outline[];
}
/** Dragged from its right angle; the sides along the page have this ratio. */
interface RightTriangle extends Base {
  kind: 'right';
  legs: number;
}
export type Figure = BoxFigure | LineFigure | RightTriangle;
export type Figures = Record<string, Figure>;

export const line = (...pts: number[]): Outline => ({ pts, closed: false, smooth: false });
export const poly = (...pts: number[]): Outline => ({ pts, closed: true, smooth: false });
export const curve = (pts: number[]): Outline => ({ pts, closed: false, smooth: true });
/** A closed curve. */
export const loop = (...pts: number[]): Outline => ({ pts, closed: true, smooth: true });
export const dashed = (outline: Outline): Outline => ({ ...outline, dashed: true });
/** A small one has fewer points, as figures can have many of them. */
export const ellipse = (cx: number, cy: number, rx: number, ry = rx): Outline => ({ pts: Math.max(rx, ry) > 12 ? ellipsePoints(cx, cy, rx, ry) : plot(15, (t) => [cx + rx * Math.cos((t * 15 * Math.PI) / 8), cy + ry * Math.sin((t * 15 * Math.PI) / 8)]), closed: true, smooth: true });
export const dot = (cx: number, cy: number, r: number) => ellipse(cx, cy, r);
export const rect = (x: number, y: number, w: number, h: number) => poly(x, y, x + w, y, x + w, y + h, x, y + h);
/** `count` things, made from 0 up. */
export const times = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

/** Points for `count` steps of t from 0 to 1. */
export function plot(count: number, at: (t: number) => [number, number]): number[] {
  return times(count + 1, (i) => at(i / count)).flat();
}

/** Part of an ellipse in degrees, clockwise from the right as y goes down. */
export function arcPoints(cx: number, cy: number, rx: number, ry: number, from: number, to: number): number[] {
  return plot(Math.max(6, Math.ceil(Math.abs(to - from) / 6)), (t) => {
    const a = ((from + (to - from) * t) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
}
export const arc = (...args: Parameters<typeof arcPoints>) => curve(arcPoints(...args));

/** Points on a line from one to the other, for a curve that is straight there. */
export const mixed = (a: number, b: number, t: number) => a + (b - a) * t;

/** A line with an arrowhead at its end. */
export function arrow(x0: number, y0: number, x1: number, y1: number, size: number): Outline[] {
  return [line(x0, y0, x1, y1), arrowhead(x1, y1, Math.atan2(y1 - y0, x1 - x0), size)];
}
export function arrowhead(x: number, y: number, angle: number, size: number): Outline {
  const at = (turn: number) => [x - size * Math.cos(angle + turn), y - size * Math.sin(angle + turn)];
  return line(...at(0.45), x, y, ...at(-0.45));
}

/** The axes of a graph that starts at its bottom left. */
export const quadrant = (w: number, h: number, head: number) => [...arrow(0, h, w, h, head), ...arrow(0, h, 0, 0, head)];

const starPoints = (corners: number, inner: number) =>
  times(corners, (i) => {
    const a = (i / corners) * 2 * Math.PI - Math.PI / 2;
    const r = i % 2 ? inner : 1;
    return [r * Math.cos(a), r * Math.sin(a)];
  }).flat();

/** Corners on a circle, the first at the top, stretched to fill the box. */
export function regular(w: number, h: number, corners: number, inner = 1): Outline {
  const pts = starPoints(corners, inner);
  const box = pointsRect(pts);
  return poly(...pts.map((v, i) => (i % 2 ? ((v - box.y) / box.h) * h : ((v - box.x) / box.w) * w)));
}
export function regularRatio(corners: number, inner = 1): number {
  const { w, h } = pointsRect(starPoints(corners, inner));
  return w / h;
}

/** A rectangle with round corners. */
export function rounded(x: number, y: number, w: number, h: number, r: number): Outline {
  return poly(
    ...arcPoints(x + w - r, y + r, r, r, -90, 0),
    ...arcPoints(x + w - r, y + h - r, r, r, 0, 90),
    ...arcPoints(x + r, y + h - r, r, r, 90, 180),
    ...arcPoints(x + r, y + r, r, r, 180, 270),
  );
}

/** The near half of a level circle, and its far half dashed. */
export const ring = (cx: number, cy: number, rx: number, ry: number) => [arc(cx, cy, rx, ry, 0, 180), dashed(arc(cx, cy, rx, ry, 180, 360))];

function mapped(outlines: readonly Outline[], place: (x: number, y: number) => [number, number]): Outline[] {
  return outlines.map((outline) => {
    const pts: number[] = [];
    for (let i = 0; i < outline.pts.length; i += 2) pts.push(...place(outline.pts[i], outline.pts[i + 1]));
    return { ...outline, pts };
  });
}
/** Lines scaled, then moved. */
export const shift = (outlines: readonly Outline[], dx: number, dy: number, scale = 1) => mapped(outlines, (x, y) => [dx + x * scale, dy + y * scale]);
/** Left and right swapped about `middle`. */
export const mirror = (outlines: readonly Outline[], middle: number) => mapped(outlines, (x, y) => [2 * middle - x, y]);
/** Lines and their mirror image about `middle`. */
export const both = (middle: number, ...outlines: Outline[]) => [...outlines, ...mirror(outlines, middle)];
/** Lines drawn along the x axis, turned to run from one point towards the other. */
export function along(outlines: readonly Outline[], x0: number, y0: number, x1: number, y1: number): Outline[] {
  const length = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [cos, sin] = [(x1 - x0) / length, (y1 - y0) / length];
  return mapped(outlines, (x, y) => [x0 + x * cos - y * sin, y0 + x * sin + y * cos]);
}

/** A surface: a line with strokes on its right side, which is below one that runs rightwards. */
export function surface(x0: number, y0: number, x1: number, y1: number, size = 7): Outline[] {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const count = Math.max(2, Math.round(length / (size * 1.3)));
  return along([line(0, 0, length, 0), ...times(count, (i) => line((length * (i + 1)) / count, 0, (length * (i + 1)) / count - size, size))], x0, y0, x1, y1);
}

const S_CURVE = [0.3, -0.34, 0.16, -0.5, -0.14, -0.5, -0.32, -0.3, -0.2, -0.08, 0.2, 0.08, 0.32, 0.3, 0.14, 0.5, -0.16, 0.5, -0.3, 0.34];
/** Letters, digits and signs as lines, 1 high round (0, 0). */
const GLYPHS = {
  A: [line(-0.36, 0.5, 0, -0.5, 0.36, 0.5), line(-0.22, 0.14, 0.22, 0.14)],
  B: [line(-0.3, 0, -0.3, -0.5, 0, -0.5, ...arcPoints(0, -0.25, 0.25, 0.25, -90, 90), -0.3, 0, -0.3, 0.5, 0.02, 0.5, ...arcPoints(0.02, 0.25, 0.28, 0.25, 90, -90))],
  C: [line(...arcPoints(0.04, 0, 0.38, 0.5, -48, -312))],
  D: [poly(-0.32, -0.5, -0.04, -0.5, ...arcPoints(-0.04, 0, 0.38, 0.5, -90, 90), -0.32, 0.5)],
  E: [line(0.28, -0.5, -0.28, -0.5, -0.28, 0.5, 0.28, 0.5), line(-0.28, 0, 0.18, 0)],
  F: [line(0.28, -0.5, -0.28, -0.5, -0.28, 0.5), line(-0.28, 0, 0.18, 0)],
  G: [line(...arcPoints(0, 0, 0.42, 0.5, -45, -360), 0.05, 0)],
  H: [line(-0.33, -0.5, -0.33, 0.5), line(0.33, -0.5, 0.33, 0.5), line(-0.33, 0, 0.33, 0)],
  I: [line(0, -0.5, 0, 0.5)],
  K: [line(-0.3, -0.5, -0.3, 0.5), line(0.32, -0.5, -0.3, 0.1), line(-0.06, -0.1, 0.34, 0.5)],
  L: [line(-0.26, -0.5, -0.26, 0.5, 0.3, 0.5)],
  M: [line(-0.42, 0.5, -0.42, -0.5, 0, 0.15, 0.42, -0.5, 0.42, 0.5)],
  N: [line(-0.32, 0.5, -0.32, -0.5, 0.32, 0.5, 0.32, -0.5)],
  O: [ellipse(0, 0, 0.4, 0.5)],
  P: [line(-0.28, 0.5, -0.28, -0.5, 0.02, -0.5, ...arcPoints(0.02, -0.23, 0.27, 0.27, -90, 90), -0.28, 0.04)],
  Q: [ellipse(0, 0, 0.4, 0.5), line(0.1, 0.22, 0.4, 0.54)],
  R: [line(-0.28, 0.5, -0.28, -0.5, 0.02, -0.5, ...arcPoints(0.02, -0.23, 0.27, 0.27, -90, 90), -0.28, 0.04), line(0, 0.04, 0.32, 0.5)],
  S: [curve(S_CURVE)],
  T: [line(-0.36, -0.5, 0.36, -0.5), line(0, -0.5, 0, 0.5)],
  U: [line(-0.32, -0.5, -0.32, 0.18, ...arcPoints(0, 0.18, 0.32, 0.32, 180, 0), 0.32, -0.5)],
  V: [line(-0.36, -0.5, 0, 0.5, 0.36, -0.5)],
  W: [line(-0.46, -0.5, -0.23, 0.5, 0, -0.3, 0.23, 0.5, 0.46, -0.5)],
  X: [line(-0.32, -0.5, 0.32, 0.5), line(0.32, -0.5, -0.32, 0.5)],
  Y: [line(-0.34, -0.5, 0, 0, 0.34, -0.5), line(0, 0, 0, 0.5)],
  Z: [line(-0.32, -0.5, 0.32, -0.5, -0.32, 0.5, 0.32, 0.5)],
  a: [ellipse(-0.04, 0.17, 0.26, 0.33), line(0.24, -0.16, 0.24, 0.5)],
  c: [line(...arcPoints(0.02, 0.17, 0.28, 0.33, -48, -312))],
  d: [ellipse(-0.04, 0.17, 0.26, 0.33), line(0.23, -0.5, 0.23, 0.5)],
  e: [line(-0.26, 0.15, 0.26, 0.15, ...arcPoints(0, 0.17, 0.27, 0.33, -4, -310))],
  n: [line(-0.24, 0.5, -0.24, -0.16), line(-0.24, 0.06, ...arcPoints(0, 0.1, 0.24, 0.26, 200, 360), 0.24, 0.5)],
  p: [line(-0.26, -0.16, -0.26, 0.8), ellipse(0.02, 0.17, 0.27, 0.33)],
  s: [curve(S_CURVE.map((v, i) => (i % 2 ? 0.17 + v * 0.66 : v * 0.75)))],
  x: [line(-0.24, -0.16, 0.24, 0.5), line(0.24, -0.16, -0.24, 0.5)],
  y: [line(-0.24, -0.16, 0.02, 0.46), line(0.26, -0.16, -0.14, 0.8)],
  z: [line(-0.24, -0.16, 0.24, -0.16, -0.24, 0.5, 0.24, 0.5)],
  0: [ellipse(0, 0, 0.3, 0.5)],
  1: [line(-0.18, -0.3, 0.04, -0.5, 0.04, 0.5)],
  2: [line(...arcPoints(0, -0.2, 0.29, 0.3, 190, 380), -0.3, 0.5, 0.32, 0.5)],
  3: [line(...arcPoints(-0.02, -0.26, 0.26, 0.24, 200, 450), ...arcPoints(-0.02, 0.24, 0.3, 0.26, -90, 160))],
  4: [line(0.14, 0.5, 0.14, -0.5, -0.34, 0.2, 0.34, 0.2)],
  5: [line(0.26, -0.5, -0.22, -0.5, -0.26, -0.06, ...arcPoints(-0.02, 0.17, 0.3, 0.33, -130, 150))],
  6: [line(0.2, -0.46, -0.1, -0.24, ...arcPoints(0, 0.2, 0.29, 0.3, 200, 560))],
  7: [line(-0.3, -0.5, 0.3, -0.5, -0.1, 0.5)],
  8: [ellipse(0, -0.26, 0.23, 0.24), ellipse(0, 0.24, 0.29, 0.26)],
  9: [line(-0.2, 0.46, 0.1, 0.24, ...arcPoints(0, -0.2, 0.29, 0.3, 20, -340))],
  '+': [line(-0.4, 0, 0.4, 0), line(0, -0.4, 0, 0.4)],
  '-': [line(-0.4, 0, 0.4, 0)],
  '~': [curve(plot(16, (t) => [t - 0.5, -0.25 * Math.sin(2 * Math.PI * t)]))],
  '=': [line(-0.34, -0.14, 0.34, -0.14), line(-0.34, 0.14, 0.34, 0.14)],
  '°': [dot(-0.1, -0.34, 0.14)],
  α: [curve([0.34, -0.16, 0.14, 0.3, -0.06, 0.52, -0.28, 0.4, -0.32, 0.14, -0.2, -0.12, 0.02, -0.14, 0.18, 0.16, 0.34, 0.5])],
  β: [curve([-0.28, 0.8, -0.26, 0, -0.22, -0.36, 0, -0.54, 0.22, -0.4, 0.18, -0.14, -0.06, -0.06, 0.24, 0.02, 0.32, 0.28, 0.1, 0.52, -0.14, 0.48, -0.26, 0.32])],
  γ: [curve([-0.32, -0.1, -0.18, -0.2, -0.04, 0.1, 0.02, 0.44, 0, 0.78, -0.1, 0.7, 0, 0.4, 0.3, -0.18])],
  θ: [ellipse(0, 0, 0.27, 0.5), line(-0.26, 0, 0.26, 0)],
  λ: [line(-0.28, -0.5, -0.12, -0.46, 0.3, 0.5), line(0.02, -0.12, -0.3, 0.5)],
  π: [line(-0.36, -0.16, 0.36, -0.16), line(-0.16, -0.16, -0.2, 0.5), line(0.16, -0.16, 0.18, 0.5)],
  σ: [ellipse(-0.04, 0.17, 0.28, 0.33), line(-0.04, -0.16, 0.36, -0.16)],
} satisfies Record<string, Outline[]>;

/** A letter or sign drawn with lines, `size` high round (cx, cy). */
export const letter = (name: keyof typeof GLYPHS, cx: number, cy: number, size: number) => shift(GLYPHS[name], cx, cy, size);

/** Words drawn with lines round (cx, cy). After _ a character is small and low, after ^ small and high. */
export function text(words: string, cx: number, cy: number, size: number): Outline[] {
  const chars: { name: keyof typeof GLYPHS; x: number; y: number; scale: number }[] = [];
  let x = 0;
  let small = '';
  for (const name of words) {
    if (name === '_' || name === '^') {
      small = name;
      continue;
    }
    const scale = small ? 0.62 : 1;
    const step = (name === 'I' || name === '1' ? 0.5 : name === 'M' || name === 'W' ? 1.12 : 0.92) * scale;
    if (name !== ' ') chars.push({ name: name as keyof typeof GLYPHS, x: x + step / 2, y: small === '_' ? 0.32 : small ? -0.34 : 0, scale });
    x += step;
    small = '';
  }
  return chars.flatMap((char) => letter(char.name, cx + (char.x - x / 2) * size, cy + char.y * size, char.scale * size));
}

/**
 * Atoms and the bonds between them. An atom is [x, y, what]: a circle of that
 * radius, its symbol, or '' for a bare corner. Of a longer symbol the first
 * letter is the atom, or the last with < before it. A bond is [from, to,
 * kind]: 1 to 3 lines, 'w' a wedge towards the reader, 'h' one away from them,
 * '.' a dashed one.
 */
export function molecule(
  atoms: readonly (readonly [number, number, number | string])[],
  bonds: readonly (readonly [number, number, (1 | 2 | 3 | 'w' | 'h' | '.')?])[],
  size = 14,
): Outline[] {
  const clear = (what: number | string) => (typeof what === 'number' ? what : what ? size * 0.72 : 0);
  return [
    ...atoms.flatMap(([x, y, what]) => {
      if (typeof what === 'number') return [dot(x, y, what)];
      const words = what.replace('<', '');
      // From the middle of the words to the middle of the letter that is the atom.
      const plain = words.replace(/[_^]./g, '*');
      const width = [...plain].reduce((sum, c) => sum + (c === '*' ? 0.57 : 0.92), 0) * size;
      const aside = words.length > 1 ? (width - 0.92 * size) / 2 : 0;
      return words ? text(words, x + (what.startsWith('<') ? -aside : aside), y, size) : [];
    }),
    ...bonds.flatMap(([from, to, kind = 1]) => {
      const [a, b] = [atoms[from], atoms[to]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [start, end] = [clear(a[2]), length - clear(b[2])];
      const wide = size * 0.3;
      const lines =
        kind === 'w' ? [poly(start, 0, end, wide, end, -wide)]
        : kind === 'h' ? times(6, (i) => { const t = (i + 0.5) / 6; return line(mixed(start, end, t), -wide * t, mixed(start, end, t), wide * t); })
        : kind === '.' ? [dashed(line(start, 0, end, 0))]
        : times(kind, (i) => { const y = (i - (kind - 1) / 2) * size * 0.34; return line(start, y, end, y); });
      return along(lines, a[0], a[1], b[0], b[1]);
    }),
  ];
}

/** A curve through every point, evenly bent; `closed` joins its ends. */
function spline(pts: readonly number[], closed: boolean): number[] {
  const n = pts.length / 2;
  const at = (i: number): [number, number] => {
    if (closed) return [pts[2 * ((i + n) % n)], pts[2 * ((i + n) % n) + 1]];
    // Past an end, the point before it turned round the end.
    if (i < 0) return [2 * pts[0] - pts[2], 2 * pts[1] - pts[3]];
    if (i >= n) return [2 * pts[2 * n - 2] - pts[2 * n - 4], 2 * pts[2 * n - 1] - pts[2 * n - 3]];
    return [pts[2 * i], pts[2 * i + 1]];
  };
  const found: number[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const p = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // Short pieces need fewer points.
    const steps = Math.min(5, Math.max(2, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 4)));
    // Knots by the root of the distance, so close points make no loops.
    const t = [0];
    for (let k = 1; k < 4; k += 1) t.push(t[k - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))));
    for (let step = 0; step < steps; step += 1) {
      const u = mixed(t[1], t[2], step / steps);
      const blend = (a: [number, number], b: [number, number], from: number, to: number): [number, number] => [mixed(a[0], b[0], (u - from) / (to - from)), mixed(a[1], b[1], (u - from) / (to - from))];
      const [a, b, c] = [blend(p[0], p[1], t[0], t[1]), blend(p[1], p[2], t[1], t[2]), blend(p[2], p[3], t[2], t[3])];
      found.push(...blend(blend(a, b, t[0], t[2]), blend(b, c, t[1], t[3]), t[1], t[2]));
    }
  }
  return closed ? found : [...found, ...pts.slice(-2)];
}
export const through = (...pts: number[]) => curve(spline(pts, false));
/** The same, closed. */
export const blob = (...pts: number[]) => loop(...spline(pts, true));
/** The two walls of a tube round a curve through the points, `half` its width to each side, which may change along it. */
export function tube(pts: readonly number[], half: number | ((t: number) => number), ends: 'open' | 'closed' = 'open'): Outline[] {
  const middle = spline(pts, false);
  const n = middle.length / 2;
  const wall = (side: number) => times(n, (i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    const [dx, dy] = [middle[2 * b] - middle[2 * a], middle[2 * b + 1] - middle[2 * a + 1]];
    const length = Math.hypot(dx, dy) || 1;
    const r = side * (typeof half === 'number' ? half : half(i / (n - 1)));
    return [middle[2 * i] - (dy / length) * r, middle[2 * i + 1] + (dx / length) * r];
  });
  if (ends === 'open') return [curve(wall(1).flat()), curve(wall(-1).flat())];
  return [loop(...wall(1).flat(), ...wall(-1).reverse().flat())];
}
/** Detail inside a figure, in lines half as thick. */
export const fine = (...outlines: Outline[]) => outlines.map((outline): Outline => ({ ...outline, weight: (outline.weight ?? 1) * 0.5 }));
/** y = f(x) from one x to another. */
export const trace = (x0: number, x1: number, f: (x: number) => number, count = 40) => curve(plot(count, (t) => { const x = mixed(x0, x1, t); return [x, f(x)]; }));
/** A bump 1 high at `middle`. */
export const bell = (x: number, middle: number, width: number) => Math.exp(-(((x - middle) / width) ** 2));
/** Slanted strokes that fill the box. */
export const hatch = (x: number, y: number, w: number, h: number, step = 8) =>
  fine(...times(Math.ceil((w + h) / step) - 1, (i) => {
    const d = (i + 1) * step;
    return line(x + Math.max(0, d - h), y + Math.min(d, h), x + Math.min(d, w), y + Math.max(0, d - w));
  }).filter(({ pts }) => Math.hypot(pts[2] - pts[0], pts[3] - pts[1]) > 1));
/** Upright strokes between two heights, under a curve. */
export const shade = (x0: number, x1: number, step: number, top: (x: number) => number, bottom: (x: number) => number) =>
  fine(...times(Math.floor((x1 - x0) / step) + 1, (i) => x0 + i * step).filter((x) => Math.abs(top(x) - bottom(x)) > 1).map((x) => line(x, top(x), x, bottom(x))));
export const dots = (r: number, ...at: number[]) => times(at.length / 2, (i) => dot(at[2 * i], at[2 * i + 1], r));

/** A picture drawn `w` by `h`, and only ever scaled. */
export function art(label: string, w: number, h: number, outlines: () => Outline[], options: Pick<BoxFigure, 'flips' | 'tap'> = {}): BoxFigure {
  return { label, kind: 'box', ratio: w / h, ...options, draw: (width) => shift(outlines(), 0, 0, width / w) };
}

/** The same for one drawn from life: many lines, so all of them thinner. */
export function drawing(label: string, w: number, h: number, outlines: () => Outline[], options: Pick<BoxFigure, 'flips' | 'tap'> = {}): BoxFigure {
  return art(label, w, h, () => outlines().map((outline) => ({ ...outline, weight: (outline.weight ?? 1) * 0.62 })), options);
}

/** Curves over two axes from the bottom left, drawn 200 by 150. */
export const chart = (label: string, outlines: () => Outline[]): BoxFigure => art(label, 200, 150, () => [...quadrant(200, 150, 10), ...outlines()]);

interface Graph {
  /** The part of the plane shown; 0 must be in both. */
  x: readonly [number, number];
  y: readonly [number, number];
  /** y = f(x), over all of `x` or only `on`. */
  f?: (x: number) => number;
  on?: readonly [number, number];
  /** Or any curve, t from 0 to 1. */
  path?: (t: number) => [number, number];
  /** Distance between marks on an axis. */
  ticks?: { x?: number; y?: number };
  /** Where dashed lines stand (x) and lie (y). */
  asymptotes?: { x?: readonly number[]; y?: readonly number[] };
}

/** A graph on its axes. What is above or below `y` is cut off. */
export function graph(label: string, { x: [x0, x1], y: [y0, y1], f, on = [x0, x1], path, ticks, asymptotes }: Graph, tap: readonly [number, number] = [220, 160]): BoxFigure {
  const at = path ?? ((t: number): [number, number] => { const x = mixed(on[0], on[1], t); return [x, f!(x)]; });
  return {
    label, kind: 'box', tap,
    draw: (w, h, head) => {
      const px = (x: number) => ((x - x0) / (x1 - x0)) * w;
      const py = (y: number) => h - ((y - y0) / (y1 - y0)) * h;
      const marks = (from: number, to: number, step: number) => times(Math.floor((to - from) / step) + 2, (i) => (Math.ceil(from / step) + i) * step).filter((v) => Math.abs(v) > step / 2 && v > from && v < to - (to - from) * 0.05);
      const size = Math.min(4, w / 40, h / 40);
      const pieces: number[][] = [];
      let piece: number[] | null = null;
      let last: [number, number] | null = null;
      const inside = (y: number) => y >= y0 && y <= y1;
      for (let i = 0; i <= 200; i += 1) {
        const point = at(i / 200);
        // Where it crosses the edge; a jump from one side to the other is a gap.
        const edge = (a: [number, number], b: [number, number]) => {
          const limit = (inside(a[1]) ? b[1] : a[1]) > y1 ? y1 : y0;
          return [px(mixed(a[0], b[0], (limit - a[1]) / (b[1] - a[1]))), py(limit)];
        };
        const near = last !== null && Number.isFinite(point[1]) && Number.isFinite(last[1]) && Math.abs(point[1] - last[1]) < 3 * (y1 - y0);
        if (inside(point[1])) {
          if (!piece) pieces.push((piece = near ? edge(last!, point) : []));
          piece.push(px(point[0]), py(point[1]));
        } else {
          if (piece && near) piece.push(...edge(last!, point));
          piece = null;
        }
        last = point;
      }
      return [
        ...arrow(0, py(0), w, py(0), head),
        ...arrow(px(0), h, px(0), 0, head),
        ...(ticks?.x ? marks(x0, x1, ticks.x).map((x) => line(px(x), py(0) - size, px(x), py(0) + size)) : []),
        ...(ticks?.y ? marks(y0, y1, ticks.y).map((y) => line(px(0) - size, py(y), px(0) + size, py(y))) : []),
        ...(asymptotes?.x ?? []).map((x) => dashed(line(px(x), 0, px(x), h))),
        ...(asymptotes?.y ?? []).map((y) => dashed(line(0, py(y), w, py(y)))),
        ...pieces.filter((pts) => pts.length >= 4).map(curve),
      ];
    },
  };
}
