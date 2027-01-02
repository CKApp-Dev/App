// 圖形 for 生物 and 選修生物: cells, what is in them, how they divide, and the
// molecules of life, drawn as under a microscope or in a textbook.
import {
  along, arc, arcPoints, arrow, arrowhead, blob, curve, dashed, dot, dots, drawing, ellipse, fine, letter, line, loop, mixed, plot, poly, rect, rounded, shift, text, through, times, tube,
  type Figures, type Outline,
} from '../figure-lines';

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const polar = (x: number, y: number, r: number, degrees: number): [number, number] => [x + r * Math.cos(radians(degrees)), y + r * Math.sin(radians(degrees))];
/** The same every time, but without a pattern: 0 to 1. */
const scatter = (i: number) => { const v = Math.sin(i * 91.7 + 1.3) * 24634.6345; return v - Math.floor(v); };
/** Lines placed with (0, 0) at (x, y), turned by `degrees`. */
const turned = (outlines: readonly Outline[], x: number, y: number, degrees: number) => along(outlines, x, y, ...polar(x, y, 1, degrees));

/** A mitochondrion cut open, `w` long round (x, y): a smooth skin, and one inside it that folds into shelves. */
function mitochondrion(x: number, y: number, w: number, degrees: number, folds = 6): Outline[] {
  const h = w * 0.46;
  const [a, b] = [w / 2 - w * 0.045, h / 2 - w * 0.045];
  return turned([ellipse(0, 0, w / 2, h / 2), ...fine(...cristae(a, b, folds))], x, y, degrees);
}
/** The folded inner skin, half widths a and b. */
function cristae(a: number, b: number, folds: number): Outline[] {
  const edge = (px: number) => b * Math.sqrt(Math.max(0, 1 - (px / a) ** 2));
  const pts: number[] = [];
  const step = (2 * a * 0.86) / folds;
  const g = step * 0.14;
  for (const s of [-1, 1]) {
    pts.push(s * a, 0);
    for (let i = 0; i < folds; i += 1) {
      const px = s * (a * 0.86 - step * (i + 0.7));
      const tip = -s * edge(px) * (0.1 + 0.4 * scatter(i + (s > 0 ? 3 : 11)));
      pts.push(px + s * g * 1.8, s * edge(px + s * g * 1.8) * 0.97, px + s * g, s * edge(px) * 0.72, px + s * g, tip * 0.6, px, tip, px - s * g, tip * 0.6, px - s * g, s * edge(px) * 0.72);
    }
  }
  return [blob(...pts)];
}
/** A stack of `count` coins. */
const granum = (x: number, y: number, w: number, count: number) => times(count, (i) => rounded(x - w / 2, y - (count * w * 0.16) / 2 + i * w * 0.16, w, w * 0.16, w * 0.07));
function chloroplast(x: number, y: number, w: number, degrees: number, small = false): Outline[] {
  const grana = small ? [[-0.24, 0.02, 3], [0.02, -0.06, 3], [0.25, 0.04, 3]] : [[-0.31, 0.02, 5], [-0.11, -0.09, 6], [-0.1, 0.11, 4], [0.1, 0.02, 6], [0.3, -0.05, 5], [0.27, 0.1, 3]];
  return turned([
    ellipse(0, 0, w / 2, w * 0.24), ...(small ? [] : [ellipse(0, 0, w * 0.47, w * 0.212)]),
    ...fine(...grana.flatMap(([gx, gy, n]) => granum(gx * w, gy * w, w * (small ? 0.17 : 0.14), n)), ...(small ? [line(-0.15 * w, 0, -0.07 * w, -0.03 * w), line(0.11 * w, -0.03 * w, 0.16 * w, 0.02 * w)] : [line(-0.24 * w, 0, -0.18 * w, -0.06 * w), line(-0.24 * w, 0.05 * w, -0.17 * w, 0.11 * w), line(-0.04 * w, -0.1 * w, 0.03 * w, -0.03 * w), line(-0.03 * w, 0.11 * w, 0.03 * w, 0.06 * w), line(0.17 * w, 0.02 * w, 0.23 * w, -0.03 * w), line(0.17 * w, 0.06 * w, 0.2 * w, 0.1 * w)])),
  ], x, y, degrees);
}
/** Flat bent sacs one over the other, and the drops they give off. */
const golgi = (x: number, y: number, w: number, degrees: number): Outline[] => turned([
  ...times(5, (i) => { const half = w * (0.5 - Math.abs(i - 1.6) * 0.05); const top = (i - 2) * w * 0.125; const sag = w * 0.16; return blob(-half, top - sag * 0.6, -half * 0.5, top - sag * 0.05, 0, top + sag * 0.15, half * 0.5, top - sag * 0.05, half, top - sag * 0.6, half * 1.04, top - sag * 0.2, half * 0.5, top + w * 0.05, 0, top + w * 0.085, -half * 0.5, top + w * 0.05, -half * 1.04, top - sag * 0.2); }),
  ...fine(...[[-0.62, -0.16], [0.62, -0.2], [0.58, 0.06], [-0.56, 0.12], [-0.2, 0.42], [0.1, 0.46], [0.34, 0.38]].map(([dx, dy], i) => dot(dx * w, dy * w, w * (0.04 + 0.012 * (i % 3))))),
], x, y, degrees);
/** A nucleus: a double skin with gaps, its nucleolus and threads. */
const nucleus = (x: number, y: number, r: number): Outline[] => [
  ...times(9, (i) => arc(x, y, r, r, i * 40 + 4, i * 40 + 36)), ...fine(...times(9, (i) => arc(x, y, r * 0.91, r * 0.91, i * 40 + 4, i * 40 + 36)), ...times(9, (i) => [line(...polar(x, y, r, i * 40 + 4), ...polar(x, y, r * 0.91, i * 40 + 4)), line(...polar(x, y, r, i * 40 + 36), ...polar(x, y, r * 0.91, i * 40 + 36))]).flat()),
  ellipse(x + r * 0.2, y + r * 0.1, r * 0.3), ...fine(...times(6, (i) => { const [cx, cy] = polar(x, y, r * 0.62, i * 60 + 200); return through(cx - r * 0.16, cy, cx - r * 0.05, cy - r * 0.12, cx + r * 0.04, cy + r * 0.1, cx + r * 0.16, cy - r * 0.02); })),
];
/** Sacs wrapped round a nucleus, with ribosomes on them; angles in degrees. */
const roughER = (x: number, y: number, r: number, from: number, to: number, layers: number): Outline[] => times(layers, (i) => {
  const [r0, r1] = [r * (1.14 + i * 0.2), r * (1.23 + i * 0.2)];
  const [a, b] = [from + i * 7, to - i * 9];
  return [loop(...arcPoints(x, y, r0, r0, a, b), ...arcPoints(x, y, r1, r1, b, a)), ...fine(...times(Math.floor((b - a) / 16), (k) => dot(...polar(x, y, r1 + r * 0.035, a + 8 + k * 16), r * 0.022)))];
}).flat();
const centriole = (x: number, y: number, degrees: number, size = 1): Outline[] => turned([rect(-9 * size, -4 * size, 18 * size, 8 * size), ...fine(line(-9 * size, -1.4 * size, 9 * size, -1.4 * size), line(-9 * size, 1.4 * size, 9 * size, 1.4 * size))], x, y, degrees);
/** One chromosome of two chromatids, its arms `size` long. */
const chromosome = (x: number, y: number, size: number, degrees: number, bent = 0): Outline[] => turned([-1, 1].map((s) => blob(s * size * 0.03, 0, s * size * 0.17, -size * 0.2, s * size * 0.26 - bent * size * 0.1, -size * 0.6, s * size * 0.22 - bent * size * 0.3, -size * 0.92, s * size * 0.08 - bent * size * 0.3, -size * 0.9, s * size * 0.06 - bent * size * 0.1, -size * 0.55, s * size * 0.015, -size * 0.16, s * size * 0.015, size * 0.16, s * size * 0.06 + bent * size * 0.1, size * 0.6, s * size * 0.1 + bent * size * 0.3, size * 1.02, s * size * 0.25 + bent * size * 0.3, size * 1.02, s * size * 0.27 + bent * size * 0.1, size * 0.62, s * size * 0.17, size * 0.2)), x, y, degrees);
/** One chromatid pulled by its middle towards (0, 0) from the right. */
const pulled = (x: number, y: number, size: number, degrees: number): Outline[] => turned([blob(-size * 0.5, 0, -size * 0.1, -size * 0.34, size * 0.44, -size * 0.52, size * 0.5, -size * 0.36, size * 0.02, -size * 0.14, -size * 0.2, 0, size * 0.02, size * 0.14, size * 0.5, size * 0.36, size * 0.44, size * 0.52, -size * 0.1, size * 0.34)], x, y, degrees);
/** Threads between two poles on a level line. */
const spindle = (x0: number, x1: number, y: number, half: number, lines = 7): Outline[] => fine(...times(lines, (i) => { const k = (i / (lines - 1)) * 2 - 1; return curve(plot(16, (t) => [mixed(x0, x1, t), y + k * half * Math.sin(Math.PI * t) ** 0.8])); }));
const poles = (x0: number, x1: number, y: number): Outline[] => [[x0, 1], [x1, -1]].flatMap(([x, s]) => [...centriole(x, y - 5, 90, 0.55), ...centriole(x + s * 7, y + 5, 0, 0.55), ...fine(...[-60, -30, 0, 30, 60].map((a) => { const turn = s > 0 ? 180 + a : a; return line(...polar(x, y, 9, turn), ...polar(x, y, 19, turn)); }))]);
/** Two strands wound round each other along a level line; the one behind is broken where they cross. */
function helix(length: number, a: number, turns: number, rungs = 10): Outline[] {
  const wave = (t: number, phase: number) => a * Math.cos(2 * Math.PI * turns * t + phase);
  const front = (t: number, phase: number) => Math.sin(2 * Math.PI * turns * t + phase);
  const pieces: Outline[] = [];
  for (const phase of [0, Math.PI]) {
    for (const shiftBy of [0, a * 0.24]) {
      let piece: number[] = [];
      for (let i = 0; i <= turns * 40; i += 1) {
        const t = i / (turns * 40);
        const hidden = front(t, phase) < 0 && Math.abs(wave(t, phase)) < a * 0.34;
        if (hidden) { if (piece.length > 4) pieces.push(curve(piece)); piece = []; } else piece.push(length * t + shiftBy, wave(t, phase));
      }
      if (piece.length > 4) pieces.push(curve(piece));
    }
  }
  const steps = Math.round(turns * rungs);
  return [...pieces, ...fine(...times(steps, (i) => (i + 0.5) / steps).filter((t) => Math.abs(wave(t, 0)) > a * 0.42).flatMap((t) => { const y = wave(t, 0) * 0.94; const x = length * t + a * 0.12; return [line(x, y, x, y * 0.06), line(x, -y, x, -y * 0.06)]; }))];
}
/** Two fatty tails under a head; `s` 1 points them down. */
const lipid = (x: number, y: number, s: number, r = 4.6): Outline[] => [dot(x, y, r), ...fine(through(x - r * 0.45, y + s * r, x - r * 0.5, y + s * r * 2.6, x - r * 0.3, y + s * r * 4.4), through(x + r * 0.45, y + s * r, x + r * 0.7, y + s * r * 2.4, x + r * 0.4, y + s * r * 3.2, x + r * 0.8, y + s * r * 4.3))];
const bilayer = (x0: number, x1: number, y: number, skip: (x: number) => boolean = () => false): Outline[] => times(Math.floor((x1 - x0) / 9.8), (i) => x0 + 4.9 + i * 9.8).filter((x) => !skip(x)).flatMap((x) => [...lipid(x, y, 1), ...lipid(x, y + 46, -1)]);
const ribosome = (x: number, y: number, size: number): Outline[] => [blob(x - size, y, x - size * 0.9, y - size * 0.6, x - size * 0.3, y - size * 0.95, x + size * 0.4, y - size * 0.9, x + size * 0.95, y - size * 0.5, x + size, y, x + size * 0.3, y + size * 0.06, x - size * 0.4, y + size * 0.06), blob(x - size * 0.9, y + size * 0.16, x - size * 0.3, y + size * 0.2, x + size * 0.4, y + size * 0.2, x + size * 0.9, y + size * 0.14, x + size * 0.8, y + size * 0.48, x, y + size * 0.6, x - size * 0.8, y + size * 0.5)];
/** A strand with its bases to one side. */
const strand = (x0: number, x1: number, y: number, s: number, step = 9, tooth = 8): Outline[] => [line(x0, y, x1, y), ...fine(...times(Math.floor((x1 - x0) / step), (i) => line(x0 + step * (i + 0.5), y, x0 + step * (i + 0.5), y + s * tooth * (i % 3 === 1 ? 0.72 : 1))))];
const cell = (x: number, y: number, rx: number, ry: number): Outline => blob(...times(12, (i) => { const k = 1 + 0.025 * Math.sin(i * 2.6); return [x + rx * k * Math.cos((i * Math.PI) / 6), y + ry * k * Math.sin((i * Math.PI) / 6)]; }).flat());
/** The spikes of a virus. */
const spikes = (x: number, y: number, r: number, count: number): Outline[] => times(count, (i) => { const a = (360 / count) * i; return [line(...polar(x, y, r, a), ...polar(x, y, r + 8, a)), dot(...polar(x, y, r + 11, a), 3.2)]; }).flat();

export const BIOLOGY_CELLS = {
  animalCell: drawing('動物細胞', 320, 240, () => [
    blob(20, 96, 44, 52, 92, 22, 150, 12, 214, 16, 270, 40, 304, 82, 312, 128, 296, 176, 254, 212, 196, 230, 130, 226, 72, 210, 30, 172, 12, 134), ...fine(blob(24, 97, 47, 55, 93, 26, 150, 16, 213, 20, 267, 43, 300, 84, 308, 128, 292, 174, 252, 208, 195, 226, 131, 222, 74, 206, 34, 170, 16, 134)),
    ...nucleus(138, 112, 42), ...roughER(138, 112, 42, 105, 232, 3),
    // Smooth sacs on the other side, Golgi, mitochondria, centrioles, lysosomes and free ribosomes.
    ...fine(...tube([186, 74, 204, 64, 222, 72, 214, 88, 230, 96, 246, 84], 4), ...tube([204, 64, 210, 50, 226, 48], 4), ...tube([214, 88, 200, 98, 206, 110], 4)),
    ...golgi(222, 156, 54, 24), ...mitochondrion(270, 104, 56, -58, 4), ...mitochondrion(112, 196, 56, 12, 4), ...mitochondrion(112, 42, 50, -14, 4), ...mitochondrion(50, 156, 44, 62, 4),
    ...centriole(182, 190, 20), ...centriole(198, 200, 110), ...[[262, 176, 9], [170, 32, 8], [242, 52, 7]].flatMap(([x, y, r]) => [dot(x, y, r), ...fine(...dots(1, x - 3, y - 2, x + 3, y + 1, x - 1, y + 4))]),
    ...fine(...dots(1.3, 160, 170, 170, 176, 150, 178, 78, 70, 66, 80, 200, 34, 252, 136, 284, 146, 236, 120, 196, 126, 232, 204, 156, 214, 68, 190)),
  ], { tap: [280, 210] }),
  plantCell: drawing('植物細胞', 320, 240, () => [
    blob(14, 40, 22, 16, 60, 8, 160, 5, 262, 8, 300, 16, 308, 44, 312, 120, 308, 196, 300, 222, 262, 232, 160, 235, 58, 232, 22, 224, 12, 198, 8, 120), blob(24, 46, 30, 26, 64, 18, 160, 15, 258, 18, 290, 26, 298, 48, 301, 120, 298, 192, 290, 213, 258, 222, 160, 225, 62, 222, 30, 214, 22, 194, 18, 120), ...fine(blob(28, 48, 34, 30, 66, 22, 160, 19, 256, 22, 286, 30, 294, 50, 297, 120, 294, 190, 286, 209, 256, 218, 160, 221, 64, 218, 34, 210, 26, 192, 22, 120)),
    blob(116, 74, 150, 54, 214, 52, 254, 66, 266, 110, 258, 158, 226, 180, 162, 184, 122, 168, 108, 124), ...nucleus(68, 112, 29), ...roughER(68, 112, 29, 100, 214, 2),
    ...chloroplast(94, 44, 56, -6, true), ...chloroplast(178, 36, 54, 4, true), ...chloroplast(252, 42, 52, 16, true), ...chloroplast(282, 116, 54, 88, true), ...chloroplast(246, 200, 54, -10, true), ...chloroplast(146, 202, 54, 4, true), ...chloroplast(54, 62, 40, 130, true),
    ...mitochondrion(68, 190, 44, 24, 4), ...mitochondrion(198, 203, 36, -4, 3), ...golgi(104, 176, 30, 50),
    ...fine(...[[160, 5, 15], [160, 225, 235]].map(([x, a, b]) => line(x, a, x, b)), line(8, 120, 18, 120), line(301, 120, 312, 120), ...dots(1.2, 104, 82, 36, 164, 42, 82, 284, 74, 280, 160, 218, 38, 120, 210)),
  ], { tap: [280, 210] }),
  bacterium: drawing('細菌', 320, 120, () => [
    rounded(6, 20, 186, 84, 41), rounded(13, 27, 172, 70, 35), ...fine(rounded(18, 32, 162, 60, 30)), ...times(18, (i) => { const x = 40 + Math.floor(i / 2) * 15; const s = i % 2 ? 1 : -1; return through(x, 62 + s * 42, x + 2, 62 + s * 48, x - 1, 62 + s * 55); }),
    blob(60, 62, 70, 46, 86, 54, 94, 42, 110, 50, 122, 44, 134, 58, 126, 66, 132, 78, 114, 76, 104, 82, 92, 72, 80, 80, 74, 68), through(68, 62, 84, 62, 92, 56, 102, 64, 112, 58, 124, 62, 116, 70, 100, 70), ellipse(154, 48, 8), ...fine(ellipse(154, 48, 5.6)),
    ...fine(...times(22, (i) => { const x = 30 + scatter(i) * 134; const y = 40 + scatter(i + 40) * 44; return Math.abs(x - 96) < 42 && Math.abs(y - 62) < 21 ? dot(x < 96 ? 40 + scatter(i) * 12 : 150 + scatter(i) * 12, 62 + scatter(i + 9) * 18, 1.4) : dot(x, y, 1.4); })),
    ...tube([190, 62, 214, 46, 240, 74, 266, 48, 292, 72, 320, 52], 2), rect(184, 57, 8, 10),
  ], { flips: 'x', tap: [300, 113] }),
  phage: drawing('噬菌體', 180, 250, () => [
    poly(90, 4, 130, 26, 130, 72, 90, 96, 50, 72, 50, 26), ...fine(line(50, 26, 90, 46, 130, 26), line(90, 46, 90, 96), line(90, 4, 90, 46), line(50, 72, 90, 46, 130, 72)), rect(80, 96, 20, 6), rect(82, 102, 16, 76), ...fine(...times(12, (i) => through(82, 106 + i * 6, 90, 109 + i * 6, 98, 106 + i * 6))),
    poly(72, 178, 108, 178, 114, 188, 66, 188), ...[-1, 1].flatMap((s) => [line(90 + s * 20, 183, 90 + s * 46, 140, 90 + s * 84, 236), line(90 + s * 14, 184, 90 + s * 28, 130, 90 + s * 52, 244), ...fine(line(90 + s * 7, 188, 90 + s * 11, 202), line(90 + s * 17, 188, 90 + s * 23, 200))]),
  ], { tap: [158, 220] }),
  envelopedVirus: drawing('有套膜病毒', 190, 190, () => [...spikes(95, 95, 66, 16), ellipse(95, 95, 66), ...fine(ellipse(95, 95, 58)), blob(95, 46, 128, 58, 134, 92, 124, 128, 95, 144, 66, 128, 56, 92, 62, 58), ...[[70, 74, 82, 64, 96, 78, 110, 64, 122, 80, 108, 90, 92, 84, 76, 92], [72, 112, 84, 102, 98, 116, 112, 102, 120, 114, 104, 126, 88, 120]].map((v) => through(...v)), ...fine(dot(84, 98, 4), dot(106, 98, 4))], { tap: [200, 200] }),
  mitochondrion: drawing('粒線體', 300, 150, () => [...mitochondrion(150, 75, 296, 0, 8), ...fine(...dots(2, 46, 62, 78, 100, 122, 52, 160, 98, 196, 54, 232, 92, 258, 64), ellipse(104, 76, 7, 4))], { tap: [270, 135] }),
  chloroplast: drawing('葉綠體', 300, 150, () => [...chloroplast(150, 75, 296, 0), ...fine(ellipse(118, 126, 11, 6), ellipse(118, 126, 6, 3), ellipse(262, 76, 6, 9), ...dots(1.8, 34, 64, 52, 96, 92, 34, 146, 28, 204, 104, 226, 40, 170, 120, 88, 112))], { tap: [270, 135] }),
  nucleusFigure: drawing('細胞核', 210, 200, () => [...nucleus(100, 100, 74), ...roughER(100, 100, 74, -50, 62, 2)], { tap: [210, 200] }),
  endoplasmicReticulum: drawing('內質網', 270, 200, () => [
    arc(6, 100, 70, 84, -62, 62), ...fine(arc(6, 100, 64, 78, -62, 62)),
    ...times(4, (i) => { const r = 86 + i * 20; const [a, b] = [-44 + i * 5, 46 - i * 4]; const edge = (s: number, k: number) => arcPoints(6, 100, r + s, (r + s) * 1.06, k > 0 ? a : b, k > 0 ? b : a); return [loop(...edge(0, 1), ...edge(9, -1)), ...fine(...times(Math.floor((b - a) / 9), (k) => [dot(6 + (r + 11.4) * Math.cos(radians(a + 5 + k * 9)), 100 + (r + 11.4) * 1.06 * Math.sin(radians(a + 5 + k * 9)), 1.7), dot(6 + (r - 2.4) * Math.cos(radians(a + 9 + k * 9)), 100 + (r - 2.4) * 1.06 * Math.sin(radians(a + 9 + k * 9)), 1.7)]).flat())]; }).flat(),
    ...tube([152, 70, 176, 56, 200, 66, 196, 88, 220, 96, 244, 82, 262, 96], 6), ...tube([152, 124, 176, 138, 196, 122, 222, 130, 232, 152, 214, 168, 190, 160, 176, 138], 6), ...tube([200, 66, 212, 44, 236, 44], 6), ...tube([232, 152, 252, 148], 6), ellipse(252, 60, 7), ellipse(250, 120, 7),
  ], { flips: 'x', tap: [250, 185] }),
  golgi: drawing('高基氏體', 230, 180, () => golgi(115, 84, 168, 0), { tap: [230, 180] }),
  ribosomes: drawing('核糖體', 200, 150, () => [...ribosome(100, 84, 68), ...fine(line(0, 92, 200, 92)), ...fine(ellipse(76, 62, 12, 20), ellipse(104, 62, 12, 20)), ...dots(5, 98, 20, 110, 12, 122, 16, 132, 8, 144, 12, 154, 4)], { tap: [200, 150] }),
  centrioles: drawing('中心粒', 220, 170, () => {
    const triplets = (x: number, y: number, r: number) => times(9, (i) => { const [cx, cy] = polar(x, y, r, i * 40); const [dx, dy] = polar(0, 0, 1, i * 40 + 58); return [-1, 0, 1].map((k) => dot(cx + dx * k * 8.4, cy + dy * k * 8.4, 4.2)); }).flat();
    return [...triplets(64, 68, 46), ...fine(ellipse(64, 68, 8), ...times(9, (i) => line(...polar(64, 68, 8, i * 40), ...polar(64, 68, 38, i * 40)))), ellipse(206, 118, 12, 40), ...[-1, 1].map((s) => line(126, 118 + s * 40, 206, 118 + s * 40)), arc(126, 118, 12, 40, 90, 270), ...fine(...times(9, (i) => { const y = 118 - 34 + i * 8.5; const dx = 12 * Math.sqrt(Math.max(0, 1 - ((y - 118) / 40) ** 2)); return line(126 - dx, y, 206 - dx, y); }), ...times(9, (i) => dot(206 + 8 * Math.cos(radians(i * 40)), 118 + 31 * Math.sin(radians(i * 40)), 2.4)))];
  }, { tap: [220, 170] }),
  membrane: drawing('細胞膜', 320, 130, () => [
    ...bilayer(0, 320, 38, (x) => (x > 66 && x < 116) || (x > 188 && x < 222) || (x > 262 && x < 288)),
    blob(70, 22, 80, 18, 88, 30, 86, 60, 88, 92, 80, 104, 69, 100, 66, 60), blob(112, 22, 102, 18, 94, 30, 96, 60, 94, 92, 102, 104, 113, 100, 116, 60), ...fine(...dots(2.6, 91, 8, 91, 44, 91, 76, 91, 116, 84, 4)),
    blob(192, 30, 204, 24, 218, 30, 221, 60, 216, 92, 204, 98, 192, 90, 188, 60), line(204, 24, 204, 16), ...[[204, 12], [197, 5], [211, 5], [204, 0]].map(([x, y]) => poly(...times(6, (i) => polar(x, y, 4, i * 60)).flat())),
    blob(266, 78, 276, 72, 288, 80, 288, 98, 276, 106, 264, 98), ...lipid(271, 38, 1), ...lipid(281, 38, 1), ...[[142, 50], [240, 72]].map(([x, y]) => poly(x - 3, y, x + 3, y - 2, x + 4, y + 8, x, y + 12, x - 4, y + 8)),
  ], { tap: [300, 122] }),
  membraneTransport: drawing('膜的運輸', 320, 150, () => [
    ...bilayer(0, 320, 50, (x) => (x > 92 && x < 138) || (x > 176 && x < 222) || (x > 256 && x < 306)),
    ...fine(...dots(3, 36, 10, 52, 20, 24, 26, 60, 6, 44, 132)), ...arrow(44, 30, 44, 118, 8),
    blob(96, 42, 106, 38, 112, 50, 110, 73, 112, 96, 106, 108, 95, 104, 92, 73), blob(134, 42, 124, 38, 118, 50, 120, 73, 118, 96, 124, 108, 135, 104, 138, 73), ...arrow(115, 14, 115, 128, 8), ...fine(...dots(3, 104, 14, 126, 20, 100, 26, 126, 132)),
    blob(180, 40, 188, 36, 192, 56, 199, 70, 206, 56, 210, 36, 218, 40, 222, 73, 216, 104, 199, 110, 182, 104, 176, 73), ...fine(poly(192, 30, 206, 30, 199, 44), poly(180, 8, 194, 8, 187, 20), poly(206, 4, 220, 4, 213, 16)), ...arrow(199, 52, 199, 132, 8).slice(1), line(199, 112, 199, 132),
    blob(260, 42, 281, 36, 302, 42, 306, 73, 300, 104, 281, 110, 262, 104, 256, 73), ...arrow(281, 128, 281, 16, 8), ...text('ATP', 281, 144, 11), ...fine(...dots(3, 266, 10, 296, 14, 262, 22, 294, 28)),
  ], { tap: [300, 141] }),
  endocytosis: drawing('胞吞作用', 300, 120, () => [
    through(0, 40, 40, 40, 56, 44, 60, 60, 74, 70, 88, 60, 92, 44, 108, 40, 126, 40, 138, 44, 138, 62, 128, 78, 138, 94, 156, 98, 172, 92, 180, 78, 170, 62, 170, 44, 182, 40, 300, 40), ...fine(through(0, 46, 36, 46, 50, 50, 55, 64, 74, 77, 93, 64, 98, 50, 112, 46, 132, 48, 131, 60, 121, 78, 133, 99, 156, 105, 177, 97, 187, 78, 177, 60, 176, 48, 186, 46, 300, 46)),
    ellipse(246, 86, 25), ...fine(ellipse(246, 86, 20)), ...[[68, 56], [78, 60], [72, 46], [82, 48], [146, 74], [160, 72], [154, 84], [148, 88], [164, 84], [238, 80], [250, 78], [246, 92], [256, 90], [236, 92], [40, 20], [60, 14], [84, 22], [150, 18], [164, 28]].map(([x, y]) => dot(x, y, 3)),
  ], { tap: [290, 116] }),
  exocytosis: drawing('胞吐作用', 300, 120, () => [
    through(0, 40, 118, 40, 130, 44, 130, 62, 120, 78, 130, 94, 148, 98, 164, 92, 172, 78, 162, 62, 162, 44, 174, 40, 192, 40, 208, 44, 212, 60, 226, 70, 240, 60, 244, 44, 260, 40, 300, 40), ...fine(through(0, 46, 112, 46, 124, 48, 123, 60, 113, 78, 125, 99, 148, 105, 169, 97, 179, 78, 169, 60, 168, 48, 178, 46, 190, 46, 202, 50, 207, 64, 226, 77, 245, 64, 250, 50, 264, 46, 300, 46)),
    ellipse(54, 86, 25), ...fine(ellipse(54, 86, 20)), ...[[46, 80], [58, 78], [54, 92], [64, 90], [44, 92], [138, 74], [152, 72], [146, 84], [140, 88], [156, 84], [146, 30], [220, 50], [232, 48], [226, 36], [214, 26], [236, 20], [224, 10], [248, 8], [204, 12]].map(([x, y]) => dot(x, y, 3)),
  ], { tap: [290, 116] }),
  plasmolysis: drawing('質壁分離', 300, 130, () => [0, 1].flatMap((k) => { const x = k * 158; return [rounded(x, 4, 140, 122, 12), ...fine(rounded(x + 6, 10, 128, 110, 9)), ...(k ? [blob(x + 46, 34, x + 70, 26, x + 96, 32, x + 108, 52, x + 112, 76, x + 98, 98, x + 70, 104, x + 44, 96, x + 30, 74, x + 34, 50), blob(x + 64, 50, x + 86, 48, x + 98, 64, x + 92, 84, x + 72, 88, x + 60, 72), ellipse(x + 46, 72, 9), ...fine(ellipse(x + 48, 73, 3)), ...fine(...[[46, 34, 10, 14], [96, 32, 130, 14], [112, 76, 133, 80], [98, 98, 128, 116], [44, 96, 12, 116], [30, 74, 7, 76]].map(([a, b, c, d]) => line(x + a, b, x + c, d)))] : [rounded(x + 9, 13, 122, 104, 8), blob(x + 38, 24, x + 76, 20, x + 116, 28, x + 122, 66, x + 114, 104, x + 74, 110, x + 38, 104, x + 32, 66), ellipse(x + 20, 64, 9), ...fine(ellipse(x + 22, 65, 3))])]; }), { tap: [290, 126] }),

  interphase: drawing('間期', 180, 160, () => [cell(90, 80, 84, 74), ...nucleus(86, 84, 40), ...centriole(128, 30, 20, 0.7), ...centriole(138, 38, 110, 0.7)], { tap: [180, 160] }),
  prophase: drawing('前期', 200, 160, () => [cell(100, 80, 94, 74), dashed(ellipse(100, 80, 48)), ...chromosome(82, 64, 19, 24, 0.4), ...chromosome(118, 66, 17, -34, -0.4), ...chromosome(88, 100, 17, 70, 0.3), ...chromosome(120, 98, 18, 12, -0.3), ...poles(30, 170, 80)], { tap: [200, 160] }),
  mitosis: drawing('中期', 220, 160, () => [cell(110, 80, 104, 74), ...spindle(34, 186, 80, 54), ...[28, 62, 98, 132].flatMap((y, i) => chromosome(110, y, 15, [8, -6, 6, -8][i], i % 2 ? 0.3 : -0.3)), ...poles(28, 192, 80)], { tap: [220, 160] }),
  anaphase: drawing('後期', 240, 150, () => [cell(120, 75, 114, 69), ...spindle(36, 204, 75, 44), ...[38, 62, 88, 112].flatMap((y, i) => { const lean = (i - 1.5) * 13; return [...pulled(84, 75 + (y - 75) * 0.86, 25, lean), ...pulled(156, 75 + (y - 75) * 0.86, 25, 180 - lean)]; }), ...poles(30, 210, 75)], { tap: [230, 144] }),
  telophase: drawing('末期', 260, 150, () => [blob(8, 75, 22, 34, 60, 12, 100, 18, 130, 46, 160, 18, 200, 12, 238, 34, 252, 75, 238, 116, 200, 138, 160, 132, 130, 104, 100, 132, 60, 138, 22, 116), ...[66, 194].flatMap((x) => [dashed(ellipse(x, 75, 32)), ...fine(...[[-10, -12], [8, -8], [-6, 10], [12, 12]].map(([dx, dy], i) => through(x + dx - 7, 75 + dy, x + dx - 1, 75 + dy - 6 + i, x + dx + 3, 75 + dy + 5, x + dx + 8, 75 + dy - 2)))]), ...fine(...[-16, -6, 4, 14].map((dy) => through(100, 75 + dy, 130, 75 + dy * 0.5, 160, 75 + dy))), ...centriole(24, 70, 90, 0.55), ...centriole(236, 70, 90, 0.55)], { tap: [240, 138] }),
  cellPlate: drawing('植物細胞質分裂', 260, 150, () => [rounded(0, 0, 260, 150, 12), ...fine(rounded(7, 7, 246, 136, 9)), ...times(10, (i) => ellipse(130, 22 + i * 12, 4.4, 4.8)), ...nucleus(62, 75, 32), ...nucleus(198, 75, 32), ...fine(...[30, 50, 70, 90, 110].map((y) => line(106, y, 124, y)), ...[30, 50, 70, 90, 110].map((y) => line(136, y, 154, y)))], { tap: [240, 138] }),
  tetrad: drawing('聯會與互換', 220, 190, () => {
    const arm = (x: number, lean: number) => tube([x + lean, 4, x, 50, x + lean * 0.4, 96, x, 140, x + lean, 184], 7, 'closed');
    return [...arm(30, -12), ...arm(50, 4), ...arm(78, -4), ...arm(98, 12), ellipse(40, 96, 9, 7), ellipse(88, 96, 9, 7), ...tube([142, 4, 150, 50, 152, 96, 150, 140, 142, 184], 7, 'closed'), ...tube([170, 4, 172, 40, 190, 62], 7), ...tube([192, 4, 190, 40, 172, 62, 172, 96, 172, 140, 168, 184], 7), ...tube([190, 62, 192, 96, 192, 140, 190, 184], 7), ...tube([214, 4, 212, 50, 210, 96, 212, 140, 218, 184], 7, 'closed')];
  }, { tap: [220, 190] }),
  meiosisOne: drawing('減數第一次分裂', 240, 150, () => [cell(120, 75, 114, 69), ...spindle(36, 204, 75, 50), ...[40, 75, 110].flatMap((y, i) => [...chromosome(108, y, [15, 12, 10][i], 88), ...chromosome(132, y, [15, 12, 10][i], 92)]), ...poles(30, 210, 75)], { tap: [230, 144] }),
  meiosisTwo: drawing('減數第二次分裂', 150, 220, () => [0, 1].flatMap((k) => { const y = 54 + k * 112; return [cell(75, y, 70, 50), ...spindle(22, 128, y, 34, 5), ...[-18, 0, 18].flatMap((d, i) => [...pulled(56, y + d, [18, 15, 13][i], d * 0.8), ...pulled(94, y + d, [18, 15, 13][i], 180 - d * 0.8)])]; }), { tap: [150, 220] }),
  cellCycle: drawing('細胞週期', 210, 210, () => [ellipse(105, 105, 98), ellipse(105, 105, 62), ...[-90, 60, 186, 244].map((a) => line(...polar(105, 105, 62, a), ...polar(105, 105, 98, a))), ...text('G_1', ...polar(105, 105, 80, -15), 18), ...letter('S', ...polar(105, 105, 80, 122), 18), ...text('G_2', ...polar(105, 105, 80, 215), 16), ...letter('M', ...polar(105, 105, 80, 257), 15), arc(105, 105, 44, 44, -60, 200), arrowhead(...polar(105, 105, 44, 200), radians(290), 11)], { tap: [200, 200] }),

  dna: drawing('DNA', 110, 320, () => turned(helix(312, 46, 2.25, 11), 54, 4, 90), { tap: [93, 270] }),
  chromosome: drawing('染色體', 130, 210, () => [...chromosome(65, 100, 92, 0), ellipse(65, 100, 9, 7), ...fine(...[-1, 1].flatMap((s) => [[-72, 0.07, 0.235], [-60, 0.065, 0.25], [-44, 0.055, 0.235], [-30, 0.04, 0.2], [32, 0.04, 0.215], [46, 0.055, 0.25], [64, 0.065, 0.265], [80, 0.08, 0.265]].map(([y, a, b]) => through(65 + s * a * 92, 100 + y, 65 + (s * (a + b) * 92) / 2, 100 + y + 2.5, 65 + s * b * 92, 100 + y))))], { tap: [130, 210] }),
  nucleosome: drawing('核小體', 300, 120, () => [0, 1, 2].flatMap((i) => { const x = 54 + i * 96; return [ellipse(x, 42, 32, 12), line(x - 32, 42, x - 32, 78), line(x + 32, 42, x + 32, 78), arc(x, 78, 32, 12, 0, 180), ...[54, 70].flatMap((y) => [arc(x, y, 37, 13, -12, 192), arc(x, y + 6, 37, 13, -12, 192)]), ...fine(line(x, 54, x, 90))]; }).concat(...[0, 1, 2, 3].map((i) => { const x = 6 + i * 96; return i === 0 ? tube([0, 44, 8, 46, 18, 54], 3) : i === 3 ? tube([282, 78, 290, 84, 300, 84], 3) : tube([x - 12, 78, x, 82, x + 8, 64, x + 12, 54], 3); })), { tap: [280, 112] }),
  replicationFork: drawing('DNA 複製叉', 300, 170, () => [
    ...strand(0, 110, 76, 1, 9, 8), ...strand(0, 110, 94, -1, 9, 8).slice(0, 1), through(110, 76, 130, 68, 150, 46, 176, 34, 300, 30), through(110, 94, 130, 102, 150, 124, 176, 136, 300, 140),
    ...fine(...times(13, (i) => line(180 + i * 9.4, 33.6 - i * 0.25, 180 + i * 9.4, 41.5))), line(178, 50, 292, 47), ...fine(...times(13, (i) => line(180 + i * 9.4, 42.5, 180 + i * 9.4, 49.6))), arrowhead(178, 50, Math.PI, 9), ...fine(...times(13, (i) => line(180 + i * 9.4, 136.4 + i * 0.25, 180 + i * 9.4, 128.5))), line(176, 120, 222, 121), line(238, 121.6, 296, 123), ...fine(...times(5, (i) => line(180 + i * 9.4, 127.5, 180 + i * 9.4, 120.4)), ...times(6, (i) => line(245 + i * 9.4, 128.5, 245 + i * 9.4, 122))), arrowhead(222, 121, 0.02, 9), arrowhead(296, 123, 0.02, 9),
    blob(100, 74, 112, 62, 130, 66, 140, 85, 130, 104, 112, 108, 100, 96), blob(158, 30, 172, 18, 190, 26, 192, 48, 178, 62, 160, 54), blob(218, 112, 232, 108, 244, 118, 244, 138, 230, 148, 216, 138),
  ], { flips: 'x', tap: [280, 159] }),
  transcription: drawing('轉錄', 300, 160, () => [
    ...strand(0, 92, 66, 1), ...strand(0, 92, 86, -1).slice(0, 1), ...strand(214, 300, 66, 1), ...strand(214, 300, 86, -1).slice(0, 1), through(92, 66, 112, 58, 130, 42, 154, 38, 178, 42, 196, 58, 214, 66), through(92, 86, 112, 92, 130, 98, 154, 100, 178, 98, 196, 92, 214, 86), ...fine(...times(7, (i) => line(128 + i * 9, 41, 128 + i * 9, 49)), ...times(7, (i) => line(128 + i * 9, 98, 128 + i * 9, 90))),
    blob(84, 70, 98, 32, 146, 16, 200, 26, 226, 62, 222, 102, 186, 124, 132, 124, 94, 108), line(128, 82, 184, 82), ...fine(...times(7, (i) => line(128 + i * 9, 82, 128 + i * 9, 89))), through(128, 82, 110, 82, 96, 100, 84, 124, 56, 136, 30, 132, 8, 148), ...arrow(240, 40, 284, 40, 9),
  ], { flips: 'x', tap: [280, 149] }),
  translation: drawing('轉譯', 300, 220, () => {
    const trna = (x: number, y: number): Outline[] => [...tube([x, y - 50, x, y - 24], 5), through(x - 5, y - 24, x - 22, y - 32, x - 26, y - 20, x - 16, y - 12, x - 6, y - 14, x - 6, y), through(x + 5, y - 24, x + 22, y - 32, x + 26, y - 20, x + 16, y - 12, x + 6, y - 14, x + 6, y), line(x - 9, y, x + 9, y), ...fine(...[-6, 0, 6].map((d) => line(x + d, y, x + d, y + 9)))];
    return [line(0, 178, 300, 178), ...fine(...times(33, (i) => line(5 + i * 9, 178, 5 + i * 9, 169))), blob(66, 166, 62, 110, 88, 66, 150, 48, 210, 66, 236, 112, 230, 166, 150, 170), blob(60, 184, 110, 190, 190, 190, 238, 184, 230, 208, 150, 218, 70, 208), ...trna(122, 158), ...trna(178, 158), ...trna(272, 110), dot(178, 100, 8), dot(272, 52, 8), ...[[122, 100], [108, 88], [96, 74], [90, 56], [80, 40], [64, 32], [48, 24], [34, 12]].map(([x, y]) => dot(x, y, 8)), ...arrow(250, 200, 294, 200, 9)];
  }, { tap: [270, 198] }),
  tRNA: drawing('tRNA', 190, 220, () => {
    const pairs = (x0: number, y0: number, dx: number, dy: number, n: number, wx: number, wy: number) => fine(...times(n, (i) => line(x0 + dx * i, y0 + dy * i, x0 + dx * i + wx, y0 + dy * i + wy)));
    return [line(88, 6, 88, 66), line(104, 22, 104, 66), line(88, 66, 62, 66), ...pairs(88, 26, 0, 8, 5, 16, 0), line(62, 82, 88, 86), through(62, 66, 44, 60, 30, 48, 12, 54, 6, 74, 14, 94, 32, 98, 46, 88, 62, 82), ...pairs(66, 66, 7, 0, 3, 0, 16), line(104, 66, 128, 70), through(128, 70, 146, 62, 160, 50, 178, 56, 184, 76, 176, 96, 158, 98, 144, 90, 128, 86), line(128, 86, 116, 88), ...pairs(110, 69, 7, 1, 3, 0, 16), through(116, 88, 122, 100, 134, 104, 136, 116, 124, 122, 112, 116), line(112, 116, 104, 120, 104, 158), line(88, 86, 88, 158), ...pairs(88, 126, 0, 8, 4, 16, 0), through(88, 158, 74, 166, 66, 182, 74, 200, 86, 206), through(104, 158, 118, 166, 126, 182, 118, 200, 106, 206), line(86, 206, 106, 206), ...fine(line(88, 206, 88, 218), line(96, 206, 96, 218), line(104, 206, 104, 218)), ellipse(88, 2, 6, 5)];
  }, { tap: [190, 220] }),
  codonStrand: drawing('mRNA 密碼子', 300, 60, () => [line(0, 20, 300, 20), ...times(18, (i) => [line(12 + i * 16.2, 20, 12 + i * 16.2, 32), ...text('AUGGCUUACGAAUUCUAA'[i], 12 + i * 16.2, 42, 11)]).flat(), ...fine(...times(6, (i) => line(6 + i * 48.6, 54, 6 + i * 48.6, 58, 50 + i * 48.6, 58, 50 + i * 48.6, 54)))], { tap: [290, 58] }),
  plasmid: drawing('質體', 170, 170, () => [ellipse(85, 85, 76), ellipse(85, 85, 68), ...[[20, 74], [196, 236]].flatMap(([a, b]) => [line(...polar(85, 85, 62, a), ...polar(85, 85, 82, a)), line(...polar(85, 85, 62, b), ...polar(85, 85, 82, b)), arc(85, 85, 62, 62, a, b), arc(85, 85, 82, 82, a, b)]), ...fine(...[-70, -50].map((a) => line(...polar(85, 85, 64, a), ...polar(85, 85, 84, a))), ...times(24, (i) => line(...polar(85, 85, 68, i * 15), ...polar(85, 85, 76, i * 15))))], { tap: [180, 180] }),
  recombinant: drawing('重組 DNA', 320, 130, () => [arc(56, 65, 50, 50, 24, 336), arc(56, 65, 42, 42, 30, 330), line(...polar(56, 65, 50, 24), ...polar(56, 65, 42, 30)), line(...polar(56, 65, 50, 336), ...polar(56, 65, 42, 330)), ...letter('+', 124, 65, 14), line(144, 58, 184, 58, 184, 64, 194, 64, 194, 72, 154, 72, 154, 66, 144, 66, 144, 58), ...fine(...times(4, (i) => line(158 + i * 8, 59, 158 + i * 8, 72))), ...arrow(204, 65, 224, 65, 8), arc(276, 65, 42, 42, -148, 148), arc(276, 65, 34, 34, -144, 144), line(...polar(276, 65, 42, 148), ...polar(276, 65, 34, 144)), line(...polar(276, 65, 42, -148), ...polar(276, 65, 34, -144)), arc(276, 65, 42, 42, 148, 212), arc(276, 65, 34, 34, 144, 216), ...fine(...times(5, (i) => line(...polar(276, 65, 34, 156 + i * 12), ...polar(276, 65, 42, 156 + i * 12))))], { tap: [300, 122] }),
  operon: drawing('乳糖操縱組', 320, 110, () => [...[[0, 10], [56, 84], [120, 126], [158, 166], [212, 216], [262, 266], [312, 320]].flatMap(([a, b]) => [line(a, 64, b, 64), line(a, 74, b, 74)]), ...[[10, 46], [84, 36], [126, 32], [166, 46], [216, 46], [266, 46]].map(([x, w]) => rect(x, 58, w, 22)), blob(126, 56, 124, 36, 134, 26, 150, 28, 160, 40, 158, 56, 148, 50, 138, 50), blob(82, 54, 78, 34, 92, 20, 112, 24, 122, 40, 120, 54, 102, 58), ...text('I', 33, 69, 12), ...text('P', 102, 69, 12), ...text('O', 142, 69, 12), ...text('Z', 189, 69, 12), ...text('Y', 239, 69, 12), ...text('A', 289, 69, 12), ...arrow(166, 98, 312, 98, 8)], { tap: [300, 103] }),
  gel: drawing('膠體電泳', 200, 190, () => [rounded(20, 4, 160, 180, 6), ...times(5, (i) => rect(32 + i * 29, 14, 20, 7)), ...[[40, 54, 66, 82, 96, 112, 130, 150], [66, 130], [54, 96], [66, 96, 130], [82, 150]].flatMap((ys, i) => ys.map((y) => rounded(32 + i * 29, y, 20, 5, 2.4))), ...letter('-', 8, 16, 14), ...letter('+', 8, 174, 14), ...fine(...arrow(192, 30, 192, 160, 8))], { tap: [190, 180] }),
  atp: drawing('ATP', 290, 130, () => [
    ...[26, 74, 122].flatMap((x) => [dot(x, 52, 17), ...letter('P', x, 52, 16)]), ...fine(...[50, 98].map((x) => curve(plot(12, (t) => [x - 7 + 14 * t, 52 - 4 * Math.sin(t * 2 * Math.PI)])))), line(139, 52, 156, 62), poly(156, 76, 184, 58, 212, 76, 202, 108, 166, 108), line(156, 62, 156, 76), line(212, 76, 224, 62),
    poly(224, 62, 220, 44, 234, 32, 246, 42, 242, 60), poly(246, 42, 264, 34, 280, 44, 278, 62, 262, 70, 242, 60), line(264, 34, 266, 18), ...text('NH_2', 276, 8, 11),
  ], { tap: [270, 121] }),
  krebsCycle: drawing('克氏循環', 220, 220, () => [...times(8, (i) => [arc(110, 110, 76, 76, i * 45 - 90 + 10, i * 45 - 90 + 35), arrowhead(...polar(110, 110, 76, i * 45 - 90 + 36), radians(i * 45 - 90 + 126), 9), ...times([6, 6, 5, 4, 4, 4, 4, 4][i], (k) => dot(...polar(110, 110, 76 - 7.5 + (k % 2) * 15, i * 45 - 90 - 5 + Math.floor(k / 2) * 5), 3.2))]).flat(), ...arrow(110, 0, 110, 22, 8), ...[0, 1, 2, 4, 6].flatMap((i) => { const a = i * 45 - 90 + 22; return arrow(...polar(110, 110, 84, a), ...polar(110, 110, 104, a + 14), 7); })], { tap: [200, 200] }),
  calvinCycle: drawing('卡爾文循環', 220, 220, () => [...[0, 1, 2].flatMap((i) => [arc(110, 110, 72, 72, i * 120 - 90 + 16, i * 120 - 90 + 102), arrowhead(...polar(110, 110, 72, i * 120 - 90 + 103), radians(i * 120 - 90 + 193), 11), ...times([5, 3, 3][i], (k) => dot(...polar(110, 110, 72, i * 120 - 90 + (k - ([5, 3, 3][i] - 1) / 2) * 7), 4.2))]), ...arrow(160, 4, 146, 36, 9), ...arrow(44, 176, 14, 210, 9), ...arrow(210, 110, 184, 110, 9), ...text('CO_2', 186, 10, 13), ...text('ATP', 206, 96, 11)], { tap: [200, 200] }),
  electronTransport: drawing('電子傳遞鏈', 330, 150, () => [
    ...bilayer(0, 330, 52, (x) => [[24, 62], [96, 134], [168, 206], [254, 300]].some(([a, b]) => x > a && x < b)),
    blob(28, 44, 44, 36, 60, 46, 62, 75, 56, 106, 42, 112, 28, 104, 24, 75), blob(100, 42, 116, 36, 130, 44, 134, 75, 130, 106, 114, 112, 100, 104, 96, 75), blob(172, 42, 188, 36, 202, 44, 206, 75, 202, 106, 186, 112, 172, 104, 168, 75), ellipse(80, 75, 8), ellipse(150, 42, 9, 7),
    rect(264, 46, 26, 58), line(277, 104, 277, 118), ...times(5, (i) => ellipse(257 + i * 10, 130, 8, 13)), ...fine(through(36, 88, 60, 84, 80, 76, 104, 70, 120, 56, 148, 42, 176, 54, 186, 80), ...[43, 115, 187].flatMap((x) => arrow(x, 104, x, 18, 7))), ...[43, 115, 187].flatMap((x) => text('H^+', x, 8, 12)), ...arrow(277, 12, 277, 92, 9),
  ], { tap: [310, 141] }),
  enzyme: drawing('酵素與受質', 240, 150, () => [blob(20, 90, 8, 60, 26, 30, 58, 18, 84, 26, 94, 44, 92, 58, 104, 64, 110, 54, 122, 52, 128, 62, 140, 60, 142, 42, 156, 30, 176, 44, 182, 76, 168, 112, 130, 136, 80, 138, 40, 122), blob(94, 10, 112, 2, 138, 4, 142, 18, 138, 32, 128, 36, 122, 26, 110, 28, 104, 38, 94, 32), ...fine(through(34, 60, 48, 48, 62, 58, 54, 76, 70, 86, 88, 76), through(64, 112, 86, 104, 104, 116, 124, 104, 148, 106), through(152, 60, 164, 72, 154, 86)), ...fine(...arrow(118, 40, 118, 50, 5))], { flips: 'x', tap: [220, 138] }),
  antibody: drawing('抗體', 220, 180, () => shift([
    ...[-1, 1].flatMap((s) => {
      const heavy = [[10, 190, 0], [10, 150, 0], [34, 98, 40], [58, 62, 40]] as const;
      const light = [[62, 104, 40], [86, 68, 40]] as const;
      return [...heavy, ...light].map(([dx, y, lean]) => { const outline = turned([blob(-20, 0, -14, -10, 0, -11, 14, -10, 20, 0, 14, 10, 0, 11, -14, 10)], 0, 0, 90 + lean)[0]; return { ...outline, pts: outline.pts.map((v, i) => (i % 2 ? y + v : 100 + s * (dx + 4 + v))) }; });
    }),
    ...fine(line(92, 126, 108, 126), line(92, 132, 108, 132), ...[-1, 1].flatMap((s) => [line(100 + s * 12, 130, 100 + s * 24, 113), line(100 + s * 16, 130, 100 + s * 29, 115)])), ...fine(...[-1, 1].flatMap((s) => [line(100 + s * 72, 36, 100 + s * 80, 42), line(100 + s * 78, 32, 100 + s * 86, 38), line(100 + s * 99, 44, 100 + s * 106, 50)])),
  ], 10, -26), { tap: [200, 164] }),

  neuron: drawing('神經元', 360, 170, () => [
    // Cell body and its branching dendrites, in one outline.
    blob(60, 62, 54, 46, 42, 34, 28, 30, 10, 32, 26, 25, 30, 18, 22, 4, 36, 16, 48, 28, 58, 32, 62, 18, 56, 4, 68, 14, 74, 8, 72, 24, 76, 40, 88, 50, 98, 64, 112, 72, 126, 76, 126, 84, 110, 88, 98, 98, 90, 112, 94, 130, 108, 142, 90, 136, 92, 156, 82, 138, 74, 120, 62, 118, 48, 130, 44, 150, 38, 132, 20, 142, 36, 122, 48, 108, 46, 96, 30, 96, 8, 108, 20, 94, 0, 86, 24, 86, 44, 82),
    ellipse(76, 80, 13), ...fine(ellipse(78, 81, 4), ...dots(1.3, 58, 74, 62, 98, 90, 66, 94, 84, 82, 102, 70, 58, 56, 88)),
    // Axon in its wraps, a Schwann cell's nucleus on each.
    ...[132, 180, 228].flatMap((x, i) => [blob(x, 80, x + 3, 71, x + 20, 69, x + 38, 71, x + 42, 80, x + 38, 89, x + 20, 91, x + 3, 89), ...fine(line(x + 2, 77, x + 40, 77), line(x + 2, 83, x + 40, 83)), ellipse(x + 20, 68, 6, 2.6), line(x + 42, 77, x + 48 + (i === 2 ? 2 : 0), 77), line(x + 42, 83, x + 48 + (i === 2 ? 2 : 0), 83)]), line(126, 77, 132, 77), line(126, 83, 132, 83),
    // Ends with their buttons.
    ...tube([278, 80, 296, 70, 312, 50, 330, 36], (t) => 3 - 1.4 * t), ...tube([278, 80, 304, 80, 326, 78, 342, 76], (t) => 3 - 1.4 * t), ...tube([278, 80, 296, 92, 312, 114, 330, 128], (t) => 3 - 1.4 * t), ...tube([306, 58, 320, 60, 332, 56], 1.5), ...tube([306, 105, 322, 102, 336, 104], 1.5), ...[[335, 32], [348, 76], [335, 132], [337, 55], [341, 104]].map(([x, y]) => ellipse(x, y, 6, 5)),
  ], { flips: 'x', tap: [320, 151] }),
  synapse: drawing('突觸', 240, 250, () => [
    through(92, 0, 94, 34, 84, 58, 54, 76, 36, 104, 42, 132, 66, 146, 120, 150, 174, 146, 198, 132, 204, 104, 186, 76, 156, 58, 146, 34, 148, 0), ...fine(line(112, 0, 112, 40), line(120, 0, 120, 44), line(128, 0, 128, 40)), ...mitochondrion(84, 92, 44, -36, 4),
    ...([[120, 74], [142, 82], [162, 96], [124, 98], [146, 106], [172, 118], [106, 118], [128, 124], [150, 130], [74, 124]] as const).flatMap(([x, y], i) => [dot(x, y, 9), ...fine(...dots(1.3, x - 3, y - 2, x + 3, y - 3, x, y + 3, ...(i % 2 ? [x + 4, y + 2] : [])))]),
    // One lets its load go into the gap.
    through(94, 149, 98, 142, 92, 136, 94, 130, 103, 128, 110, 133, 108, 142, 112, 150), ...fine(...dots(1.8, 102, 138, 100, 150, 106, 158, 96, 162, 110, 166, 130, 160, 142, 166, 152, 158, 84, 160)),
    through(0, 196, 24, 180, 50, 174, 120, 176, 190, 174, 216, 180, 240, 196), ...fine(through(0, 204, 26, 188, 52, 182, 120, 184, 188, 182, 214, 188, 240, 204)), ...[66, 96, 126, 156, 180].flatMap((x) => [blob(x - 6, 168, x - 2, 166, x - 2, 190, x - 6, 192, x - 8, 180), blob(x + 6, 168, x + 2, 166, x + 2, 190, x + 6, 192, x + 8, 180)]), ...fine(...arrow(96, 200, 96, 222, 7), ...arrow(156, 200, 156, 222, 7)),
  ], { tap: [220, 229] }),
} satisfies Figures;
