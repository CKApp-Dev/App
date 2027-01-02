import { describe, expect, test } from '@jest/globals';

import type { ImageItem, ShapeItem, StrokeItem } from '../model';
import { eraseLine, hit, itemRect, lassoed, morph, pointsRect, recognizeShape, simplify, snapLine, touchesLine, transformItem, type InkItem } from './geometry';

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

  test('a slanted ellipse stays slanted', () => {
    const turned = (pts: number[], by: number) =>
      pts.map((_, i) => (i % 2 ? pts[i - 1] * Math.sin(by) + pts[i] * Math.cos(by) : pts[i] * Math.cos(by) - pts[i + 1] * Math.sin(by)));
    const found = recognizeShape(turned(arc(0, 0, 120, 50), 0.6))!;
    expect(found.kind).toBe('ellipse');
    const box = pointsRect(turned(found.pts, -0.6));
    expect(Math.abs(box.w - 240)).toBeLessThan(8);
    expect(Math.abs(box.h - 100)).toBeLessThan(8);
  });

  test('corners are where the sides meet, not where a quick hand rounded them off', () => {
    const rounded = [[70, 50], [230, 50], [245, 55], [250, 70], [250, 130], [245, 145], [230, 150], [70, 150], [55, 145], [50, 130], [50, 70], [55, 55], [70, 50]];
    const { x, y, w, h } = pointsRect(recognizeShape(drawn(rounded as [number, number][], 8, 0.5))!.pts);
    for (const [is, meant] of [[x, 50], [y, 50], [w, 200], [h, 100]]) expect(Math.abs(is - meant)).toBeLessThan(3);
  });

  test('an end that ran past the start, or stopped short of it, changes nothing', () => {
    const corners: [number, number][] = [[100, 20], [200, 180], [0, 180]];
    for (const end of [[114, -2], [90, 36]] as [number, number][]) {
      const { pts } = recognizeShape(drawn([...corners, end], 16))!;
      expect(pts).toHaveLength(6);
      expect(Math.hypot(pts[0] - 100, pts[1] - 20)).toBeLessThan(8);
      expect(pts[3]).toBe(pts[5]);
    }
  });

  test('a regular pentagon and hexagon keep their corners', () => {
    for (const n of [5, 6]) {
      const at = (i: number): [number, number] => [200 + 90 * Math.sin((i * 2 * Math.PI) / n), 200 - 90 * Math.cos((i * 2 * Math.PI) / n)];
      expect(recognizeShape(drawn(Array.from({ length: n + 1 }, (_, i) => at(i))))!.pts).toHaveLength(2 * n);
    }
  });

  test('a heart is not a polygon', () => {
    const heart = Array.from({ length: 80 }, (_, i) => {
      const t = (i / 79) * 2 * Math.PI;
      return [48 * Math.sin(t) ** 3, -39 * Math.cos(t) + 15 * Math.cos(2 * t) + 6 * Math.cos(3 * t) + 3 * Math.cos(4 * t)];
    }).flat();
    expect(recognizeShape(heart)).toBeNull();
  });

  test('settling goes from the drawn line to the shape, ending closed', () => {
    const line = drawn([[100, 20], [200, 180], [20, 170], [98, 22]]);
    const found = recognizeShape(line)!;
    expect(morph(line, found, 0).slice(0, 2)).toEqual(line.slice(0, 2));
    const end = morph(line, found, 1);
    expect(Math.hypot(end[0] - end[end.length - 2], end[1] - end[end.length - 1])).toBeLessThan(0.01);
    const [a, b] = [pointsRect(end), pointsRect(found.pts)];
    expect(Math.abs(a.w - b.w) + Math.abs(a.h - b.h)).toBeLessThan(8);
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
