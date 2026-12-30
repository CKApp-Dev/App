import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

import type { NoteItem } from './model';
import { NoteSession } from './session';

const text = (id: string): NoteItem => ({ id, type: 'text', text: id, color: 'ink', size: 26, x: 0, y: 0, w: 1, h: 1 });
const add = (id: string, index = 0) => ({ remove: [], add: [{ index, item: text(id) }] });

let files: Record<string, readonly NoteItem[]>;
let full: boolean;
let saved: string[];
let errors: number;
let writes: number;

function open() {
  return new NoteSession(
    {
      read: (page) => [...(files[page] ?? [])],
      write: (page, items) => {
        if (full) throw new Error('disk full');
        writes += 1;
        files[page] = items;
      },
    },
    { onSaved: (page, words) => saved.push(`${page}:${words}`), onError: () => (errors += 1) },
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  files = {};
  full = false;
  saved = [];
  errors = 0;
  writes = 0;
});
afterEach(() => {
  jest.useRealTimers();
});

test('a run of edits is written once, shortly after the last', () => {
  const session = open();
  session.apply('p', add('a'));
  jest.advanceTimersByTime(500);
  session.apply('p', add('b', 1));
  jest.advanceTimersByTime(500);
  expect(writes).toBe(0);
  jest.advanceTimersByTime(500);
  expect(writes).toBe(1);
  expect(saved).toEqual(['p:a\nb']);
  expect(open().items('p')).toEqual([text('a'), text('b')]);
});

test('closing writes at once, and only what changed', () => {
  files.q = [text('q')];
  const session = open();
  session.items('q');
  session.apply('p', add('a'));
  session.flush();
  session.flush();
  expect(writes).toBe(1);
  jest.runAllTimers();
  expect(writes).toBe(1);
});

test('a failed save is kept and tried again', () => {
  const session = open();
  full = true;
  session.apply('p', add('a'));
  session.flush();
  expect(errors).toBe(1);
  full = false;
  session.flush();
  expect(files.p).toEqual([text('a')]);
});

test('a deleted page is not written back', () => {
  const session = open();
  session.apply('p', add('a'));
  session.drop('p');
  jest.runAllTimers();
  expect(files).toEqual({});
});
