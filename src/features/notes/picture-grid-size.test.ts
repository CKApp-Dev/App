import { expect, test } from '@jest/globals';

import { PICTURE_GRID, pictureGrid } from './picture-grid-size';

test('eight papers fit in rows of four on a phone and one row on a tablet', () => {
  expect(pictureGrid(358, 1, 8).columns).toBe(4);
  expect(pictureGrid(568, 1, 8).columns).toBe(8);
  expect(pictureGrid(358, 2, 8).columns).toBe(2);
});

test('a row never overflows, whatever the width', () => {
  for (let width = 280; width <= 700; width += 0.5) {
    const { columns, tile } = pictureGrid(width, 1, 8);
    expect(columns * tile + (columns - 1) * PICTURE_GRID.gap + 2 * PICTURE_GRID.padding).toBeLessThanOrEqual(width);
    expect(tile).toBeGreaterThanOrEqual(44);
  }
});
