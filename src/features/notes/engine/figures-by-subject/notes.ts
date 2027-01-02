// 圖形 for any subject: braces, tables, charts and diagrams that sort notes
// out, signs and callouts, and 音樂 and 體育.
import { arc, arcPoints, arrow, arrowhead, art, both, curve, dashed, dot, ellipse, line, loop, plot, poly, quadrant, rect, regular, regularRatio, rounded, type Figures } from '../figure-lines';

export const NOTES = {
  brace: {
    label: '大括號', kind: 'box', flips: 'x', tap: [30, 180],
    draw: (w, h) => {
      const [rx, ry] = [w / 2, Math.min(w / 2, h / 4)];
      return [line(...arcPoints(w, ry, rx, ry, 270, 180), ...arcPoints(0, h / 2 - ry, rx, ry, 0, 90), ...arcPoints(0, h / 2 + ry, rx, ry, 270, 360), ...arcPoints(w, h - ry, rx, ry, 180, 90))];
    },
  },
  bracket: { label: '中括號', kind: 'box', flips: 'x', tap: [24, 180], draw: (w, h) => [line(w, 0, 0, 0, 0, h, w, h)] },
  sideBrace: {
    label: '橫大括號', kind: 'box', flips: 'xy', tap: [180, 30],
    draw: (w, h) => {
      const [ry, rx] = [h / 2, Math.min(h / 2, w / 4)];
      return [line(...arcPoints(rx, h, rx, ry, 180, 270), ...arcPoints(w / 2 - rx, 0, rx, ry, 90, 0), ...arcPoints(w / 2 + rx, 0, rx, ry, 180, 90), ...arcPoints(w - rx, h, rx, ry, 270, 360))];
    },
  },
  table: {
    label: '表格', kind: 'box', tap: [240, 150],
    draw: (w, h) => [rect(0, 0, w, h), ...[1 / 3, 2 / 3].flatMap((t) => [line(0, h * t, w, h * t), line(w * t, 0, w * t, h)])],
  },
  compare: { label: '對照表', kind: 'box', tap: [220, 170], draw: (w, h) => [line(0, h * 0.18, w, h * 0.18), line(w / 2, 0, w / 2, h)] },
  venn: { label: '文氏圖', kind: 'box', ratio: 1.6, draw: (w, h) => [ellipse(h / 2, h / 2, h / 2), ellipse(w - h / 2, h / 2, h / 2)] },
  venn3: {
    label: '三圈文氏圖', kind: 'box', ratio: 1 / (0.6 + 0.4 * (Math.sqrt(3) / 2)),
    draw: (w, h) => [[0.5 * w, 0.3 * w], [0.3 * w, h - 0.3 * w], [0.7 * w, h - 0.3 * w]].map(([x, y]) => ellipse(x, y, 0.3 * w)),
  },
  tree: {
    label: '樹狀圖', kind: 'box', flips: 'x', tap: [200, 160],
    draw: (w, h) => [line(w / 2, h * 0.22, 0, h / 2, w / 2, h * 0.78), ...[0.22, 0.78].map((y) => line(w, h * (y - 0.2), w / 2, h * y, w, h * (y + 0.2)))],
  },
  chart: {
    label: '架構圖', kind: 'box', tap: [240, 150],
    draw: (w, h) => {
      const [bw, bh] = [w * 0.28, h * 0.28];
      const middles = [bw / 2, w / 2, w - bw / 2];
      return [
        rect((w - bw) / 2, 0, bw, bh),
        line(w / 2, bh, w / 2, h - bh),
        line(middles[0], h - bh, middles[0], h / 2, middles[2], h / 2, middles[2], h - bh),
        ...middles.map((x) => rect(x - bw / 2, h - bh, bw, bh)),
      ];
    },
  },
  mindMap: {
    label: '心智圖', kind: 'box', tap: [240, 160],
    draw: (w, h) => [ellipse(w / 2, h / 2, w * 0.15, h * 0.14), ...[-1, 1].flatMap((side) => [0.1, 0.5, 0.9].map((y) => curve([w * (0.5 + side * (y === 0.5 ? 0.15 : 0.11)), h * (0.5 + (y - 0.5) * 0.25), w * (0.5 + side * 0.2), h * (0.5 + (y - 0.5) * 0.7), w * (0.5 + side * 0.28), h * y, w * (0.5 + side * 0.5), h * y])))],
  },
  flow: { label: '流程圖', kind: 'box', flips: 'x', tap: [300, 60], draw: (w, h, head) => { const b = w * 0.24; const gap = (w - 3 * b) / 2; return [0, 1, 2].flatMap((i) => [rect(i * (b + gap), 0, b, h), ...(i < 2 ? arrow(i * (b + gap) + b + gap * 0.12, h / 2, (i + 1) * (b + gap) - gap * 0.12, h / 2, Math.min(head, gap * 0.5)) : [])]); } },
  decision: art('判斷流程', 180, 170, () => [poly(90, 0, 146, 36, 90, 72, 34, 36), line(34, 36, 14, 36), ...arrow(14, 36, 14, 126, 8), line(146, 36, 166, 36), ...arrow(166, 36, 166, 126, 8), rect(0, 130, 64, 40), rect(116, 130, 64, 40)]),
  cycle: {
    label: '循環圖', kind: 'box', ratio: 1,
    draw: (w, h, head) => [0, 90, 180, 270].flatMap((from) => {
      const end = ((from + 76) * Math.PI) / 180;
      const r = w / 2;
      return [arc(r, h / 2, r, r, from + 14, from + 76), arrowhead(r + r * Math.cos(end), h / 2 + r * Math.sin(end), end + Math.PI / 2, head)];
    }),
  },
  fishbone: {
    label: '魚骨圖', kind: 'box', flips: 'x', tap: [240, 130],
    draw: (w, h, head) => [...arrow(0, h / 2, w, h / 2, head), ...[0.3, 0.55, 0.8].map((x) => line(w * (x - 0.16), 0, w * x, h / 2, w * (x - 0.16), h))],
  },
  fourSquares: { label: '四象限表', kind: 'box', tap: [200, 200], draw: (w, h) => [rect(0, 0, w, h), line(w / 2, 0, w / 2, h), line(0, h / 2, w, h / 2)] },
  layers: { label: '層級金字塔', kind: 'box', tap: [200, 160], draw: (w, h) => [poly(w / 2, 0, w, h, 0, h), ...[1 / 3, 2 / 3].map((y) => line((w / 2) * (1 - y), h * y, (w / 2) * (1 + y), h * y))] },
  steps: { label: '階梯圖', kind: 'box', flips: 'x', tap: [200, 130], draw: (w, h) => [line(0, h, 0, h * 0.75, w / 4, h * 0.75, w / 4, h / 2, w / 2, h / 2, w / 2, h / 4, (w * 3) / 4, h / 4, (w * 3) / 4, 0, w, 0, w, h, 0, h)] },
  storyArc: { label: '情節曲線', kind: 'box', tap: [220, 120], draw: (w, h) => [curve([0, h, w * 0.2, h * 0.98, w * 0.34, h * 0.72, w * 0.54, h * 0.1, w * 0.6, 0, w * 0.66, h * 0.12, w * 0.78, h * 0.62, w * 0.88, h * 0.74, w, h * 0.76]), ...[[0.14, 1], [0.6, 0.02], [0.9, 0.75]].map(([x, y]) => dot(w * x, h * y, 3))] },

  barChart: { label: '長條圖', kind: 'box', tap: [200, 150], draw: (w, h, head) => [...quadrant(w, h, head), ...[0.45, 0.7, 0.3, 0.84].map((v, i) => rect(w * (0.08 + i * 0.22), h * (1 - v), w * 0.14, h * v))] },
  lineChart: { label: '折線圖', kind: 'box', tap: [200, 150], draw: (w, h, head) => { const pts = [[0.1, 0.7], [0.3, 0.45], [0.48, 0.58], [0.68, 0.24], [0.88, 0.34]].map(([x, y]) => [w * x, h * y]); return [...quadrant(w, h, head), line(...pts.flat()), ...pts.map(([x, y]) => dot(x, y, 3))]; } },
  pieChart: { label: '圓餅圖', kind: 'box', ratio: 1, draw: (w, h) => [ellipse(w / 2, h / 2, w / 2), ...[-90, 50, 150].map((a) => line(w / 2, h / 2, w / 2 + (w / 2) * Math.cos((a * Math.PI) / 180), h / 2 + (h / 2) * Math.sin((a * Math.PI) / 180)))] },
  scatter: { label: '散布圖', kind: 'box', tap: [200, 150], draw: (w, h, head) => [...quadrant(w, h, head), ...[[0.12, 0.8], [0.22, 0.86], [0.28, 0.64], [0.4, 0.7], [0.46, 0.5], [0.58, 0.54], [0.64, 0.34], [0.76, 0.4], [0.84, 0.2]].map(([x, y]) => dot(w * x, h * y, 2.5)), dashed(line(w * 0.06, h * 0.9, w * 0.9, h * 0.18))] },

  curvedArrow: { label: '彎箭頭', kind: 'line', draw: (length, head) => [curve(plot(24, (t) => [length * t, -length * 0.9 * t * (1 - t)])), arrowhead(length, 0, Math.atan(0.9), head)] },
  elbowArrow: { label: '折線箭頭', kind: 'box', flips: 'xy', tap: [140, 90], draw: (w, h, head) => [line(0, 0, w, 0), ...arrow(w, 0, w, h, head)] },
  blockArrow: { label: '粗箭頭', kind: 'box', flips: 'x', tap: [160, 80], draw: (w, h) => { const d = Math.min(h * 0.7, w * 0.5); return [poly(0, h * 0.27, w - d, h * 0.27, w - d, 0, w, h / 2, w - d, h, w - d, h * 0.73, 0, h * 0.73)]; } },
  roundedBox: { label: '圓角方框', kind: 'box', draw: (w, h) => [rounded(0, 0, w, h, Math.min(w, h) * 0.2)] },
  speech: {
    label: '對話框', kind: 'box', flips: 'x',
    draw: (w, h) => {
      const body = h * 0.78;
      const r = Math.min(w, body) * 0.2;
      return [poly(
        ...arcPoints(w - r, r, r, r, -90, 0), ...arcPoints(w - r, body - r, r, r, 0, 90),
        w * 0.42, body, w * 0.2, h, w * 0.25, body,
        ...arcPoints(r, body - r, r, r, 90, 180), ...arcPoints(r, r, r, r, 180, 270),
      )];
    },
  },
  cloud: art('雲朵框', 200, 120, () => [poly(...[[48, 80, 40, 40, 90, 258], [78, 42, 40, 40, 205, 318], [130, 44, 36, 34, 235, 365], [162, 82, 38, 38, 290, 450]].flatMap(([x, y, rx, ry, a, b]) => arcPoints(x, y, rx, ry, a, b)))]),
  sticky: { label: '便利貼', kind: 'box', ratio: 1, draw: (w, h) => [poly(0, 0, w, 0, w, h * 0.78, w * 0.78, h, 0, h), line(w, h * 0.78, w * 0.78, h * 0.78, w * 0.78, h)] },
  ribbon: { label: '標題緞帶', kind: 'box', tap: [240, 60], draw: (w, h) => { const d = Math.min(w * 0.12, h * 0.8); return [rect(d, 0, w - 2 * d, h * 0.8), ...both(w / 2, line(d, h * 0.2, 0, h * 0.2, d * 0.4, h * 0.6, 0, h, d * 1.5, h, d * 1.5, h * 0.8))]; } },
  check: { label: '打勾', kind: 'box', ratio: 1.25, tap: [50, 40], draw: (w, h) => [line(0, h * 0.55, w * 0.36, h, w, 0)] },
  cross: { label: '打叉', kind: 'box', ratio: 1, tap: [40, 40], draw: (w, h) => [line(0, 0, w, h), line(w, 0, 0, h)] },
  checkbox: { label: '核取方塊', kind: 'box', ratio: 1, tap: [30, 30], draw: (w, h) => [rect(0, 0, w, h)] },
  star: { label: '星形', kind: 'box', ratio: regularRatio(10, 0.382), tap: [80, 76], draw: (w, h) => [regular(w, h, 10, 0.382)] },
  heartShape: { label: '愛心', kind: 'box', ratio: 1.1, tap: [66, 60], draw: (w, h) => [...both(w / 2, curve([w / 2, h * 0.24, w * 0.4, h * 0.04, w * 0.2, 0, w * 0.02, h * 0.12, 0, h * 0.38, w * 0.14, h * 0.62, w / 2, h]))] },
  warning: { label: '注意', kind: 'box', ratio: 1.12, tap: [67, 60], draw: (w, h) => [poly(w / 2, 0, w, h, 0, h), line(w / 2, h * 0.36, w / 2, h * 0.68), dot(w / 2, h * 0.83, w * 0.012)] },
  idea: art('靈感', 70, 104, () => [line(24, 78, 24, 68, ...arcPoints(35, 35, 35, 35, 120, 420), 46, 68, 46, 78), rect(22, 78, 26, 8), rect(24, 86, 22, 7), line(29, 93, 31, 104, 39, 104, 41, 93), line(28, 68, 26, 44, 35, 52, 44, 44, 42, 68)], { tap: [54, 80] }),

  fourLines: { label: '英文四線格', kind: 'box', tap: [320, 54], draw: (w, h) => [line(0, 0, w, 0), dashed(line(0, h / 3, w, h / 3)), line(0, (h * 2) / 3, w, (h * 2) / 3), line(0, h, w, h)] },
  fieldGrid: { label: '田字格', kind: 'box', ratio: 1, tap: [100, 100], draw: (w, h) => [rect(0, 0, w, h), dashed(line(w / 2, 0, w / 2, h)), dashed(line(0, h / 2, w, h / 2))] },
  riceGrid: { label: '米字格', kind: 'box', ratio: 1, tap: [100, 100], draw: (w, h) => [rect(0, 0, w, h), dashed(line(w / 2, 0, w / 2, h)), dashed(line(0, h / 2, w, h / 2)), dashed(line(0, 0, w, h)), dashed(line(w, 0, 0, h))] },

  staff: { label: '五線譜', kind: 'box', tap: [320, 48], draw: (w, h) => [0, 1, 2, 3, 4].map((i) => line(0, (h * i) / 4, w, (h * i) / 4)) },
  quarterNote: art('四分音符', 30, 90, () => [loop(28, 72, 27, 82, 16, 90, 4, 89, 0, 80, 4, 71, 16, 66), line(28, 76, 28, 0)], { tap: [20, 60] }),
  eighthNotes: art('八分音符', 76, 92, () => [...[0, 46].flatMap((x) => [loop(x + 28, 74, x + 27, 84, x + 16, 92, x + 4, 91, x, 82, x + 4, 73, x + 16, 68), line(x + 28, 78, x + 28, 4)]), line(28, 4, 74, 4), line(28, 12, 74, 12)], { tap: [50, 60] }),
  trebleClef: art('高音譜號', 60, 160, () => [curve([30, 92, 22, 84, 26, 72, 40, 72, 52, 84, 48, 104, 30, 112, 8, 104, 2, 84, 12, 62, 36, 42, 46, 20, 38, 0, 28, 14, 27, 44, 36, 100, 40, 136, 32, 154, 16, 156, 12, 144])], { tap: [45, 120] }),
  basketball: art('籃球半場', 150, 140, () => [rect(0, 0, 150, 140), rect(50.5, 0, 49, 58), arc(75, 58, 18, 18, 0, 180), dashed(arc(75, 58, 18, 18, 180, 360)), line(9, 0, 9, 29.9, ...arcPoints(75, 15.7, 67.5, 67.5, 167.9, 12.1), 141, 0), dot(75, 15.7, 2.5), line(66, 12, 84, 12), arc(75, 140, 18, 18, 180, 360)], { tap: [240, 224] }),
  volleyball: art('排球場', 180, 90, () => [rect(0, 0, 180, 90), line(90, 0, 90, 90), line(60, 0, 60, 90), line(120, 0, 120, 90)], { tap: [260, 130] }),
  badminton: art('羽球場', 134, 61, () => [rect(0, 0, 134, 61), line(0, 4.6, 134, 4.6), line(0, 56.4, 134, 56.4), line(67, 0, 67, 61), ...both(67, line(47.2, 4.6, 47.2, 56.4), line(7.6, 0, 7.6, 61), line(0, 30.5, 47.2, 30.5))], { tap: [260, 118] }),
  track: { label: '田徑場', kind: 'box', ratio: 1.9, tap: [260, 137], draw: (w, h) => [0, 0.07, 0.14, 0.21].map((d) => { const r = h / 2 - d * h; return poly(...arcPoints(w - h / 2, h / 2, r, r, -90, 90), ...arcPoints(h / 2, h / 2, r, r, 90, 270)); }) },
} satisfies Figures;
