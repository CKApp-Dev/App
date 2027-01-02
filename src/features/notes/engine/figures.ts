// 圖形: exact figures drawn by dragging. Places the ones in ./figure-catalog on
// a page. Pure, in page units, so it is unit-tested.
import { FIGURE_GROUPS, FIGURE_SUBJECTS, FIGURES, type FigureGroup, type FigureId, type FigureSubject } from './figure-catalog';
import type { Outline } from './figure-lines';
import { pointsRect, round1, snapLine, type Rect } from './geometry';

interface Size {
  w: number;
  h: number;
}

/** How wide a figure placed by a tap is, and how high if its shape leaves that open. */
const TAP_WIDTH = 200;
const TAP_HEIGHT = 120;
/** The figures in the toolbar: the last ones used. */
const MAX_RECENT = 6;

const moved = (outlines: Outline[], place: (x: number, y: number) => [number, number]): Outline[] =>
  outlines.map((outline) => {
    const pts: number[] = [];
    for (let i = 0; i < outline.pts.length; i += 2) pts.push(...place(outline.pts[i], outline.pts[i + 1]).map(round1));
    return { ...outline, pts };
  });

/** An arrowhead that still shows at the end of a thick line. */
const headSize = (lineWidth: number) => 8 + 2.5 * lineWidth;

/** A figure's line as it is on the page, for a tool whose line is this wide. */
export function inkedLine({ weight = 1, ...line }: Outline, width: number) {
  return { ...line, width: Math.max(0.7, round1(width * weight)) };
}

/** What the lines cover, without their width. */
export function outlinesRect(outlines: readonly Outline[]): Rect {
  return pointsRect(outlines.flatMap(({ pts }) => pts));
}

/**
 * The figure's lines, dragged from (x0, y0) to (x1, y1), which are on the page.
 * A right triangle has its right angle where the drag began, and its long leg
 * along the longer side of the drag. One with a fixed shape is as large as the
 * drag asks for and the page has room for. An arrow or a part of a circuit runs
 * from end to end.
 */
export function figureOutlines(id: FigureId, x0: number, y0: number, x1: number, y1: number, page: Size, lineWidth: number): Outline[] {
  const figure = FIGURES[id];
  const head = headSize(lineWidth);
  if (figure.kind === 'line') {
    const [, , ex, ey] = snapLine(x0, y0, x1, y1, 3);
    const length = Math.hypot(ex - x0, ey - y0);
    if (!length) return [];
    const [cos, sin] = [(ex - x0) / length, (ey - y0) / length];
    return moved(figure.draw(length, Math.min(head, length / 2)), (x, y) => [x0 + x * cos - y * sin, y0 + x * sin + y * cos]);
  }
  const sx = x1 < x0 ? -1 : 1;
  const sy = y1 < y0 ? -1 : 1;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const roomX = sx > 0 ? page.w - x0 : x0;
  const roomY = sy > 0 ? page.h - y0 : y0;
  if (figure.kind === 'right') {
    const { legs } = figure;
    const wide = dx >= dy;
    const long = wide ? Math.min(dx, roomX, roomY * legs) : Math.min(dy, roomY, roomX * legs);
    const [w, h] = wide ? [long, long / legs] : [long / legs, long];
    return moved([{ pts: [0, 0, sx * w, 0, 0, sy * h], closed: true, smooth: false }], (x, y) => [x0 + x, y0 + y]);
  }
  const { ratio, flips } = figure;
  const w = ratio ? Math.min(Math.max(dx, dy * ratio), roomX, roomY * ratio) : dx;
  const h = ratio ? w / ratio : dy;
  if (!w || !h) return [];
  const left = sx > 0 ? x0 : x0 - w;
  const top = sy > 0 ? y0 : y0 - h;
  const mirrorX = flips && sx < 0;
  const mirrorY = flips === 'xy' && sy < 0;
  return moved(figure.draw(w, h, Math.min(head, w / 2, h / 2)), (x, y) => [left + (mirrorX ? w - x : x), top + (mirrorY ? h - y : y)]);
}

/** The figure a tap places: upright, a common size, round (x, y) but all on the page. */
export function tappedFigure(id: FigureId, x: number, y: number, page: Size, lineWidth: number): Outline[] {
  const figure = FIGURES[id];
  // Drawn upwards, a right triangle stands on its leg.
  const drag = (w: number, h: number) => (figure.kind === 'right' ? figureOutlines(id, 0, page.h, w, page.h - h, page, lineWidth) : figureOutlines(id, 0, 0, w, h, page, lineWidth));
  let outlines: Outline[];
  if (figure.kind === 'line') outlines = drag(TAP_WIDTH, 0);
  else if (figure.kind === 'right') outlines = drag(TAP_WIDTH, TAP_HEIGHT);
  else if (figure.tap) outlines = drag(...figure.tap);
  // A tall one is as high as a wide one is wide.
  else if (figure.ratio) outlines = drag(TAP_WIDTH * Math.min(1, figure.ratio), 1);
  else outlines = drag(TAP_WIDTH, TAP_HEIGHT);
  const rect = outlinesRect(outlines);
  const dx = Math.min(page.w - rect.w, Math.max(0, x - rect.w / 2)) - rect.x;
  const dy = Math.min(page.h - rect.h, Math.max(0, y - rect.h / 2)) - rect.y;
  return moved(outlines, (px, py) => [px + dx, py + dy]);
}

/** The toolbar's figures once `id` is picked: they keep their places while it is one of them. */
export function withRecent(recent: readonly FigureId[], id: FigureId): FigureId[] {
  return recent.includes(id) ? [...recent] : [id, ...recent].slice(0, MAX_RECENT);
}

/** Its name on its own: the right triangles' labels are only their angles. */
export function figureName(id: FigureId): string {
  const { kind, label } = FIGURES[id];
  return kind === 'right' ? `${label} 三角形` : label;
}

/** The figure in the middle of a square `size` wide, as large as it goes inside `margin`. */
export function fittedFigure(id: FigureId, size: number, margin: number): Outline[] {
  const outlines = tappedFigure(id, 400, 400, { w: 800, h: 800 }, 3);
  const { x, y, w, h } = outlinesRect(outlines);
  const scale = (size - 2 * margin) / Math.max(w, h);
  return moved(outlines, (px, py) => [size / 2 + (px - x - w / 2) * scale, size / 2 + (py - y - h / 2) * scale]);
}

/** The subject a figure is listed under. */
export function subjectOf(id: FigureId): FigureSubject {
  return FIGURE_GROUPS.find(({ figures }) => figures.includes(id))!.subject;
}

/**
 * Other names a figure is looked up by: what books or classes call it, its
 * English name, or a word for a whole set. Beside the names it already has.
 */
const ALSO: Partial<Record<FigureId, string>> = {
  twoSlit: '楊氏雙狹縫 雙縫 young double slit', slitPath: '雙狹縫 光程差', twoSlitGraph: '雙狹縫干涉 光強度', singleSlit: '單狹縫干涉 單縫 single slit', slitAngle: '單狹縫干涉 單狹縫繞射', singleSlitGraph: '單狹縫干涉 單狹縫繞射 光強度', slitEnvelope: '雙狹縫干涉 單狹縫繞射',
  fringes: '干涉條紋 繞射條紋', grating: '光柵 diffraction', waterInterference: '雙波源 節線 腹線', bragg: 'X 光繞射 晶體', doppler: 'doppler 多普勒', shockWave: '音爆 馬赫', lensImage: '透鏡 光路', mirrorImage: '面鏡 光路', totalReflection: '臨界角',
  inclineForces: '自由體圖 free body', forces: '自由體圖 力圖 free body', kepler: '行星 軌道 kepler', horizontalThrow: '平拋', obliqueThrow: '斜拋', projectile: '斜拋', shmCircle: 'SHM 簡諧運動', shmGraphs: 'SHM', spring: '虎克', bernoulli: '伯努利 柏努利 白努利', electroscope: '靜電', loopField: '環形導線', induction: '法拉第 冷次 電磁感應', slidingRod: '動生電動勢 冷次', eddyCurrent: '冷次', photoelectric: 'photoelectric', blackbody: '普朗克 維恩', hydrogenSeries: '來曼 巴耳末 帕申 能階', bohr: '氫原子 能階', rutherford: 'α 粒子', matterWave: '德布羅意', decayCurve: '半衰期 half-life', transistor: 'BJT', led: 'LED', bands: '導體 半導體 絕緣體',
  sOrbital: '原子軌道 orbital', pxOrbital: '原子軌道 orbital', pyOrbital: '原子軌道 orbital', pzOrbital: '原子軌道 orbital', dxyOrbital: 'd 軌域 原子軌道 orbital', dyzOrbital: 'd 軌域 原子軌道 orbital', dxzOrbital: 'd 軌域 原子軌道 orbital', dx2y2Orbital: 'd 軌域 dx2-y2 原子軌道 orbital', dz2Orbital: 'd 軌域 dz2 原子軌道 orbital', dOrbitals: '原子軌道 orbital',
  spHybrid: '混成', sp2Hybrid: 'sp2 混成', sp3Hybrid: 'sp3 混成', sigmaBond: 'sigma 西格瑪', piBond: 'pi 派', electronBoxes: '軌域圖 罕德 包立', fullerene: 'C60 巴克球', faceCentred: 'FCC 立方晶系', bodyCentred: 'BCC 立方晶系', hexagonalPacked: 'HCP', sodiumChloride: 'NaCl 食鹽', catalystDiagram: '反應途徑 能量圖', boltzmann: '分子動能分布', complexIon: '配位化合物 錯離子',
  galvanicCell: '鋅銅電池 伏打電池', electrolysis: '電解', methane: 'CH4', ethylene: 'C2H4', acetylene: 'C2H2', ethanol: '酒精', aceticAcid: '醋酸', hydroxyl: '醇 OH', etherGroup: '醚', aldehyde: '醛 CHO', ketone: '酮', carboxyl: '羧酸 COOH', ester: '酯', amine: '胺 NH2', amide: '醯胺', salicylicAcid: '水楊酸', phenol: '苯酚', enantiomers: '光學異構物 掌性', cisIsomer: '幾何異構物', transIsomer: '幾何異構物', peptideBond: '肽鍵 蛋白質', alphaHelix: '蛋白質 二級結構', betaSheet: '蛋白質 二級結構', triglyceride: '脂肪 油脂', nylon: '耐綸 聚醯胺', micelle: '界面活性劑', soap: '界面活性劑',
  heart: 'heart 心房 心室', heartOutside: 'heart 冠狀動脈', eyeball: 'eye 視網膜 水晶體', ear: 'ear 耳蝸 半規管', brain: 'brain 小腦 腦幹', brainSection: 'brain 胼胝體 小腦 腦幹', lungs: 'lung 支氣管', alveoli: '肺 氣體交換', kidney: 'kidney', nephron: '腎小球 腎小管 亨耳氏套', stomach: 'stomach', digestive: '肝 胰 小腸 大腸 digestive', villus: '小腸', ovary: '生殖系統', reflexArc: '脊髓', bloodCells: '紅血球 白血球 血小板', bloodVessels: '動脈 靜脈 微血管', neuron: '神經細胞 軸突 樹突', dna: '雙股螺旋', golgi: '高爾基體', chloroplast: '類囊體 葉綠餅', membrane: '磷脂雙層', mitosis: '有絲分裂 中期 metaphase', prophase: '有絲分裂', anaphase: '有絲分裂', telophase: '有絲分裂', interphase: '有絲分裂', tetrad: '減數分裂 同源染色體', meiosisOne: '減數分裂', meiosisTwo: '減數分裂', envelopedVirus: '冠狀病毒 流感', krebsCycle: '檸檬酸循環 TCA', calvinCycle: '碳反應 暗反應 固碳', operon: '乳糖操縱子', oxygenCurve: '血紅素', immuneResponse: '抗體 疫苗', hormoneCycle: '雌激素 黃體', leafSection: '柵狀組織 海綿組織', dicotStem: '維管束', monocotStem: '維管束', dicotRoot: '維管束', flowerSection: '雄蕊 雌蕊 子房', pollenTube: '雙重受精', mushroom: '菇',
  cyclone: '低氣壓', anticyclone: '高氣壓', walkerNormal: '反聖嬰 太平洋', stellarEvolution: '紅巨星 白矮星 超新星', clusterHR: 'H-R 圖', hrDiagram: 'H-R 圖', celestialSphere: '天球座標 赤道 黃道', bigDipper: '大熊座', focalMechanism: '海灘球', epicentre: '三角定位', strikeDip: '位態', skewT: '探空', retrograde: '火星', milkyWay: '銀河', saturation: '露點',
  vernier: '游標卡尺', micrometer: '千分尺 螺旋測微計', suctionFiltration: '布氏漏斗', pipetteBulb: '安全球', colorimeter: '比色計', oscilloscope: '示波', tickerTape: '打點',
};

/** As it is searched: letters small, no spaces, ² as 2, and 之 and 的 left out. */
const searched = (words: string) => words.normalize('NFKC').toLowerCase().replace(/[\s、，,.()（）\-之的]/g, '');

/** The groups of one subject, or with a search, of every subject: figures, groups or subjects with that name. */
export function shownFigures(subject: FigureSubject, search: string): readonly FigureGroup[] {
  // Each word must be found, in any of a figure's names: 「選修物理 干涉」.
  const words = search.split(/[\s、，,]+/).map(searched).filter(Boolean);
  if (!words.length) return FIGURE_GROUPS.filter((group) => group.subject === subject);
  const whole = searched(search);
  return FIGURE_GROUPS.flatMap((group) => {
    const shared = [group.title, FIGURE_SUBJECTS.find(({ id }) => id === group.subject)!.label].map(searched);
    const figures = group.figures.filter((id) => {
      const names = [searched(figureName(id)), ...shared];
      const also = ALSO[id] ?? '';
      // A short English word must be a whole one: sin is in "single slit".
      const has = (word: string) =>
        names.some((name) => name.includes(word)) || (/^[a-z]{1,3}$/.test(word) ? also.split(' ').some((name) => searched(name) === word) : searched(also).includes(word));
      return has(whole) || words.every(has);
    });
    return figures.length ? [{ ...group, figures }] : [];
  });
}
