// 筆記's files, under documents/notes/<note>/: <page>.json holds what is drawn
// on a page, and the photos and PDF pages are JPEGs beside them. The list of
// notes and their pages is in the store (src/store/notes.ts).
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { newId, type NoteItem } from './model';
import type { PageStorage } from './session';

const FORMAT = 1;
/** Photos are kept no larger than this on their long side. */
const MAX_PHOTO = 1800;

function noteFolder(note: string): Directory {
  const folder = new Directory(Paths.document, 'notes', note);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  return folder;
}

export function pageStorage(note: string): PageStorage {
  return {
    read(page) {
      const file = new File(noteFolder(note), `${page}.json`);
      if (!file.exists) return [];
      try {
        const saved = JSON.parse(file.textSync()) as { items?: unknown };
        if (Array.isArray(saved.items)) return saved.items as NoteItem[];
      } catch (error) {
        console.warn(`[notes] could not read page ${page}:`, error);
      }
      // Keep the unreadable file: the next save would otherwise replace it.
      file.copySync(new File(noteFolder(note), `${page}.unreadable.json`), { overwrite: true });
      return [];
    },
    write(page, items) {
      // Written aside, then moved over, so a crash midway leaves the last save.
      const folder = noteFolder(note);
      const draft = new File(folder, `${page}.tmp`);
      draft.write(JSON.stringify({ version: FORMAT, items }));
      draft.moveSync(new File(folder, `${page}.json`), { overwrite: true });
    },
  };
}

export function deletePageFile(note: string, page: string) {
  const file = new File(noteFolder(note), `${page}.json`);
  if (file.exists) file.delete();
}

export function deleteNoteFiles(note: string) {
  const folder = new Directory(Paths.document, 'notes', note);
  if (folder.exists) folder.delete();
}

/** A JPEG in the note's folder in base64, or null when it is gone. */
export function readJpeg(note: string, asset: string): string | null {
  const file = new File(noteFolder(note), asset);
  return file.exists ? file.base64Sync() : null;
}

/** A JPEG in the note's folder as a data: URI, or null when it is gone. */
export async function readImage(note: string, asset: string): Promise<string | null> {
  try {
    return `data:image/jpeg;base64,${await new File(noteFolder(note), asset).base64()}`;
  } catch {
    return null;
  }
}

/** Saves a PDF's page, or a picture of a shared note, and returns its file name. */
export function saveJpeg(note: string, base64: string): string {
  const asset = `${newId()}.jpg`;
  new File(noteFolder(note), asset).write(base64, { encoding: 'base64' });
  return asset;
}

/** Replaces the note's cover and returns its file name, a new one so that no list shows the last picture. */
export function saveCover(note: string, base64: string, before: string | undefined): string {
  const asset = saveJpeg(note, base64);
  if (before) deleteJpeg(note, before);
  return asset;
}

export function deleteJpeg(note: string, asset: string) {
  const file = new File(Paths.document, 'notes', note, asset);
  if (file.exists) file.delete();
}

/** Where a JPEG in the note's folder is; asked for each time, as an update of the app moves its folder on iOS. */
export function jpegUri(note: string, asset: string): string {
  return new File(Paths.document, 'notes', note, asset).uri;
}

/** Copies a photo into the note, scaled down to what a page can show. */
export async function savePhoto(note: string, uri: string, width: number, height: number): Promise<{ asset: string; uri: string; ratio: number }> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_PHOTO) context.resize(width >= height ? { width: MAX_PHOTO } : { height: MAX_PHOTO });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const asset = `${newId()}.jpg`;
  const file = new File(noteFolder(note), asset);
  await new File(saved.uri).move(file, { overwrite: true });
  return { asset, uri: `data:image/jpeg;base64,${await new File(noteFolder(note), asset).base64()}`, ratio: saved.width / saved.height };
}

/** The HTML of a page made by `yarn build:notes`. */
export async function loadHtml(module: number): Promise<string> {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) throw new Error('The notes page is not in this build.');
  return new File(asset.localUri).text();
}

const publicCovers = () => new Directory(Paths.cache, 'public-notes');

/** Public notes whose covers are in the cache, so the server need not send them again. */
export function cachedCovers(): string[] {
  try {
    const folder = publicCovers();
    return folder.exists ? folder.list().map((file) => file.name.replace(/\.jpg$/, '')) : [];
  } catch {
    return [];
  }
}

/** Where a public note's cover is, saving `base64` ('' when the server left it out). A public copy never changes, so once is enough. */
export function publicCover(shareId: string, base64: string): string | undefined {
  try {
    const folder = publicCovers();
    const file = new File(folder, `${shareId}.jpg`);
    if (file.exists) return file.uri;
    if (!base64) return undefined;
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    file.write(base64, { encoding: 'base64' });
    return file.uri;
  } catch {
    // No room: the list does without the picture.
    return undefined;
  }
}

/** An empty file in the cache for 匯出 PDF to fill, replacing an earlier one. */
export function exportFile(name: string): File {
  const folder = new Directory(Paths.cache, 'notes-export');
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return new File(folder, name);
}
