// 圖形 for 選修化學: orbitals, bonding, solids, reactions, cells and organic molecules.
import {
  along, arc, arrow, art, bell, chart, curve, dashed, dot, dots, ellipse, fine, hatch, letter, line, loop, molecule, plot, poly, rect, regular, rounded, shade, shift, text, through, times, trace,
  type Figure, type Figures, type Outline,
} from '../figure-lines';

const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** One lobe of an orbital from (x, y), towards `angle` (clockwise from the right). */
const lobe = (x: number, y: number, angle: number, length: number, half = 32): Outline =>
  loop(...plot(27, (t) => { const a = radians((t * 2 - 1) * half); const r = length * Math.cos((t * 2 - 1) * (Math.PI / 2)) ** 0.62; return [x + r * Math.cos(radians(angle) + a), y + r * Math.sin(radians(angle) + a)]; }));
type Axis = 'x' | 'y' | 'z';
/** Two named axes through (75, 75). */
const axes = (across: Axis, up: Axis) => [...fine(...arrow(4, 75, 146, 75, 8), ...arrow(75, 146, 75, 4, 8)), ...letter(across, 142, 88, 15), ...letter(up, 88, 8, 15)];
const signs = (at: readonly (readonly [number, number, '+' | '-'])[]) => fine(...at.flatMap(([x, y, name]) => letter(name, x, y, 12)));
/** Four lobes between the axes, as in dxy. */
const between = (label: string, across: Axis, up: Axis): Figure => art(label, 150, 150, () => [...axes(across, up), ...[45, 135, 225, 315].map((a) => lobe(75, 75, a, 66)), ...signs([[108, 42, '+'], [42, 108, '+'], [42, 42, '-'], [108, 108, '-']])], { tap: [160, 160] });
/** Two lobes along one axis. */
const pOrbital = (label: string, axis: Axis): Figure => art(label, 150, 150, () => {
  // z stands, y lies, and x comes out of the page.
  const angle = { z: -90, y: 0, x: 145 }[axis];
  const end = (a: number, r: number) => [75 + r * Math.cos(radians(a)), 75 + r * Math.sin(radians(a))] as const;
  return [...[['z', -90], ['y', 0], ['x', 145]].flatMap(([name, a]) => [...fine(...arrow(...end(Number(a) + 180, 52), ...end(Number(a), 68), 8)), ...letter(name as Axis, ...end(Number(a) + 11, 70), 14)]), lobe(75, 75, angle, 58, 40), lobe(75, 75, angle + 180, 58, 40)];
}, { tap: [160, 160] });
/** Hybrid orbitals: big lobes this way, each with a small one behind it. */
const hybrid = (label: string, angles: readonly number[]): Figure => art(label, 150, 150, () => [dot(75, 75, 2.5), ...angles.flatMap((a) => [lobe(75, 75, a, 68, 30), ...fine(lobe(75, 75, a + 180, 20, 34))])], { tap: [160, 160] });
/** Boxes for the electrons of a shell, this many in each. */
const boxes = (x: number, y: number, electrons: readonly number[], size = 20) => electrons.flatMap((count, i) => {
  const left = x + i * size;
  return [rect(left, y, size, size), ...(count > 0 ? arrow(left + size * 0.33, y + size * 0.85, left + size * 0.33, y + size * 0.15, size * 0.28) : []), ...(count > 1 ? arrow(left + size * 0.67, y + size * 0.15, left + size * 0.67, y + size * 0.85, size * 0.28) : [])];
});
/** A cube seen from the front and a little above, its far edges dashed: where a place in it is, 0 to 1. */
const corner = (x: number, y: number, z: number): [number, number] => [8 + 92 * x + 40 * z, 142 - 92 * y - 34 * z];
const cubeEdges = () => [line(...corner(0, 0, 0), ...corner(1, 0, 0), ...corner(1, 1, 0), ...corner(0, 1, 0), ...corner(0, 0, 0)), line(...corner(0, 1, 0), ...corner(0, 1, 1), ...corner(1, 1, 1), ...corner(1, 0, 1), ...corner(1, 0, 0)), line(...corner(1, 1, 0), ...corner(1, 1, 1)), ...fine(dashed(line(...corner(0, 0, 0), ...corner(0, 0, 1), ...corner(1, 0, 1))), dashed(line(...corner(0, 0, 1), ...corner(0, 1, 1))))];
const corners = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => [x, y, z] as const)));
const unitCell = (label: string, more: readonly (readonly [number, number, number])[], r = 7): Figure => art(label, 150, 150, () => [...cubeEdges(), ...corners.map((at) => dot(...corner(...at), r)), ...more.flatMap((at) => [dot(...corner(...at), r), ...fine(dot(...corner(...at), r * 0.55))])], { tap: [160, 160] });
/** A beaker of something, and what stands in it. */
const bath = (x: number, y: number, w: number, h: number, depth = 0.3) => [line(x, y, x, y + h, x + w, y + h, x + w, y), ...fine(line(x, y + h * depth, x + w, y + h * depth))];
/** A benzene ring round (x, y), a corner at the top. */
const phenyl = (x: number, y: number, r = 30) => [...shift([regular(r * 1.732, r * 2, 6)], x - r * 0.866, y - r), ellipse(x, y, r * 0.6)];
const corner6 = (x: number, y: number, r: number, i: number): [number, number] => [x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3)];
/** A benzene ring with groups on its corners, counted from the top. */
const arene = (label: string, groups: readonly (readonly [number, string])[], w = 130, h = 150): Figure => art(label, w, h, () => [
  ...phenyl(w / 2, h / 2 + (groups.length === 1 ? 20 : 0)),
  ...groups.flatMap(([at, name]) => { const y = h / 2 + (groups.length === 1 ? 20 : 0); return molecule([[...corner6(w / 2, y, 30, at), ''], [...corner6(w / 2, y, 56, at), name]], [[0, 1]], 15); }),
], { tap: [w * 1.1, h * 1.1] });
/** A ring of single bonds. */
const ring = (label: string, count: number): Figure => art(label, 100, 100, () => [regular(100, 100, count)], { tap: [110, 110] });
/** Two curves with a name on neither: a cell's two electrodes and the wire over them. */
const wire = (x0: number, x1: number, y: number, top: number) => line(x0, y, x0, top, x1, top, x1, y);

export const CHEMISTRY_ADVANCED = {
  sOrbital: art('s 軌域', 150, 150, () => [...axes('y', 'z'), ellipse(75, 75, 46), ...fine(arc(75, 75, 46, 14, 0, 180)), dashed(arc(75, 75, 46, 14, 180, 360))], { tap: [160, 160] }),
  pxOrbital: pOrbital('px 軌域', 'x'),
  pyOrbital: pOrbital('py 軌域', 'y'),
  pzOrbital: pOrbital('pz 軌域', 'z'),
  dxyOrbital: between('dxy 軌域', 'x', 'y'),
  dyzOrbital: between('dyz 軌域', 'y', 'z'),
  dxzOrbital: between('dxz 軌域', 'x', 'z'),
  dx2y2Orbital: art('dx²-y²軌域', 150, 150, () => [...axes('x', 'y'), ...[0, 90, 180, 270].map((a) => lobe(75, 75, a, 54)), ...signs([[112, 54, '+'], [38, 54, '+'], [96, 36, '-'], [96, 114, '-']])], { tap: [160, 160] }),
  dz2Orbital: art('dz² 軌域', 150, 150, () => [...axes('x', 'z'), lobe(75, 75, -90, 56, 38), lobe(75, 75, 90, 56, 38), ellipse(75, 75, 38, 13), ...fine(ellipse(75, 74, 17, 4.5)), ...signs([[97, 38, '+'], [97, 112, '+'], [120, 62, '-']])], { tap: [160, 160] }),
  dOrbitals: art('五個 d 軌域', 210, 170, () => { const place = [[35, 32], [105, 32], [175, 32], [70, 116], [140, 116]]; return [...place.flatMap(([x, y]) => fine(line(x - 32, y, x + 32, y), line(x, y - 32, x, y + 32))), ...[0, 1, 2].flatMap((i) => [45, 135, 225, 315].map((a) => lobe(place[i][0], 32, a, 31))), ...[0, 90, 180, 270].map((a) => lobe(70, 116, a, 30)), lobe(140, 116, -90, 31, 36), lobe(140, 116, 90, 31, 36), ellipse(140, 116, 21, 7), ...text('dxy', 35, 74, 13), ...text('dyz', 105, 74, 13), ...text('dxz', 175, 74, 13), ...text('dx^2-y^2', 64, 160, 13), ...text('dz^2', 146, 160, 13)]; }, { tap: [250, 202] }),
  spHybrid: hybrid('sp 混成軌域', [0, 180]),
  sp2Hybrid: hybrid('sp² 混成軌域', [-90, 30, 150]),
  sp3Hybrid: hybrid('sp³ 混成軌域', [-90, 20, 110, 165]),
  sigmaBond: art('σ 鍵', 180, 80, () => [dot(62, 40, 3), dot(118, 40, 3), lobe(62, 40, 0, 52, 44), lobe(118, 40, 180, 52, 44), lobe(62, 40, 180, 34, 40), lobe(118, 40, 0, 34, 40), ...fine(dashed(line(4, 40, 176, 40)))]),
  piBond: art('π 鍵', 180, 150, () => [dot(55, 75, 3), dot(125, 75, 3), line(55, 75, 125, 75), ...[55, 125].flatMap((x) => [lobe(x, 75, -90, 58, 28), lobe(x, 75, 90, 58, 28)]), dashed(through(55, 16, 90, 6, 125, 16)), dashed(through(55, 134, 90, 144, 125, 134))]),
  electronBoxes: art('電子組態方格', 190, 120, () => [...boxes(30, 96, [2]), ...boxes(30, 52, [2]), ...boxes(84, 40, [1, 1, 1]), ...text('1s', 12, 107, 13), ...text('2s', 12, 63, 13), ...text('2p', 166, 51, 13), ...fine(...arrow(0, 120, 0, 0, 8))]),
  orbitalEnergies: art('軌域能階圖', 210, 170, () => [...arrow(8, 170, 8, 0, 9), ...([['1s', 160, 1], ['2s', 124, 1], ['2p', 106, 3], ['3s', 84, 1], ['3p', 68, 3], ['4s', 46, 1], ['3d', 32, 5], ['4p', 14, 3]] as const).flatMap(([name, y, count]) => [...times(count, (k) => line(30 + (count === 1 ? 20 : 66) + k * 18, y, 42 + (count === 1 ? 20 : 66) + k * 18, y)), ...text(name, count === 1 ? 34 : 104 + count * 18, y, 11)])]),
  molecularOrbitals: art('分子軌域能階', 200, 140, () => [line(0, 70, 46, 70), line(154, 70, 200, 70), line(77, 24, 123, 24), line(77, 116, 123, 116), ...fine(...[line(46, 70, 77, 24), line(46, 70, 77, 116), line(154, 70, 123, 24), line(154, 70, 123, 116)].map(dashed)), ...arrow(23, 82, 23, 56, 7), ...arrow(177, 82, 177, 56, 7), ...arrow(94, 128, 94, 102, 7), ...arrow(106, 102, 106, 128, 7), ...text('σ', 100, 137, 14)]),
  radialProbability: chart('徑向機率分布', () => [trace(0, 188, (x) => 150 - 110 * 7.389 * (x / 15) ** 2 * Math.exp((-2 * x) / 15), 60), trace(0, 188, (x) => { const r = x / 15; return 150 - 29.5 * r * r * (2 - r) ** 2 * Math.exp(-r); }, 80)]),
  electronCloud: art('電子雲', 130, 130, () => [dot(65, 65, 3), ...dots(1.3, ...times(110, (i) => { const r = 62 * ((i + 1) / 110) ** 0.95; const a = i * 2.39996; return [65 + r * Math.cos(a), 65 + r * Math.sin(a)]; }).flat())], { tap: [160, 160] }),

  bent: art('彎曲形分子', 150, 110, () => molecule([[75, 34, 15], [22, 92, 11], [128, 92, 11]], [[0, 1], [0, 2]]).concat(ellipse(58, 9, 8, 10), ellipse(92, 9, 8, 10), dots(1.5, 56, 9, 60, 9, 90, 9, 94, 9))),
  trigonalBipyramid: art('雙三角錐分子', 150, 160, () => molecule([[75, 80, 13], [75, 12, 9], [75, 148, 9], [14, 80, 9], [122, 44, 9], [128, 112, 9]], [[0, 1], [0, 2], [0, 3], [0, 4, 'h'], [0, 5, 'w']])),
  seesaw: art('蹺蹺板形分子', 150, 150, () => [...molecule([[66, 75, 13], [66, 10, 9], [66, 140, 9], [126, 42, 9], [130, 106, 9]], [[0, 1], [0, 2], [0, 3, 'h'], [0, 4, 'w']]), ellipse(30, 75, 18, 10), ...dots(1.5, 24, 75, 30, 75)]),
  tShape: art('T 字形分子', 150, 150, () => [...molecule([[60, 75, 13], [60, 10, 9], [60, 140, 9], [134, 75, 9]], [[0, 1], [0, 2], [0, 3]]), ellipse(26, 54, 9, 14), ellipse(26, 98, 9, 14), ...dots(1.5, 26, 51, 26, 57, 26, 95, 26, 101)]),
  octahedral: art('八面體分子', 150, 160, () => molecule([[75, 80, 13], [75, 10, 9], [75, 150, 9], [18, 104, 9], [124, 108, 9], [30, 50, 9], [134, 54, 9]], [[0, 1], [0, 2], [0, 3, 'w'], [0, 4, 'w'], [0, 5, 'h'], [0, 6, 'h']])),
  squarePyramid: art('四角錐形分子', 150, 140, () => [...molecule([[75, 74, 13], [75, 10, 9], [16, 96, 9], [126, 104, 9], [28, 50, 9], [136, 54, 9]], [[0, 1], [0, 2, 'w'], [0, 3, 'w'], [0, 4, 'h'], [0, 5, 'h']]), ellipse(75, 112, 10, 18), ...dots(1.5, 75, 114, 75, 120)]),
  squarePlanar: art('平面四邊形分子', 160, 110, () => [...molecule([[80, 55, 13], [20, 88, 9], [132, 94, 9], [28, 20, 9], [142, 24, 9]], [[0, 1, 'w'], [0, 2, 'w'], [0, 3, 'h'], [0, 4, 'h']]), ...fine(dashed(poly(20, 88, 132, 94, 142, 24, 28, 20)))]),
  hydrogenBond: art('氫鍵', 220, 100, () => molecule([[46, 46, 'O'], [12, 84, 'H'], [94, 46, 'H'], [152, 46, 'O'], [176, 88, 'H'], [202, 20, 'H']], [[0, 1], [0, 2], [2, 3, '.'], [3, 4], [3, 5]], 17)),
  metallicBond: art('電子海', 200, 130, () => [rect(0, 0, 200, 130), ...times(15, (i) => { const [x, y] = [24 + (i % 5) * 38, 24 + Math.floor(i / 5) * 41]; return [dot(x, y, 11), ...letter('+', x, y, 9)]; }).flat(), ...dots(2, 42, 12, 80, 46, 120, 20, 158, 48, 44, 62, 100, 84, 140, 82, 62, 106, 180, 86, 118, 118, 10, 86, 190, 8)]),
  vanDerWaals: chart('分子間位能圖', () => [trace(34.6, 188, (x) => { const r = 36 / x; return 86 + 200 * (r ** 6 - r ** 12); }, 90), dashed(line(0, 86, 190, 86))]),

  simpleCubic: unitCell('簡單立方', []),
  bodyCentred: unitCell('體心立方', [[0.5, 0.5, 0.5]]),
  faceCentred: unitCell('面心立方', [[0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5]], 6),
  sodiumChloride: art('氯化鈉晶體', 160, 160, () => {
    const at = (x: number, y: number, z: number): [number, number] => [10 + 50 * x + 20 * z, 150 - 50 * y - 18 * z];
    const all = [0, 1, 2].flatMap((z) => [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y, 2 - z] as const)));
    return [...fine(...[0, 1, 2].flatMap((a) => [0, 1, 2].flatMap((b) => [line(...at(0, a, b), ...at(2, a, b)), line(...at(a, 0, b), ...at(a, 2, b)), line(...at(a, b, 0), ...at(a, b, 2))]))), ...all.map(([x, y, z]) => dot(...at(x, y, z), (x + y + z) % 2 ? 4 : 8))];
  }, { tap: [200, 200] }),
  hexagonalPacked: art('六方最密堆積', 150, 160, () => {
    const hex = (y: number): [number, number][] => [[20, 0], [50, 18], [104, 18], [134, 0], [104, -18], [50, -18]].map(([x, dy]) => [x, y + dy]);
    return [...[24, 136].flatMap((y) => [poly(...hex(y).flat()), ...hex(y).map(([x, v]) => dot(x, v, 7)), dot(77, y, 7)]), ...[0, 1, 2, 3].map((i) => line(...hex(24)[i], ...hex(136)[i])), ...[[56, 74], [100, 74], [78, 90]].map(([x, y]) => dot(x, y, 7)), ...fine(poly(56, 74, 100, 74, 78, 90))];
  }),
  diamond: art('鑽石結構', 170, 170, () => molecule([[85, 62, 8], [85, 10, 8], [36, 88, 8], [134, 88, 8], [100, 104, 8], [36, 140, 8], [8, 62, 8], [134, 140, 8], [162, 62, 8], [85, 162, 8]], [[0, 1], [0, 2], [0, 3], [0, 4, 'w'], [2, 5], [2, 6], [3, 7], [3, 8], [5, 9], [7, 9], [4, 9]])),
  graphite: art('石墨結構', 200, 170, () => [0, 1, 2].flatMap((layer) => {
    const at = (x: number, y: number): [number, number] => [18 + x + y * 0.55 + (layer % 2) * 8, 52 * layer + 46 - y * 0.42];
    const hexes = [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1]];
    return hexes.map(([i, j]) => poly(...times(6, (k) => at(24 + 46 * i + 26.6 * Math.sin((k * Math.PI) / 3), 22 + 40 * j - 26.6 * Math.cos((k * Math.PI) / 3))).flat()));
  }).concat(fine(...[40, 92, 140].map((x) => dashed(line(x, 46, x, 150)))))),
  fullerene: art('碳六十', 140, 140, () => { const p = (r: number, n: number, turn: number) => times(n, (i): [number, number] => [70 + r * Math.sin(radians((360 / n) * i + turn)), 70 - r * Math.cos(radians((360 / n) * i + turn))]); const a = p(17, 5, 0); const b = p(36, 5, 0); const c = p(50, 10, 18); const d = p(62, 10, 18).map((v, i) => p(62, 5, i % 2 ? 0 : 0) && v); return [ellipse(70, 70, 69), poly(...a.flat()), ...a.map((v, i) => line(...v, ...b[i])), ...b.flatMap((v, i) => [line(...v, ...c[(2 * i + 9) % 10]), line(...v, ...c[(2 * i) % 10])]), ...times(5, (i) => line(...c[2 * i], ...c[2 * i + 1])), ...c.map((v, i) => line(...v, ...d[i]))]; }, { tap: [170, 170] }),

  catalystDiagram: chart('催化劑與活化能', () => { const hill = (top: number) => (x: number) => 84 + (x > 100 ? 30 : 0) * Math.min(1, (x - 100) / 50) - (84 - top) * bell(x, 96, 30); return [trace(8, 190, hill(10)), dashed(trace(8, 190, hill(44))), ...fine(line(8, 84, 60, 84))]; }),
  boltzmann: chart('波茲曼分布', () => [[24, 124], [38, 82]].map(([v, h]) => trace(0, 188, (x) => 150 - (h * 2.72 * x * Math.exp(-x / v)) / v, 60)).concat([dashed(line(122, 150, 122, 60))], shade(126, 186, 8, (x) => 150 - (82 * 2.72 * x * Math.exp(-x / 38)) / 38, () => 150))),
  zeroOrder: chart('零級反應圖', () => [line(0, 20, 160, 150)]),
  firstOrder: chart('一級反應圖', () => [trace(0, 188, (x) => 150 - 130 * 2 ** (-x / 46)), ...[1, 2, 3].map((n) => dashed(line(0, 150 - 130 / 2 ** n, 46 * n, 150 - 130 / 2 ** n, 46 * n, 150)))]),
  arrhenius: art('阿瑞尼斯圖', 200, 150, () => [...arrow(0, 150, 200, 150, 10), ...arrow(0, 150, 0, 0, 10), line(24, 24, 170, 122), ...dots(3, 42, 36, 74, 57.6, 106, 79, 138, 100.5), ...fine(dashed(line(74, 57.6, 138, 57.6, 138, 100.5)))]),
  effectiveCollision: art('有效碰撞位向', 200, 120, () => [...[[30, 20, 0], [30, 90, 1]].flatMap(([x, y, bad]) => [dot(x - 9, y, 11), dot(x + 9, y, 8), ...arrow(x + 24, y, x + 52, y, 8), ...(bad ? [dot(126, y, 11), dot(108, y, 8)] : [dot(112, y, 11), dot(130, y, 8)])]), line(166, 20, 174, 29, 190, 9), line(168, 82, 184, 98), line(184, 82, 168, 98)]),
  leChatelier: chart('平衡移動圖', () => [through(0, 110, 20, 86, 46, 72, 84, 70), line(84, 70, 84, 40), through(84, 40, 100, 52, 130, 58, 188, 59), through(0, 32, 20, 70, 46, 96, 84, 98), through(84, 98, 104, 110, 136, 116, 188, 117), dashed(line(84, 20, 84, 150))]),
  weakTitration: chart('弱酸滴定曲線', () => [through(0, 116, 10, 104, 28, 94, 60, 84, 88, 74, 98, 64, 102, 46, 104, 34, 112, 24, 136, 18, 186, 14), dashed(line(50, 87, 50, 150)), dashed(line(102, 46, 102, 150)), dot(50, 87, 3), dot(102, 46, 3)]),
  diproticTitration: chart('雙質子酸滴定', () => [through(0, 130, 24, 122, 48, 112, 58, 102, 62, 88, 66, 78, 82, 70, 106, 62, 118, 52, 122, 36, 126, 24, 146, 18, 188, 14), dashed(line(62, 88, 62, 150)), dashed(line(122, 36, 122, 150))]),
  phScale: art('pH 標尺', 230, 46, () => [rect(0, 0, 225, 22), ...times(14, (i) => line(15 * (i + 1), 0, 15 * (i + 1), 22)), ...[0, 7, 14].flatMap((i) => text(String(i), 7.5 + 15 * i, 37, 13)), ...hatch(105, 0, 15, 22, 6)]),
  solubilityCurve: chart('溶解度曲線', () => [through(0, 130, 50, 110, 100, 76, 140, 38, 164, 8), through(0, 96, 90, 88, 186, 76), through(0, 60, 80, 92, 186, 122)]),
  vapourPressure: chart('蒸氣壓曲線', () => [[30, 0], [64, 0], [100, 0]].map(([from]) => trace(0, Math.min(186, from + 92), (x) => 148 - 6 * Math.exp((x - from) / 30.5))).concat(dashed(line(0, 34, 190, 34)))),
  waterPhase: chart('水的三相圖', () => [through(0, 144, 40, 132, 70, 108), line(70, 108, 58, 8), through(70, 108, 110, 84, 146, 50, 168, 22), dot(70, 108, 3), dot(168, 22, 3), dashed(line(0, 64, 133, 64))]),
  raoult: art('拉午耳定律圖', 180, 150, () => [line(0, 0, 0, 150, 180, 150, 180, 0), line(0, 110, 180, 26), dashed(line(0, 110, 180, 150)), dashed(line(0, 150, 180, 26))]),
  osmosis: art('滲透壓', 190, 160, () => [line(20, 0, 20, 150, 170, 150, 170, 0), line(56, 0, 56, 92, 134, 92, 134, 0), dashed(line(95, 92, 95, 150)), line(20, 62, 56, 62), line(134, 26, 170, 26), ...dots(3, 112, 104, 130, 120, 150, 104, 156, 136, 118, 138, 152, 70, 146, 44), ...fine(...arrow(62, 108, 88, 108, 7), ...arrow(62, 130, 88, 130, 7)), ...fine(dashed(line(56, 62, 190, 62))), ...fine(...arrow(184, 44, 184, 27, 6), ...arrow(184, 44, 184, 61, 6))], { flips: 'x' }),
  tyndall: art('廷得耳效應', 220, 120, () => [rect(0, 46, 34, 26), ...[84, 160].flatMap((x) => bath(x, 14, 52, 96, 0.18)), line(34, 59, 84, 59), line(84, 56, 136, 52), line(84, 62, 136, 66), ...dots(1.5, 92, 59, 99, 56, 106, 61, 113, 57, 120, 62, 127, 56, 132, 61), line(136, 59, 160, 59), ...fine(dashed(line(160, 59, 212, 59)))], { flips: 'x' }),

  dryCell: art('乾電池構造', 110, 170, () => [rounded(10, 20, 90, 146, 6), rect(42, 6, 26, 14), rect(47, 20, 16, 120), rect(20, 34, 70, 122), ...hatch(47, 20, 16, 120, 9), ...fine(line(10, 34, 47, 34), line(63, 34, 100, 34)), rect(30, 166, 50, 4)], { tap: [129, 200] }),
  leadBattery: art('鉛蓄電池', 190, 150, () => [rounded(0, 30, 190, 118, 6), ...fine(line(6, 52, 184, 52)), ...[24, 60, 96, 132].map((x) => rect(x, 60, 8, 78)), ...[42, 78, 114, 150].map((x) => rect(x, 60, 8, 78)), line(28, 60, 28, 44, 136, 44, 136, 60), line(64, 44, 64, 60), line(100, 44, 100, 60), line(46, 60, 46, 38, 154, 38, 154, 60), line(82, 38, 82, 60), line(118, 38, 118, 60), rect(34, 16, 18, 22), rect(138, 16, 18, 22), ...letter('-', 43, 6, 13), ...letter('+', 147, 6, 13)]),
  fuelCell: art('氫氧燃料電池', 210, 160, () => [rect(30, 40, 150, 110), rect(70, 40, 12, 110), rect(128, 40, 12, 110), ...hatch(70, 40, 12, 110, 8), ...hatch(128, 40, 12, 110, 8), wire(76, 134, 40, 12), dot(105, 12, 11), ...fine(...arrow(88, 95, 122, 95, 8)), ...arrow(0, 60, 48, 60, 9), ...arrow(210, 60, 162, 60, 9), ...arrow(48, 134, 0, 134, 9), ...arrow(162, 134, 210, 134, 9), ...text('H_2', 12, 46, 13), ...text('O_2', 200, 46, 13)]),
  lithiumCell: art('鋰離子電池', 210, 150, () => [rect(20, 34, 170, 110), rect(20, 34, 42, 110), rect(148, 34, 42, 110), dashed(line(105, 34, 105, 144)), ...fine(...[52, 70, 88, 106, 124].flatMap((y) => [line(24, y, 58, y), line(152, y, 186, y)])), wire(41, 169, 34, 10), ...dots(4, 34, 61, 48, 79, 36, 97, 48, 115, 84, 62, 128, 98, 162, 79, 174, 115), ...arrow(72, 126, 138, 126, 8), ...arrow(82, 10, 122, 10, 8).slice(1)]),
  electroplating: art('電鍍裝置', 200, 160, () => [...bath(20, 60, 160, 96, 0.2), rect(46, 84, 20, 54), ellipse(144, 104, 15, 20), ...fine(ellipse(144, 104, 19, 24)), line(56, 84, 56, 14, 92, 14), line(104, 14, 144, 14, 144, 84), line(92, 2, 92, 26), line(104, 8, 104, 20), ...fine(...arrow(74, 112, 116, 112, 8))]),
  hofmann: art('霍夫曼電解器', 130, 180, () => [...[20, 92].flatMap((x) => [line(x, 8, x, 140), line(x + 18, 8, x + 18, 112), line(x + 4, 8, x + 14, 8), line(x + 5, 0, x + 13, 16), line(x + 13, 0, x + 5, 16)]), line(38, 112, 56, 112, 56, 50, 40, 36, 40, 14), line(92, 112, 74, 112, 74, 50, 90, 36, 90, 14), line(40, 14, 90, 14), line(20, 140, 110, 140), line(110, 112, 110, 140), ...[29, 101].flatMap((x) => [rect(x - 4, 104, 8, 28), line(x, 132, x, 168)]), ...fine(line(20, 40, 38, 40), line(92, 66, 110, 66)), ...letter('+', 101, 176, 10), ...letter('-', 29, 176, 10)], { tap: [144, 200] }),
  standardHydrogen: art('標準氫電極', 130, 170, () => [...bath(10, 70, 100, 96, 0.22), line(48, 0, 48, 130, 30, 148, 30, 156), line(76, 30, 76, 130, 94, 148, 94, 156), line(48, 0, 76, 0, 76, 14, 124, 14), line(76, 30, 124, 30), line(62, 0, 62, 120), rect(53, 120, 18, 24), ...fine(...dots(2.5, 58, 110, 67, 100, 57, 92, 68, 82)), ...arrow(128, 22, 92, 22, 7)], { tap: [153, 200] }),

  cyclopropane: ring('環丙烷', 3), cyclobutane: { label: '環丁烷', kind: 'box', ratio: 1, tap: [90, 90], draw: (w, h) => [rect(0, 0, w, h)] }, cyclopentane: ring('環戊烷', 5),
  cyclohexaneBoat: art('環己烷船型', 150, 60, () => [poly(0, 0, 36, 44, 104, 44, 150, 0, 114, 24, 46, 24)]),
  methane: art('甲烷', 130, 130, () => molecule([[65, 65, 'C'], [65, 12, 'H'], [65, 118, 'H'], [12, 65, 'H'], [118, 65, 'H']], [[0, 1], [0, 2], [0, 3], [0, 4]], 18)),
  methane3d: art('甲烷立體結構', 130, 130, () => molecule([[65, 58, 'C'], [65, 10, 'H'], [14, 84, 'H'], [84, 114, 'H'], [118, 78, 'H']], [[0, 1], [0, 2], [0, 3, 'w'], [0, 4, 'h']], 17)),
  ethane: art('乙烷', 180, 120, () => molecule([[65, 60, 'C'], [115, 60, 'C'], [65, 10, 'H'], [65, 110, 'H'], [14, 60, 'H'], [115, 10, 'H'], [115, 110, 'H'], [166, 60, 'H']], [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [1, 6], [1, 7]], 17)),
  ethylene: art('乙烯', 170, 120, () => molecule([[58, 60, 'C'], [112, 60, 'C'], [20, 16, 'H'], [20, 104, 'H'], [150, 16, 'H'], [150, 104, 'H']], [[0, 1, 2], [0, 2], [0, 3], [1, 4], [1, 5]], 17)),
  acetylene: art('乙炔', 200, 26, () => molecule([[10, 13, 'H'], [66, 13, 'C'], [132, 13, 'C'], [188, 13, 'H']], [[0, 1], [1, 2, 3], [2, 3]], 20)),
  ethanol: art('乙醇', 220, 120, () => molecule([[65, 60, 'C'], [112, 60, 'C'], [65, 12, 'H'], [65, 108, 'H'], [16, 60, 'H'], [112, 12, 'H'], [112, 108, 'H'], [160, 60, 'O'], [206, 60, 'H']], [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [1, 6], [1, 7], [7, 8]], 17)),
  aceticAcid: art('乙酸', 200, 120, () => molecule([[62, 60, 'C'], [112, 60, 'C'], [62, 12, 'H'], [62, 108, 'H'], [14, 60, 'H'], [140, 16, 'O'], [140, 104, 'O'], [186, 104, 'H']], [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5, 2], [1, 6], [6, 7]], 17)),
  hydroxyl: art('羥基', 110, 24, () => molecule([[8, 12, 'R'], [60, 12, 'OH']], [[0, 1]], 20), { tap: [130, 28] }),
  etherGroup: art('醚基', 150, 24, () => molecule([[10, 12, 'R'], [74, 12, 'O'], [138, 12, 'R']], [[0, 1], [1, 2]], 20), { tap: [170, 27] }),
  aldehyde: art('醛基', 130, 100, () => molecule([[10, 72, 'R'], [60, 46, 'C'], [60, 8, 'O'], [112, 72, 'H']], [[0, 1], [1, 2, 2], [1, 3]], 17)),
  ketone: art('酮基', 130, 100, () => molecule([[10, 72, 'R'], [60, 46, 'C'], [60, 8, 'O'], [112, 72, 'R']], [[0, 1], [1, 2, 2], [1, 3]], 17)),
  carboxyl: art('羧基', 140, 100, () => molecule([[10, 72, 'R'], [60, 46, 'C'], [60, 8, 'O'], [110, 72, 'OH']], [[0, 1], [1, 2, 2], [1, 3]], 17)),
  ester: art('酯基', 180, 100, () => molecule([[10, 72, 'R'], [60, 46, 'C'], [60, 8, 'O'], [110, 72, 'O'], [162, 46, 'R']], [[0, 1], [1, 2, 2], [1, 3], [3, 4]], 17)),
  amide: art('醯胺基', 180, 110, () => molecule([[10, 72, 'R'], [60, 46, 'C'], [60, 8, 'O'], [110, 72, 'N'], [110, 106, 'H'], [162, 46, 'R']], [[0, 1], [1, 2, 2], [1, 3], [3, 4], [3, 5]], 17)),
  amine: art('胺基', 120, 24, () => molecule([[8, 12, 'R'], [60, 12, 'NH_2']], [[0, 1]], 20), { tap: [140, 28] }),
  toluene: arene('甲苯', [[0, 'CH_3']]),
  phenol: arene('酚', [[0, 'OH']]),
  aniline: arene('苯胺', [[0, 'NH_2']]),
  benzoicAcid: arene('苯甲酸', [[0, 'COOH']]),
  salicylicAcid: arene('柳酸', [[0, 'COOH'], [1, 'OH']], 180, 150),
  ortho: arene('鄰位', [[0, 'X'], [1, 'X']]), meta: arene('間位', [[0, 'X'], [2, 'X']]), para: arene('對位', [[0, 'X'], [3, 'X']]),
  anthracene: art('蒽', 200, 77, () => [0, 1, 2].flatMap((i) => shift([regular(66.6, 77, 6), ellipse(33.3, 38.5, 21)], 66.6 * i, 0))),
  pyridine: art('吡啶', 90, 110, () => { const c = (i: number) => corner6(45, 50, 42, i); return molecule([[...c(3), 'N'], [...c(4), ''], [...c(5), ''], [...c(0), ''], [...c(1), ''], [...c(2), '']], [[0, 1, 1], [1, 2, 2], [2, 3], [3, 4, 2], [4, 5], [5, 0, 2]], 17); }, { tap: [120, 146] }),
  cisIsomer: art('順式異構物', 170, 110, () => molecule([[56, 62, 'C'], [114, 62, 'C'], [20, 18, 'X'], [20, 104, 'H'], [150, 18, 'X'], [150, 104, 'H']], [[0, 1, 2], [0, 2], [0, 3], [1, 4], [1, 5]], 17)),
  transIsomer: art('反式異構物', 170, 110, () => molecule([[56, 62, 'C'], [114, 62, 'C'], [20, 18, 'X'], [20, 104, 'H'], [150, 18, 'H'], [150, 104, 'X']], [[0, 1, 2], [0, 2], [0, 3], [1, 4], [1, 5]], 17)),
  enantiomers: art('鏡像異構物', 230, 130, () => [...molecule([[56, 60, 'C'], [56, 12, 'A'], [12, 84, 'B'], [70, 114, 'D'], [98, 84, 'E']], [[0, 1], [0, 2], [0, 3, 'w'], [0, 4, 'h']], 15), ...molecule([[174, 60, 'C'], [174, 12, 'A'], [218, 84, 'B'], [160, 114, 'D'], [132, 84, 'E']], [[0, 1], [0, 2], [0, 3, 'w'], [0, 4, 'h']], 15), dashed(line(115, 0, 115, 130))]),
  newman: art('紐曼投影式', 130, 130, () => [ellipse(65, 65, 34), ...[-90, 30, 150].map((a) => line(65, 65, 65 + 60 * Math.cos(radians(a)), 65 + 60 * Math.sin(radians(a)))), ...[-30, 90, 210].map((a) => line(65 + 34 * Math.cos(radians(a)), 65 + 34 * Math.sin(radians(a)), 65 + 60 * Math.cos(radians(a)), 65 + 60 * Math.sin(radians(a)))), dot(65, 65, 2)]),
  fischer: art('葡萄糖鏈狀', 130, 190, () => [...text('CHO', 65, 8, 14), line(65, 20, 65, 168), ...[[46, 'H', 'OH'], [76, '<HO', 'H'], [106, 'H', 'OH'], [136, 'H', 'OH']].flatMap(([y, l, r]) => molecule([[38, Number(y), String(l)], [92, Number(y), String(r)]], [[0, 1]], 14)), ...text('CH_2OH', 72, 180, 14)], { tap: [150, 219] }),
  glucose: art('葡萄糖環狀', 210, 170, () => molecule([[136, 38, 'O'], [178, 88, ''], [140, 128, ''], [70, 128, ''], [30, 88, ''], [72, 38, ''], [72, 8, 'CH_2OH'], [178, 124, 'OH'], [178, 52, 'H'], [140, 92, 'H'], [140, 162, 'OH'], [70, 92, 'OH'], [70, 162, 'H'], [30, 124, '<HO'], [30, 52, 'H'], [72, 72, 'H']], [[0, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5], [5, 0], [5, 6], [1, 7], [1, 8], [2, 9], [2, 10], [3, 11], [3, 12], [4, 13], [4, 14], [5, 15]], 13), { tap: [230, 186] }),
  aminoAcid: art('胺基酸', 200, 130, () => molecule([[34, 64, '<H_2N'], [88, 64, 'C'], [88, 20, 'H'], [88, 110, 'R'], [140, 64, 'C'], [166, 20, 'O'], [166, 108, 'OH']], [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5, 2], [4, 6]], 16)),
  peptideBond: art('胜肽鍵', 230, 110, () => [...molecule([[8, 62, ''], [48, 46, 'C'], [48, 8, 'R'], [92, 62, 'C'], [92, 102, 'O'], [136, 46, 'N'], [136, 8, 'H'], [180, 62, 'C'], [180, 102, 'R'], [222, 46, '']], [[0, 1], [1, 2], [1, 3], [3, 4, 2], [3, 5], [5, 6], [5, 7], [7, 8], [7, 9]], 15), dashed(rect(76, 30, 78, 50))]),
  triglyceride: art('三酸甘油酯', 230, 150, () => [line(20, 8, 20, 142), ...[22, 75, 128].flatMap((y) => [...molecule([[20, y, ''], [48, y, 'O'], [78, y, 'C'], [78, y - 20, 'O'], [92, y + 7, '']], [[0, 1], [1, 2], [2, 3, 2]], 12), line(...times(10, (i) => [88 + i * 15, y + (i % 2 ? 7 : -3)]).flat())])]),
  soap: art('肥皂分子', 220, 40, () => [dot(20, 20, 16), ...letter('-', 20, 20, 16), line(36, 20, ...times(12, (i) => [50 + i * 15, i % 2 ? 28 : 12]).flat())], { flips: 'x' }),
  micelle: art('微胞', 160, 160, () => [...times(16, (i) => { const a = (i * Math.PI) / 8; return [dot(80 + 69 * Math.cos(a), 80 + 69 * Math.sin(a), 9), ...fine(...along([curve(plot(18, (t) => [60 - 40 * t, 3.5 * Math.sin(t * 5 * Math.PI)]))], 80, 80, 80 + 10 * Math.cos(a), 80 + 10 * Math.sin(a)))]; }).flat()], { tap: [180, 180] }),
  addition: art('加成聚合物', 170, 110, () => [...molecule([[0, 56, ''], [56, 56, 'C'], [112, 56, 'C'], [168, 56, ''], [56, 12, 'H'], [56, 100, 'H'], [112, 12, 'H'], [112, 100, 'X']], [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5], [2, 6], [2, 7]], 16), line(32, 0, 22, 0, 22, 110, 32, 110), line(136, 0, 146, 0, 146, 110, 136, 110), ...letter('n', 158, 104, 14)]),
  nucleotide: art('核苷酸', 190, 130, () => [dot(20, 30, 18), ...letter('P', 20, 30, 16), line(38, 30, 62, 44), poly(62, 64, 92, 42, 122, 64, 110, 100, 74, 100), line(62, 64, 62, 44), line(122, 64, 140, 54), rect(140, 32, 48, 34)]),
  alphaHelix: art('α 螺旋', 90, 180, () => { const wide = (t: number) => 45 + 34 * Math.sin(2 * Math.PI * t); return [...times(4, (i) => [through(...times(9, (k) => { const t = k / 16 - 0.25; return [wide(t), 14 + 40 * i + 26 * (k / 8)]; }).flat()), through(...times(9, (k) => { const t = k / 16 - 0.25; return [wide(t), 28 + 40 * i + 26 * (k / 8)]; }).flat()), ...fine(...times(9, (k) => { const t = k / 16 - 0.25; return line(wide(t), 14 + 40 * i + 26 * (k / 8), wide(t), 28 + 40 * i + 26 * (k / 8)); }))]).flat(), ...times(3, (i) => dashed(line(79, 54 + 40 * i, 11, 54 + 40 * i)))]; }, { tap: [110, 220] }),
  betaSheet: art('β 摺板', 220, 130, () => [0, 1, 2].flatMap((i) => { const y = 42 * i + 4; const zig = (dy: number) => [0, y + 8 + dy, 34, y + dy, 68, y + 14 + dy, 102, y + dy, 136, y + 14 + dy, 170, y + dy]; return [line(...zig(0)), line(...zig(18)), line(0, y + 8, 0, y + 26), ...fine(...[34, 68, 102, 136].map((x, k) => line(x, y + (k % 2 ? 14 : 0), x, y + (k % 2 ? 32 : 18)))), line(170, y, 170, y - 8 + 2, 208, y + 13, 170, y + 28, 170, y + 18)]; })),
  complexIon: art('錯合物', 160, 170, () => [...molecule([[80, 85, 'M'], [80, 14, 'L'], [80, 156, 'L'], [24, 108, 'L'], [128, 116, 'L'], [34, 50, 'L'], [138, 56, 'L']], [[0, 1], [0, 2], [0, 3, 'w'], [0, 4, 'w'], [0, 5, 'h'], [0, 6, 'h']], 16), line(10, 0, 0, 0, 0, 170, 10, 170), line(150, 0, 160, 0, 160, 170, 150, 170)]),
  flameTest: art('焰色試驗', 180, 150, () => [rect(10, 110, 30, 36), line(0, 146, 50, 146), through(25, 110, 8, 84, 16, 54, 25, 20, 34, 54, 42, 84, 25, 110), ...fine(through(25, 108, 18, 90, 25, 64, 32, 90, 25, 108)), ellipse(40, 56, 6), line(46, 56, 104, 56), rounded(104, 50, 70, 12, 5)], { flips: 'x' }),
  paperChromatography: art('濾紙層析', 110, 180, () => [line(10, 20, 10, 174, 100, 174, 100, 20), line(0, 14, 110, 14), rect(36, 14, 38, 148), ...fine(line(10, 158, 100, 158), dashed(line(36, 146, 74, 146)), line(36, 40, 74, 40)), ellipse(55, 120, 6, 8), ellipse(55, 88, 6, 8), ellipse(55, 58, 6, 8)], { tap: [122, 200] }),
  nylon: art('尼龍', 230, 50, () => molecule([[4, 26, ''], [32, 26, 'N'], [32, 4, 'H'], [70, 26, ''], [90, 26, ''], [110, 26, ''], [140, 26, 'N'], [140, 4, 'H'], [172, 26, 'C'], [172, 48, 'O'], [200, 26, ''], [226, 26, '']], [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9, 2], [8, 10], [10, 11]], 13)),
  brittleCrystal: art('離子固體受力', 200, 90, () => [0, 1].flatMap((side) => times(12, (i) => { const [x, y] = [14 + (i % 4) * 22 + side * 108, 20 + Math.floor(i / 4) * 24]; const shifted = side && i < 4 ? 22 : 0; const plus = (i + Math.floor(i / 4)) % 2 === 0; return x + shifted > 200 ? [] : [dot(x + shifted, y, 10), ...letter(plus ? '+' : '-', x + shifted, y, 9)]; }).flat()).concat(arrow(92, 8, 112, 8, 7))),
  lineFormula: art('鍵線式', 200, 50, () => [line(...times(8, (i) => [i * 28, i % 2 ? 4 : 40]).flat())]),
  waterElectrolysis: art('水的電解', 190, 160, () => [...bath(10, 70, 170, 86, 0.25), ...[50, 118].flatMap((x) => [line(x, 130, x, 24, ...[x + 2, 14, x + 11, 10, x + 20, 14], x + 22, 24, x + 22, 130), line(x + 11, 150, x + 11, 100)]), ...fine(line(50, 74, 72, 74), line(118, 44, 140, 44)), line(61, 150, 61, 160, 88, 160), line(129, 150, 129, 160, 102, 160), line(88, 152, 88, 168), line(102, 156, 102, 164)]),
} satisfies Figures;
