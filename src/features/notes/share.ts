// Sharing a note, by code or with every student. firebase/students (CK-App-Admin) keeps the
// code or the public list, only for verified 建中 students; the copy itself goes to and from
// Firestore in parts (share-bundle.ts).
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';

import { call, errorMessage, isSignedOutError } from '@/features/study/api';
import { refreshStudentClaim } from '@/features/study/session';
import { getFirebaseClient } from '@/lib/firebase';
import { useNotesStore } from '@/store/notes';

import { deleteNoteFiles, pageStorage, readJpeg, saveJpeg } from './files';
import {
  canPublish, canShare, libraryNotes, newId, NOTE_LICENSE, pageText, uniqueTitle, type Note, type NoteOrigin, type NotePage, type NoteShare,
} from './model';
import { packNote, unpackNote, type SharedNote } from './share-bundle';

type Progress = (done: number, total: number) => void;

const PART_TIMEOUT_MS = 60_000;
const AT_ONCE = 3;

/** What went wrong, for the student. A phone the server signed out is asked to verify again. */
export function shareProblem(error: unknown): string {
  if (isSignedOutError(error)) void refreshStudentClaim().catch(() => {});
  if (error instanceof Error && !('code' in error) && /[一-鿿]/.test(error.message)) return error.message;
  return errorMessage(error);
}

function partRef(shareId: string, part: number) {
  const firebase = getFirebaseClient();
  if (!firebase) throw new Error('這個版本的 App 沒有連上伺服器。');
  return doc(firebase.db, 'noteShares', shareId, 'noteShareParts', String(part));
}

/** Firestore waits for a connection without end; a student should not have to. */
async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('網路太慢或中斷，請再試一次。')), PART_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Runs `work` for each part, a few at once, and reports how many are done. */
async function eachPart(count: number, onProgress: Progress, work: (part: number) => Promise<void>) {
  let next = 0;
  let done = 0;
  onProgress(0, count);
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, count) }, async () => {
    while (next < count) {
      const part = next;
      next += 1;
      await inTime(work(part));
      done += 1;
      onProgress(done, count);
    }
  }));
}

/** Uploads a copy of the note as it is now, in place of `replaces`, and returns what the server made. */
async function upload(note: Note, options: object, replaces: string | undefined, onProgress: Progress) {
  const storage = pageStorage(note.id);
  const parts = packNote(
    {
      title: note.title,
      subject: note.subject,
      paper: note.paper,
      tone: note.tone,
      pages: note.pages.map(({ id, ...page }) => ({ page, items: storage.read(id) })),
    },
    (name) => readJpeg(note.id, name),
  );
  if (!parts) throw new Error('這本筆記的照片或 PDF 太多，無法分享。可以改成匯出 PDF。');
  const made = await call<{ shareId: string; code: string; expiresAt: number }>('noteShareCreate', {
    title: note.title,
    subject: note.subject,
    pageCount: note.pages.length,
    partCount: parts.length,
    ...(replaces ? { replaces } : null),
    ...options,
  });
  const { shareId, expiresAt } = made;
  try {
    await eachPart(parts.length, onProgress, (part) =>
      setDoc(partRef(shareId, part), { data: parts[part], expiresAt: Timestamp.fromMillis(expiresAt) }));
    await call('noteShareFinish', { shareId });
  } catch (error) {
    void call('noteShareStop', { shareId }).catch(() => {});
    throw error;
  }
  return made;
}

/** Shares the note as it is now and returns its new code. An earlier code stops working. */
export async function shareNote(note: Note, onProgress: Progress): Promise<NoteShare> {
  if (!canShare(note)) throw new Error('這是別人公開的筆記，不能再分享出去。');
  const { shareId, code, expiresAt } = await upload(note, {}, note.share?.id, onProgress);
  const share = { id: shareId, code, expiresAt };
  useNotesStore.getState().setShare(note.id, share);
  return share;
}

/** Stops the note's code. Copies classmates already have stay theirs. */
export async function stopSharing(note: Note): Promise<void> {
  if (!note.share) return;
  await call('noteShareStop', { shareId: note.share.id });
  useNotesStore.getState().setShare(note.id, null);
}

/** Makes the note, as it is now, public for every verified student, or brings its public copy up to date. */
export async function publishNote(note: Note, onProgress: Progress): Promise<void> {
  if (!canPublish(note)) throw new Error('只能公開自己寫的筆記。');
  const cover = note.cover ? readJpeg(note.id, note.cover.asset) : null;
  const options = { public: true, license: NOTE_LICENSE, ...(cover ? { cover } : null) };
  const { shareId, expiresAt } = await upload(note, options, note.published?.id, onProgress);
  useNotesStore.getState().setPublished(note.id, { id: shareId, expiresAt });
}

/** Takes the public copy down. Copies already saved stay, under the licence. */
export async function unpublish(shareId: string): Promise<void> {
  await call('noteShareStop', { shareId });
  const { notes, setPublished } = useNotesStore.getState();
  const note = notes.find((item) => item.published?.id === shareId);
  if (note) setPublished(note.id, null);
}

/** Downloads a shared note's parts and reads them. */
export async function download(shareId: string, partCount: number, onProgress: Progress): Promise<SharedNote> {
  const parts: string[] = [];
  await eachPart(partCount, onProgress, async (part) => {
    const data: unknown = (await getDoc(partRef(shareId, part))).data()?.data;
    if (typeof data !== 'string') throw new Error('這本筆記已經停止分享。');
    parts[part] = data;
  });
  const shared = unpackNote(parts, newId);
  if (!shared) throw new Error('無法讀取這本筆記，請更新 CK APP 後再試一次。');
  return shared;
}

/** Adds a copy of someone's note to this phone's notes and returns its id. */
export function saveCopy(shared: SharedNote, origin: NoteOrigin): string {
  const id = newId();
  try {
    const names = new Map(Object.entries(shared.assets).map(([name, data]) => [name, saveJpeg(id, data)]));
    const storage = pageStorage(id);
    const texts: [string, string][] = [];
    const pages = shared.pages.map(({ page, items }): NotePage => {
      const pageId = newId();
      storage.write(pageId, items.map((item) => (item.type === 'image' ? { ...item, asset: names.get(item.asset)! } : item)));
      texts.push([pageId, pageText(items)]);
      const { background, ...rest } = page;
      return { id: pageId, ...rest, ...(background ? { background: names.get(background)! } : null) };
    });
    const store = useNotesStore.getState();
    const { title, subject, paper, tone } = shared;
    const details = { title: uniqueTitle(title, libraryNotes(store.notes)), subject, paper, tone };
    store.addReceived(details, pages, Object.fromEntries(texts.filter(([, text]) => text)), id, origin);
  } catch (error) {
    deleteNoteFiles(id);
    console.warn('[notes] receive:', error);
    throw new Error('手機空間不足，無法加入這本筆記。');
  }
  return id;
}

/** Copies the note `code` opens into this phone's notes and returns its id. */
export async function receiveNote(code: string, onProgress: Progress): Promise<string> {
  const { shareId, partCount, ownerName } = await call<{ shareId: string; partCount: number; ownerName: string }>('noteShareOpen', { code });
  return saveCopy(await download(shareId, partCount, onProgress), { author: ownerName });
}
