import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { ToolId } from '@/features/notes/engine/protocol';
import { MAX_TITLE, newId, newPage, type InkColor, type Note, type NotePage, type PaperId, type Tone } from '@/features/notes/model';
import { persistStorage } from '@/lib/storage';

/** The pens as they were last left, shared by every note. */
export interface Toolbox {
  tool: ToolId;
  pen: { pen: 'fountain' | 'ball'; color: InkColor; width: number };
  highlighter: { color: InkColor; width: number };
  eraser: { whole: boolean; radius: number };
  text: { color: InkColor; size: number };
  tape: { color: InkColor; width: number };
  /**
   * Whether only a stylus writes and a finger scrolls; null until the user
   * chooses, or until the first stylus touch, which turns it on.
   */
  stylusOnly: boolean | null;
}

export interface NoteDetails {
  title: string;
  subject: string;
  paper: PaperId;
  tone: Tone;
}

interface NotesState {
  /** Every note, deleted ones (最近刪除) included. What is drawn on the pages is in files (features/notes/files.ts). */
  notes: Note[];
  toolbox: Toolbox;
  /** Paper and colour of the last note made, for the next one. */
  lastPaper: { paper: PaperId; tone: Tone };
  /** Adds a note and returns its id. Without `pages` it starts with one page. */
  addNote: (details: NoteDetails, pages?: NotePage[], id?: string) => string;
  updateDetails: (id: string, details: Partial<NoteDetails>) => void;
  setPinned: (id: string, pinned: boolean) => void;
  setPages: (id: string, pages: NotePage[]) => void;
  /** A page was saved: `text` is what is typed on it, for search. */
  pageSaved: (id: string, page: string, text: string) => void;
  /** Moves a note to 最近刪除, or back with null. */
  setDeleted: (id: string, deletedAt: number | null) => void;
  /** Forgets notes for good; the caller deletes their files. */
  forget: (ids: readonly string[]) => void;
  setToolbox: (changes: Partial<Toolbox>) => void;
}

const DEFAULT_TOOLBOX: Toolbox = {
  tool: 'pen',
  pen: { pen: 'fountain', color: 'ink', width: 3 },
  highlighter: { color: '#FFE45C', width: 22 },
  eraser: { whole: true, radius: 12 },
  text: { color: 'ink', size: 26 },
  tape: { color: '#F2A65A', width: 30 },
  stylusOnly: null,
};

export const useNotesStore = create<NotesState>()(
  persist(
    (set) => {
      const change = (id: string, update: (note: Note) => Note) =>
        set((state) => ({ notes: state.notes.map((note) => (note.id === id ? update(note) : note)) }));
      return {
        notes: [],
        toolbox: DEFAULT_TOOLBOX,
        lastPaper: { paper: 'lined', tone: 'white' },
        addNote: (details, pages, id = newId()) => {
          const now = Date.now();
          const note: Note = {
            ...details,
            title: details.title.trim().slice(0, MAX_TITLE),
            id,
            pages: pages?.length ? pages : [newPage(details.paper)],
            createdAt: now,
            updatedAt: now,
            pinned: false,
            deletedAt: null,
            text: {},
          };
          set((state) => ({ notes: [...state.notes, note], lastPaper: { paper: details.paper, tone: details.tone } }));
          return id;
        },
        updateDetails: (id, details) => change(id, (note) => ({ ...note, ...details })),
        setPinned: (id, pinned) => change(id, (note) => ({ ...note, pinned })),
        setPages: (id, pages) => {
          const kept = new Set(pages.map((page) => page.id));
          change(id, (note) => ({
            ...note,
            pages,
            text: Object.fromEntries(Object.entries(note.text).filter(([page]) => kept.has(page))),
            updatedAt: Date.now(),
          }));
        },
        pageSaved: (id, page, text) =>
          change(id, (note) => {
            const { [page]: _before, ...rest } = note.text;
            return { ...note, text: text ? { ...rest, [page]: text } : rest, updatedAt: Date.now() };
          }),
        setDeleted: (id, deletedAt) => change(id, (note) => ({ ...note, deletedAt })),
        forget: (ids) => set((state) => ({ notes: state.notes.filter((note) => !ids.includes(note.id)) })),
        setToolbox: (changes) => set((state) => ({ toolbox: { ...state.toolbox, ...changes } })),
      };
    },
    {
      name: 'ck.notes',
      storage: persistStorage,
      version: 1,
      partialize: ({ notes, toolbox, lastPaper }) => ({ notes, toolbox, lastPaper }),
      // A setting added to the toolbox later starts at its default.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Pick<NotesState, 'notes' | 'toolbox' | 'lastPaper'>>;
        return { ...current, ...saved, toolbox: { ...current.toolbox, ...saved.toolbox } };
      },
    },
  ),
);
