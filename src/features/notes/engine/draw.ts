// Draws a page's items on a canvas whose units are page units.
import { getStroke } from 'perfect-freehand';

import type { ImageItem, InkColor, NoteItem, ShapeItem, StrokeItem, TapeItem, TextItem, Tone } from '../model';
import { inflate, itemRect, type Rect } from './geometry';
import { TONE_COLORS } from './paper';

type Context = CanvasRenderingContext2D;

export const TEXT_FONT = '-apple-system, "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif';
export const LINE_HEIGHT = 1.4;

export function resolveColor(color: InkColor, tone: Tone): string {
  return color === 'ink' ? TONE_COLORS[tone].ink : color;
}

/** A curve through the middles of the points, so a hand-drawn line has no corners. */
function smoothPath(pts: readonly number[], closed: boolean): Path2D {
  const path = new Path2D();
  const n = pts.length;
  if (n === 2) {
    path.moveTo(pts[0], pts[1]);
    path.lineTo(pts[0] + 0.01, pts[1]);
    return path;
  }
  if (closed) {
    path.moveTo((pts[n - 2] + pts[0]) / 2, (pts[n - 1] + pts[1]) / 2);
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      path.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[j]) / 2, (pts[i + 1] + pts[j + 1]) / 2);
    }
    path.closePath();
    return path;
  }
  path.moveTo(pts[0], pts[1]);
  for (let i = 2; i + 3 < n; i += 2) {
    path.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[i + 2]) / 2, (pts[i + 1] + pts[i + 3]) / 2);
  }
  path.lineTo(pts[n - 2], pts[n - 1]);
  return path;
}

function straightPath(pts: readonly number[], closed: boolean): Path2D {
  const path = new Path2D();
  path.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) path.lineTo(pts[i], pts[i + 1]);
  if (closed) path.closePath();
  return path;
}

/** A fountain pen's outline: wider under pressure, or when slow without a pressure to go by. */
function fountainPath(item: Pick<StrokeItem, 'pts' | 'pressures' | 'width'>): Path2D {
  const points: number[][] = [];
  for (let i = 0; i < item.pts.length; i += 2) points.push([item.pts[i], item.pts[i + 1], item.pressures?.[i / 2] ?? 0.5]);
  const outline = getStroke(points, {
    size: item.width * 1.9,
    thinning: 0.55,
    smoothing: 0.55,
    streamline: 0.35,
    simulatePressure: !item.pressures,
    last: true,
  });
  return smoothPath(outline.flat(), true);
}

/** What an item's ink covers: a fountain pen pressed hard is wider than its line width. */
export function paintedRect(item: NoteItem): Rect {
  const rect = itemRect(item);
  return item.type === 'stroke' && item.tool === 'fountain' ? inflate(rect, item.width) : rect;
}

const paths = new WeakMap<NoteItem, Path2D>();

function inkPath(item: StrokeItem | ShapeItem): Path2D {
  let path = paths.get(item);
  if (!path) {
    if (item.type === 'shape') path = item.smooth ? smoothPath(item.pts, item.closed) : straightPath(item.pts, item.closed);
    else path = item.tool === 'fountain' ? fountainPath(item) : smoothPath(item.pts, false);
    paths.set(item, path);
  }
  return path;
}

/** Whether highlighter lines darken the paper (light paper), as real ones do, or tint it. */
export const multiplies = (tone: Tone) => tone !== 'dark';

function drawInk(ctx: Context, item: StrokeItem | ShapeItem, tone: Tone) {
  const color = resolveColor(item.color, tone);
  const path = inkPath(item);
  if (item.type === 'stroke' && item.tool === 'fountain') {
    ctx.fillStyle = color;
    ctx.fill(path);
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = item.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (item.tool !== 'highlighter') {
    const dashed = item.type === 'shape' && item.dashed;
    if (dashed) ctx.setLineDash([4 + item.width, 4 + 2.5 * item.width]);
    ctx.stroke(path);
    if (dashed) ctx.setLineDash([]);
    return;
  }
  ctx.save();
  if (multiplies(tone)) ctx.globalCompositeOperation = 'multiply';
  else ctx.globalAlpha = 0.35;
  ctx.stroke(path);
  ctx.restore();
}

/** Lines of `text` at `size` no wider than `width`: Chinese breaks anywhere, words stay whole when they fit. */
export function layoutText(ctx: Context, text: string, size: number, width: number): string[] {
  ctx.font = `${size}px ${TEXT_FONT}`;
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.match(/[\u0021-\u024f]+|[\s\S]/gu) ?? []) {
      if (ctx.measureText(line + word).width <= width) {
        line += word;
        continue;
      }
      if (line !== '') out.push(line);
      line = '';
      for (const char of word === ' ' ? '' : word) {
        if (line !== '' && ctx.measureText(line + char).width > width) {
          out.push(line);
          line = '';
        }
        line += char;
      }
    }
    out.push(line);
  }
  return out;
}

export function textHeight(ctx: Context, text: string, size: number, width: number): number {
  return layoutText(ctx, text, size, width).length * size * LINE_HEIGHT;
}

function drawText(ctx: Context, item: TextItem, tone: Tone) {
  ctx.fillStyle = resolveColor(item.color, tone);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  layoutText(ctx, item.text, item.size, item.w).forEach((line, i) => {
    ctx.fillText(line, item.x, item.y + (i + 0.5) * item.size * LINE_HEIGHT);
  });
}

function drawImage(ctx: Context, item: ImageItem, image: CanvasImageSource | null | undefined, tone: Tone) {
  if (image) {
    ctx.drawImage(image, item.x, item.y, item.w, item.h);
    return;
  }
  const colors = TONE_COLORS[tone];
  ctx.fillStyle = colors.line;
  ctx.fillRect(item.x, item.y, item.w, item.h);
  // undefined is still loading; null is a photo whose file is gone.
  if (image === null) {
    ctx.fillStyle = colors.label;
    ctx.font = `16px ${TEXT_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('找不到圖片', item.x + item.w / 2, item.y + item.h / 2);
  }
}

/** A tape strip: solid while it covers, only its outline when opened. */
export function drawTape(ctx: Context, item: Pick<TapeItem, 'pts' | 'width' | 'color'>, open: boolean) {
  const [x0, y0, x1, y1] = item.pts;
  const length = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  const y = -item.width / 2;
  if (open) {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = item.color;
    ctx.fillRect(0, y, length, item.width);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(0, y, length, item.width);
  } else {
    ctx.fillStyle = item.color;
    ctx.fillRect(0, y, length, item.width);
    // Faint stripes, so it reads as tape and not as a filled box.
    ctx.beginPath();
    ctx.rect(0, y, length, item.width);
    ctx.clip();
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = -item.width; x < length; x += 14) {
      ctx.moveTo(x, y + item.width);
      ctx.lineTo(x + item.width, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawItem(ctx: Context, item: NoteItem, tone: Tone, image: (asset: string) => CanvasImageSource | null | undefined, open: boolean) {
  switch (item.type) {
    case 'stroke':
    case 'shape':
      drawInk(ctx, item, tone);
      break;
    case 'text':
      drawText(ctx, item, tone);
      break;
    case 'image':
      drawImage(ctx, item, image(item.asset), tone);
      break;
    case 'tape':
      drawTape(ctx, item, open);
      break;
  }
}
