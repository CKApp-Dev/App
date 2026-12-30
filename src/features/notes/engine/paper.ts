// The papers a page can be printed on (PAPERS in ../model.ts), in page units:
// 800 wide for A4, so about 3.8 units to a millimetre.
import type { NotePage, Tone } from '../model';

export interface ToneColors {
  paper: string;
  /** Ruled lines and grids. */
  line: string;
  /** Section borders. */
  border: string;
  /** Printed words. */
  label: string;
  /** What the colour 'ink' is on this paper. */
  ink: string;
}

export const TONE_COLORS: Record<Tone, ToneColors> = {
  white: { paper: '#FFFFFF', line: '#D3DCEB', border: '#9DAFCF', label: '#5F6F8F', ink: '#16181D' },
  cream: { paper: '#FBF5E4', line: '#E0D5B8', border: '#BFAE84', label: '#7A6B45', ink: '#1E1A12' },
  dark: { paper: '#1D1F25', line: '#353944', border: '#5B6274', label: '#A4ADC2', ink: '#F2F3F6' },
};

type Context = CanvasRenderingContext2D;

const MARGIN = 48;
const RULE = 32;
const GRID = 20;
const LABEL_FONT = '-apple-system, "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif';

/** How heavy the page now being drawn is printed: 1, or more for a small picture of it. */
let weight = 1;

function lines(ctx: Context, color: string, width: number, segments: readonly (readonly [number, number, number, number])[]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width * weight;
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of segments) {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  }
  ctx.stroke();
}

/** Ruled lines from y0 down to y1, both included when they fall on the pitch. */
function ruled(x0: number, x1: number, y0: number, y1: number, pitch = RULE) {
  const out: [number, number, number, number][] = [];
  for (let y = y0; y <= y1 + 0.01; y += pitch) out.push([x0, y, x1, y]);
  return out;
}

function label(ctx: Context, colors: ToneColors, text: string, x: number, y: number, size = 15) {
  ctx.fillStyle = colors.label;
  ctx.font = `500 ${size}px ${LABEL_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function box(ctx: Context, colors: ToneColors, x: number, y: number, w: number, h: number) {
  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 1.2 * weight;
  ctx.strokeRect(x, y, w, h);
}

function cornell(ctx: Context, colors: ToneColors, w: number, h: number) {
  const top = 96;
  const cue = 232;
  const summary = h - 208;
  lines(ctx, colors.line, 1, [
    ...ruled(cue + 16, w - MARGIN, top + 2 * RULE, summary - 12),
    ...ruled(MARGIN, w - MARGIN, summary + 2 * RULE, h - MARGIN),
  ]);
  lines(ctx, colors.border, 1.4, [[MARGIN, top, w - MARGIN, top], [cue, top, cue, summary], [MARGIN, summary, w - MARGIN, summary]]);
  label(ctx, colors, '主題', MARGIN, 82);
  label(ctx, colors, '日期', w - 200, 82);
  label(ctx, colors, '關鍵字・問題', MARGIN, top + 26);
  label(ctx, colors, '筆記', cue + 16, top + 26);
  label(ctx, colors, '總結', MARGIN, summary + 26);
}

function mistakes(ctx: Context, colors: ToneColors, w: number, h: number) {
  const right = w - MARGIN;
  const question = 96;
  const answers = 432;
  const why = 816;
  const middle = w / 2;
  label(ctx, colors, '科目', MARGIN, 76);
  label(ctx, colors, '出處', 250, 76);
  label(ctx, colors, '日期', 600, 76);
  lines(ctx, colors.line, 1, [[90, 80, 230, 80], [292, 80, 580, 80], [642, 80, right, 80]]);
  box(ctx, colors, MARGIN, question, right - MARGIN, answers - question - 16);
  label(ctx, colors, '題目', MARGIN + 14, question + 26);
  box(ctx, colors, MARGIN, answers, middle - MARGIN - 8, why - answers - 16);
  label(ctx, colors, '我的答案', MARGIN + 14, answers + 26);
  box(ctx, colors, middle + 8, answers, right - middle - 8, why - answers - 16);
  label(ctx, colors, '正確解法', middle + 22, answers + 26);
  label(ctx, colors, '為什麼錯', MARGIN, why + 26);
  ['觀念不熟', '計算錯誤', '看錯題目', '時間不夠'].forEach((reason, i) => {
    const x = MARGIN + 100 + i * 146;
    box(ctx, colors, x, why + 12, 17, 17);
    label(ctx, colors, reason, x + 26, why + 26);
  });
  label(ctx, colors, '下次要注意', MARGIN, why + 66);
  lines(ctx, colors.line, 1, ruled(MARGIN, right, why + 104, h - MARGIN));
}

function vocab(ctx: Context, colors: ToneColors, w: number, h: number) {
  const right = w - MARGIN;
  const top = 72;
  const row = 40;
  const columns = [MARGIN, 236, 304, 500];
  const rows = Math.floor((h - MARGIN - top) / row);
  const bottom = top + rows * row;
  lines(ctx, colors.line, 1, ruled(MARGIN, right, top + row, bottom - 1, row));
  lines(ctx, colors.border, 1.2, [
    ...columns.slice(1).map((x) => [x, top, x, bottom] as const),
    [MARGIN, top + row, right, top + row],
  ]);
  box(ctx, colors, MARGIN, top, right - MARGIN, rows * row);
  ['單字', '詞性', '意思', '例句'].forEach((text, i) => label(ctx, colors, text, columns[i] + 12, top + 26));
}

/** 作文稿紙: 20 columns of 25 characters, written top to bottom from the right. */
function essay(ctx: Context, colors: ToneColors, w: number, h: number) {
  const columns = 20;
  const rows = 25;
  const pitch = (w - 2 * MARGIN) / columns;
  const cell = pitch - 5;
  const row = Math.min(38, (h - 2 * 60) / rows);
  const top = (h - rows * row) / 2;
  const segments: [number, number, number, number][] = [];
  for (let c = 0; c < columns; c += 1) {
    const x = MARGIN + c * pitch + 2.5;
    segments.push([x, top, x, top + rows * row], [x + cell, top, x + cell, top + rows * row]);
    segments.push(...ruled(x, x + cell, top, top + rows * row, row));
  }
  lines(ctx, colors.border, 0.8, segments);
}

export function drawPaper(ctx: Context, page: NotePage, tone: Tone, print = 1) {
  const printed = TONE_COLORS[tone];
  // Shrunk to a thumbnail, the light rules would vanish.
  const colors = print > 1 ? { ...printed, line: printed.border } : printed;
  weight = print;
  const { w, h } = page;
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, w, h);
  // An imported PDF page covers the paper.
  if (page.background) return;
  switch (page.paper) {
    case 'lined':
      lines(ctx, colors.line, 1, ruled(0, w, 96, h - 24));
      break;
    case 'grid': {
      const segments = ruled(0, w, GRID, h, GRID);
      for (let x = GRID; x < w; x += GRID) segments.push([x, 0, x, h]);
      lines(ctx, colors.line, 0.8, segments);
      break;
    }
    case 'dots':
      ctx.fillStyle = colors.border;
      ctx.beginPath();
      for (let y = GRID; y < h; y += GRID) for (let x = GRID; x < w; x += GRID) ctx.rect(x - 0.9 * print, y - 0.9 * print, 1.8 * print, 1.8 * print);
      ctx.fill();
      break;
    case 'cornell':
      cornell(ctx, colors, w, h);
      break;
    case 'mistakes':
      mistakes(ctx, colors, w, h);
      break;
    case 'vocab':
      vocab(ctx, colors, w, h);
      break;
    case 'essay':
      essay(ctx, colors, w, h);
      break;
    case 'blank':
      break;
  }
}
