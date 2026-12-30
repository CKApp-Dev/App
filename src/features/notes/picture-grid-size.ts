// The sizes of the picture grid. Embedded needs its height up front.
import { PAGE_HEIGHT, PAGE_WIDTH } from './model';

export const PICTURE_GRID = { padding: 14, gap: 8, rowGap: 12, border: 2, inset: 3, font: 13, line: 18, labelGap: 4, maxFontScale: 1.8 } as const;

export function pictureGrid(width: number, fontScale: number, count: number) {
  const { padding, gap, rowGap, border, inset, line, labelGap, maxFontScale } = PICTURE_GRID;
  const text = Math.min(fontScale, maxFontScale);
  const columns = width >= 560 ? 8 : text > 1.3 ? 2 : 4;
  // Rounded down, or a fraction of a pixel would push the last tile to the next row.
  const tile = Math.max(1, Math.floor((width - 2 * padding - (columns - 1) * gap) / columns));
  const edge = 2 * (border + inset);
  const picture = Math.round(((tile - edge) * PAGE_HEIGHT) / PAGE_WIDTH) + edge;
  const rows = Math.ceil(count / columns);
  const height = Math.ceil(2 * padding + rows * (picture + labelGap + line * text) + (rows - 1) * rowGap);
  return { columns, tile, picture, height };
}
