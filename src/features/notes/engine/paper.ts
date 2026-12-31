// The papers a page can be printed on (PAPERS in ../model.ts), in page units:
// 800 wide for A4, so about 3.8 units to a millimetre.
import { isAnswerSheet, type NotePage, type Tone } from '../model';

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

/** 作文稿紙 as it was before it followed the exam's: pages already written on keep it. */
function oldEssay(ctx: Context, colors: ToneColors, w: number, h: number) {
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

/** The inks 作文稿紙 is printed in, besides the tone's own. */
const SHEET_COLORS: Record<Tone, { grid: string; number: string; mark: string; red: string }> = {
  white: { grid: '#93CFA2', number: '#2F8F47', mark: '#E7F6EC', red: '#D92D20' },
  cream: { grid: '#93C08F', number: '#3A7D3F', mark: '#EBEFD6', red: '#C9301F' },
  dark: { grid: '#3A6B4A', number: '#7CC48F', mark: '#24312A', red: '#FF8A7A' },
};
const KAI = '"BiauKaiTC", "BiauKai", "Kaiti TC", "STKaiti", "PingFang TC", "Noto Serif CJK TC", "Noto Sans CJK TC", serif';
const MING = '"Times New Roman", "Songti TC", "PingFang TC", "Noto Serif CJK TC", "Noto Sans CJK TC", serif';

/** Words with their middle at (x, y). */
function centred(ctx: Context, text: string, x: number, y: number) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Words from top to bottom, the first centred at y. */
function vertical(ctx: Context, words: Iterable<string>, x: number, y: number, pitch: number) {
  let at = y;
  for (const word of words) {
    centred(ctx, word, x, at);
    at += pitch;
  }
}

const SHEET_NOTICE =
  '1.限在作答區內作答，並應標明題號，且依題號作答，本頁作答區共836格。2.請妥善分配作答時間。3.答題卷應保持清潔完整，不得污損、塗改或破壞應試號碼、條碼、姓名；作答區不得書寫考生姓名、應試號碼或與答案無關之文字或符號。';

/**
 * 作文稿紙: the answer sheet of the GSAT's 國寫 (大考中心's of 115), A3 on its
 * side with 38 columns of 22 characters in 1 cm squares, written top to bottom
 * from the right. The front is for 第一大題 and the back for 第二大題; the grid is
 * in the same place on both.
 */
function essay(ctx: Context, colors: ToneColors, tone: Tone, back: boolean) {
  const { grid, number, mark, red } = SHEET_COLORS[tone];
  const columns = 38;
  const rows = 22;
  const cell = 38;
  const left = 40;
  const top = 196;
  const right = left + columns * cell;
  const bottom = top + rows * cell;
  const edge = right + 54;
  const question = back ? '第二大題' : '第一大題';

  ctx.fillStyle = mark;
  ctx.font = `151px ${KAI}`;
  vertical(ctx, question, 1048, 378, 174);
  vertical(ctx, '作答區', 591, 378, 258);

  const segments = ruled(left, right, top, bottom, cell);
  for (let x = left; x <= right; x += cell) segments.push([x, top, x, bottom]);
  lines(ctx, grid, 0.8, segments);
  ctx.fillStyle = number;
  ctx.font = `13px ${MING}`;
  for (let c = 1; c <= columns; c += 1) {
    const x = right - (c - 0.5) * cell;
    centred(ctx, String(c), x, top - 7);
    centred(ctx, String(c), x, bottom + 9);
  }
  for (let r = 5; r <= rows; r += 5) {
    const y = top + (r - 0.5) * cell;
    centred(ctx, String(r), left - 11, y);
    centred(ctx, String(r), right + 9, y);
  }

  // Beside the first column: which question this is, and the rules.
  lines(ctx, colors.label, 0.7, [[right, top, edge, top], [edge, top, edge, bottom], [right, bottom, edge, bottom]]);
  ctx.fillStyle = colors.ink;
  ctx.font = `500 25px ${MING}`;
  vertical(ctx, `${question}作答區`, right + 36, top + 16, 25.2);
  ctx.font = `12px ${MING}`;
  const pitch = 12.3;
  vertical(ctx, '注意：', right + 43, top + 191, pitch);
  let x = right + 43;
  let y = top + 191 + 3.5 * pitch;
  // A number stays in one piece.
  for (const word of SHEET_NOTICE.match(/\d+\.?|\D/g) ?? []) {
    if (y > bottom - pitch / 2) {
      x -= 16.5;
      y = top + 191 + 4.5 * pitch;
    }
    centred(ctx, word, x, y);
    y += pitch;
  }

  ctx.font = `30px ${KAI}`;
  vertical(ctx, '學科能力測驗答題卷', edge + 27, top + 22, 44);
  vertical(ctx, '國語文寫作能力測驗', edge + 27, top + 22 + 10 * 44, 44);
  // Where the exam's has the year.
  ctx.font = `600 13px ${MING}`;
  centred(ctx, '練習', edge + 27, top + 22 + 9 * 44);
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.arc(edge + 27, top + 22 + 9 * 44, 18, 0, 2 * Math.PI);
  ctx.stroke();
  for (const markX of [46, edge + 2]) for (const markY of [45, 1070]) ctx.fillRect(markX, markY, 15, 15);

  // 從此寫起, over the first column.
  const first = right - cell / 2;
  ctx.fillStyle = red;
  ctx.font = `16px ${MING}`;
  vertical(ctx, question, right + 31, 115, 16);
  vertical(ctx, '從此寫起', right + 15, 115, 16);
  lines(ctx, red, 2, [[right + 4, 140, first, 140], [first, 139, first, 168]]);
  ctx.beginPath();
  ctx.moveTo(first - 5, 166);
  ctx.lineTo(first + 5, 166);
  ctx.lineTo(first, 176);
  ctx.fill();
  ctx.font = `600 15px ${KAI}`;
  vertical(ctx, back ? '正面為第一大題作答區' : '背面為第二大題作答區', left - 12, top + 570, 17);
  if (back) return;

  // Name and signature, on the front only.
  ctx.font = `bold 14px ${KAI}`;
  centred(ctx, '請 用 正 楷 簽 全 名', 1002, 125);
  box(ctx, colors, 829, 33, 287, 100);
  box(ctx, colors, 1140, 33, 287, 100);
  lines(ctx, colors.border, 1.2, [[829, 57, 1116, 57], [887, 57, 887, 133]]);
  ctx.fillStyle = colors.ink;
  ctx.font = `14px ${KAI}`;
  centred(ctx, '確認答題卷應試號碼與姓名正確無誤', 972.5, 46);
  ctx.font = `13px ${KAI}`;
  centred(ctx, '確認後', 858, 82);
  centred(ctx, '考生簽名', 858, 109);
  centred(ctx, '應試號碼、條碼、姓名（不得污損、塗改或破壞）', 1283.5, 23);
  ctx.textAlign = 'left';
  ctx.fillText('※考試開始鈴響起，經確認確為本人之應試號碼與姓名後，', 829, 149);
  ctx.fillText('於「確認後考生簽名」欄以正楷簽全名。', 842, 166);
}

/** `back` prints the back of a paper that has one (作文稿紙). */
export function drawPaper(ctx: Context, page: NotePage, tone: Tone, print = 1, back = false) {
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
      if (isAnswerSheet(page)) essay(ctx, colors, tone, back);
      else oldEssay(ctx, colors, w, h);
      break;
    case 'blank':
      break;
  }
}
