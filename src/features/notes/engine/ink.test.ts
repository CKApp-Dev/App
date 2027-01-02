import { describe, expect, test } from '@jest/globals';

import { decimalsAt, extendInk, inkPoints, startInk, type InkTrace } from './ink';

/** Draws through x, y pairs, one sample every 4 ms as a stylus does. */
function draw(pts: number[], { scale = 1, decimals = 1, pressure = () => 0.5 }: { scale?: number; decimals?: number; pressure?: (i: number) => number } = {}): InkTrace {
  const ink = startInk({ x: pts[0], y: pts[1], pressure: pressure(0), time: 0 }, true, decimals);
  for (let i = 1; i < pts.length / 2; i += 1) extendInk(ink, { x: pts[2 * i], y: pts[2 * i + 1], pressure: pressure(i), time: i * 4 }, scale, decimals);
  return ink;
}
/** How much the line turns in all, in radians. */
function turning(pts: number[]): number {
  let sum = 0;
  for (let i = 2; i + 3 < pts.length; i += 2) {
    const a = Math.atan2(pts[i + 1] - pts[i - 1], pts[i] - pts[i - 2]);
    const b = Math.atan2(pts[i + 3] - pts[i + 1], pts[i + 2] - pts[i]);
    sum += Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  }
  return sum;
}

describe('ink', () => {
  test('a slow, shaky line comes out steadier', () => {
    const raw = Array.from({ length: 80 }, (_, i) => [i, 50 + 0.5 * (i % 2 ? 1 : -1)]).flat();
    expect(turning(draw(raw).pts)).toBeLessThan(turning(raw) / 2);
  });

  test('a quick corner stays where it was drawn', () => {
    const raw = [0, 0, 8, 0, 16, 0, 24, 0, 24, 8, 24, 16, 24, 24];
    expect(draw(raw).pts).toEqual(raw);
  });

  test('the line ends at the pen, with a pressure for every point', () => {
    const ink = draw(Array.from({ length: 30 }, (_, i) => [i * 1.3, i * 0.4]).flat());
    const { pts, pressures } = inkPoints(ink, 1, 1);
    expect(pts.slice(-2)).toEqual([37.7, 11.6]);
    expect(pressures).toHaveLength(pts.length / 2);
  });

  test('pressure changes evenly', () => {
    const { pressures } = draw(Array.from({ length: 40 }, (_, i) => [i * 2, 0]).flat(), { pressure: (i) => (i % 2 ? 0.7 : 0.3) });
    const late = pressures!.slice(-10);
    expect(Math.max(...late) - Math.min(...late)).toBeLessThan(0.12);
  });

  test('a touch that hardly moves is a dot, without pressures for a finger', () => {
    const ink = startInk({ x: 10, y: 10, pressure: 0, time: 0 }, false, 1);
    extendInk(ink, { x: 10.3, y: 10.2, pressure: 0, time: 8 }, 1, 1);
    expect(inkPoints(ink, 1, 1, [14, 14])).toEqual({ pts: [10, 10] });
  });

  test('the expected points are only shown, and not far ahead', () => {
    const ink = draw([0, 0, 10, 0, 20, 0]);
    expect(inkPoints(ink, 1, 1, [30, 0, 80, 0]).pts).toEqual([0, 0, 10, 0, 20, 0, 30, 0]);
    expect(ink.pts).toEqual([0, 0, 10, 0, 20, 0]);
  });

  test('zoomed in, points keep more decimals', () => {
    expect([decimalsAt(1.3), decimalsAt(2.6), decimalsAt(8)]).toEqual([1, 1, 2]);
    expect(draw([0, 0, 1.234, 0], { scale: 6, decimals: 2 }).pts).toEqual([0, 0, 1.23, 0]);
  });
});
