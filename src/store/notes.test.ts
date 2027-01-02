import { beforeEach, expect, jest, test } from '@jest/globals';

import { ERASER_SIZES, HIGHLIGHTER_COLORS, HIGHLIGHTER_WIDTHS, INK_COLORS, PEN_WIDTHS, TAPE_COLORS, TAPE_WIDTHS, TEXT_SIZES } from '@/features/notes/palette';

const mockMemory = new Map<string, string>();

jest.mock('@/lib/storage', () => {
  const { createJSONStorage } = jest.requireActual<typeof import('zustand/middleware')>('zustand/middleware');
  return {
    persistStorage: createJSONStorage(() => ({
      getItem: (key: string) => mockMemory.get(key) ?? null,
      setItem: (key: string, value: string) => { mockMemory.set(key, value); },
      removeItem: (key: string) => { mockMemory.delete(key); },
    })),
  };
});

/** The store of a fresh JS runtime over the same storage, as on an app launch. */
function launch() {
  jest.resetModules();
  return jest.requireActual<typeof import('./notes')>('./notes').useNotesStore;
}

const details = { title: ' 數學 ', subject: '數學', paper: 'grid', tone: 'cream' } as const;

beforeEach(() => {
  mockMemory.clear();
});

test('a new note has a page of its paper, and the next one starts the same way', () => {
  const store = launch();
  const id = store.getState().addNote(details);
  expect(store.getState().notes).toMatchObject([{ id, title: '數學', pages: [{ paper: 'grid' }], deletedAt: null }]);
  expect(store.getState().lastPaper).toEqual({ paper: 'grid', tone: 'cream' });
  expect(launch().getState().notes).toEqual(store.getState().notes);
});

test('a page that is deleted is no longer found by its text', () => {
  const store = launch();
  const id = store.getState().addNote(details);
  const [page] = store.getState().notes[0].pages;
  store.getState().pageSaved(id, page.id, '牛頓');
  expect(store.getState().notes[0].text).toEqual({ [page.id]: '牛頓' });
  store.getState().setPages(id, [{ ...page, id: 'other' }]);
  expect(store.getState().notes[0].text).toEqual({});
});

test('deleting can be taken back until the note is forgotten', () => {
  const store = launch();
  const id = store.getState().addNote(details);
  store.getState().setDeleted(id, 5);
  store.getState().setDeleted(id, null);
  expect(store.getState().notes[0].deletedAt).toBeNull();
  store.getState().forget([id]);
  expect(store.getState().notes).toEqual([]);
});

test('a tool setting added later starts at its default', () => {
  mockMemory.set('ck.notes', JSON.stringify({ state: { notes: [], toolbox: { tool: 'tape' } }, version: 1 }));
  const { toolbox } = launch().getState();
  expect(toolbox.tool).toBe('tape');
  expect(toolbox.pen.pen).toBe('fountain');
});

test('every default is one of the choices in the toolbar', () => {
  const { pen, highlighter, eraser, text, tape, shape, recentFigures } = launch().getState().toolbox;
  const has = (choices: readonly { value: unknown }[], value: unknown) => expect(choices.map((choice) => choice.value)).toContain(value);
  has(PEN_WIDTHS, pen.width);
  has(INK_COLORS, pen.color);
  has(HIGHLIGHTER_WIDTHS, highlighter.width);
  has(HIGHLIGHTER_COLORS, highlighter.color);
  has(ERASER_SIZES, eraser.radius);
  has(TEXT_SIZES, text.size);
  has(INK_COLORS, text.color);
  has(TAPE_WIDTHS, tape.width);
  has(TAPE_COLORS, tape.color);
  expect(recentFigures).toContain(shape.figure);
  has(PEN_WIDTHS, shape.width);
  has(INK_COLORS, shape.color);
});

test('folders are kept, and their notes follow a new name or go to 其他', () => {
  const store = launch();
  const { addFolder, addNote, renameFolder, removeFolder } = store.getState();
  addFolder('段考');
  addFolder('段考');
  const mine = addNote({ ...details, subject: '段考' });
  const old = addNote({ ...details, subject: '地科' });
  const subject = (id: string) => store.getState().notes.find((note) => note.id === id)?.subject;
  renameFolder('段考', '期末');
  // A folder only its notes made.
  renameFolder('地科', '地球科學');
  expect([subject(mine), subject(old)]).toEqual(['期末', '地球科學']);
  expect(launch().getState().folders).toEqual(['期末', '地球科學']);
  removeFolder('期末');
  expect(store.getState().folders).toEqual(['地球科學']);
  expect([subject(mine), subject(old)]).toEqual(['', '地球科學']);
});

test('notes saved before folders open with none', () => {
  mockMemory.set('ck.notes', JSON.stringify({ state: { notes: [], lastPaper: { paper: 'grid', tone: 'cream' } }, version: 1 }));
  expect(launch().getState()).toMatchObject({ folders: [], lastPaper: { paper: 'grid' } });
});

test('a chosen cover is kept, and can go back to the first page', () => {
  const store = launch();
  const id = store.getState().addNote(details);
  const style = { kind: 'design', pattern: 'dots', color: '#03328D' } as const;
  store.getState().setCoverStyle(id, style);
  expect(launch().getState().notes[0].coverStyle).toEqual(style);
  store.getState().setCoverStyle(id, undefined);
  expect(launch().getState().notes[0].coverStyle).toBeUndefined();
});
