// 圖形 for 數學: plane figures, graphs, conics, solids and drawing instruments.
import {
  arc, arcPoints, arrow, arrowhead, art, both, curve, dashed, dot, ellipse, graph, line, mixed, plot, poly, quadrant, rect, regular, regularRatio, ring, times,
  type Figures, type Outline,
} from '../figure-lines';

/** A box seen from the front right; the edges behind it are dashed. */
function cuboid(w: number, h: number): Outline[] {
  const d = 0.3 * Math.min(w, h);
  return [
    rect(0, d, w - d, h - d),
    line(0, d, d, 0, w, 0, w, h - d, w - d, h),
    line(w - d, d, w, 0),
    dashed(line(d, 0, d, h - d, 0, h)),
    dashed(line(d, h - d, w, h - d)),
  ];
}

const PI = Math.PI;
const TRIG = { x: [-PI / 2 - 0.3, 2 * PI + 0.6], y: [-1.8, 1.8], ticks: { x: PI / 2, y: 1 } } as const;
const TRIG_TALL = { x: [-PI / 2 - 0.3, 2 * PI + 0.6], on: [-PI / 2, 2 * PI], y: [-4, 4], ticks: { x: PI / 2, y: 1 } } as const;

export const MATH = {
  '30-60-90': { label: '30-60-90', kind: 'right', legs: Math.sqrt(3) },
  '45-45-90': { label: '45-45-90', kind: 'right', legs: 1 },
  equilateral: { label: '正三角形', kind: 'box', ratio: 2 / Math.sqrt(3), flips: 'xy', draw: (w, h) => [poly(w / 2, 0, w, h, 0, h)] },
  isosceles: { label: '等腰三角形', kind: 'box', flips: 'xy', tap: [130, 180], draw: (w, h) => [poly(w / 2, 0, w, h, 0, h)] },
  rightTriangle: { label: '直角三角形', kind: 'box', flips: 'xy', tap: [200, 150], draw: (w, h) => [poly(0, 0, 0, h, w, h), line(0, h - 12, 12, h - 12, 12, h)] },
  scalene: { label: '任意三角形', kind: 'box', flips: 'xy', tap: [200, 130], draw: (w, h) => [poly(w * 0.3, 0, w, h, 0, h)] },
  square: { label: '正方形', kind: 'box', ratio: 1, draw: (w, h) => [rect(0, 0, w, h)] },
  rectangle: { label: '長方形', kind: 'box', draw: (w, h) => [rect(0, 0, w, h)] },
  parallelogram: { label: '平行四邊形', kind: 'box', flips: 'xy', draw: (w, h) => [poly(w * 0.25, 0, w, 0, w * 0.75, h, 0, h)] },
  trapezoid: { label: '梯形', kind: 'box', flips: 'xy', draw: (w, h) => [poly(w * 0.25, 0, w * 0.75, 0, w, h, 0, h)] },
  rhombus: { label: '菱形', kind: 'box', draw: (w, h) => [poly(w / 2, 0, w, h / 2, w / 2, h, 0, h / 2)] },
  kite: { label: '鳶形', kind: 'box', flips: 'xy', tap: [130, 190], draw: (w, h) => [poly(w / 2, 0, w, h * 0.32, w / 2, h, 0, h * 0.32)] },
  pentagon: { label: '正五邊形', kind: 'box', ratio: regularRatio(5), draw: (w, h) => [regular(w, h, 5)] },
  hexagon: { label: '正六邊形', kind: 'box', ratio: regularRatio(6), draw: (w, h) => [regular(w, h, 6)] },
  octagon: { label: '正八邊形', kind: 'box', ratio: 1, draw: (w, h) => { const c = w * (1 - Math.SQRT1_2); return [poly(c, 0, w - c, 0, w, c, w, h - c, w - c, h, c, h, 0, h - c, 0, c)]; } },
  circle: { label: '圓形', kind: 'box', ratio: 1, draw: (w, h) => [ellipse(w / 2, h / 2, w / 2, h / 2)] },
  ellipse: { label: '橢圓', kind: 'box', draw: (w, h) => [ellipse(w / 2, h / 2, w / 2, h / 2)] },
  semicircle: { label: '半圓', kind: 'box', ratio: 2, flips: 'xy', draw: (w, h) => [poly(...arcPoints(w / 2, h, w / 2, h, 180, 360))] },
  sector: { label: '扇形', kind: 'box', ratio: 1, flips: 'xy', tap: [150, 150], draw: (w, h) => [poly(0, h, ...arcPoints(0, h, w, h, -90, 0))] },
  annulus: { label: '圓環', kind: 'box', ratio: 1, draw: (w, h) => [ellipse(w / 2, h / 2, w / 2), ellipse(w / 2, h / 2, w * 0.3)] },
  angle: { label: '角', kind: 'box', flips: 'xy', tap: [180, 120], draw: (w, h) => { const r = Math.min(w, h) * 0.28; return [line(w * 0.8, 0, 0, h, w, h), arc(0, h, r, r, (-Math.atan2(h, w * 0.8) * 180) / PI, 0)]; } },
  transversal: {
    label: '平行線截線', kind: 'box', flips: 'x',
    draw: (w, h) => [line(0, h * 0.28, w, h * 0.28), line(0, h * 0.72, w, h * 0.72), line(w * 0.25, h, w * 0.75, 0)],
  },
  circumcircle: {
    label: '外接圓', kind: 'box', ratio: 1,
    draw: (w, h) => [ellipse(w / 2, h / 2, w / 2), poly(...[250, 20, 160].flatMap((a) => [w / 2 + (w / 2) * Math.cos((a * PI) / 180), h / 2 + (h / 2) * Math.sin((a * PI) / 180)])), dot(w / 2, h / 2, w * 0.012)],
  },
  // A 3-4-5 triangle 120 wide and 90 high: its inscribed circle's radius is 30.
  incircle: art('內切圓', 120, 90, () => [poly(0, 0, 0, 90, 120, 90), ellipse(30, 60, 30), dot(30, 60, 1.5)]),

  axes: { label: '直角座標', kind: 'box', tap: [200, 200], draw: (w, h, head) => [...arrow(0, h / 2, w, h / 2, head), ...arrow(w / 2, h, w / 2, 0, head)] },
  gridAxes: {
    label: '刻度座標', kind: 'box', tap: [220, 220],
    draw: (w, h, head) => [
      ...arrow(0, h / 2, w, h / 2, head), ...arrow(w / 2, h, w / 2, 0, head),
      ...times(9, (i) => i + 1).filter((i) => i !== 5).flatMap((i) => [line((w * i) / 10, h / 2 - 4, (w * i) / 10, h / 2 + 4), line(w / 2 - 4, (h * i) / 10, w / 2 + 4, (h * i) / 10)]),
    ],
  },
  quadrant: { label: '第一象限', kind: 'box', tap: [200, 160], draw: quadrant },
  space: {
    label: '空間座標', kind: 'box', ratio: 1,
    draw: (w, h, head) => [[w, h * 0.6], [w * 0.4, 0], [0, h]].flatMap(([x, y]) => arrow(w * 0.4, h * 0.6, x, y, head)),
  },
  numberLine: {
    label: '數線', kind: 'line',
    draw: (length, head) => [
      ...arrow(0, 0, length, 0, head),
      arrowhead(0, 0, Math.PI, head),
      ...Array.from({ length: 9 }, (_, i) => line((length * (i + 1)) / 10, -5, (length * (i + 1)) / 10, 5)),
    ],
  },
  polar: {
    label: '極座標', kind: 'box', ratio: 1,
    draw: (w, h) => [
      ...[1 / 3, 2 / 3, 1].map((r) => ellipse(w / 2, h / 2, (w / 2) * r)),
      ...times(6, (i) => { const a = (i * PI) / 6; const [x, y] = [(w / 2) * Math.cos(a), (h / 2) * Math.sin(a)]; return line(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y); }),
    ],
  },
  vectorSum: {
    label: '向量加法', kind: 'box', flips: 'x',
    draw: (w, h, head) => [...arrow(0, h, w * 0.68, h * 0.8, head), ...arrow(0, h, w * 0.32, h * 0.2, head), ...arrow(0, h, w, 0, head), dashed(line(w * 0.68, h * 0.8, w, 0)), dashed(line(w * 0.32, h * 0.2, w, 0))],
  },

  sine: graph('sin', { ...TRIG, f: Math.sin }),
  cosine: graph('cos', { ...TRIG, f: Math.cos }),
  tangent: graph('tan', { ...TRIG_TALL, f: Math.tan, asymptotes: { x: [-PI / 2, PI / 2, (3 * PI) / 2] } }),
  cotangent: graph('cot', { ...TRIG_TALL, f: (x) => 1 / Math.tan(x), asymptotes: { x: [PI, 2 * PI] } }),
  secant: graph('sec', { ...TRIG_TALL, f: (x) => 1 / Math.cos(x), asymptotes: { x: [-PI / 2, PI / 2, (3 * PI) / 2] } }),
  cosecant: graph('csc', { ...TRIG_TALL, f: (x) => 1 / Math.sin(x), asymptotes: { x: [PI, 2 * PI] } }),
  arcsine: graph('arcsin', { x: [-1.7, 1.8], y: [-2.1, 2.3], ticks: { x: 1, y: PI / 2 }, path: (t) => { const y = mixed(-PI / 2, PI / 2, t); return [Math.sin(y), y]; } }, [160, 200]),
  arccosine: graph('arccos', { x: [-1.7, 1.8], y: [-0.6, 3.9], ticks: { x: 1, y: PI / 2 }, path: (t) => [Math.cos(PI * t), PI * t] }, [160, 200]),
  arctangent: graph('arctan', { x: [-6, 6.4], y: [-2.3, 2.5], ticks: { x: 1 }, f: Math.atan, asymptotes: { y: [-PI / 2, PI / 2] } }),
  unitCircle: {
    label: '單位圓', kind: 'box', ratio: 1,
    draw: (w, h, head) => [ellipse(w / 2, h / 2, w * 0.38), ...arrow(0, h / 2, w, h / 2, head), ...arrow(w / 2, h, w / 2, 0, head)],
  },

  linear: graph('一次函數', { x: [-3, 3.4], y: [-2.4, 3.2], ticks: { x: 1, y: 1 }, f: (x) => 0.8 * x + 0.6, on: [-3, 2.9] }, [180, 160]),
  quadratic: graph('二次函數', { x: [-3, 3.4], y: [-2, 4.4], ticks: { x: 1, y: 1 }, f: (x) => x * x - 1 }, [180, 180]),
  cubic: graph('三次函數', { x: [-2.8, 3], y: [-4, 4.4], ticks: { x: 1, y: 1 }, f: (x) => x ** 3 - 3 * x }, [180, 180]),
  absolute: graph('絕對值函數', { x: [-3.2, 3.5], y: [-0.7, 3.8], ticks: { x: 1, y: 1 }, f: Math.abs, on: [-3, 3] }),
  squareRoot: graph('根號函數', { x: [-0.8, 6.5], y: [-0.7, 3.2], ticks: { x: 1, y: 1 }, path: (t) => { const y = 2.5 * t; return [y * y, y]; } }),
  reciprocal: graph('反比函數', { x: [-4, 4.3], y: [-4, 4.3], ticks: { x: 1, y: 1 }, f: (x) => 1 / x }, [190, 190]),
  exponential: graph('指數函數', { x: [-3.2, 3], y: [-0.8, 5.5], ticks: { x: 1, y: 1 }, f: (x) => 2 ** x }),
  decay: graph('指數遞減', { x: [-3, 3.5], y: [-0.8, 5.5], ticks: { x: 1, y: 1 }, f: (x) => 2 ** -x }),
  logarithm: graph('對數函數', { x: [-0.9, 6.5], y: [-3, 3.3], ticks: { x: 1, y: 1 }, path: (t) => { const y = mixed(-3, 2.6, t); return [2 ** y, y]; } }),
  floor: {
    label: '高斯函數', kind: 'box', tap: [190, 190],
    draw: (w, h, head) => {
      const at = (x: number, y: number) => [((x + 2.4) / 5.8) * w, h - ((y + 2.4) / 5.2) * h] as const;
      const r = Math.min(w, h) * 0.014;
      return [
        ...arrow(0, at(0, 0)[1], w, at(0, 0)[1], head), ...arrow(at(0, 0)[0], h, at(0, 0)[0], 0, head),
        ...[-2, -1, 0, 1, 2].flatMap((n) => {
          const [[x0, y], [x1]] = [at(n, n), at(n + 1, n)];
          return [line(x0, y, x1 - r, y), dot(x1, y, r), dot(x0, y, r * 0.4)];
        }),
      ];
    },
  },
  normal: {
    label: '常態分布', kind: 'box',
    draw: (w, h) => [curve(plot(56, (t) => [w * t, h * (1 - Math.exp(-((6.4 * t - 3.2) ** 2) / 2))])), line(0, h, w, h), dashed(line(w / 2, 0, w / 2, h))],
  },

  parabola: { label: '拋物線', kind: 'box', flips: 'xy', tap: [160, 160], draw: (w, h) => [curve(plot(40, (t) => [w * t, h * (1 - (2 * t - 1) ** 2)]))] },
  sideParabola: { label: '左右拋物線', kind: 'box', flips: 'xy', tap: [160, 160], draw: (w, h) => [curve(plot(40, (t) => [w * (2 * t - 1) ** 2, h * t]))] },
  focusedEllipse: {
    label: '橢圓與焦點', kind: 'box', tap: [200, 130],
    draw: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const c = Math.sqrt(Math.abs(a * a - b * b));
      const foci = a >= b ? [[a - c, b], [a + c, b]] : [[a, b - c], [a, b + c]];
      return [ellipse(a, b, a, b), dashed(line(0, b, w, b)), dashed(line(a, 0, a, h)), ...foci.map(([x, y]) => dot(x, y, 2))];
    },
  },
  hyperbola: {
    label: '雙曲線', kind: 'box', tap: [200, 160],
    draw: (w, h) => {
      const branch = (sign: number) => curve(plot(40, (t) => [(w / 2) * (1 + (sign * Math.sqrt(1 + 8 * (2 * t - 1) ** 2)) / 3), h * t]));
      const reach = (w / 2) * (Math.sqrt(8) / 3);
      return [branch(-1), branch(1), dashed(line(w / 2 - reach, 0, w / 2 + reach, h)), dashed(line(w / 2 + reach, 0, w / 2 - reach, h))];
    },
  },
  uprightHyperbola: {
    label: '上下雙曲線', kind: 'box', tap: [160, 200],
    draw: (w, h) => {
      const branch = (sign: number) => curve(plot(40, (t) => [w * t, (h / 2) * (1 + (sign * Math.sqrt(1 + 8 * (2 * t - 1) ** 2)) / 3)]));
      const reach = (h / 2) * (Math.sqrt(8) / 3);
      return [branch(-1), branch(1), dashed(line(0, h / 2 - reach, w, h / 2 + reach)), dashed(line(0, h / 2 + reach, w, h / 2 - reach))];
    },
  },

  cube: { label: '正方體', kind: 'box', ratio: 1, draw: cuboid },
  cuboid: { label: '長方體', kind: 'box', draw: cuboid },
  triangularPrism: {
    label: '三角柱', kind: 'box', tap: [140, 190],
    draw: (w, h) => {
      const d = h * 0.16;
      return [poly(0, d, w * 0.62, d * 1.6, w, d * 0.5), line(0, d, 0, h - d * 0.6, w * 0.62, h, w, h - d * 1.1, w, d * 0.5), line(w * 0.62, d * 1.6, w * 0.62, h), dashed(line(0, h - d * 0.6, w, h - d * 1.1))];
    },
  },
  hexagonalPrism: {
    label: '六角柱', kind: 'box', tap: [150, 190],
    draw: (w, h) => {
      const d = Math.min(h * 0.11, w * 0.18);
      const [a, b] = [w * 0.25, w * 0.75];
      return [
        poly(a, 0, b, 0, w, d, b, 2 * d, a, 2 * d, 0, d),
        line(0, d, 0, h - d, a, h, b, h, w, h - d, w, d),
        line(a, 2 * d, a, h), line(b, 2 * d, b, h),
        dashed(line(0, h - d, a, h - 2 * d, b, h - 2 * d, w, h - d)), dashed(line(a, 0, a, h - 2 * d)), dashed(line(b, 0, b, h - 2 * d)),
      ];
    },
  },
  cylinder: {
    label: '圓柱', kind: 'box', tap: [120, 180],
    draw: (w, h) => {
      const ry = Math.min(w * 0.16, h * 0.25);
      return [ellipse(w / 2, ry, w / 2, ry), ...ring(w / 2, h - ry, w / 2, ry), line(0, ry, 0, h - ry), line(w, ry, w, h - ry)];
    },
  },
  cone: {
    label: '圓錐', kind: 'box', tap: [140, 180],
    draw: (w, h) => {
      const ry = Math.min(w * 0.16, h * 0.25);
      return [...ring(w / 2, h - ry, w / 2, ry), line(0, h - ry, w / 2, 0, w, h - ry)];
    },
  },
  frustum: {
    label: '圓台', kind: 'box', tap: [160, 140],
    draw: (w, h) => {
      const ry = Math.min(w * 0.16, h * 0.25);
      return [ellipse(w / 2, ry * 0.5, w * 0.25, ry * 0.5), ...ring(w / 2, h - ry, w / 2, ry), line(w * 0.25, ry * 0.5, 0, h - ry), line(w * 0.75, ry * 0.5, w, h - ry)];
    },
  },
  sphere: { label: '球', kind: 'box', ratio: 1, draw: (w, h) => [ellipse(w / 2, h / 2, w / 2), ...ring(w / 2, h / 2, w / 2, h * 0.14)] },
  hemisphere: { label: '半球', kind: 'box', ratio: 1.6, draw: (w, h) => { const ry = h * 0.2; return [arc(w / 2, h - ry, w / 2, h - ry, 180, 360), ...ring(w / 2, h - ry, w / 2, ry)]; } },
  tetrahedron: {
    label: '四面體', kind: 'box', tap: [180, 170],
    draw: (w, h) => [line(0, h * 0.75, w * 0.6, h, w, h * 0.7, w * 0.45, 0, 0, h * 0.75), line(w * 0.45, 0, w * 0.6, h), dashed(line(0, h * 0.75, w, h * 0.7))],
  },
  pyramid: {
    label: '四角錐', kind: 'box', tap: [180, 170],
    draw: (w, h) => [
      line(0, h, w * 0.7, h, w, h * 0.7, w / 2, 0, 0, h),
      line(w / 2, 0, w * 0.7, h),
      dashed(line(0, h, w * 0.3, h * 0.7, w, h * 0.7)),
      dashed(line(w * 0.3, h * 0.7, w / 2, 0)),
    ],
  },
  octahedron: {
    label: '正八面體', kind: 'box', ratio: 0.9,
    draw: (w, h) => [
      line(w / 2, 0, 0, h * 0.48, w / 2, h, w, h * 0.5, w / 2, 0), line(w / 2, 0, w * 0.38, h * 0.6, w / 2, h), line(0, h * 0.48, w * 0.38, h * 0.6, w, h * 0.5),
      dashed(line(0, h * 0.48, w * 0.62, h * 0.4, w, h * 0.5)), dashed(line(w / 2, 0, w * 0.62, h * 0.4, w / 2, h)),
    ],
  },

  matrix: { label: '矩陣', kind: 'box', tap: [140, 110], draw: (w, h) => { const d = Math.min(10, w * 0.15); return both(w / 2, line(d, 0, 0, 0, 0, h, d, h)); } },
  determinant: { label: '行列式', kind: 'box', tap: [130, 110], draw: (w, h) => [line(0, 0, 0, h), line(w, 0, w, h)] },
  root: { label: '根號', kind: 'box', tap: [140, 60], draw: (w, h) => { const d = Math.min(h, w * 0.5); return [line(0, h * 0.62, d * 0.14, h * 0.54, d * 0.3, h, d * 0.55, 0, w, 0)]; } },
  integral: { label: '積分', kind: 'box', ratio: 0.42, tap: [42, 100], draw: (w, h) => [curve([w, h * 0.1, w * 0.92, h * 0.01, w * 0.68, 0, w * 0.54, h * 0.16, w * 0.5, h * 0.5, w * 0.46, h * 0.84, w * 0.32, h, w * 0.08, h * 0.99, 0, h * 0.9])] },
  sum: { label: '總和', kind: 'box', ratio: 0.8, tap: [64, 80], draw: (w, h) => [line(w * 0.96, h * 0.14, w * 0.92, 0, 0, 0, w * 0.52, h * 0.48, 0, h, w * 0.94, h, w, h * 0.84)] },

  protractor: art('量角器', 200, 108, () => [
    poly(...arcPoints(100, 100, 100, 100, 180, 360), 200, 108, 0, 108),
    arc(100, 100, 62, 62, 180, 360),
    line(38, 100, 162, 100),
    ...times(17, (i) => { const a = ((i + 1) * PI) / 18; const r = i % 3 === 2 ? 84 : 91; return line(100 - 100 * Math.cos(a), 100 - 100 * Math.sin(a), 100 - r * Math.cos(a), 100 - r * Math.sin(a)); }),
    line(100, 94, 100, 106),
  ], { tap: [240, 130] }),
  ruler: art('直尺', 240, 34, () => [rect(0, 0, 240, 34), ...times(23, (i) => line((i + 1) * 10, 0, (i + 1) * 10, i % 5 === 4 ? 15 : 8))], { tap: [300, 43] }),
  setSquare: art('三角板', 180, 104, () => [poly(0, 0, 0, 104, 180, 104), poly(18, 40, 18, 86, 97, 86)]),
  compasses: art('圓規', 100, 160, () => [rect(45, 0, 10, 16), dot(50, 24, 8), line(45, 30, 12, 140, 8, 160, 18, 142, 50, 36), line(55, 30, 88, 138, 82, 142, 50, 36), line(84, 141, 89, 160, 90, 138)]),
} satisfies Figures;
