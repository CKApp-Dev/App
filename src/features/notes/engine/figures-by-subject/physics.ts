// 圖形 for 物理: mechanics, waves and light, circuits and fields.
import {
  along, arc, arcPoints, arrow, arrowhead, art, curve, dashed, dot, ellipse, letter, line, plot, poly, quadrant, rect, surface, times,
  type Figure, type Figures, type Outline,
} from '../figure-lines';

/** Wires to both ends of a part `gap` long in the middle. */
const wires = (length: number, gap: number) => [line(0, 0, (length - gap) / 2, 0), line((length + gap) / 2, 0, length, 0)];
/** Half the height of a part in a circuit `length` long. */
const partSize = (length: number) => Math.min(length * 0.14, 24);

/** A part of a circuit in a circle, `inside` drawn round its middle for a circle of radius `r`. */
const meter = (label: string, inside: (x: number, r: number) => Outline[]): Figure => ({
  label, kind: 'line',
  draw: (length) => {
    const r = partSize(length);
    return [...wires(length, 2 * r), ellipse(length / 2, 0, r), ...inside(length / 2, r)];
  },
});

function zigzag(length: number): Outline {
  const a = partSize(length) * 0.6;
  const peaks = [-a, a, -a, a, -a, a].flatMap((y, i) => [length * (0.3 + (0.4 * (i + 0.5)) / 6), y]);
  return line(0, 0, length * 0.3, 0, ...peaks, length * 0.7, 0, length, 0);
}
function cell(length: number, second: number): Outline[] {
  const [size, gap] = [partSize(length), partSize(length) * 0.6];
  const [a, b] = [(length - gap) / 2, (length + gap) / 2];
  return [...wires(length, gap), line(a, -size, a, size), line(b, -size * second, b, size * second)];
}

function coil(length: number, coils: number, size: number): Outline[] {
  const [start, span] = [length * 0.15, length * 0.7];
  const r = Math.min(length * size, 200 * size);
  const rx = (span / coils) * 0.5;
  const turns = plot(coils * 20, (t) => {
    const a = 2 * Math.PI * coils * t;
    return [start + span * t + rx * (1 - Math.cos(a)), -r * Math.sin(a)];
  });
  return [line(0, 0, start, 0), curve(turns), line(start + span, 0, length, 0)];
}

function lens(w: number, h: number, head: number, side: (half: number, t: number) => number): Outline[] {
  const half = Math.min(w * 0.12, h * 0.22);
  const edge = (sign: number) => plot(24, (t) => [w / 2 + sign * side(half, t), h * t]);
  const [left, right] = [edge(-1), edge(1)];
  const ends = side(half, 0) > 1 ? [line(left[0], 0, right[0], 0), line(left[0], h, right[0], h)] : [];
  return [curve(left), curve(right), ...ends, dashed(line(0, h / 2, w, h / 2)), arrowhead(w, h / 2, 0, head * 0.7)];
}

/** A curved mirror, its back hatched, on its axis. */
const mirrorArt = (label: string, from: number, x: number): Figure => art(label, 200, 120, () => {
  const points = times(13, (i) => { const a = ((from + (i - 6) * 5.5) * Math.PI) / 180; return [x + 105 * Math.cos(a), 60 + 105 * Math.sin(a)]; });
  const out = from === 0 ? 1 : -1;
  return [curve(points.flat()), ...points.slice(1, -1).map(([px, py]) => line(px, py, px + 8 * (from === 0 ? out : -out), py + 6)), dashed(line(0, 60, 200, 60))];
}, { flips: 'x' });

const weight = (x: number, y: number, size: number) => rect(x - size / 2, y, size, size);
const ceiling = (x0: number, x1: number, y: number) => surface(x1, y, x0, y);

export const PHYSICS = {
  arrow: { label: '箭頭', kind: 'line', draw: (length, head) => arrow(0, 0, length, 0, head) },
  doubleArrow: { label: '雙箭頭', kind: 'line', draw: (length, head) => [...arrow(0, 0, length, 0, head), arrowhead(0, 0, Math.PI, head)] },
  ground: { label: '地面', kind: 'line', draw: (length) => surface(0, 0, length, 0, 8) },
  forces: {
    label: '受力圖', kind: 'box', ratio: 1,
    draw: (w, h, head) => [rect(w * 0.36, h * 0.36, w * 0.28, h * 0.28), ...[[0.5, 0.36, 0.5, 0], [0.64, 0.5, 1, 0.5], [0.5, 0.64, 0.5, 1], [0.36, 0.5, 0, 0.5]].flatMap(([a, b, c, d]) => arrow(w * a, h * b, w * c, h * d, head))],
  },
  incline: {
    label: '斜面', kind: 'box', flips: 'x', tap: [220, 120],
    draw: (w, h) => {
      const length = Math.hypot(w, h) || 1;
      const [ux, uy] = [w / length, -h / length];
      const size = Math.min(length * 0.2, w * 0.35, h * 0.35);
      const at = (along: number, up: number) => [w / 2 + (ux * along + uy * up) * size, h / 2 + (uy * along - ux * up) * size];
      return [poly(0, h, w, h, w, 0), line(...at(-0.5, 0), ...at(-0.5, 1), ...at(0.5, 1), ...at(0.5, 0))];
    },
  },
  cart: art('小車', 140, 64, () => [rect(8, 6, 124, 34), ellipse(36, 52, 12), ellipse(104, 52, 12), dot(36, 52, 2), dot(104, 52, 2)], { tap: [140, 64] }),
  pulley: art('定滑輪', 80, 150, () => [...ceiling(12, 68, 10), line(40, 10, 40, 45), ellipse(40, 45, 20), dot(40, 45, 2.5), line(20, 45, 20, 104), weight(20, 104, 26), ...arrow(60, 45, 60, 140, 8)]),
  movablePulley: art('動滑輪', 100, 160, () => [...ceiling(8, 56, 10), line(26, 10, 26, 88), arc(48, 88, 22, 22, 180, 0), ellipse(48, 88, 22), dot(48, 88, 2.5), ...arrow(70, 88, 70, 20, 8), line(48, 88, 48, 130), weight(48, 130, 28)]),
  atwood: art('阿特午德機', 80, 170, () => [...ceiling(12, 68, 10), line(40, 10, 40, 45), ellipse(40, 45, 20), dot(40, 45, 2.5), line(20, 45, 20, 96), weight(20, 96, 22), line(60, 45, 60, 136), weight(60, 136, 32)]),
  lever: art('槓桿', 200, 90, () => [line(0, 40, 200, 40), poly(120, 40, 106, 68, 134, 68), line(90, 68, 150, 68), weight(18, 10, 30), ...arrow(188, 40, 188, 84, 8)]),
  pendulum: art('單擺', 130, 150, () => [
    ...ceiling(20, 80, 10), dashed(line(50, 10, 50, 140)), line(50, 10, 108.5, 111.3), ellipse(114, 120.8, 11), dashed(arc(50, 10, 128, 128, 60, 90)), arc(50, 10, 34, 34, 60, 90),
  ]),
  spring: {
    label: '彈簧', kind: 'line',
    draw: (length) => {
      const coils = 8;
      const [start, span] = [length * 0.15, length * 0.7];
      const r = Math.min(length * 0.07, 14);
      const rx = (span / coils) * 0.5;
      const coil = plot(coils * 20, (t) => {
        const a = 2 * Math.PI * coils * t;
        return [start + span * t + rx * (1 - Math.cos(a)), -r * Math.sin(a)];
      });
      return [line(0, 0, start, 0), curve(coil), line(start + span, 0, length, 0)];
    },
  },
  springMass: art('彈簧振子', 200, 64, () => [...surface(0, 56, 200, 56), line(4, 8, 4, 56), ...times(5, (i) => line(4, 14 + i * 9, 0, 20 + i * 9)), ...along(coil(120, 8, 0.07), 4, 36, 124, 36), rect(124, 18, 38, 38)], { flips: 'x' }),
  projectile: {
    label: '拋體運動', kind: 'box', flips: 'x', tap: [220, 110],
    draw: (w, h, head) => [line(0, h, w, h), dashed(curve(plot(40, (t) => [w * t, h * (1 - 4 * t * (1 - t))]))), ...along(arrow(0, 0, Math.min(w, h) * 0.5, 0, head), 0, h, w / 4, 0)],
  },
  circularMotion: {
    label: '圓周運動', kind: 'box', ratio: 1,
    draw: (w, h, head) => {
      const [x, y, r] = [w * 0.5, h * 0.55, w * 0.42];
      const [px, py] = [x + r * Math.cos(-Math.PI / 4), y + r * Math.sin(-Math.PI / 4)];
      return [dashed(ellipse(x, y, r)), dot(x, y, w * 0.012), line(x, y, px, py), ellipse(px, py, w * 0.035), ...arrow(px, py, px - w * 0.24, py - w * 0.24, head)];
    },
  },

  wave: { label: '橫波', kind: 'line', draw: (length) => [curve(plot(96, (t) => [length * t, -Math.min(length * 0.08, 24) * Math.sin(6 * Math.PI * t)]))] },
  soundWave: {
    label: '縱波', kind: 'line',
    draw: (length) => times(31, (i) => { const t = i / 30; const x = length * (t + 0.038 * Math.sin(6 * Math.PI * t)); const a = Math.min(length * 0.08, 20); return line(x, -a, x, a); }),
  },
  standingWave: {
    label: '駐波', kind: 'line',
    draw: (length) => {
      const half = (sign: number) => curve(plot(72, (t) => [length * t, sign * Math.min(length * 0.1, 28) * Math.sin(3 * Math.PI * t)]));
      return [half(-1), dashed(half(1)), ...[0, 1, 2, 3].map((i) => dot((length * i) / 3, 0, Math.min(3, length * 0.015)))];
    },
  },
  reflection: {
    label: '反射', kind: 'box', tap: [200, 120],
    draw: (w, h, head) => [...surface(0, h - 8, w, h - 8), dashed(line(w / 2, 0, w / 2, h - 8)), ...arrow(w * 0.1, 0, w / 2, h - 8, head), ...arrow(w / 2, h - 8, w * 0.9, 0, head)],
  },
  refraction: {
    label: '折射', kind: 'box', flips: 'xy', tap: [200, 170],
    draw: (w, h, head) => [line(0, h / 2, w, h / 2), dashed(line(w / 2, 0, w / 2, h)), ...arrow(w * 0.12, 0, w / 2, h / 2, head), ...arrow(w / 2, h / 2, w * 0.7, h, head)],
  },
  planeMirror: { label: '平面鏡', kind: 'line', draw: (length) => surface(0, 0, length, 0, 8) },
  concaveMirror: mirrorArt('凹面鏡', 0, 60),
  convexMirror: mirrorArt('凸面鏡', 180, 210),
  convexLens: { label: '凸透鏡', kind: 'box', tap: [220, 130], draw: (w, h, head) => lens(w, h, head, (half, t) => half * Math.sin(Math.PI * t)) },
  concaveLens: { label: '凹透鏡', kind: 'box', tap: [220, 130], draw: (w, h, head) => lens(w, h, head, (half, t) => half * (0.25 + 0.75 * (2 * t - 1) ** 2)) },
  prism: art('三稜鏡', 200, 110, () => [poly(100, 4, 150, 90, 50, 90), line(0, 78, 74, 50), ...[46, 54, 62].map((y, i) => line(74, 50, 124 + i * 4.6, y - 1 + i)), ...[62, 80, 98].map((y, i) => line(124 + i * 4.6, [45, 54, 63][i], 200, y))], { flips: 'x' }),
  doubleSlit: art('雙狹縫', 200, 120, () => [
    line(60, 0, 60, 44), line(60, 50, 60, 70), line(60, 76, 60, 120), line(192, 0, 192, 120),
    ...[10, 24, 38].map((x) => line(x, 20, x, 100)),
    ...[22, 44, 66].flatMap((r) => [arc(60, 47, r, r, -50, 50), arc(60, 73, r, r, -50, 50)]),
  ]),
  eye: art('眼睛', 90, 60, () => [line(90, 4, 6, 30, 90, 56), arc(6, 30, 46, 46, -17, 17), ellipse(45, 30, 5, 9)], { flips: 'x', tap: [70, 47] }),

  resistor: {
    label: '電阻', kind: 'line',
    draw: (length) => {
      const a = partSize(length) * 0.6;
      const peaks = [-a, a, -a, a, -a, a].flatMap((y, i) => [length * (0.3 + (0.4 * (i + 0.5)) / 6), y]);
      return [line(0, 0, length * 0.3, 0, ...peaks, length * 0.7, 0, length, 0)];
    },
  },
  rheostat: { label: '可變電阻', kind: 'line', draw: (length, head) => { const a = partSize(length) * 1.3; return [zigzag(length), ...arrow(length * 0.32, a, length * 0.68, -a, head * 0.8)]; } },
  battery: {
    label: '電池', kind: 'line',
    draw: (length) => {
      const [size, gap] = [partSize(length), partSize(length) * 0.6];
      const [a, b] = [(length - gap) / 2, (length + gap) / 2];
      return [...wires(length, gap), line(a, -size, a, size), line(b, -size / 2, b, size / 2)];
    },
  },
  cells: {
    label: '電池組', kind: 'line',
    draw: (length) => {
      const [size, gap] = [partSize(length), partSize(length) * 0.5];
      const x = length / 2 - gap * 1.5;
      return [...wires(length, gap * 3), ...times(4, (i) => { const a = i % 2 ? size / 2 : size; return line(x + gap * i, -a, x + gap * i, a); })];
    },
  },
  acSource: meter('交流電源', (x, r) => letter('~', x, 0, r * 1.3)),
  capacitor: {
    label: '電容', kind: 'line',
    draw: (length) => {
      const [size, gap] = [partSize(length), partSize(length) * 0.6];
      const [a, b] = [(length - gap) / 2, (length + gap) / 2];
      return [...wires(length, gap), line(a, -size, a, size), line(b, -size, b, size)];
    },
  },
  inductor: {
    label: '線圈', kind: 'line',
    draw: (length) => { const r = length * 0.06; return [line(0, 0, length * 0.26, 0, ...times(4, (i) => arcPoints(length * 0.26 + r * (2 * i + 1), 0, r, r, 180, 360)).flat(), length, 0)]; },
  },
  diode: { label: '二極體', kind: 'line', draw: (length) => { const a = partSize(length) * 0.8; const x = length / 2; return [line(0, 0, length, 0), poly(x - a, -a, x - a, a, x + a * 0.7, 0), line(x + a * 0.7, -a, x + a * 0.7, a)]; } },
  bulb: {
    label: '燈泡', kind: 'line',
    draw: (length) => {
      const r = partSize(length);
      const d = r * Math.SQRT1_2;
      const x = length / 2;
      return [...wires(length, 2 * r), ellipse(x, 0, r), line(x - d, -d, x + d, d), line(x - d, d, x + d, -d)];
    },
  },
  ammeter: meter('安培計', (x, r) => letter('A', x, 0, r * 1.15)),
  voltmeter: meter('伏特計', (x, r) => letter('V', x, 0, r * 1.15)),
  galvanometer: meter('檢流計', (x, r) => letter('G', x, 0, r * 1.15)),
  switch: {
    label: '開關', kind: 'line',
    draw: (length) => {
      const gap = length * 0.3;
      const dot = Math.min(4, length * 0.02);
      const [a, b] = [(length - gap) / 2, (length + gap) / 2];
      return [...wires(length, gap + 2 * dot), ellipse(a, 0, dot), ellipse(b, 0, dot), line(a, -dot, b - dot, -gap * 0.55)];
    },
  },
  fuse: { label: '保險絲', kind: 'line', draw: (length) => { const a = partSize(length) * 0.5; return [line(0, 0, length, 0), rect(length * 0.35, -a, length * 0.3, 2 * a)]; } },
  earthed: { label: '接地', kind: 'line', draw: (length) => { const a = Math.min(length * 0.3, 20); return [line(0, 0, length - a * 0.9, 0), ...[1, 0.62, 0.25].map((k, i) => line(length - a * (0.9 - 0.45 * i), -a * k, length - a * (0.9 - 0.45 * i), a * k))]; } },
  seriesCircuit: {
    label: '串聯電路', kind: 'box', tap: [220, 140],
    draw: (w, h) => {
      const part = Math.min(w * 0.45, 130);
      return [
        line(w * 0.27 - part / 2, 0, 0, 0, 0, h, (w - part) / 2, h), line((w + part) / 2, h, w, h, w, 0, w * 0.73 + part / 2, 0), line(w * 0.27 + part / 2, 0, w * 0.73 - part / 2, 0),
        ...along([zigzag(part)], w * 0.27 - part / 2, 0, w, 0), ...along([zigzag(part)], w * 0.73 - part / 2, 0, w * 2, 0), ...along(cell(part, 0.5), (w - part) / 2, h, w, h),
      ];
    },
  },
  parallelCircuit: {
    label: '並聯電路', kind: 'box', tap: [200, 180],
    draw: (w, h) => {
      const part = Math.min(w * 0.7, 140);
      const branch = (y: number, outlines: Outline[]) => [line(0, y, (w - part) / 2, y), line((w + part) / 2, y, w, y), ...along(outlines, (w - part) / 2, y, w, y)];
      return [line(0, 0, 0, h), line(w, 0, w, h), ...branch(0, [zigzag(part)]), ...branch(h * 0.42, [zigzag(part)]), ...branch(h, cell(part, 0.5))];
    },
  },
  transformer: art('變壓器', 140, 110, () => [
    line(0, 10, 45, 10, ...times(5, (i) => arcPoints(45, 19 + i * 18, 9, 9, -90, 90)).flat(), 0, 100),
    line(140, 10, 95, 10, ...times(5, (i) => arcPoints(95, 19 + i * 18, 9, 9, 270, 90)).flat(), 140, 100),
    line(66, 6, 66, 104), line(74, 6, 74, 104),
  ]),

  barMagnet: art('棒狀磁鐵', 160, 40, () => [rect(0, 0, 160, 40), line(80, 0, 80, 40), ...letter('N', 30, 20, 20), ...letter('S', 130, 20, 20)], { flips: 'x' }),
  horseshoe: art('U 形磁鐵', 110, 130, () => [
    line(0, 130, 0, 55, ...arcPoints(55, 55, 55, 55, 180, 360), 110, 130, 74, 130, 74, 55, ...arcPoints(55, 55, 19, 19, 360, 180), 36, 130, 0, 130),
    line(0, 102, 36, 102), line(74, 102, 110, 102), ...letter('N', 18, 116, 15), ...letter('S', 92, 116, 15),
  ]),
  magneticField: art('磁力線', 220, 150, () => [
    rect(70, 64, 80, 22), line(110, 64, 110, 86), ...letter('N', 82, 75, 12), ...letter('S', 138, 75, 12),
    ...[[46, 30], [70, 62]].flatMap(([rx, ry], i) => [
      arc(110, 64, rx, ry, 180 + (i ? 16 : 0), 360 - (i ? 16 : 0)), arrowhead(114, 64 - ry, 0, 8), arc(110, 86, rx, ry, i ? 16 : 0, i ? 164 : 180), arrowhead(114, 86 + ry, 0, 8),
    ]),
    line(0, 75, 70, 75), arrowhead(30, 75, Math.PI, 8), line(150, 75, 220, 75), arrowhead(182, 75, Math.PI, 8),
  ]),
  solenoid: { label: '螺線管', kind: 'line', draw: (length) => coil(length, 10, 0.13) },
  intoPage: { label: '磁場進入', kind: 'box', ratio: 1, tap: [40, 40], draw: (w, h) => { const d = (w / 2) * Math.SQRT1_2; return [ellipse(w / 2, h / 2, w / 2), line(w / 2 - d, h / 2 - d, w / 2 + d, h / 2 + d), line(w / 2 - d, h / 2 + d, w / 2 + d, h / 2 - d)]; } },
  outOfPage: { label: '磁場穿出', kind: 'box', ratio: 1, tap: [40, 40], draw: (w, h) => [ellipse(w / 2, h / 2, w / 2), dot(w / 2, h / 2, w * 0.07)] },
  pointCharge: {
    label: '點電荷電場', kind: 'box', ratio: 1,
    draw: (w, h, head) => [ellipse(w / 2, h / 2, w * 0.1), ...letter('+', w / 2, h / 2, w * 0.12), ...times(8, (i) => { const a = (i * Math.PI) / 4; const [c, s] = [Math.cos(a) * w, Math.sin(a) * h]; return arrow(w / 2 + c * 0.14, h / 2 + s * 0.14, w / 2 + c * 0.5, h / 2 + s * 0.5, head * 0.8); }).flat()],
  },
  platesField: {
    label: '平行板電場', kind: 'box', tap: [200, 110],
    draw: (w, h, head) => [line(0, 0, w, 0), line(0, h, w, h), ...times(5, (i) => arrow((w * (i + 0.5)) / 5, h * 0.06, (w * (i + 0.5)) / 5, h * 0.94, head * 0.8)).flat()],
  },
  energyLevels: { label: '能階圖', kind: 'box', tap: [160, 170], draw: (w, h, head) => [...[0, 0.1, 0.22, 0.42, 1].map((y) => line(0, h * y, w, h * y)), ...arrow(w * 0.3, h * 0.22, w * 0.3, h * 0.42, head), ...arrow(w * 0.65, h * 0.42, w * 0.65, h, head)] },
  motionGraph: { label: '運動圖', kind: 'box', tap: [200, 140], draw: (w, h, head) => [...quadrant(w, h, head), line(0, h * 0.85, w * 0.3, h * 0.3, w * 0.62, h * 0.3, w * 0.88, h), dashed(line(w * 0.3, h * 0.3, w * 0.3, h)), dashed(line(w * 0.62, h * 0.3, w * 0.62, h))] },
} satisfies Figures;
