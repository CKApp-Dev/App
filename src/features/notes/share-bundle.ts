// A note as one string, to be shared by code: its pages, what is drawn on
// them and its pictures. The string is ASCII and cut into parts, each stored
// in one Firestore document. What comes back was made on another phone, so
// reading it checks every field and leaves out what does not fit.
import { MAX_TITLE, PAPERS, TONES, type ImageItem, type NoteItem, type NotePage, type PaperId, type Tone } from './model';

/** As firestore.rules and firebase/students allow (CK-App-Admin). */
export const PART_SIZE = 800_000;
export const MAX_PARTS = 24;

const VERSION = 1;
const MAX_PAGES = 1000;
const MAX_ITEMS = 20_000;
const MAX_POINTS = 100_000;
const MAX_TEXT = 20_000;

export interface SharedPage {
  page: Omit<NotePage, 'id'>;
  items: NoteItem[];
}

export interface SharedNote {
  title: string;
  subject: string;
  paper: PaperId;
  tone: Tone;
  /** `background` and image items name a picture in `assets`. */
  pages: SharedPage[];
  /** JPEGs in base64, by name. */
  assets: Record<string, string>;
}

/** The note's parts, or null when it is too large to share. */
export function packNote(note: Omit<SharedNote, 'assets'>, readAsset: (name: string) => string | null): string[] | null {
  const head = JSON.stringify({ version: VERSION, ...note })
    // Cutting must not split a character, and Firestore counts bytes.
    .replace(/[\u007f-\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
  const names = new Set(note.pages.flatMap(({ page, items }) => [
    ...(page.background ? [page.background] : []),
    ...items.flatMap((item) => (item.type === 'image' ? [item.asset] : [])),
  ]));
  const limit = PART_SIZE * MAX_PARTS;
  const pictures: string[] = [];
  let size = head.length + 16;
  for (const name of names) {
    const data = readAsset(name);
    // A picture that is gone from the phone is left out, as on the page.
    if (data === null) continue;
    size += name.length + data.length + 6;
    if (size > limit) return null;
    pictures.push(`${JSON.stringify(name)}:"${data}"`);
  }
  const text = `${head.slice(0, -1)},"assets":{${pictures.join(',')}}}`;
  if (text.length > limit) return null;
  return Array.from({ length: Math.ceil(text.length / PART_SIZE) }, (_, i) => text.slice(i * PART_SIZE, (i + 1) * PART_SIZE));
}

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown, min = -100_000, max = 100_000): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const isColor = (value: unknown): value is string => value === 'ink' || (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value));
const isPoints = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length >= 2 && value.length % 2 === 0 && value.length <= MAX_POINTS && value.every((n) => isNumber(n));

function readItem(raw: unknown, id: string, assets: Raw): NoteItem | null {
  if (!isObject(raw)) return null;
  const { type, tool, color, width, pts, x, y, w, h } = raw;
  switch (type) {
    case 'stroke':
    case 'shape': {
      if ((tool !== 'fountain' && tool !== 'ball' && tool !== 'highlighter') || !isColor(color) || !isNumber(width, 0.1, 400) || !isPoints(pts)) return null;
      if (type === 'shape') {
        const { closed, smooth, dashed, group } = raw;
        return {
          id, type, tool, color, width, pts, closed: closed === true, smooth: smooth === true,
          ...(dashed === true ? { dashed } : null),
          ...(typeof group === 'string' && group.length > 0 && group.length <= 40 ? { group } : null),
        };
      }
      const { pressures } = raw;
      const pressed = Array.isArray(pressures) && pressures.length === pts.length / 2 && pressures.every((n) => isNumber(n, 0, 1));
      return { id, type, tool, color, width, pts, ...(pressed ? { pressures: pressures as number[] } : null) };
    }
    case 'tape':
      return isColor(color) && isNumber(width, 0.1, 400) && isPoints(pts) && pts.length === 4 ? { id, type, color, width, pts } : null;
    case 'text': {
      const { text, size } = raw;
      if (typeof text !== 'string' || text.length > MAX_TEXT || !isColor(color) || !isNumber(size, 1, 400)) return null;
      return isNumber(x) && isNumber(y) && isNumber(w, 0) && isNumber(h, 0) ? { id, type, color, text, size, x, y, w, h } : null;
    }
    case 'image': {
      const { asset } = raw;
      if (typeof asset !== 'string' || !Object.hasOwn(assets, asset)) return null;
      return isNumber(x) && isNumber(y) && isNumber(w, 0) && isNumber(h, 0) ? ({ id, type, asset, x, y, w, h } satisfies ImageItem) : null;
    }
    default:
      return null;
  }
}

/** The shared note, with new item ids from `newId`, or null when it is not one this version can read. */
export function unpackNote(parts: readonly string[], newId: () => string): SharedNote | null {
  let raw: unknown;
  try {
    raw = JSON.parse(parts.join(''));
  } catch {
    return null;
  }
  if (!isObject(raw) || raw.version !== VERSION || typeof raw.title !== 'string' || !Array.isArray(raw.pages) || !isObject(raw.assets)) return null;
  const assets = Object.fromEntries(
    Object.entries(raw.assets).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(entry[1])),
  );
  const paperOf = (value: unknown) => PAPERS.find(({ id }) => id === value)?.id ?? 'blank';
  const pages = raw.pages.slice(0, MAX_PAGES).flatMap((entry: unknown): SharedPage[] => {
    if (!isObject(entry) || !isObject(entry.page)) return [];
    const { paper, w, h, background } = entry.page;
    if (!isNumber(w, 100, 10_000) || !isNumber(h, 100, 10_000)) return [];
    const items = Array.isArray(entry.items) ? entry.items.slice(0, MAX_ITEMS) : [];
    return [{
      page: { paper: paperOf(paper), w, h, ...(typeof background === 'string' && Object.hasOwn(assets, background) ? { background } : null) },
      items: items.flatMap((item: unknown) => readItem(item, newId(), assets) ?? []),
    }];
  });
  if (!pages.length) return null;
  return {
    title: raw.title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE - 5) || '筆記',
    subject: typeof raw.subject === 'string' ? raw.subject.slice(0, 20) : '',
    paper: paperOf(raw.paper),
    tone: TONES.find(({ id }) => id === raw.tone)?.id ?? 'white',
    pages,
    assets,
  };
}
