import { describe, expect, test } from '@jest/globals';

import { cleanSubject, subjectChoices,
  applyPatch,
  coverKey,
  cleanShareCode,
  defaultTitle,
  diffItems,
  expiredNotes,
  exportFileName,
  formatEdited,
  folderProblem,
  libraryNotes,
  liveShare,
  nextCover,
  noteFolders,
  newId,
  pageText,
  pdfTitle,
  searchNotes,
  shareDaysLeft,
  trashDaysLeft,
  uniqueTitle,
  type Note,
  type NoteItem, changePaper, isSheetBack, newPage, type NotePage, creditLine, exportTitle, livePublic, MAX_TITLE,
} from './model';
import { COVER_COLORS, INK_COLORS } from './palette';
import { TONE_COLORS } from './engine/paper';

const DAY = 86_400_000;

function text(id: string, value = id): NoteItem {
  return { id, type: 'text', text: value, color: 'ink', size: 26, x: 0, y: 0, w: 100, h: 36 };
}

function note(id: string, changes: Partial<Note> = {}): Note {
  return {
    id, title: id, subject: '', paper: 'lined', tone: 'white', pages: [], createdAt: 0, updatedAt: 0, pinned: false, deletedAt: null, text: {}, ...changes,
  };
}

describe('patches', () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => text(id));

  test.each([
    ['adding', [a, b], [a, b, c]],
    ['removing', [a, b, c], [a, c]],
    ['changing in place', [a, b, c], [a, text('b', 'new'), c]],
    ['splitting one into two', [a, b, c], [a, text('b1'), text('b2'), c]],
    ['bringing to the front', [a, b, c], [b, c, { ...a }]],
    ['everything at once', [a, b, c], [d, { ...c }, { ...a }]],
    ['nothing', [a, b], [a, b]],
  ])('%s goes there and back', (_name, before, after) => {
    expect(applyPatch(before, diffItems(before, after))).toEqual(after);
    expect(applyPatch(after, diffItems(after, before))).toEqual(before);
  });

  test('only what changed is sent', () => {
    expect(diffItems([a, b, c], [a, b, c, d])).toEqual({ remove: [], add: [{ index: 3, item: d }] });
  });
});

describe('作文稿紙', () => {
  const a4 = { w: 800, h: 1131 };
  const a3 = { w: 1600, h: 1131 };
  const old: NotePage = { id: 'old', paper: 'essay', ...a4 };

  test('is a wide sheet, and a page goes to it and back', () => {
    const sheet = newPage('essay');
    expect(sheet).toMatchObject(a3);
    expect(changePaper(newPage('lined'), 'essay', [])).toMatchObject({ paper: 'essay', ...a3 });
    expect(changePaper(sheet, 'lined', [text('a')])).toMatchObject({ paper: 'lined', ...a4 });
  });

  test('stays wide when writing would be cut off', () => {
    expect(changePaper(newPage('essay'), 'lined', [{ ...text('a'), x: 1200 } as NoteItem])).toMatchObject({ paper: 'lined', ...a3 });
  });

  test('a PDF page keeps its shape', () => {
    const page: NotePage = { id: 'pdf', paper: 'blank', w: 800, h: 450, background: 'a.jpg' };
    expect(changePaper(page, 'essay', [])).toEqual({ ...page, paper: 'essay' });
  });

  test('every second sheet is a back, whatever is between them', () => {
    const [a, b, c, lined] = [newPage('essay'), newPage('essay'), newPage('essay'), newPage('lined')];
    const pages = [old, a, lined, b, c];
    expect(pages.map((page) => isSheetBack(pages, page))).toEqual([false, false, false, true, false]);
  });
});

test('ids made in the same millisecond differ', () => {
  expect(new Set(Array.from({ length: 2000 }, () => newId(1))).size).toBe(2000);
});

describe('titles', () => {
  test('a new note is named after its subject and the day', () => {
    expect(defaultTitle('數學', new Date(2026, 11, 30))).toBe('數學 12/30');
    expect(defaultTitle('', new Date(2026, 0, 5))).toBe('筆記 1/5');
  });

  test('a taken name gets a number', () => {
    expect(uniqueTitle('數學', [note('1', { title: '國文' })])).toBe('數學');
    expect(uniqueTitle('數學', [note('1', { title: '數學' }), note('2', { title: '數學 (2)' })])).toBe('數學 (3)');
  });

  test.each([
    ['講義一.pdf', '講義一'],
    ['%E8%AC%9B%E7%BE%A9.PDF', '講義'],
    ['primary%3ADownload%2Fch3.pdf', 'ch3'],
    ['100%.pdf', '100%'],
    ['msf%3A1000', 'PDF 講義'],
    ['', 'PDF 講義'],
  ])('a PDF called %s', (name, title) => expect(pdfTitle(name)).toBe(title));

  test('an exported file has a name every system takes', () => {
    expect(exportFileName('數學 12/30')).toBe('數學 12-30.pdf');
    expect(exportFileName('../a:b')).toBe('a-b.pdf');
    expect(exportFileName('///')).toBe('筆記.pdf');
  });
});

test('when a note was edited', () => {
  const now = new Date(2026, 0, 1, 9, 0);
  expect(formatEdited(new Date(2026, 0, 1, 8, 5).getTime(), now)).toBe('今天 08:05');
  expect(formatEdited(new Date(2025, 11, 31, 23, 0).getTime(), now)).toBe('昨天 23:00');
  expect(formatEdited(new Date(2025, 11, 3).getTime(), now)).toBe('2025年12月3日');
});

describe('the library', () => {
  test('pinned first, then the latest edited, without deleted ones', () => {
    const notes = [note('old', { updatedAt: 1 }), note('new', { updatedAt: 3 }), note('pin', { updatedAt: 0, pinned: true }), note('gone', { deletedAt: 5 })];
    expect(libraryNotes(notes).map(({ id }) => id)).toEqual(['pin', 'new', 'old']);
  });

  test('search needs every word, in the title, subject or typed text', () => {
    const notes = [note('a', { title: '第三章', subject: '物理', text: { p: '牛頓 F=ma' } }), note('b', { title: '第三章', subject: '化學' })];
    expect(searchNotes(notes, ' 第三章 f=MA ').map(({ id }) => id)).toEqual(['a']);
    expect(searchNotes(notes, '第三章')).toHaveLength(2);
    expect(searchNotes(notes, '  ')).toHaveLength(2);
  });

  test('subjects follow the timetable, then others, then none', () => {
    const notes = ['', '社團', '物理', '國文'].map((subject, i) => note(String(i), { subject }));
    const names = (made: string[]) => noteFolders(notes, ['國文', '數學', '物理'], made).map(({ name }) => name);
    expect(names([])).toEqual(['國文', '物理', '社團', '']);
    // The student's own come after the timetable's, empty ones too.
    expect(names(['段考複習', '數學'])).toEqual(['國文', '數學', '物理', '段考複習', '社團', '']);
  });

  test('typed text is what a page can be searched by', () => {
    expect(pageText([text('a', '一'), { id: 'i', type: 'image', asset: 'x', x: 0, y: 0, w: 1, h: 1 }, text('b', '二')])).toBe('一\n二');
  });
});

test('deleted notes go after 30 days', () => {
  const kept = note('kept', { deletedAt: DAY });
  const gone = note('gone', { deletedAt: 0 });
  expect(expiredNotes([kept, gone, note('live')], 30 * DAY)).toEqual([gone]);
  expect(trashDaysLeft(0, 0)).toBe(30);
  expect(trashDaysLeft(0, 29.5 * DAY)).toBe(1);
});

test('a share code is six letters and digits that cannot be misread', () => {
  expect(cleanShareCode(' k7q f2m ')).toBe('K7QF2M');
  for (const code of ['K7QF2', 'K7QF2MM', 'O7QF2M', 'K1QF2M', '']) expect(cleanShareCode(code)).toBe('');
});

test('a note is shared until its code expires', () => {
  const share = { id: 's', code: 'K7QF2M', expiresAt: 30 * DAY };
  expect(liveShare(note('a', { share }), 0)).toBe(share);
  expect(shareDaysLeft(share, 1)).toBe(30);
  expect(liveShare(note('a', { share }), 30 * DAY)).toBeNull();
  expect(liveShare(note('a'), 0)).toBeNull();
});

test('a folder needs a name no other one has', () => {
  const folders = [{ name: '數學' }, { name: '' }];
  expect(folderProblem('段考複習', folders)).toBeNull();
  for (const name of ['', '數學', '其他']) expect(folderProblem(name, folders)).not.toBeNull();
});

test('a cover is drawn again when the note changes, and not over and over when it fails', () => {
  const page = { id: 'p', paper: 'grid', w: 800, h: 1131 } as const;
  const old = note('a', { pages: [page] });
  const done = { ...old, cover: { asset: 'c.jpg', key: coverKey(old) } };
  expect(nextCover([note('empty', { pages: [] }), done, old], [])).toBe(old);
  expect(nextCover([done], [])).toBeUndefined();
  for (const changed of [{ ...done, updatedAt: done.updatedAt + 1 }, { ...done, tone: 'dark' as const }, { ...done, pages: [{ ...page, id: 'q' }] }]) {
    expect(nextCover([changed], [])).toBe(changed);
    expect(nextCover([changed], [coverKey(changed)])).toBeUndefined();
  }
  // Its name, folder and pin are not in the picture.
  expect(nextCover([{ ...done, title: 'b', subject: '物理', pinned: true }], [])).toBeUndefined();
});

test('a chosen cover changes with what it shows, not with what is written', () => {
  const base = note('a', { pages: [{ id: 'p', paper: 'grid', w: 800, h: 1131 }] });
  const design = { ...base, coverStyle: { kind: 'design', pattern: 'band', color: '#03328D' } as const };
  const photo = { ...base, coverStyle: { kind: 'photo', asset: 'x.jpg' } as const };
  expect(new Set([base, design, photo].map(coverKey)).size).toBe(3);
  for (const chosen of [design, photo]) expect(coverKey({ ...chosen, updatedAt: 9 })).toBe(coverKey(chosen));
  expect(coverKey({ ...design, title: 'b' })).not.toBe(coverKey(design));
  expect(coverKey({ ...design, subject: 'b' })).not.toBe(coverKey(design));
});

/** WCAG contrast between two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const [x, y] = [a, b].map((color) => {
    const [r, g, blue] = [1, 3, 5].map((i) => {
      const v = parseInt(color.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  });
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test.each(Object.entries(TONE_COLORS))('every ink is readable on %s paper', (_tone, colors) => {
  for (const { value } of INK_COLORS) expect(contrast(value === 'ink' ? colors.ink : value, colors.paper)).toBeGreaterThanOrEqual(3);
});

test('the words on a cover are readable on its white label', () => {
  for (const { value } of COVER_COLORS) expect(contrast(value, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
});

test('a copy of a public note is credited in lists and in its PDF', () => {
  const origin = { author: '小明', license: 'CC BY-NC-ND 4.0' };
  expect(creditLine(origin)).toBe('小明 · CC BY-NC-ND 4.0');
  expect([creditLine(undefined), creditLine({ author: '小明' })]).toEqual(['', '']);
  expect(exportTitle({ title: '數學', origin })).toBe('數學（小明，CC BY-NC-ND 4.0）');
  expect(exportTitle({ title: '數學', origin: { author: '小明' } })).toBe('數學');
  const long = exportTitle({ title: '長'.repeat(MAX_TITLE), origin: { ...origin, author: '名'.repeat(16) } });
  expect(exportFileName(long)).toMatch(/名，CC BY-NC-ND 4\.0）\.pdf$/);
});

test('subjects to choose from: the student’s first, then common ones, each once', () => {
  const choices = subjectChoices(['數學', '專題'], ['社團'], ['', '數學', '去年的科目']);
  expect(choices.slice(0, 4)).toEqual(['數學', '專題', '社團', '去年的科目']);
  expect(choices).toContain('物理');
  expect(new Set(choices).size).toBe(choices.length);
  expect(choices).not.toContain('');
  expect(cleanSubject('  多元  選修 ')).toBe('多元 選修');
  expect([cleanSubject('其他'), cleanSubject(' ')]).toEqual(['', '']);
  expect(cleanSubject('長'.repeat(30))).toHaveLength(20);
});

test('a public copy counts until it expires', () => {
  const published = { id: 's', expiresAt: 100 };
  const note = { published } as unknown as Parameters<typeof livePublic>[0];
  expect(livePublic(note, 99)).toBe(published);
  expect(livePublic(note, 100)).toBeNull();
});
