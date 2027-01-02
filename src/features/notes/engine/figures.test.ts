import { describe, expect, test } from '@jest/globals';

import { FIGURE_GROUPS, FIGURES, type FigureId } from './figure-catalog';
import { figureOutlines, fittedFigure, outlinesRect, shownFigures, subjectOf, tappedFigure, withRecent } from './figures';

const PAGE = { w: 800, h: 1131 };
const IDS = Object.keys(FIGURES) as FigureId[];

const drag = (id: FigureId, x0: number, y0: number, x1: number, y1: number) => figureOutlines(id, x0, y0, x1, y1, PAGE, 3);

/** A triangle's angles in degrees, in the order of its corners. */
function angles(pts: number[]): number[] {
  return [0, 2, 4].map((i) => {
    const [px, py] = [pts[(i + 2) % 6] - pts[i], pts[(i + 3) % 6] - pts[i + 1]];
    const [qx, qy] = [pts[(i + 4) % 6] - pts[i], pts[(i + 5) % 6] - pts[i + 1]];
    return Math.round((Math.acos((px * qx + py * qy) / (Math.hypot(px, py) * Math.hypot(qx, qy))) * 180) / Math.PI);
  });
}

describe('figureOutlines', () => {
  test('triangles have exactly their angles, whichever way they are dragged', () => {
    for (const [x, y] of [[700, 500], [100, 500], [700, 300], [100, 300], [500, 900], [300, 100]]) {
      const found = (id: FigureId) => angles(drag(id, 400, 400, x, y)[0].pts);
      expect(found('30-60-90').sort((a, b) => a - b)).toEqual([30, 60, 90]);
      expect(found('45-45-90')).toEqual([90, 45, 45]);
      expect(found('equilateral')).toEqual([60, 60, 60]);
    }
  });

  test('the right angle is where the drag began, and the long leg follows it', () => {
    expect(drag('30-60-90', 100, 500, 400, 450)[0].pts).toEqual([100, 500, 400, 500, 100, 326.8]);
    expect(drag('30-60-90', 100, 500, 150, 200)[0].pts).toEqual([100, 500, 273.2, 500, 100, 200]);
  });

  test('a square and a circle are as wide as high; a rectangle is what was dragged', () => {
    for (const id of ['square', 'circle'] as const) expect(outlinesRect(drag(id, 300, 300, 200, 350))).toEqual({ x: 200, y: 300, w: 100, h: 100 });
    expect(outlinesRect(drag('rectangle', 300, 300, 200, 350))).toEqual({ x: 200, y: 300, w: 100, h: 50 });
  });

  test('a regular polygon has equal sides', () => {
    for (const id of ['pentagon', 'hexagon'] as const) {
      const [{ pts }] = drag(id, 100, 100, 400, 400);
      const sides = pts.flatMap((_, i) => (i % 2 ? [] : [Math.hypot(pts[(i + 2) % pts.length] - pts[i], pts[(i + 3) % pts.length] - pts[i + 1])]));
      for (const side of sides) expect(Math.abs(side - sides[0])).toBeLessThan(0.3);
    }
  });

  test('a brace opens the way it is dragged, and a beaker stays upright', () => {
    const tip = (x1: number) => drag('brace', 400, 100, x1, 300)[0].pts;
    expect(tip(430)[0]).toBe(430);
    expect(tip(370)[0]).toBe(370);
const [{ pts }] = drag('beaker', 300, 500, 200, 300);
    // Its rim, where it starts, is at the top.
    expect(pts[1]).toBe(Math.min(...pts.filter((_, i) => i % 2)));
  });

  test('an arrow runs from end to end, and straight when it nearly is', () => {
    expect(drag('arrow', 100, 100, 250, 300)[0].pts).toEqual([100, 100, 250, 300]);
    expect(drag('arrow', 100, 100, 300, 102)[0].pts).toEqual([100, 100, 300, 100]);
  });
});

test('every figure is listed once', () => {
  expect(FIGURE_GROUPS.flatMap(({ figures }) => figures).sort()).toEqual([...IDS].sort());
  expect(new Set(IDS.map((id) => FIGURES[id].label)).size).toBe(IDS.length);
  expect(new Set(FIGURE_GROUPS.map(({ title }) => title)).size).toBe(FIGURE_GROUPS.length);
  for (const id of IDS) expect(FIGURES[id].label.length).toBeLessThanOrEqual(8);
});

test('a search looks through every subject, by figure, group or subject', () => {
  const found = (search: string) => shownFigures('math', search).flatMap(({ figures }) => figures);
  expect(found('SIN')).toEqual(['sine', 'arcsine']);
  expect(found('燒杯')).toEqual(['beaker']);
  expect(found('電路')).toContain('resistor');
  expect(found('實驗器材')).toContain('microscope');
  expect(found('沒有這種')).toEqual([]);
  expect(shownFigures('lab', ' ').every(({ subject }) => subject === 'lab')).toBe(true);
  expect(subjectOf('beaker')).toBe('lab');
});

test('a search takes the names students use, however they are typed', () => {
  const found = (search: string) => shownFigures('math', search).flatMap(({ figures }) => figures);
  expect(found('單狹縫干涉')).toContain('singleSlit');
  expect(found('雙狹縫 干涉').length).toBeGreaterThan(0);
  expect(found('d 軌域')).toEqual(found('D軌域'));
  expect(found('d軌域').length).toBeGreaterThanOrEqual(5);
  for (const subject of ['選修物理', '選修化學', '選修生物', '選修地科']) expect(found(subject).length).toBeGreaterThan(50);
});

test('tan breaks at its asymptotes', () => {
  const curves = drag('tangent', 100, 100, 500, 400).filter(({ smooth }) => smooth);
  expect(curves).toHaveLength(3);
  for (const { pts } of curves) {
    const ys = pts.filter((_, i) => i % 2);
    // Each branch only rises, and a page's y goes down.
    expect(ys.every((y, i) => i === 0 || y <= ys[i - 1])).toBe(true);
  }
});

test.each(IDS)('%s has real points and stays on the page', (id) => {
  const inside = (outlines: ReturnType<typeof drag>, margin: number) => {
    for (const { pts } of outlines) {
      expect(pts.length).toBeGreaterThanOrEqual(4);
      expect(pts.length % 2).toBe(0);
      expect(pts.every(Number.isFinite)).toBe(true);
    }
    const { x, y, w, h } = outlinesRect(outlines);
    expect(Math.min(x, y)).toBeGreaterThanOrEqual(-margin);
    expect(x + w).toBeLessThanOrEqual(PAGE.w + margin);
    expect(y + h).toBeLessThanOrEqual(PAGE.h + margin);
  };
  for (const [x, y] of [[0, 0], [800, 1131], [400, 500]]) {
    const outlines = tappedFigure(id, x, y, PAGE, 3);
    inside(outlines, 0.2);
    const { w, h } = outlinesRect(outlines);
    expect(Math.max(w, h)).toBeGreaterThan(25);
  }
  // What runs from end to end is wider than its line, and arrowheads and parts of a circuit sit across an edge.
  const margin = FIGURES[id].kind === 'line' ? 60 : 20;
  for (const [x0, y0, x1, y1] of [[100, 1100, 700, 1131], [20, 40, 0, 1000], [400, 400, 402, 403], [700, 900, 100, 200]]) {
    const outlines = drag(id, x0, y0, x1, y1);
    if (outlines.length) inside(outlines, margin);
  }
  inside(fittedFigure(id, 240, 34), 0);
  const { w, h } = outlinesRect(fittedFigure(id, 240, 34));
  expect(Math.max(w, h)).toBeCloseTo(172, 0);
});

test('a drag with no room draws nothing', () => {
  for (const id of ['circle', 'arrow', 'axes'] as const) expect(drag(id, 800, 500, 800, 500)).toEqual([]);
});

test('the toolbar keeps its figures in place, and a new one pushes out the last', () => {
  const recent: FigureId[] = ['axes', 'arrow', 'benzene', 'brace', 'cube', 'star'];
  expect(withRecent(recent, 'cube')).toEqual(recent);
  expect(withRecent(recent, 'wave')).toEqual(['wave', 'axes', 'arrow', 'benzene', 'brace', 'cube']);
});
