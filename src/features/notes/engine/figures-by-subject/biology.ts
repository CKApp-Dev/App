// 圖形 for 生物: cells, genes, bodies and populations.
import { arrow, art, curve, dashed, ellipse, graph, line, plot, poly, quadrant, rect, type Figures } from '../figure-lines';

export const BIOLOGY = {
  punnett: {
    label: '棋盤方格', kind: 'box', ratio: 1,
    draw: (w, h) => [rect(w * 0.24, h * 0.24, w * 0.76, h * 0.76), line(w * 0.62, 0, w * 0.62, h), line(0, h * 0.62, w, h * 0.62), line(0, 0, w * 0.24, h * 0.24)],
  },
  pedigree: {
    label: '族譜', kind: 'box', ratio: 1.15,
    draw: (w, h) => {
      const s = w * 0.2;
      const [a, b, mid] = [w * 0.24, w * 0.76, h * 0.5];
      const row = (y: number) => [rect(a - s / 2, y, s, s), ellipse(b, y + s / 2, s / 2)];
      return [...row(0), ...row(h - s), line(a + s / 2, s / 2, b - s / 2, s / 2), line(w / 2, s / 2, w / 2, mid), line(a, h - s, a, mid, b, mid, b, h - s)];
    },
  },
  growthS: { label: 'S 型成長', kind: 'box', tap: [200, 150], draw: (w, h, head) => [...quadrant(w, h, head), curve(plot(40, (t) => [w * 0.94 * t, h * (0.95 - 0.78 / (1 + Math.exp(-12 * (t - 0.45))))])), dashed(line(0, h * 0.16, w * 0.94, h * 0.16))] },
  growthJ: graph('J 型成長', { x: [0, 5.2], y: [0, 10], f: (x) => 0.25 * Math.exp(0.9 * x), on: [0, 4.05] }, [200, 150]),
  enzymeCurve: { label: '酵素活性圖', kind: 'box', tap: [200, 150], draw: (w, h, head) => [...quadrant(w, h, head), curve(plot(40, (t) => [w * 0.92 * t, h * (1 - 0.84 * Math.exp(-((t - 0.55) ** 2) / (t < 0.55 ? 0.07 : 0.022)))]))] },
  energyPyramid: { label: '能量金字塔', kind: 'box', tap: [200, 160], draw: (w, h) => [poly(w / 2, 0, w, h, 0, h), ...[0.34, 0.57, 0.79].map((y) => line((w / 2) * (1 - y), h * y, (w / 2) * (1 + y), h * y))] },
  foodWeb: art('食物網', 180, 150, () => [...[[90, 14], [40, 64], [140, 64], [14, 130], [90, 130], [166, 130]].map(([x, y]) => ellipse(x, y, 14)), ...[[19, 117, 34, 78], [80, 120, 50, 75], [100, 120, 130, 75], [161, 117, 146, 78], [50, 53, 80, 25], [130, 53, 100, 25]].flatMap(([a, b, c, d]) => arrow(a, b, c, d, 8))]),
  phylogeny: { label: '演化樹', kind: 'box', flips: 'x', tap: [190, 150], draw: (w, h) => [line(0, h * 0.72, w * 0.16, h * 0.72), line(w, h, w * 0.16, h, w * 0.16, h * 0.44, w * 0.42, h * 0.44), line(w, h * 0.67, w * 0.42, h * 0.67, w * 0.42, h * 0.2, w * 0.7, h * 0.2), line(w, 0, w * 0.7, 0, w * 0.7, h * 0.34, w, h * 0.34)] },
} satisfies Figures;
