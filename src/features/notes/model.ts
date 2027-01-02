// 筆記's data: what a note, a page and the things drawn on it are, and the
// pure rules about them. Shared by the app's screens and by the canvas engine
// (src/features/notes/engine), which runs inside a WebView, so nothing here
// may import React Native.
import { formatMonthDayZh, isSameDay, pad2, addDays } from '@/lib/dates';

import { itemRect } from './engine/geometry';

/** A page is this wide in page units, but for 作文稿紙; its height follows its shape. */
export const PAGE_WIDTH = 800;
/** A4 at PAGE_WIDTH. */
export const PAGE_HEIGHT = 1131;

/** The paper printed on a page (drawn by engine/paper.ts). */
export const PAPERS = [
  { id: 'lined', label: '橫線' },
  { id: 'grid', label: '方格' },
  { id: 'dots', label: '點陣' },
  { id: 'blank', label: '空白' },
  { id: 'cornell', label: '康乃爾筆記' },
  { id: 'mistakes', label: '錯題本' },
  { id: 'vocab', label: '單字表' },
  { id: 'essay', label: '作文稿紙' },
] as const;
export type PaperId = (typeof PAPERS)[number]['id'];

export const TONES = [
  { id: 'white', label: '白色' },
  { id: 'cream', label: '米黃' },
  { id: 'dark', label: '深色' },
] as const;
export type Tone = (typeof TONES)[number]['id'];

/** '#RRGGBB', or 'ink': black on light paper and near-white on dark paper. */
export type InkColor = string;

export type StrokeTool = 'fountain' | 'ball' | 'highlighter';

interface ItemBase {
  id: string;
}

/** A line drawn by hand. */
export interface StrokeItem extends ItemBase {
  type: 'stroke';
  tool: StrokeTool;
  color: InkColor;
  width: number;
  /** x, y pairs in page units. */
  pts: number[];
  /** One 0–1 pressure per point; only from a stylus that reports it. */
  pressures?: number[];
}

/** A shape straightened by holding the pen still at the end of a stroke. */
export interface ShapeItem extends ItemBase {
  type: 'shape';
  tool: StrokeTool;
  color: InkColor;
  width: number;
  pts: number[];
  closed: boolean;
  /** Drawn as a curve through the points (ellipses) instead of with corners. */
  smooth: boolean;
  dashed?: boolean;
  /** Shared by the lines of one 圖形, which are selected, moved and erased together. */
  group?: string;
}

/** 遮字膠帶: a strip over an answer; tapping it shows what is under it. */
export interface TapeItem extends ItemBase {
  type: 'tape';
  color: InkColor;
  width: number;
  /** x0, y0, x1, y1. */
  pts: number[];
}

export interface TextItem extends ItemBase {
  type: 'text';
  color: InkColor;
  text: string;
  size: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageItem extends ItemBase {
  type: 'image';
  /** File name in the note's folder. */
  asset: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type NoteItem = StrokeItem | ShapeItem | TapeItem | TextItem | ImageItem;

export interface NotePage {
  id: string;
  paper: PaperId;
  w: number;
  h: number;
  /** An imported PDF page: an image in the note's folder, drawn over the paper. */
  background?: string;
}

export interface Note {
  id: string;
  title: string;
  /** The folder it is in: a 課表 subject, a folder the student made, or '' for neither. */
  subject: string;
  /** What 加一頁 adds. */
  paper: PaperId;
  tone: Tone;
  pages: NotePage[];
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  /** When it was moved to 最近刪除, or null. */
  deletedAt: number | null;
  /** Typed text by page id, for search. */
  text: Record<string, string>;
  /** The code it was last shared with. */
  share?: NoteShare;
  /** Its public copy, which every verified student can read. */
  published?: PublishedNote;
  /** Whose note this is a copy of; undefined for the student's own. */
  origin?: NoteOrigin;
  /** The cover the student chose; without one it is the first page. */
  coverStyle?: CoverStyle;
  /** The cover as a small picture in the note's folder, and the `coverKey` it was drawn for. */
  cover?: { asset: string; key: string };
}

/** The designs a cover can have (drawn by engine/cover.ts). */
export const COVER_PATTERNS = [
  { id: 'label', label: '標籤' },
  { id: 'band', label: '橫帶' },
  { id: 'stripes', label: '斜紋' },
  { id: 'dots', label: '圓點' },
] as const;
export type CoverPattern = (typeof COVER_PATTERNS)[number]['id'];

export type CoverStyle =
  | { kind: 'design'; pattern: CoverPattern; color: string }
  /** File name in the note's folder. */
  | { kind: 'photo'; asset: string };

export interface NoteShare {
  id: string;
  code: string;
  expiresAt: number;
}

export interface PublishedNote {
  id: string;
  expiresAt: number;
}

export interface NoteOrigin {
  /** The nickname of who wrote it. */
  author: string;
  /** Set when it was public: the licence it came with. */
  license?: string;
}

/** What a student agrees to license a public note under; firebase/students (CK-App-Admin) checks it. */
export const NOTE_LICENSE = 'CC BY-NC-ND 4.0';
export const NOTE_LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-nd/4.0/deed.zh-hant';

/** The change one edit makes to a page: `add` holds each item's final index. */
export interface ItemPatch {
  remove: string[];
  add: { index: number; item: NoteItem }[];
}

/** The page after `patch`. */
export function applyPatch(items: readonly NoteItem[], patch: ItemPatch): NoteItem[] {
  const removed = new Set(patch.remove);
  const next = items.filter((item) => !removed.has(item.id));
  for (const { index, item } of [...patch.add].sort((a, b) => a.index - b.index)) next.splice(index, 0, item);
  return next;
}

/**
 * The patch that turns `before` into `after`. Items are immutable, so an item
 * that is not the same object has changed. Items kept must keep their order;
 * one brought to the front is a new object.
 */
export function diffItems(before: readonly NoteItem[], after: readonly NoteItem[]): ItemPatch {
  const kept = new Set<NoteItem>(after);
  const had = new Set<NoteItem>(before);
  return {
    remove: before.filter((item) => !kept.has(item)).map((item) => item.id),
    add: after.flatMap((item, index) => (had.has(item) ? [] : [{ index, item }])),
  };
}

let lastId = 0;
/** Unique on this phone: the time, a counter and some chance. */
export function newId(now = Date.now()): string {
  lastId = (lastId + 1) % 46656;
  return `${now.toString(36)}${lastId.toString(36).padStart(3, '0')}${Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')}`;
}

export function newPage(paper: PaperId): NotePage {
  return { id: newId(), paper, ...paperSize(paper) };
}

/** 作文稿紙 is A3 on its side, as in the exam: two A4 pages side by side. The others are A4. */
export function paperSize(paper: PaperId): Pick<NotePage, 'w' | 'h'> {
  return { w: paper === 'essay' ? 2 * PAGE_WIDTH : PAGE_WIDTH, h: PAGE_HEIGHT };
}

/** Whether a page shows the exam's 作文稿紙. One made before that is upright and keeps its old grid; a PDF page covers its paper. */
export function isAnswerSheet(page: NotePage): boolean {
  return page.paper === 'essay' && !page.background && page.w > page.h;
}

/** Whether `page` is the back of an answer sheet: every second one in the note. */
export function isSheetBack(pages: readonly NotePage[], page: NotePage): boolean {
  return isAnswerSheet(page) && pages.filter(isAnswerSheet).findIndex(({ id }) => id === page.id) % 2 === 1;
}

/** `page` on another paper. It stays as large as it is when a smaller one would cut off what is on it. */
export function changePaper(page: NotePage, paper: PaperId, items: readonly NoteItem[]): NotePage {
  if (page.background) return { ...page, paper };
  const { w, h } = paperSize(paper);
  const fits = items.every((item) => {
    const rect = itemRect(item);
    return (rect.x + rect.w <= w || page.w <= w) && (rect.y + rect.h <= h || page.h <= h);
  });
  return fits ? { ...page, paper, w, h } : { ...page, paper };
}

export const MAX_TITLE = 60;
export const NO_SUBJECT_LABEL = '其他';

/** e.g. 數學 12/30, or 筆記 12/30 without a subject. */
export function defaultTitle(subject: string, now: Date): string {
  return `${subject || '筆記'} ${now.getMonth() + 1}/${now.getDate()}`;
}

/** `title`, or `title 2`, `title 3` … when a note already has it. */
export function uniqueTitle(title: string, notes: readonly Pick<Note, 'title'>[]): string {
  const taken = new Set(notes.map((note) => note.title));
  if (!taken.has(title)) return title;
  for (let n = 2; ; n += 1) if (!taken.has(`${title} (${n})`)) return `${title} (${n})`;
}

/** 今天 14:20, 昨天 14:20, 12月3日, or 2025年12月3日. */
export function formatEdited(time: number, now: Date): string {
  const date = new Date(time);
  const at = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  if (isSameDay(date, now)) return `今天 ${at}`;
  if (isSameDay(date, addDays(now, -1))) return `昨天 ${at}`;
  return date.getFullYear() === now.getFullYear() ? formatMonthDayZh(date) : `${date.getFullYear()}年${formatMonthDayZh(date)}`;
}

/** Notes in the library (not deleted), pinned ones first, then the latest edited. */
export function libraryNotes(notes: readonly Note[]): Note[] {
  return notes
    .filter((note) => note.deletedAt === null)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

/** Every word of `query` is in the title, the subject or the typed text. */
export function searchNotes(notes: readonly Note[], query: string): Note[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...notes];
  return notes.filter((note) => {
    const text = [note.title, note.subject, ...Object.values(note.text)].join('\n').toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export interface NoteFolder {
  /** '' for 其他. */
  name: string;
  /** Its notes, in the order given. */
  notes: Note[];
}

/**
 * 筆記's folders: the timetable's subjects that have notes, in its order, the
 * ones the student made (`made`, empty ones too), any other a note is in, e.g.
 * last semester's subject, and 其他 last.
 */
export function noteFolders(notes: readonly Note[], timetable: readonly string[], made: readonly string[]): NoteFolder[] {
  const used = new Set(notes.map((note) => note.subject));
  const names = [
    ...timetable.filter((name) => used.has(name) || made.includes(name)),
    ...made.filter((name) => !timetable.includes(name)),
    ...[...used].filter((name) => name !== '' && !timetable.includes(name) && !made.includes(name)).sort(),
    ...(used.has('') ? [''] : []),
  ];
  return names.map((name) => ({ name, notes: notes.filter((note) => note.subject === name) }));
}

/** What a high school note may be about, offered after the student's own subjects. */
const COMMON_SUBJECTS = [
  '國語文', '英語文', '數學', '物理', '化學', '生物', '地球科學', '歷史', '地理', '公民與社會',
  '資訊科技', '生活科技', '音樂', '美術', '體育', '健康與護理',
];

/** Subjects to choose from, each once: `mine` first (the timetable's, the student's, others in use), then common ones. */
export function subjectChoices(...mine: readonly (readonly string[])[]): string[] {
  return [...new Set([...mine.flat(), ...COMMON_SUBJECTS])].filter(Boolean);
}

/** A typed subject as it is kept; typing 其他 is choosing it. */
export function cleanSubject(value: string): string {
  const name = value.replace(/\s+/g, ' ').trim().slice(0, MAX_FOLDER);
  return name === NO_SUBJECT_LABEL ? '' : name;
}

/** As long as a shared note's folder may be (firebase/students). */
export const MAX_FOLDER = 20;

/** Why a folder cannot take `name` (already trimmed), or null. */
export function folderProblem(name: string, folders: readonly Pick<NoteFolder, 'name'>[]): string | null {
  if (!name) return '請輸入科目名稱。';
  return name === NO_SUBJECT_LABEL || folders.some((folder) => folder.name === name) ? `已經有「${name}」。` : null;
}

/** Days a note stays in 最近刪除. */
export const TRASH_DAYS = 30;
const DAY_MS = 86_400_000;

export function trashDaysLeft(deletedAt: number, now: number): number {
  return Math.max(0, Math.ceil((deletedAt + TRASH_DAYS * DAY_MS - now) / DAY_MS));
}

export function expiredNotes(notes: readonly Note[], now: number): Note[] {
  return notes.filter((note) => note.deletedAt !== null && note.deletedAt + TRASH_DAYS * DAY_MS <= now);
}

/** The typed text on a page, for search. */
export function pageText(items: readonly NoteItem[]): string {
  return items.flatMap((item) => (item.type === 'text' ? [item.text] : [])).join('\n');
}

/**
 * A note's title from a picked PDF's file name. Android may give the end of a
 * content: URI instead, e.g. primary%3ADownload%2Fhandout.pdf or msf%3A1000.
 */
export function pdfTitle(fileName: string): string {
  let name = fileName;
  try {
    name = decodeURIComponent(fileName);
  } catch {
    // A name with a bare % in it.
  }
  const match = /([^/:]+)\.pdf$/i.exec(name);
  return match?.[1].trim().slice(0, MAX_TITLE - 5) || 'PDF 講義';
}

/** A file name for `title` that every system accepts. */
export function exportFileName(title: string): string {
  const name = title.replace(/[\\/:*?"<>|%#\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[.\s-]+$/g, '').slice(0, 60);
  return `${name || '筆記'}.pdf`;
}

/** The note's share code while it works. */
export function liveShare(note: Note, now: number): NoteShare | null {
  return note.share && note.share.expiresAt > now ? note.share : null;
}

/** The note's public copy until it expires. */
export function livePublic(note: Note, now: number): PublishedNote | null {
  return note.published && note.published.expiresAt > now ? note.published : null;
}

/** Only a student's own work can be made public. */
export function canPublish(note: Note): boolean {
  return !note.origin;
}

/** A public note's licence has no permission for changed versions, and a copy can be written on, so it is not passed on. */
export function canShare(note: Note): boolean {
  return !note.origin?.license;
}

/** e.g. 小明 · CC BY-NC-ND 4.0, for a copy of a public note; '' for any other note. */
export function creditLine(origin: NoteOrigin | undefined): string {
  return origin?.license ? `${origin.author} · ${origin.license}` : '';
}

/** The title an exported PDF carries: a copy of a public note names its author and licence. */
export function exportTitle(note: Pick<Note, 'title' | 'origin'>): string {
  const { origin } = note;
  if (!origin?.license) return note.title;
  const credit = `（${origin.author}，${origin.license}）`;
  return note.title.slice(0, MAX_TITLE - credit.length) + credit;
}

export function shareDaysLeft(share: Pick<NoteShare, 'expiresAt'>, now: number): number {
  return Math.max(0, Math.ceil((share.expiresAt - now) / DAY_MS));
}

/** A typed share code in its stored form, or '' while it is not one. No 0/O or 1/I/L, as the server makes them. */
export function cleanShareCode(value: string): string {
  const code = value.replace(/\s+/g, '').toUpperCase();
  return /^[A-HJ-KM-NP-Z2-9]{6}$/.test(code) ? code : '';
}

/** The message that sends a code to a classmate. */
export function shareText(title: string, code: string): string {
  return `我用 CK APP 分享了筆記「${title}」。\n代碼：${code}\n打開 CK APP → 校園 → 筆記 → ＋ → 輸入分享代碼（限建中學生）。`;
}

/** Changes whenever the note's cover may look different. */
export function coverKey(note: Note): string {
  const { coverStyle: style } = note;
  // Writing in the note changes neither of these.
  if (style?.kind === 'photo') return `photo ${style.asset}`;
  if (style) return JSON.stringify([style.pattern, style.color, note.title, note.subject]);
  const page = note.pages[0];
  return [page?.id, page?.paper, note.tone, note.updatedAt].join(' ');
}

/** The first note whose cover is missing or out of date, leaving out those in `failed` (by `coverKey`). */
export function nextCover(notes: readonly Note[], failed: readonly string[]): Note | undefined {
  return notes.find((note) => note.pages.length > 0 && note.cover?.key !== coverKey(note) && !failed.includes(coverKey(note)));
}
