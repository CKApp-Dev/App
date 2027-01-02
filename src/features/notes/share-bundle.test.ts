import { describe, expect, test } from '@jest/globals';

import type { NoteItem } from './model';
import { MAX_PARTS, packNote, PART_SIZE, unpackNote, type SharedNote } from './share-bundle';

let made = 0;
const newId = () => `new${(made += 1)}`;

const items: NoteItem[] = [
  { id: 'a', type: 'stroke', tool: 'fountain', color: 'ink', width: 3, pts: [1, 2, 3.5, 4], pressures: [0.2, 1] },
  { id: 'b', type: 'shape', tool: 'ball', color: '#DC3B3B', width: 2, pts: [0, 0, 9, 0, 9, 9], closed: true, smooth: false, dashed: true, group: 'g' },
  { id: 'c', type: 'tape', color: '#F2A65A', width: 30, pts: [0, 5, 90, 5] },
  { id: 'd', type: 'text', text: '牛頓 "F=ma" 😀\n\u2028', color: 'ink', size: 26, x: 1, y: 2, w: 100, h: 72 },
  { id: 'e', type: 'image', asset: 'photo.jpg', x: 0, y: 0, w: 40, h: 30 },
];
const note: Omit<SharedNote, 'assets'> = {
  title: '物理 12/30', subject: '物理', paper: 'cornell', tone: 'cream',
  pages: [{ page: { paper: 'grid', w: 800, h: 1131 }, items }, { page: { paper: 'blank', w: 800, h: 600, background: 'pdf.jpg' }, items: [] }],
};
const pictures: Record<string, string> = { 'photo.jpg': '/9j/AA==', 'pdf.jpg': '/9j/BBBB' };
const read = (name: string) => pictures[name] ?? null;
const without = (item: NoteItem) => ({ ...item, id: '' });

test('a note comes back as it was, with new ids', () => {
  const back = unpackNote(packNote(note, read)!, newId)!;
  expect(back).toMatchObject({ title: '物理 12/30', subject: '物理', paper: 'cornell', tone: 'cream', assets: pictures });
  expect(back.pages.map(({ page }) => page)).toEqual(note.pages.map(({ page }) => page));
  expect(back.pages[0].items.map(without)).toEqual(items.map(without));
  expect(back.pages[0].items.some(({ id }) => 'abcde'.includes(id))).toBe(false);
});

test('parts are ASCII, within the size the server takes, and join up', () => {
  const big = { 'photo.jpg': 'A'.repeat(PART_SIZE * 2), 'pdf.jpg': 'BBBB' };
  const parts = packNote(note, (name) => big[name as keyof typeof big])!;
  expect(parts).toHaveLength(3);
  for (const part of parts) {
    expect(part.length).toBeLessThanOrEqual(PART_SIZE);
    expect(/^[\x20-\x7e]+$/.test(part)).toBe(true);
  }
  expect(unpackNote(parts, newId)?.assets['photo.jpg']).toHaveLength(PART_SIZE * 2);
});

test('a note that is too large is not packed', () => {
  expect(packNote(note, () => 'A'.repeat((PART_SIZE * MAX_PARTS) / 2))).toBeNull();
});

test('a picture missing from the phone is left out', () => {
  const back = unpackNote(packNote(note, () => null)!, newId)!;
  expect(back.pages[0].items.map(({ type }) => type)).toEqual(['stroke', 'shape', 'tape', 'text']);
  expect(back.pages[1].page.background).toBeUndefined();
});

describe('what another phone sent is checked', () => {
  const page = { paper: 'grid', w: 800, h: 1131 };
  const shared = (changes: object) => [JSON.stringify({ version: 1, title: 'x', subject: '', paper: 'grid', tone: 'white', pages: [{ page, items: [] }], assets: {}, ...changes })];
  const kept = (item: object) => unpackNote(shared({ pages: [{ page, items: [item] }], assets: { 'a.jpg': 'AAAA' } }), newId)!.pages[0].items.length;

  test('not a note at all', () => {
    for (const parts of [['{'], ['null'], ['[]'], shared({ version: 2 }), shared({ pages: [] }), shared({ pages: [{ page: { ...page, w: 1e9 } }] })]) {
      expect(unpackNote(parts, newId)).toBeNull();
    }
  });

  test('malformed items are dropped', () => {
    const good = items[0];
    expect(kept(good)).toBe(1);
    expect(kept(items[4])).toBe(0);
    for (const change of [{ pts: [1] }, { pts: [1, null] }, { pts: [1, 1e9] }, { color: 'url(x)' }, { width: -1 }, { tool: 'x' }, { type: 'x' }]) {
      expect(kept({ ...good, ...change })).toBe(0);
    }
    expect(kept({ ...items[4], asset: '__proto__' })).toBe(0);
    expect(kept({ ...items[4], asset: 'a.jpg' })).toBe(1);
  });

  test('pictures must be base64, and unknown papers become blank', () => {
    const back = unpackNote(shared({ assets: { 'a.jpg': 'AA"onload=', 'b.jpg': 'AAAA' }, paper: 'x', tone: 'x', title: ' ' }), newId)!;
    expect(back).toMatchObject({ assets: { 'b.jpg': 'AAAA' }, paper: 'blank', tone: 'white', title: '筆記' });
  });
});
