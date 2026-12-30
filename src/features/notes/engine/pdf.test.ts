import { expect, test } from '@jest/globals';

import { buildPdf } from './pdf';

const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x0a, 0xff, 0xd9]);
const latin = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

test('every object is where the cross-reference table says', () => {
  const page = { jpeg, pixelWidth: 1600, pixelHeight: 2262, width: 595, height: 841.18 };
  const text = latin(buildPdf([page, page], '數學'));
  const start = Number(/startxref\n(\d+)/.exec(text)![1]);
  expect(text.slice(start, start + 4)).toBe('xref');
  const entries = text.slice(start).match(/^\d{10} 00000 n /gm)!;
  expect(entries).toHaveLength(9);
  entries.forEach((entry, i) => expect(text.slice(Number(entry.slice(0, 10)))).toMatch(new RegExp(`^${i + 1} 0 obj`)));
  expect(text).toContain('/Count 2 /Kids [4 0 R 7 0 R]');
  expect(text).toContain('/Title <FEFF65785B78>');
  expect(text).toContain(`/Length ${jpeg.length} >>\nstream\n${latin(jpeg)}\nendstream`);
});
