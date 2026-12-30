// The covers a note can have instead of its first page: a design with the
// note's name on it, or a photo. In cover units: 240 × 340.
import type { CoverPattern } from '../model';
import { layoutText, TEXT_FONT } from './draw';

type Context = CanvasRenderingContext2D;

export const COVER_WIDTH = 240;
/** As tall as A4. */
export const COVER_HEIGHT = 340;

const W = COVER_WIDTH;
const H = COVER_HEIGHT;
const LIGHT = 'rgba(255, 255, 255, 0.22)';
const PAPER = '#FFFFFF';
const INK = '#16181D';

/** Up to `most` lines of `text`, the last one ending in … when there is more. */
function words(ctx: Context, text: string, size: number, weight: number, width: number, most: number): string[] {
  ctx.font = `${weight} ${size}px ${TEXT_FONT}`;
  const all = layoutText(ctx, text, size, width);
  if (all.length <= most) return all;
  const lines = all.slice(0, most);
  let last = lines[most - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = [...last].slice(0, -1).join('');
  lines[most - 1] = `${last}…`;
  return lines;
}

export function drawCoverDesign(ctx: Context, pattern: CoverPattern, color: string, title: string, folder: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = LIGHT;
  ctx.strokeStyle = LIGHT;
  // Where the name goes, and whether on a white label.
  let box = { x: 40, y: 70, w: 172, h: 112 };
  switch (pattern) {
    case 'label':
      // The spine of a notebook.
      ctx.fillRect(0, 0, 20, H);
      break;
    case 'band':
      ctx.fillRect(0, 34, W, 8);
      ctx.fillRect(0, 298, W, 8);
      box = { x: 0, y: 106, w: W, h: 128 };
      break;
    case 'stripes':
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let x = -H; x < W; x += 40) {
        ctx.moveTo(x, H);
        ctx.lineTo(x + H, 0);
      }
      ctx.stroke();
      box = { x: 24, y: 114, w: 192, h: 112 };
      break;
    case 'dots':
      ctx.beginPath();
      for (let row = 0; row * 24 < H + 12; row += 1) {
        for (let x = row % 2 ? 24 : 12; x < W + 6; x += 24) {
          ctx.moveTo(x + 5, 12 + row * 24);
          ctx.arc(x, 12 + row * 24, 5, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      box = { x: 24, y: 196, w: 192, h: 112 };
      break;
  }
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, box.w === W ? 0 : 8);
  ctx.fill();

  const size = 28;
  const small = 18;
  // Lines are broken by their regular width; bold letters are a little wider.
  const width = (box.w - 24) * 0.92;
  const lines = words(ctx, title, size, 700, width, 2);
  const [below] = folder ? words(ctx, folder, small, 400, width, 1) : [];
  const height = lines.length * size * 1.25 + (below ? small * 1.5 : 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const middle = box.x + box.w / 2;
  let y = box.y + (box.h - height) / 2;
  ctx.fillStyle = INK;
  ctx.font = `700 ${size}px ${TEXT_FONT}`;
  for (const line of lines) {
    ctx.fillText(line, middle, y + size * 0.625);
    y += size * 1.25;
  }
  if (below) {
    ctx.fillStyle = color;
    ctx.font = `600 ${small}px ${TEXT_FONT}`;
    ctx.fillText(below, middle, y + small * 0.8);
  }
}

/** The photo filling the cover, cut evenly at its sides or its ends. */
export function drawCoverPhoto(ctx: Context, image: HTMLImageElement) {
  const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
}
