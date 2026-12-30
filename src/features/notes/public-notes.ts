// The notes students made public (firebase/students in CK-App-Admin): the
// list, reading one, reporting it and hiding its author.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { call } from '@/features/study/api';
import { queryClient } from '@/lib/query-client';
import { useNotesStore } from '@/store/notes';

import { cachedCovers, publicCover } from './files';
import { newId, type NoteItem, type NotePage } from './model';
import { download } from './share';
import type { SharedNote } from './share-bundle';

export interface PublicNote {
  shareId: string;
  title: string;
  subject: string;
  pageCount: number;
  partCount: number;
  ownerName: string;
  ownerGrade: number;
  license: string;
  createdAt: number;
  expiresAt: number;
  /** This student's own. */
  mine: boolean;
  /** Reported by several students, so only its author still sees it. */
  hidden: boolean;
  /** file: URI of its cover. */
  cover?: string;
}

interface PublicPage {
  notes: PublicNote[];
  /** Asks for the next page, or null at the end. */
  next: number | null;
  /** Authors this student chose not to see. */
  muted: number;
}

/** Every note, the student's own, or one subject's. */
export type PublicFilter = { kind: 'all' } | { kind: 'mine' } | { kind: 'subject'; subject: string };

const LIST_KEY = ['notes', 'public', 'list'] as const;

type Raw = Omit<PublicNote, 'cover'> & { cover: string };

/** The cover comes in base64; a row shows a file. */
function readNote({ cover, ...note }: Raw): PublicNote {
  return { ...note, cover: publicCover(note.shareId, cover) };
}

async function fetchPage(filter: PublicFilter, before: number | null): Promise<PublicPage> {
  const known = useNotesStore.getState().notes;
  const page = await call<Omit<PublicPage, 'notes'> & { notes: Raw[] }>('noteShareList', {
    ...(filter.kind === 'mine' ? { mine: true } : null),
    ...(filter.kind === 'subject' ? { subject: filter.subject } : null),
    ...(before ? { before } : null),
    // Covers are most of a list's traffic, which is billed. The server takes 500 at most.
    have: cachedCovers().slice(-500),
  });
  if (filter.kind === 'mine') {
    // Taken down elsewhere: on another phone, or with the account.
    const ids = new Set(page.notes.map((note) => note.shareId));
    const { notes, setPublished } = useNotesStore.getState();
    for (const { id, published } of known) {
      const now = notes.find((note) => note.id === id)?.published;
      if (published && now?.id === published.id && !ids.has(published.id)) setPublished(id, null);
    }
  }
  return { ...page, notes: page.notes.map(readNote) };
}

export function usePublicNotes(filter: PublicFilter, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...LIST_KEY, filter],
    queryFn: ({ pageParam }) => fetchPage(filter, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.next,
    // Each load is billed; pulling down, or changing something, loads again.
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** After something changed what the lists hold. */
export function refreshPublicNotes() {
  return queryClient.invalidateQueries({ queryKey: LIST_KEY });
}

export interface OpenPublicNote {
  info: PublicNote;
  shared: SharedNote;
  pages: NotePage[];
  items: Map<string, NoteItem[]>;
}

/** Downloads a public note to read. It is only kept while it is open. */
export function usePublicNote(shareId: string, onProgress: (done: number, total: number) => void) {
  return useQuery({
    queryKey: ['notes', 'public', 'open', shareId],
    queryFn: async (): Promise<OpenPublicNote> => {
      const info = readNote(await call<Raw>('noteShareOpen', { shareId }));
      const shared = await download(shareId, info.partCount, onProgress);
      const items = new Map<string, NoteItem[]>();
      const pages = shared.pages.map((entry) => {
        const id = newId();
        items.set(id, entry.items);
        return { id, ...entry.page };
      });
      return { info, shared, pages, items };
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}

export const REPORT_REASONS = [
  { value: 'inappropriate', label: '不當內容' },
  { value: 'privacy', label: '洩漏個人資料' },
  { value: 'copyright', label: '不是作者自己的內容' },
  { value: 'other', label: '其他原因' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export const reportNote = (shareId: string, reason: ReportReason, detail: string) => call('noteShareReport', { shareId, reason, detail });

/** Leaves everything by the note's author out of this student's lists. */
export const muteAuthor = (shareId: string) => call('noteShareMute', { shareId });

export const showEveryone = () => call('noteShareMute', { clear: true });
