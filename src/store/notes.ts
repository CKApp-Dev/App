import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { FigureId } from '@/features/notes/engine/figure-catalog';
import type { ToolId } from '@/features/notes/engine/protocol';
import { MAX_TITLE, newId, newPage, type InkColor, type Note, type NoteOrigin, type NotePage, type NoteShare, type PaperId, type PublishedNote, type Tone } from '@/features/notes/model';
import { persistStorage } from '@/lib/storage';

/** The pens as they were last left, shared by every note. */
export interface Toolbox {
  tool: ToolId;
  pen: { pen: 'fountain' | 'ball'; color: InkColor; width: number };
  highlighter: { color: InkColor; width: number };
  eraser: { whole: boolean; radius: number };
  text: { color: InkColor; size: number };
  tape: { color: InkColor; width: number };
  shape: { figure: FigureId; color: InkColor; width: number };
  /** The figures in the toolbar; the rest are in the box it opens. */
  recentFigures: FigureId[];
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
  /** Subjects the student added, in that order. The timetable's are not here. */
  folders: string[];
  toolbox: Toolbox;
  /** Paper and colour of the last note made, for the next one. */
  lastPaper: { paper: PaperId; tone: Tone };
  /** Adds a note and returns its id. Without `pages` it starts with one page. */
  addNote: (details: NoteDetails, pages?: NotePage[], id?: string) => string;
  /** Adds the copy of a note a classmate shared, with the typed text of its pages. */
  addReceived: (details: NoteDetails, pages: NotePage[], text: Record<string, string>, id: string, origin: NoteOrigin) => void;
  updateDetails: (id: string, details: Partial<NoteDetails>) => void;
  setPinned: (id: string, pinned: boolean) => void;
  setPages: (id: string, pages: NotePage[]) => void;
  setShare: (id: string, share: NoteShare | null) => void;
  setPublished: (id: string, published: PublishedNote | null) => void;
  setCover: (id: string, cover: NonNullable<Note['cover']>) => void;
  /** Undefined for the first page. */
  setCoverStyle: (id: string, style: Note['coverStyle']) => void;
  addFolder: (name: string) => void;
  /** Renames a folder and moves its notes, deleted ones too, along with it. */
  renameFolder: (from: string, to: string) => void;
  /** Removes a folder; its notes go to 其他. */
  removeFolder: (name: string) => void;
  /** A page was saved: `text` is what is typed on it, for search. */
  pageSaved: (id: string, page: string, text: string) => void;
  /** Moves a note to 最近刪除, or back with null. */
  setDeleted: (id: string, deletedAt: number | null) => void;
  /** Forgets notes for good; the caller deletes their files. */
  forget: (ids: readonly string[]) => void;
  setToolbox: (changes: Partial<Toolbox>) => void;
  /** The tools whose first use has been explained. */
  explained: ToolId[];
  setExplained: (tool: ToolId) => void;
  /** Whether 使用教學 was opened; until then the library points to it. */
  guideSeen: boolean;
  setGuideSeen: () => void;
}

const DEFAULT_TOOLBOX: Toolbox = {
  tool: 'pen',
  pen: { pen: 'fountain', color: 'ink', width: 3 },
  highlighter: { color: '#FFE45C', width: 22 },
  eraser: { whole: true, radius: 12 },
  text: { color: 'ink', size: 26 },
  tape: { color: '#F2A65A', width: 30 },
  shape: { figure: '30-60-90', color: 'ink', width: 3 },
  recentFigures: ['30-60-90', '45-45-90', 'axes', 'arrow', 'benzene', 'brace'],
  stylusOnly: null,
};

export const useNotesStore = create<NotesState>()(
  persist(
    (set) => {
      const change = (id: string, update: (note: Note) => Note) =>
        set((state) => ({ notes: state.notes.map((note) => (note.id === id ? update(note) : note)) }));
      const newNote = ({ title, subject, paper, tone }: NoteDetails, id: string, pages: NotePage[]): Note => {
        const now = Date.now();
        return {
          id,
          title: title.trim().slice(0, MAX_TITLE),
          subject,
          paper,
          tone,
          pages,
          createdAt: now,
          updatedAt: now,
          pinned: false,
          deletedAt: null,
          text: {},
        };
      };
      return {
        notes: [],
        folders: [],
        toolbox: DEFAULT_TOOLBOX,
        explained: [],
        guideSeen: false,
        lastPaper: { paper: 'lined', tone: 'white' },
        addNote: (details, pages, id = newId()) => {
          const note = newNote(details, id, pages?.length ? pages : [newPage(details.paper)]);
          set((state) => ({ notes: [...state.notes, note], lastPaper: { paper: details.paper, tone: details.tone } }));
          return id;
        },
        // Not `lastPaper`: that is the student's own choice.
        addReceived: (details, pages, text, id, origin) => set((state) => ({ notes: [...state.notes, { ...newNote(details, id, pages), text, origin }] })),
        setShare: (id, share) => change(id, (note) => ({ ...note, share: share ?? undefined })),
        setPublished: (id, published) => change(id, (note) => ({ ...note, published: published ?? undefined })),
        setCover: (id, cover) => change(id, (note) => ({ ...note, cover })),
        setCoverStyle: (id, coverStyle) => change(id, (note) => ({ ...note, coverStyle })),
        addFolder: (name) => set((state) => (state.folders.includes(name) ? state : { folders: [...state.folders, name] })),
        renameFolder: (from, to) =>
          set((state) => ({
            // One that only its notes made, e.g. last semester's subject, becomes the student's.
            folders: state.folders.includes(from) ? state.folders.map((name) => (name === from ? to : name)) : [...state.folders, to],
            notes: state.notes.map((note) => (note.subject === from ? { ...note, subject: to } : note)),
          })),
        removeFolder: (removed) =>
          set((state) => ({
            folders: state.folders.filter((name) => name !== removed),
            notes: state.notes.map((note) => (note.subject === removed ? { ...note, subject: '' } : note)),
          })),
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
        setExplained: (tool) => set((state) => (state.explained.includes(tool) ? state : { explained: [...state.explained, tool] })),
        setGuideSeen: () => set({ guideSeen: true }),
      };
    },
    {
      name: 'ck.notes',
      storage: persistStorage,
      version: 1,
      partialize: ({ notes, folders, toolbox, lastPaper, explained, guideSeen }) => ({ notes, folders, toolbox, lastPaper, explained, guideSeen }),
      // A setting added to the toolbox later starts at its default.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Pick<NotesState, 'notes' | 'folders' | 'toolbox' | 'lastPaper' | 'explained' | 'guideSeen'>>;
        return { ...current, ...saved, toolbox: { ...current.toolbox, ...saved.toolbox } };
      },
    },
  ),
);
