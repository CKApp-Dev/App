import { describe, expect, test } from '@jest/globals';

import type { ImageItem, ShapeItem, StrokeItem } from '../model';
import { eraseLine, hit, itemRect, lassoed, pointsRect, recognizeShape, simplify, snapLine, touchesLine, transformItem, type InkItem } from './geometry';

let made = 0;
const id = () => `new${(made += 1)}`;

function stroke(pts: number[], changes: Partial<StrokeItem> = {}): StrokeItem {
  return { id: 's', type: 'stroke', tool: 'ball', color: 'ink', width: 2, pts, ...changes };
}
function shape(pts: number[], closed: boolean): ShapeItem {
  return { id: 'h', type: 'shape', tool: 'ball', color: 'ink', width: 2, pts, closed, smooth: false };
}
/** Points from corner to corner, `per` on each side, a little unsteady. */
function drawn(corners: [number, number][], per = 12, shake = 1.2): number[] {
  const pts: number[] = [];
  for (let c = 0; c + 1 < corners.length; c += 1) {
    for (let i = 0; i < per; i += 1) {
      const t = i / per;
      const wobble = shake * Math.sin(7 * c + 2.3 * i);
      pts.push(corners[c][0] + (corners[c + 1][0] - corners[c][0]) * t + wobble, corners[c][1] + (corners[c + 1][1] - corners[c][1]) * t - wobble);
    }
  }
  return [...pts, ...corners[corners.length - 1]];
}
function arc(cx: number, cy: number, rx: number, ry: number, turns = 1): number[] {
  return Array.from({ length: 49 }, (_, i) => {
    const t = (i / 48) * 2 * Math.PI * turns;
    return [cx + rx * Math.cos(t) + Math.sin(3 * i), cy + ry * Math.sin(t) + Math.cos(5 * i)];
  }).flat();
}
const xs = (item: InkItem) => item.pts.filter((_, i) => i % 2 === 0);

describe('eraser', () => {
  const line = stroke(Array.from({ length: 21 }, (_, i) => [i * 10, 50]).flat());

  test('a line it misses is the same object', () => {
    expect(eraseLine(line, [100, 80, 120, 80], 10, id)).toEqual([line]);
    expect(eraseLine(line, [100, 80, 120, 80], 10, id)[0]).toBe(line);
  });

  test('crossing a line leaves both sides', () => {
    const [left, right, ...rest] = eraseLine(line, [100, 0, 100, 100], 12, id);
    expect(rest).toEqual([]);
    expect(Math.max(...xs(left))).toBeLessThanOrEqual(88);
    expect(Math.max(...xs(left))).toBeGreaterThan(80);
    expect(Math.min(...xs(right))).toBeGreaterThanOrEqual(112);
    expect(new Set([left.id, right.id, line.id]).size).toBe(3);
  });

  test('a fast eraser does not jump over a line', () => {
    expect(touchesLine(stroke([50, 0, 50, 100]), [0, 50, 100, 50], 2)).toBe(true);
  });

  test('pressures stay with their points', () => {
    const pressed = stroke([0, 0, 100, 0, 200, 0], { pressures: [0.2, 0.5, 0.9] });
    for (const piece of eraseLine(pressed, [100, 0, 100, 0], 10, id)) {
      expect((piece as StrokeItem).pressures).toHaveLength(piece.pts.length / 2);
    }
  });

  test('a rectangle cut on one side is one open line with its other corners', () => {
    const [left, ...rest] = eraseLine(shape([0, 0, 200, 0, 200, 100, 0, 100], true), [100, 0, 100, 0], 10, id);
    expect(rest).toEqual([]);
    expect(left).toMatchObject({ type: 'shape', closed: false });
    expect(pointsRect(left.pts)).toEqual({ x: 0, y: 0, w: 200, h: 100 });
  });

  test('a dot goes whole', () => {
    expect(eraseLine(stroke([10, 10]), [10, 12, 10, 12], 6, id)).toEqual([]);
  });
});

describe('停筆成形', () => {
  test('a nearly level line becomes level', () => {
    expect(recognizeShape(drawn([[10, 100], [300, 108]]))).toEqual({ kind: 'line', pts: [10, 100, 300, 100], closed: false, smooth: false });
  });

  test('a slanted line keeps its slant', () => {
    expect(recognizeShape(drawn([[10, 10], [200, 150]]))?.pts).toEqual([10, 10, 200, 150]);
    expect(snapLine(0, 0, 2, 100)).toEqual([0, 0, 0, 100]);
  });

  test('a round loop becomes a circle, a flat one an ellipse', () => {
    const circle = recognizeShape(arc(200, 200, 80, 84))!;
    expect(circle.kind).toBe('ellipse');
    const box = pointsRect(circle.pts);
    expect(Math.abs(box.w - box.h)).toBeLessThan(0.3);
    const flat = pointsRect(recognizeShape(arc(200, 200, 120, 50))!.pts);
    expect(flat.w / flat.h).toBeGreaterThan(2);
  });

  test('a rectangle is squared up, wherever it was started', () => {
    for (const corners of [
      [[50, 50], [250, 54], [248, 160], [52, 158], [51, 52]],
      [[150, 50], [250, 52], [249, 160], [50, 158], [52, 51], [148, 50]],
    ] as [number, number][][]) {
      const found = recognizeShape(drawn(corners))!;
      expect(found.kind).toBe('polygon');
      expect(found.pts).toHaveLength(8);
      expect(found.pts[1]).toBe(found.pts[3]);
      expect(found.pts[2]).toBe(found.pts[4]);
    }
  });

  test('a triangle keeps three corners', () => {
    expect(recognizeShape(drawn([[100, 20], [200, 180], [20, 170], [98, 22]]))).toMatchObject({ kind: 'polygon', closed: true });
    expect(recognizeShape(drawn([[100, 20], [200, 180], [20, 170], [98, 22]]))!.pts).toHaveLength(6);
  });

  test('writing and scribbles are left alone', () => {
    expect(recognizeShape(drawn([[0, 0], [40, 60], [80, 0], [120, 60], [160, 0]]))).toBeNull();
    expect(recognizeShape(arc(100, 100, 40, 40, 3))).toBeNull();
    expect(recognizeShape([5, 5, 7, 7])).toBeNull();
  });
});

describe('selecting', () => {
  const lasso = [0, 0, 100, 0, 100, 100, 0, 100];

  test('the lasso takes what is mostly inside', () => {
    expect(lassoed(stroke([10, 10, 50, 50, 90, 90]), lasso)).toBe(true);
    expect(lassoed(stroke([90, 90, 150, 150, 200, 200]), lasso)).toBe(false);
    const photo: ImageItem = { id: 'i', type: 'image', asset: 'a', x: 40, y: 40, w: 100, h: 100 };
    expect(lassoed(photo, lasso)).toBe(true);
  });

  test('a tap near a line hits it', () => {
    expect(hit(stroke([0, 0, 100, 0]), 50, 6, 8)).toBe(true);
    expect(hit(stroke([0, 0, 100, 0]), 50, 16, 8)).toBe(false);
  });

  test('scaling keeps the corner and scales the line', () => {
    expect(transformItem(stroke([10, 10, 30, 20]), 2, 10, 10, 5, 0)).toMatchObject({ id: 's', pts: [15, 10, 55, 30], width: 4 });
  });
});

test('bounds include the line width', () => {
  expect(itemRect(stroke([10, 10, 20, 10], { width: 4 }))).toEqual({ x: 7, y: 7, w: 16, h: 6 });
});

test('simplify keeps the ends and the corner', () => {
  expect(simplify([0, 0, 5, 0.1, 10, 0, 10, 10], 1)).toEqual([0, 0, 10, 0, 10, 10]);
});
