// 圖形 for 地球科學 and 地理: the sky, the ground, weather and maps.
import { arc, arrow, arrowhead, art, curve, dashed, dot, ellipse, letter, line, loop, plot, poly, quadrant, rect, times, type Figure, type Figures, type Outline } from '../figure-lines';

/** A weather front: a line with its signs, `size` wide, `up` or not. */
const front = (label: string, sign: (x: number, size: number, i: number) => Outline): Figure => ({
  label, kind: 'line',
  draw: (length) => {
    const count = Math.max(2, Math.round(length / 44));
    const size = Math.min(22, (length / count) * 0.5);
    return [line(0, 0, length, 0), ...times(count, (i) => sign((length * (i + 0.5)) / count, size, i))];
  },
});
const tooth = (x: number, size: number) => line(x - size / 2, 0, x, -size * 0.85, x + size / 2, 0);
const bump = (x: number, size: number, down = false) => arc(x, 0, size / 2, size / 2, 180, down ? 0 : 360);

export const EARTH = {
  globe: {
    label: '經緯線', kind: 'box', ratio: 0.84,
    draw: (w, h) => {
      const [x, y, r] = [w / 2, h / 2, w / 2];
      const parallel = (k: number) => line(x - r * Math.sqrt(1 - k * k), y + k * r, x + r * Math.sqrt(1 - k * k), y + k * r);
      return [ellipse(x, y, r), ...[-0.77, -0.4, 0, 0.4, 0.77].map(parallel), ellipse(x, y, r * 0.5, r), line(x, 0, x, h)];
    },
  },
  earthLayers: art('地球構造', 150, 150, () => [
    ellipse(75, 75, 75), ...[67, 42, 20].map((r) => arc(75, 75, r, r, -60, 240)), line(75, 75, 112.5, 10), line(75, 75, 37.5, 10),
    ...[67, 42, 20].map((r) => dashed(arc(75, 75, r, r, 240, 300))),
  ]),
  moonPhases: {
    label: '月相', kind: 'box', ratio: 1,
    draw: (w, h) => {
      const r = w * 0.07;
      const moons = Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        const [x, y] = [w / 2 + (w / 2 - r) * Math.cos(a), h / 2 + (h / 2 - r) * Math.sin(a)];
        return [ellipse(x, y, r), line(x, y - r, x, y + r)];
      });
      return [ellipse(w / 2, h / 2, w * 0.12), dashed(ellipse(w / 2, h / 2, w / 2 - r)), ...moons.flat()];
    },
  },
  orbit: art('公轉軌道', 240, 120, () => [
    dashed(ellipse(120, 60, 104, 44)), ellipse(120, 60, 15), ...times(8, (i) => { const a = (i * Math.PI) / 4; return line(120 + 19 * Math.cos(a), 60 + 19 * Math.sin(a), 120 + 26 * Math.cos(a), 60 + 26 * Math.sin(a)); }),
    ...[[16, 60], [224, 60], [120, 16], [120, 104]].flatMap(([x, y]) => [ellipse(x, y, 11), line(x - 6, y + 15, x + 6, y - 15)]),
  ], { tap: [280, 140] }),
  eclipse: art('日月地排列', 260, 90, () => [ellipse(45, 45, 45), ellipse(170, 45, 10), ellipse(230, 45, 22), dashed(line(45, 0, 230, 46)), dashed(line(45, 90, 230, 44))], { flips: 'x', tap: [300, 104] }),
  hrDiagram: { label: '赫羅圖', kind: 'box', tap: [180, 180], draw: (w, h, head) => [...quadrant(w, h, head), curve([w * 0.1, h * 0.1, w * 0.28, h * 0.3, w * 0.5, h * 0.52, w * 0.72, h * 0.68, w * 0.9, h * 0.92]), dashed(ellipse(w * 0.72, h * 0.26, w * 0.16, h * 0.1)), dashed(ellipse(w * 0.3, h * 0.8, w * 0.14, h * 0.07))] },

  strata: { label: '地層', kind: 'box', tap: [220, 130], draw: (w, h) => [rect(0, 0, w, h), ...[0.25, 0.5, 0.75].map((y, i) => curve(plot(24, (t) => [w * t, h * y + h * 0.035 * Math.sin(2 * Math.PI * t * (1 + i * 0.3) + i)])))] },
  fault: {
    label: '斷層', kind: 'box', flips: 'x',
    draw: (w, h) => {
      const x = (y: number) => w * (0.4 + 0.2 * y);
      const drop = 0.16;
      return [
        line(x(drop), h * drop, x(0), 0, 0, 0, 0, h, w, h, w, h * drop, x(drop), h * drop),
        line(x(drop), h * drop, x(1), h),
        ...[0.28, 0.56].flatMap((y) => [line(0, h * y, x(y), h * y), line(x(y + drop), h * (y + drop), w, h * (y + drop))]),
      ];
    },
  },
  fold: {
    label: '褶皺', kind: 'box', tap: [220, 120],
    draw: (w, h) => {
      const wave = (y: number) => plot(48, (t) => [w * t, h * (y - 0.18 * Math.cos(4 * Math.PI * t))]);
      return [...[0.18, 0.37, 0.56, 0.75].map((y) => curve(wave(y))), line(0, 0, 0, h, w, h, w, 0)];
    },
  },
  volcano: art('火山', 200, 130, () => [line(0, 130, 78, 34, 90, 40, 100, 35, 110, 40, 122, 34, 200, 130, 0, 130), line(94, 39, 94, 108), line(106, 39, 106, 108), ellipse(100, 117, 34, 10), curve([92, 26, 78, 20, 82, 6, 98, 2, 116, 4, 122, 16, 110, 26]), line(106, 76, 130, 52)]),
  subduction: art('隱沒帶', 240, 120, () => [line(0, 34, 104, 34, 118, 46, 200, 120), line(0, 58, 96, 58, 168, 120), line(118, 46, 134, 22, 150, 26, 166, 0, 184, 24, 240, 22), line(240, 62, 138, 64), ...arrow(20, 46, 66, 46, 8), ...arrow(130, 76, 152, 95, 8), ellipse(176, 80, 10, 7), dashed(line(174, 72, 166, 12))], { flips: 'x', tap: [280, 140] }),
  divergent: art('張裂型板塊', 240, 100, () => [line(0, 30, 90, 30, 112, 14, 116, 40), line(240, 30, 150, 30, 128, 14, 124, 40), line(0, 62, 88, 62, 116, 40), line(240, 62, 152, 62, 124, 40), ...arrow(76, 46, 26, 46, 8), ...arrow(164, 46, 214, 46, 8), ...arrow(120, 100, 120, 58, 8)], { tap: [280, 117] }),
  seismogram: { label: '地震波', kind: 'line', draw: (length) => [line(...times(121, (i) => { const t = i / 120; const size = t < 0.2 ? 0.02 : t < 0.48 ? 0.28 : Math.exp(-(t - 0.48) * 4.5); return [length * t, Math.min(length * 0.16, 44) * size * Math.sin(i * 1.9) * (0.75 + 0.25 * Math.sin(i * 0.7))]; }).flat())] },

  coldFront: front('冷鋒', tooth),
  warmFront: front('暖鋒', (x, size) => bump(x, size)),
  stationaryFront: front('滯留鋒', (x, size, i) => (i % 2 ? bump(x, size, true) : tooth(x, size))),
  occludedFront: front('囚錮鋒', (x, size, i) => (i % 2 ? bump(x, size) : tooth(x, size))),
  typhoon: art('颱風', 90, 120, () => [ellipse(45, 60, 20), curve([65, 60, 70, 34, 56, 14, 26, 0, 30, 14, 16, 30, 8, 56, 16, 84, 32, 92]), curve([25, 60, 20, 86, 34, 106, 64, 120, 60, 106, 74, 90, 82, 64, 74, 36, 58, 28])], { tap: [75, 100] }),
  isobars: art('等壓線', 190, 130, () => [loop(95, 42, 122, 48, 128, 66, 112, 82, 86, 84, 66, 72, 68, 52), loop(92, 20, 142, 28, 158, 60, 138, 98, 88, 106, 42, 92, 32, 60, 50, 32), loop(94, 0, 160, 8, 190, 56, 166, 116, 88, 130, 20, 114, 0, 62, 24, 14)]),
  contours: art('等高線', 200, 130, () => [loop(70, 50, 92, 44, 100, 58, 86, 72, 66, 68), loop(66, 32, 104, 28, 122, 52, 108, 84, 70, 88, 46, 66), loop(60, 16, 112, 12, 148, 44, 160, 70, 122, 104, 66, 106, 24, 74, 30, 38), loop(56, 0, 120, 0, 176, 30, 200, 76, 150, 122, 60, 130, 0, 88, 8, 24), dot(83, 58, 2)]),

  compass: {
    label: '指北針', kind: 'box', ratio: 0.45, tap: [50, 111],
    draw: (w, h) => [line(w * 0.25, h * 0.2, w * 0.25, 0, w * 0.75, h * 0.2, w * 0.75, 0), poly(w / 2, h * 0.28, w, h, w / 2, h * 0.82, 0, h)],
  },
  windRose: { label: '八方位', kind: 'box', ratio: 1, draw: (w, h) => [...times(8, (i) => { const a = (i * Math.PI) / 4; const r = i % 2 ? 0.26 : 0.38; const [x, y] = [w / 2, h * 0.56]; return line(x, y, x + w * r * Math.sin(a), y - h * r * Math.cos(a)); }), arrowhead(w / 2, h * 0.18, -Math.PI / 2, w * 0.07), ...letter('N', w / 2, h * 0.06, h * 0.11)] },
  scaleBar: { label: '比例尺', kind: 'line', draw: (length) => [line(0, -7, 0, 0, length, 0, length, -7), line(length / 2, -7, length / 2, 0), line(length / 4, -4, length / 4, 0)] },
  climograph: {
    label: '氣候圖', kind: 'box', tap: [220, 170],
    draw: (w, h) => {
      const tick = Math.min(w, h) * 0.04;
      return [
        line(0, 0, 0, h, w, h, w, 0),
        ...Array.from({ length: 11 }, (_, i) => line((w * (i + 1)) / 12, h, (w * (i + 1)) / 12, h - tick)),
        ...[0, 0.2, 0.4, 0.6, 0.8].flatMap((y) => [line(0, h * y, tick, h * y), line(w - tick, h * y, w, h * y)]),
      ];
    },
  },
  populationPyramid: {
    label: '人口金字塔', kind: 'box', tap: [200, 160],
    draw: (w, h) => [0.16, 0.34, 0.54, 0.72, 0.88, 1].flatMap((part, i) => [rect((w / 2) * (1 - part), (h * i) / 6, (w / 2) * part, h / 6), rect(w / 2, (h * i) / 6, (w / 2) * part, h / 6)]),
  },
  river: art('河道曲流', 220, 90, () => [-7, 7].map((d) => curve([0, 46 + d, 24, 26 + d, 50, 12 + d, 78, 26 + d, 94, 50 + d, 118, 72 + d, 146, 64 + d, 166, 40 + d, 190, 26 + d, 220, 34 + d])), { flips: 'x' }),
  urbanRings: { label: '同心圓模式', kind: 'box', ratio: 1, draw: (w, h) => [0.1, 0.2, 0.3, 0.4, 0.5].map((r) => ellipse(w / 2, h / 2, w * r)) },
  terraces: { label: '海陸剖面', kind: 'box', flips: 'x', tap: [240, 110], draw: (w, h) => [curve([0, h * 0.1, w * 0.1, h * 0.04, w * 0.2, h * 0.2, w * 0.32, h * 0.32, w * 0.52, h * 0.4, w * 0.62, h * 0.72, w * 0.76, h * 0.94, w, h]), line(w * 0.31, h * 0.3, w, h * 0.3)] },
} satisfies Figures;
