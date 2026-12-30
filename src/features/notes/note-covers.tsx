// The picture of each note that the lists show: its first page, or the cover
// the student chose. Drawn when a list
// comes on screen, for whichever notes have changed since their last one, so
// it covers notes that were written, imported, received or made before covers.
import { useIsFocused } from 'expo-router';
import { useState } from 'react';

import { useNotesStore } from '@/store/notes';

import { CoverCanvas, type CoverJob } from './cover-canvas';
import { jpegUri, pageStorage, readImage, saveCover } from './files';
import { coverKey, nextCover, type Note } from './model';

/** The note's cover for Row's `image`. The last one stays until the new one is drawn. */
export function coverUri(note: Note): string | undefined {
  return note.cover && jpegUri(note.id, note.cover.asset);
}

/** What draws the note's cover. The note must have a page. */
export function coverJob(note: Note): CoverJob {
  const { coverStyle: style, pages: [page] } = note;
  return {
    key: coverKey(note),
    page,
    tone: note.tone,
    items: () => (style?.kind === 'design' ? [] : pageStorage(note.id).read(page.id)),
    image: (asset) => readImage(note.id, asset),
    front: style && { style, title: note.title, folder: note.subject },
  };
}

/** Goes after a screen's list; draws nothing itself. */
export function NoteCovers() {
  const focused = useIsFocused();
  const notes = useNotesStore((state) => state.notes);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const note = focused ? nextCover(notes, failed) : undefined;
  if (!note) return null;

  const fail = (key: string) => setFailed((keys) => [...keys, key]);
  function save(key: string, data: string) {
    if (!note) return;
    try {
      const asset = saveCover(note.id, data, note.cover?.asset);
      useNotesStore.getState().setCover(note.id, { asset, key });
    } catch (error) {
      console.warn('[notes] cover:', error);
      fail(key);
    }
  }
  return <CoverCanvas job={coverJob(note)} onCover={save} onFail={fail} />;
}
