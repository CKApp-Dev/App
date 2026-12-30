import { beforeEach, expect, jest, test } from '@jest/globals';

import type { NoteItem } from './model';

// Two phones' files, the server's functions and Firestore, in memory.
const mockFiles = new Map<string, unknown>();
const mockParts = new Map<string, { data: string }>();
const mockCalls: string[] = [];
let mockFailPart = -1;
let mockShares = 0;
let mockCreated: object = {};

jest.mock('@/lib/storage', () => {
  const { createJSONStorage } = jest.requireActual<typeof import('zustand/middleware')>('zustand/middleware');
  return { persistStorage: createJSONStorage(() => ({ getItem: () => null, setItem: () => {}, removeItem: () => {} })) };
});
jest.mock('@/lib/firebase', () => ({ getFirebaseClient: () => ({ db: 'db' }) }));
jest.mock('@/features/study/session', () => ({ refreshStudentClaim: async () => {} }));
jest.mock('firebase/firestore', () => ({
  Timestamp: { fromMillis: (ms: number) => ms },
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  setDoc: async (path: string, value: { data: string }) => {
    if (path.endsWith(`/${mockFailPart}`)) throw new Error('offline');
    mockParts.set(path, value);
  },
  getDoc: async (path: string) => ({ data: () => mockParts.get(path) }),
}));
jest.mock('@/features/study/api', () => ({
  errorMessage: () => '無法連線',
  isSignedOutError: () => false,
  call: async (name: string, data: { shareId?: string; partCount?: number; replaces?: string }) => {
    mockCalls.push(`${name} ${data.shareId ?? ''}`.trim());
    if (name === 'noteShareCreate') mockCreated = data;
    if (name === 'noteShareCreate') return { shareId: `s${(mockShares += 1)}`, code: 'K7QF2M', expiresAt: 5 };
    if (name === 'noteShareOpen') return { shareId: `s${mockShares}`, ownerName: '小明', partCount: [...mockParts.keys()].filter((key) => key.includes(`/s${mockShares}/`)).length };
    return { ok: true };
  },
}));
jest.mock('./files', () => {
  let saved = 0;
  return {
    pageStorage: (note: string) => ({
      read: (page: string) => mockFiles.get(`${note}/${page}`) ?? [],
      write: (page: string, items: unknown) => { mockFiles.set(`${note}/${page}`, items); },
    }),
    readJpeg: (note: string, name: string) => mockFiles.get(`${note}/${name}`) ?? null,
    saveJpeg: (note: string, data: string) => {
      const name = `saved${(saved += 1)}.jpg`;
      mockFiles.set(`${note}/${name}`, data);
      return name;
    },
    deleteNoteFiles: () => {},
  };
});

const { download, publishNote, receiveNote, saveCopy, shareNote, shareProblem, stopSharing, unpublish } = jest.requireActual<typeof import('./share')>('./share');
const { useNotesStore } = jest.requireActual<typeof import('@/store/notes')>('@/store/notes');

const items: NoteItem[] = [
  { id: 't', type: 'text', text: '牛頓', color: 'ink', size: 26, x: 0, y: 0, w: 100, h: 36 },
  { id: 'i', type: 'image', asset: 'photo.jpg', x: 0, y: 0, w: 40, h: 30 },
];

function makeNote() {
  const id = useNotesStore.getState().addNote({ title: '物理', subject: '物理', paper: 'grid', tone: 'cream' }, [
    { id: 'p1', paper: 'grid', w: 800, h: 1131 }, { id: 'p2', paper: 'blank', w: 800, h: 600, background: 'pdf.jpg' },
  ]);
  mockFiles.set(`${id}/p1`, items);
  mockFiles.set(`${id}/photo.jpg`, 'AAAA');
  mockFiles.set(`${id}/pdf.jpg`, 'BBBB');
  return id;
}
const find = (id: string) => useNotesStore.getState().notes.find((note) => note.id === id)!;

beforeEach(() => {
  useNotesStore.setState({ notes: [], lastPaper: { paper: 'lined', tone: 'white' } });
  mockFiles.clear();
  mockParts.clear();
  mockCalls.length = 0;
  mockFailPart = -1;
});

test('a shared note arrives as a separate copy with its own pictures', async () => {
  const id = makeNote();
  const progress: string[] = [];
  await shareNote(find(id), (done, total) => progress.push(`${done}/${total}`));
  expect(progress).toEqual(['0/1', '1/1']);
  expect(find(id).share).toEqual({ id: `s${mockShares}`, code: 'K7QF2M', expiresAt: 5 });

  const copy = find(await receiveNote('K7QF2M', () => {}));
  expect(copy).toMatchObject({ title: '物理 (2)', subject: '物理', paper: 'grid', tone: 'cream', pages: [{ paper: 'grid' }, { paper: 'blank', h: 600 }] });
  expect(copy.share).toBeUndefined();
  expect(copy.origin).toEqual({ author: '小明' });
  expect(copy.pages.map((page) => page.id)).not.toContain('p1');
  expect(Object.values(copy.text)).toEqual(['牛頓']);
  const [text, image] = mockFiles.get(`${copy.id}/${copy.pages[0].id}`) as NoteItem[];
  expect(text).toMatchObject({ type: 'text', text: '牛頓' });
  expect(mockFiles.get(`${copy.id}/${(image as { asset: string }).asset}`)).toBe('AAAA');
  expect(mockFiles.get(`${copy.id}/${copy.pages[1].background}`)).toBe('BBBB');
});

test('an upload that fails is taken down, and the old code is kept', async () => {
  const id = makeNote();
  await shareNote(find(id), () => {});
  const before = find(id).share;
  mockFailPart = 0;
  await expect(shareNote(find(id), () => {})).rejects.toThrow('offline');
  expect(mockCalls.at(-1)).toBe(`noteShareStop s${mockShares}`);
  expect(find(id).share).toEqual(before);
});

test('sharing again takes over from the old code; stopping forgets it', async () => {
  const id = makeNote();
  await shareNote(find(id), () => {});
  const old = find(id).share!.id;
  await shareNote(find(id), () => {});
  expect(mockCreated).toMatchObject({ replaces: old });
  await stopSharing(find(id));
  expect(find(id).share).toBeUndefined();
});

test('a copy that was taken down midway says so', async () => {
  const id = makeNote();
  await shareNote(find(id), () => {});
  mockParts.set(`noteShares/s${mockShares}/noteShareParts/0`, {} as { data: string });
  const failure = await receiveNote('K7QF2M', () => {}).catch((error: unknown) => error);
  expect(shareProblem(failure)).toBe('這本筆記已經停止分享。');
  expect(useNotesStore.getState().notes).toHaveLength(1);
  expect(shareProblem(new TypeError('x is undefined'))).toBe('無法連線');
});

test('a note is made public under the licence, brought up to date and taken down', async () => {
  const id = makeNote();
  mockFiles.set(`${id}/cover.jpg`, '/9j/');
  useNotesStore.getState().setCover(id, { asset: 'cover.jpg', key: 'k' });
  await publishNote(find(id), () => {});
  expect(mockCreated).toMatchObject({ public: true, license: 'CC BY-NC-ND 4.0', cover: '/9j/', title: '物理' });
  const first = find(id).published!.id;
  expect(find(id).share).toBeUndefined();
  await publishNote(find(id), () => {});
  expect(mockCreated).toMatchObject({ replaces: first });
  await unpublish(find(id).published!.id);
  expect(find(id).published).toBeUndefined();
});

test('a copy of a public note keeps its author and is not passed on', async () => {
  const id = makeNote();
  await publishNote(find(id), () => {});
  const { id: shareId } = find(id).published!;
  const origin = { author: '小明', license: 'CC BY-NC-ND 4.0' };
  const copy = find(saveCopy(await download(shareId, 1, () => {}), origin));
  expect(copy.origin).toEqual(origin);
  mockCalls.length = 0;
  await expect(publishNote(copy, () => {})).rejects.toThrow('自己寫的');
  await expect(shareNote(copy, () => {})).rejects.toThrow('不能再分享');
  // One from a code may go on by code, but its author decides whether it is public.
  const given = { ...copy, origin: { author: '小明' } };
  await expect(publishNote(given, () => {})).rejects.toThrow('自己寫的');
  expect(mockCalls).toEqual([]);
  await shareNote(given, () => {});
});
