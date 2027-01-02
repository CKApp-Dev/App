// 圖形 for 化學: molecules, atoms, cells and curves.
import { arrow, arrowhead, arc, art, curve, dashed, dot, ellipse, graph, letter, line, loop, poly, quadrant, regular, regularRatio, shift, times, type Figures, type Outline } from '../figure-lines';

const beakerWith = (x: number): Outline[] => shift([line(0, 0, 0, 90, 80, 90, 80, 0), line(0, 30, 80, 30)], x, 60);

/** A level stretch, over a hill, to another, as heights from the top of the box. */
function hill(w: number, from: number, top: number, to: number): number[] {
  const ease = (a: number, b: number, t: number) => a + ((b - a) * (1 - Math.cos(Math.PI * t))) / 2;
  return times(41, (i) => {
    const t = i / 40;
    return [w * t, t < 0.15 ? from : t < 0.45 ? ease(from, top, (t - 0.15) / 0.3) : t < 0.8 ? ease(top, to, (t - 0.45) / 0.35) : to];
  }).flat();
}

/** Bonds to one side of a line `length` long: 1, 2 or 3 of them. */
const bond = (label: string, offsets: readonly number[]) => ({ label, kind: 'line' as const, draw: (length: number) => offsets.map((y) => line(0, y, length, y)) });

export const CHEMISTRY = {
  benzene: { label: '苯環', kind: 'box', ratio: regularRatio(6), tap: [120, 139], draw: (w, h) => [regular(w, h, 6), ellipse(w / 2, h / 2, w * 0.31)] },
  kekule: {
    label: '苯環雙鍵', kind: 'box', ratio: regularRatio(6), tap: [120, 139],
    draw: (w, h) => {
      const { pts } = regular(w, h, 6);
      const inner = (i: number) => [w / 2 + (pts[2 * (i % 6)] - w / 2) * 0.78, h / 2 + (pts[2 * (i % 6) + 1] - h / 2) * 0.78];
      return [regular(w, h, 6), ...[0, 2, 4].map((i) => line(...inner(i), ...inner(i + 1)))];
    },
  },
  naphthalene: art('萘', 173.2, 100, () => [...shift([regular(86.6, 100, 6), ellipse(43.3, 50, 27)], 0, 0), ...shift([regular(86.6, 100, 6), ellipse(43.3, 50, 27)], 86.6, 0)], { tap: [190, 110] }),
  cyclohexaneChair: art('環己烷椅型', 140, 40, () => [poly(0, 0, 30, 38, 90, 22, 140, 40, 110, 2, 50, 18)], { tap: [180, 51] }),
  carbonChain: { label: '碳鏈', kind: 'line', draw: (length) => { const a = Math.min(length * 0.07, 16); return [line(...times(7, (i) => [(length * i) / 6, i % 2 ? -a : a]).flat())]; } },
  doubleBond: bond('雙鍵', [-4, 4]),
  tripleBond: bond('參鍵', [-7, 0, 7]),
  water: art('水分子', 130, 92, () => [ellipse(65, 34, 34), ellipse(20, 72, 20), ellipse(110, 72, 20)], { tap: [130, 92] }),
  carbonDioxide: art('直線形分子', 180, 50, () => [ellipse(25, 25, 25), ellipse(90, 25, 22), ellipse(155, 25, 25), line(50, 20, 68, 20), line(50, 30, 68, 30), line(112, 20, 130, 20), line(112, 30, 130, 30)]),
  trigonalPlanar: art('平面三角形', 130, 116, () => [ellipse(65, 72, 14), ellipse(65, 14, 14), ellipse(14, 102, 14), ellipse(116, 102, 14), line(65, 28, 65, 58), line(53, 79, 26, 95), line(77, 79, 104, 95)], { tap: [150, 134] }),
  tetrahedral: art('四面體分子', 130, 120, () => [line(62, 54, 62, 0), line(62, 54, 6, 84), poly(62, 54, 92, 120, 78, 120), ...times(6, (i) => { const t = (i + 1) / 6; return line(62 + 62 * t, 54 + 22 * t, 62 + 56 * t, 54 + 34 * t); })]),
  pyramidalMolecule: art('三角錐分子', 130, 110, () => [ellipse(65, 30, 26), ellipse(18, 84, 18), ellipse(112, 84, 18), ellipse(65, 92, 18), line(46, 48, 30, 70), line(84, 48, 100, 70), line(65, 56, 65, 74)], { tap: [140, 118] }),

  electronShells: { label: '電子殼層', kind: 'box', ratio: 1, draw: (w, h) => [0.08, 0.22, 0.36, 0.5].map((r) => ellipse(w / 2, h / 2, w * r)) },
  atom: { label: '原子模型', kind: 'box', ratio: 1, draw: (w, h) => [dot(w / 2, h / 2, w * 0.05), ...[0, 60, 120].map((turn) => { const a = (turn * Math.PI) / 180; return loop(...times(36, (i) => { const t = (i * Math.PI) / 18; const [x, y] = [w * 0.5 * Math.cos(t), w * 0.17 * Math.sin(t)]; return [w / 2 + x * Math.cos(a) - y * Math.sin(a), h / 2 + x * Math.sin(a) + y * Math.cos(a)]; }).flat()); })] },
  pOrbital: art('p 軌域', 100, 170, () => [...arrow(50, 170, 50, 0, 8), line(4, 85, 96, 85), loop(50, 85, 30, 66, 24, 40, 36, 20, 64, 20, 76, 40, 70, 66), loop(50, 85, 30, 104, 24, 130, 36, 150, 64, 150, 76, 130, 70, 104)]),
  crystal: art('晶格', 150, 150, () => {
    const at = (x: number, y: number, z: number): [number, number] => [8 + x * 46 + z * 21, 142 - y * 46 - z * 21];
    const edges = [0, 1, 2].flatMap((a) => [0, 1, 2].flatMap((b) => [
      ...(b === 0 || a === 2 ? [line(...at(0, a, b), ...at(2, a, b))] : []), ...(b === 0 || a === 2 ? [line(...at(a, 0, b), ...at(a, 2, b))] : []), ...(a === 2 || b === 2 ? [line(...at(a, b, 0), ...at(a, b, 2))] : []),
    ]));
    const atoms = [0, 1, 2].flatMap((x) => [0, 1, 2].flatMap((y) => [0, 1, 2].flatMap((z) => (z === 0 || x === 2 || y === 2 ? [dot(...at(x, y, z), (x + y + z) % 2 ? 4 : 7)] : []))));
    return [...edges, ...atoms];
  }),

  galvanicCell: art('電化電池', 220, 160, () => [
    ...beakerWith(0), ...beakerWith(140), poly(22, 40, 36, 40, 36, 130, 22, 130), poly(184, 40, 198, 40, 198, 130, 184, 130),
    line(56, 120, 56, 46, 64, 38, 156, 38, 164, 46, 164, 120, 152, 120, 152, 54, 148, 50, 72, 50, 68, 54, 68, 120, 56, 120), line(29, 40, 29, 12, 98, 12), line(122, 12, 191, 12, 191, 40), ellipse(110, 12, 12), ...letter('V', 110, 12, 13),
  ], { tap: [260, 189] }),
  electrolysis: art('電解裝置', 150, 170, () => [
    line(10, 60, 10, 170, 140, 170, 140, 60), line(10, 84, 140, 84), poly(40, 50, 50, 50, 50, 150, 40, 150), poly(100, 50, 110, 50, 110, 150, 100, 150),
    line(45, 50, 45, 16, 70, 16), line(80, 16, 105, 16, 105, 50), line(70, 2, 70, 30), line(80, 9, 80, 23), ...letter('+', 60, 6, 10), ...letter('-', 91, 6, 10),
  ]),

  energyDiagram: { label: '放熱反應圖', kind: 'box', tap: [220, 160], draw: (w, h, head) => [...quadrant(w, h, head), curve(hill(w * 0.94, h * 0.6, h * 0.18, h * 0.82))] },
  endothermic: { label: '吸熱反應圖', kind: 'box', tap: [220, 160], draw: (w, h, head) => [...quadrant(w, h, head), curve(hill(w * 0.94, h * 0.82, h * 0.16, h * 0.5))] },
  titrationCurve: graph('滴定曲線', { x: [0, 10.6], y: [0, 15], path: (t) => [10 * t, 7 + 5.5 * Math.tanh((t - 0.5) * 16) + (t - 0.5) * 1.8] }, [200, 160]),
  heatingCurve: { label: '加熱曲線', kind: 'box', tap: [220, 160], draw: (w, h, head) => [...quadrant(w, h, head), line(0, h * 0.94, w * 0.16, h * 0.72, w * 0.36, h * 0.72, w * 0.56, h * 0.34, w * 0.82, h * 0.34, w * 0.95, h * 0.12)] },
  phaseDiagram: { label: '三相圖', kind: 'box', tap: [200, 170], draw: (w, h, head) => [...quadrant(w, h, head), curve([w * 0.04, h * 0.96, w * 0.2, h * 0.88, w * 0.34, h * 0.68]), line(w * 0.34, h * 0.68, w * 0.44, h * 0.08), curve([w * 0.34, h * 0.68, w * 0.58, h * 0.54, w * 0.74, h * 0.34, w * 0.82, h * 0.16]), dot(w * 0.34, h * 0.68, 2.5), dot(w * 0.82, h * 0.16, 2.5)] },
  equilibrium: { label: '平衡濃度圖', kind: 'box', tap: [200, 150], draw: (w, h, head) => { const fall = (from: number, to: number) => curve(times(31, (i) => [(w * 0.92 * i) / 30, h * (to + (from - to) * Math.exp(-i / 5))]).flat()); return [...quadrant(w, h, head), fall(0.15, 0.55), fall(1, 0.34), dashed(line(w * 0.6, h * 0.1, w * 0.6, h))]; } },
  reversible: { label: '可逆反應', kind: 'line', draw: (length, head) => { const a = head * 0.45; const top = arrowhead(length, -3, 0, head).pts; const low = arrowhead(0, 3, Math.PI, head).pts; return [line(0, -3, length, -3, top[0], Math.min(top[1], -3 - a)), line(length, 3, 0, 3, low[0], Math.max(low[1], 3 + a))]; } },
  curvedBond: { label: '電子轉移', kind: 'line', draw: (length, head) => { const r = length / 2; return [arc(r, 0, r, r * 0.6, 180, 360), arrowhead(length, 0, Math.PI / 2, head)]; } },
} satisfies Figures;
