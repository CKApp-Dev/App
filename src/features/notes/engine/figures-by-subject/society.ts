// 圖形 for 歷史 and 公民.
import { arrow, art, curve, dashed, dot, ellipse, line, plot, quadrant, rect, type Figures } from '../figure-lines';

export const SOCIETY = {
  timeline: {
    label: '時間軸', kind: 'line',
    draw: (length, head) => [...arrow(0, 0, length, 0, head), ...[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => line(length * t, -8, length * t, 8))],
  },
  period: { label: '時代區間', kind: 'line', draw: (length, head) => [...arrow(0, 0, length, 0, head), ...[0.08, 0.36, 0.62, 0.88].map((t) => line(length * t, -14, length * t, 14)), ...[[0.08, 0.36], [0.36, 0.62], [0.62, 0.88]].map(([a, b], i) => line(length * a, i % 2 ? 14 : -14, length * b, i % 2 ? 14 : -14))] },
  causes: art('因果關係', 220, 130, () => [...[0, 50, 100].flatMap((y) => [rect(0, y, 60, 30), ...arrow(64, y + 15, 142, 65 + (y - 50) * 0.16, 8)]), rect(146, 45, 74, 40)], { flips: 'x', tap: [240, 142] }),
  supplyDemand: {
    label: '供需曲線', kind: 'box', tap: [200, 170],
    draw: (w, h, head) => [
      ...quadrant(w, h, head),
      line(w * 0.15, h * 0.15, w * 0.85, h * 0.85),
      line(w * 0.15, h * 0.85, w * 0.85, h * 0.15),
      dashed(line(0, h / 2, w / 2, h / 2, w / 2, h)),
    ],
  },
  demandShift: { label: '需求變動', kind: 'box', tap: [200, 170], draw: (w, h, head) => [...quadrant(w, h, head), line(w * 0.1, h * 0.84, w * 0.8, h * 0.16), line(w * 0.1, h * 0.28, w * 0.64, h * 0.9), dashed(line(w * 0.34, h * 0.12, w * 0.9, h * 0.78)), ...arrow(w * 0.36, h * 0.5, w * 0.56, h * 0.36, head * 0.8)] },
  possibilities: { label: '生產可能線', kind: 'box', tap: [180, 170], draw: (w, h, head) => [...quadrant(w, h, head), curve(plot(30, (t) => [w * 0.84 * Math.sin((t * Math.PI) / 2), h * (1 - 0.84 * Math.cos((t * Math.PI) / 2))])), dot(w * 0.594, h * 0.406, 2.5), dot(w * 0.34, h * 0.66, 2.5)] },
  lorenz: { label: '羅倫茲曲線', kind: 'box', ratio: 1, draw: (w, h) => [rect(0, 0, w, h), dashed(line(0, h, w, 0)), curve(plot(30, (t) => [w * t, h * (1 - t ** 2.6)]))] },
  businessCycle: { label: '景氣循環', kind: 'box', tap: [220, 140], draw: (w, h, head) => [...quadrant(w, h, head), curve(plot(60, (t) => [w * 0.94 * t, h * (0.72 - 0.42 * t - 0.16 * Math.sin(4 * Math.PI * t))])), dashed(line(0, h * 0.72, w * 0.94, h * 0.3))] },
  powers: art('權力分立', 180, 160, () => [ellipse(90, 28, 28), ellipse(28, 130, 28), ellipse(152, 130, 28), ...arrow(62, 50, 36, 96, 8), ...arrow(50, 104, 76, 58, 8), ...arrow(118, 50, 144, 96, 8), ...arrow(130, 104, 104, 58, 8), ...arrow(62, 124, 118, 124, 8), ...arrow(118, 138, 62, 138, 8)]),
  circularFlow: art('經濟循環', 220, 130, () => [rect(0, 40, 56, 50), rect(164, 40, 56, 50), line(28, 34, 28, 6, 192, 6), ...arrow(192, 6, 192, 34, 8), line(192, 96, 192, 124, 28, 124), ...arrow(28, 124, 28, 96, 8), line(176, 34, 176, 22, 44, 22), ...arrow(44, 22, 44, 34, 8), line(44, 96, 44, 108, 176, 108), ...arrow(176, 108, 176, 96, 8)], { tap: [240, 142] }),
} satisfies Figures;
