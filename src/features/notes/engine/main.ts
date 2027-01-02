// 筆記's canvas: shows a note's pages one under another, scrolls and zooms
// them, and turns touches into ink. It runs inside a WebView and talks to the
// app only through ./protocol. `yarn build:notes` bundles it into
// assets/notes/editor.html; run that after changing anything it imports.
import { diffItems, isAnswerSheet, isSheetBack, newId, type ImageItem, type NoteItem, type NotePage, type ShapeItem, type StrokeItem, type TapeItem, type TextItem, type Tone } from '../model';
import { COVER_HEIGHT, COVER_WIDTH, drawCoverDesign, drawCoverPhoto } from './cover';
import { drawItem, drawTape, LINE_HEIGHT, multiplies, paintedRect, resolveColor, textHeight } from './draw';
import type { Outline } from './figure-lines';
import { figureOutlines, inkedLine, outlinesRect, tappedFigure } from './figures';
import {
  contains,
  eraseLine,
  hit,
  inflate,
  intersects,
  itemRect,
  lassoed,
  morph,
  recognizeShape,
  round1,
  snapLine,
  touchesLine,
  transformItem,
  union,
  type Rect,
} from './geometry';
import { decimalsAt, extendInk, inkPoints, startInk, type InkSample, type InkTrace } from './ink';
import { drawPaper, TONE_COLORS } from './paper';
import { buildPdf, type PdfPage } from './pdf';
import type { ActiveTool, EngineState, EngineTheme, FromEngine, SelectionAction, ToEngine } from './protocol';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void };
    /** The app calls this with each message. */
    receive: (message: ToEngine) => void;
  }
}

/** Between pages, and round the note, in page units. */
const GAP = 18;
/** Room above the first page on screen. */
const TOP = 12;
const ADD_HEIGHT = 84;
/** Pages up to this many device pixels are kept as bitmaps; larger (zoomed in) are drawn directly. */
const MAX_BITMAP = 8_000_000;
const MAX_HISTORY = 200;
const MAX_IMAGES = 14;
/** Screen points a touch may wander and still be a tap. */
const TAP_SLOP = 7;
/** Holding the pen still this long straightens the line. */
const HOLD_MS = 480;
const HOLD_SLOP = 4;
/** How long a hand-drawn line takes to settle into its shape. */
const MORPH_MS = 180;
const HANDLE = 11;

function post(message: FromEngine) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

// ---------------------------------------------------------------- document

interface Placed {
  page: NotePage;
  x: number;
  y: number;
}

let pages: NotePage[] = [];
let placed: Placed[] = [];
let docWidth = 1;
let docHeight = 1;
let addButton: Rect = { x: 0, y: 0, w: 0, h: 0 };
let tone: Tone = 'white';
let theme: EngineTheme = { background: '#E9EBF0', tint: '#03328D' };
let tool: ActiveTool = { id: 'pen', pen: 'fountain', color: 'ink', width: 3 };
let stylusOnly = false;
let seenStylus = false;
let readOnly = false;

/** Each loaded page's items; a page not here is still on its way. */
const contents = new Map<string, readonly NoteItem[]>();
const pageRequests = new Map<string, ((items: readonly NoteItem[]) => void)[]>();
/** Tapes shown open; not saved, so they cover again the next time. */
const openTapes = new Set<string>();

function layout() {
  docWidth = Math.max(1, ...pages.map((page) => page.w));
  let y = 0;
  placed = pages.map((page) => {
    const at = { page, x: (docWidth - page.w) / 2, y };
    y += page.h + GAP;
    return at;
  });
  addButton = { x: docWidth / 2 - 170, y: y + 4, w: 340, h: ADD_HEIGHT - 20 };
  docHeight = readOnly ? y : y + ADD_HEIGHT;
}

function placeOf(id: string): Placed | undefined {
  return placed.find((at) => at.page.id === id);
}

function needPage(id: string): Promise<readonly NoteItem[]> {
  const items = contents.get(id);
  if (items) return Promise.resolve(items);
  return new Promise((resolve) => {
    const waiting = pageRequests.get(id);
    if (waiting) waiting.push(resolve);
    else {
      pageRequests.set(id, [resolve]);
      post({ type: 'needPage', id });
    }
  });
}

interface ImageEntry {
  image: HTMLImageElement | null | undefined;
  used: number;
  waiting: (() => void)[];
}
const images = new Map<string, ImageEntry>();
/** Images of the page being exported or drawn as a cover: all needed at once, so none is let go. */
let held: ReadonlySet<string> = new Set();
let imageClock = 0;

/** The decoded image, undefined while it loads, null when it is missing. */
function imageFor(asset: string): HTMLImageElement | null | undefined {
  let entry = images.get(asset);
  if (!entry) {
    entry = { image: undefined, used: 0, waiting: [] };
    images.set(asset, entry);
    post({ type: 'needAsset', id: asset });
  }
  entry.used = ++imageClock;
  return entry.image;
}

function imageLoaded(asset: string): Promise<void> {
  if (imageFor(asset) !== undefined) return Promise.resolve();
  return new Promise((resolve) => images.get(asset)!.waiting.push(resolve));
}

/** Holds and loads every image on a page. */
async function loadImages(page: NotePage, items: readonly NoteItem[]) {
  held = new Set([page.background, ...items.map((item) => (item.type === 'image' ? item.asset : undefined))].filter((asset) => asset !== undefined));
  for (const asset of held) await imageLoaded(asset);
}

function receiveImage(asset: string, uri: string | null) {
  const entry = images.get(asset) ?? { image: undefined, used: ++imageClock, waiting: [] };
  images.set(asset, entry);
  const settle = (image: HTMLImageElement | null) => {
    entry.image = image;
    for (const resolve of entry.waiting.splice(0)) resolve();
    for (const { page } of placed) {
      if (page.background === asset) invalidate(page.id);
      for (const item of contents.get(page.id) ?? []) if (item.type === 'image' && item.asset === asset) invalidate(page.id, itemRect(item));
    }
    // The least recently drawn go first; they are asked for again when needed.
    const loaded = [...images].filter(([name, other]) => other.image && !held.has(name)).sort((a, b) => a[1].used - b[1].used);
    for (const [name] of loaded.slice(0, Math.max(0, loaded.length - MAX_IMAGES))) images.delete(name);
  };
  if (!uri) {
    settle(null);
    return;
  }
  const image = new Image();
  image.onload = () => settle(image);
  image.onerror = () => settle(null);
  image.src = uri;
}

// -------------------------------------------------------------------- view

const base = document.getElementById('base') as HTMLCanvasElement;
const live = document.getElementById('live') as HTMLCanvasElement;
const baseCtx = base.getContext('2d', { alpha: false })!;
const liveCtx = live.getContext('2d')!;
/** For measuring text only. */
const measureCtx = document.createElement('canvas').getContext('2d')!;

let width = 1;
let height = 1;
let dpr = 1;
/** Screen = page units × scale + (x, y). */
const view = { scale: 1, x: 0, y: 0 };
let moving = false;

const fitScale = () => width / (docWidth + 2 * Math.min(GAP, 1000 / width * GAP));

function clampView() {
  const fit = fitScale();
  view.scale = Math.min(fit * 7, Math.max(fit * 0.5, view.scale));
  const w = docWidth * view.scale;
  const margin = Math.max(0, (width - docWidth * fit) / 2);
  view.x = w + 2 * margin <= width + 0.5 ? (width - w) / 2 : Math.min(margin, Math.max(width - margin - w, view.x));
  const h = docHeight * view.scale;
  view.y = h + 2 * TOP <= height ? TOP : Math.min(TOP, Math.max(height - TOP - h, view.y));
}

function toDoc(x: number, y: number) {
  return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
}

/** The page at a point in document units, with the point in that page's units. */
function pageAt(x: number, y: number): { at: Placed; x: number; y: number } | null {
  const at = placed.find((p) => contains({ x: p.x, y: p.y, w: p.page.w, h: p.page.h }, x, y));
  return at ? { at, x: x - at.x, y: y - at.y } : null;
}

/** The page nearest the middle of the screen. */
function currentPage(): Placed | undefined {
  const middle = toDoc(0, height * 0.45).y;
  return placed.find((at) => middle < at.y + at.page.h + GAP / 2) ?? placed[placed.length - 1];
}

function showPage(id: string) {
  const at = placeOf(id);
  if (!at) return;
  stopFling();
  view.y = TOP - at.y * view.scale;
  clampView();
  schedule();
}

function resize() {
  const before = fitScale();
  const centre = toDoc(width / 2, 0);
  const zoom = view.scale / before;
  width = Math.max(1, document.documentElement.clientWidth);
  height = Math.max(1, document.documentElement.clientHeight);
  dpr = Math.min(3, window.devicePixelRatio || 1);
  for (const canvas of [base, live]) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  view.scale = fitScale() * zoom;
  view.x = width / 2 - centre.x * view.scale;
  view.y = -centre.y * view.scale;
  clampView();
  schedule();
}

// ---------------------------------------------------------------- painting

interface Bitmap {
  canvas: HTMLCanvasElement;
  scale: number;
  /** The part to draw again, or null when up to date. */
  dirty: Rect | null;
}
const bitmaps = new Map<string, Bitmap>();
/** Items drawn on the live layer instead: being dragged, or being typed. */
const lifted = new Set<string>();

function invalidate(id: string, rect?: Rect) {
  const page = placeOf(id)?.page;
  const bitmap = bitmaps.get(id);
  if (page && bitmap) bitmap.dirty = union(bitmap.dirty, rect ? inflate(rect, 2) : { x: 0, y: 0, w: page.w, h: page.h });
  if (rect) scheduleRect(id, rect);
  else schedule();
}

/** Draws items added on top of a page over what is there, on its bitmap and on screen: nothing under them is drawn again. */
function stamp(id: string, items: readonly NoteItem[], rect: Rect) {
  const bitmap = bitmaps.get(id);
  if (bitmap?.dirty) {
    invalidate(id, rect);
    return;
  }
  if (bitmap) {
    const ctx = bitmap.canvas.getContext('2d', { alpha: false })!;
    ctx.save();
    ctx.setTransform(bitmap.scale, 0, 0, bitmap.scale, 0, 0);
    for (const item of items) if (item.type !== 'tape' && !lifted.has(item.id)) drawItem(ctx, item, tone, imageFor, false);
    ctx.restore();
  }
  // Tapes lie over everything, so under one the order matters.
  if (items.some((item) => lifted.has(item.id)) || contents.get(id)?.some((item) => item.type === 'tape')) scheduleRect(id, rect);
  else {
    stamps.push({ id, items, rect });
    schedule(false);
  }
}

/** Where a page's corner is on screen, on a whole device pixel. */
function cornerOf({ x, y }: Placed) {
  return { left: Math.round((view.x + x * view.scale) * dpr) / dpr, top: Math.round((view.y + y * view.scale) * dpr) / dpr };
}

function paintStamp({ id, items }: Stamp) {
  const at = placeOf(id);
  if (!at) return;
  const ctx = baseCtx;
  const { left, top } = cornerOf(at);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  ctx.rect(left, top, at.page.w * view.scale, at.page.h * view.scale);
  ctx.clip();
  ctx.translate(left, top);
  ctx.scale(view.scale, view.scale);
  for (const item of items) drawItem(ctx, item, tone, imageFor, false);
  ctx.restore();
}

/** Paper and everything on it but the tapes, whose state is not the page's. */
function drawPage(ctx: CanvasRenderingContext2D, page: NotePage, region: Rect, onTone: Tone, print?: number) {
  drawPaper(ctx, page, onTone, print, isSheetBack(pages, page));
  if (page.background) {
    const image = imageFor(page.background);
    if (image) ctx.drawImage(image, 0, 0, page.w, page.h);
  }
  for (const item of contents.get(page.id) ?? []) {
    if (item.type !== 'tape' && !lifted.has(item.id) && intersects(paintedRect(item), region)) drawItem(ctx, item, onTone, imageFor, false);
  }
}

function drawTapes(ctx: CanvasRenderingContext2D, page: NotePage) {
  for (const item of contents.get(page.id) ?? []) {
    if (item.type === 'tape' && !lifted.has(item.id)) drawTape(ctx, item, openTapes.has(item.id));
  }
}

/** Keeps drawing inside a box in device pixels, widened to whole ones so its edge does not show. */
function clipWhole(ctx: CanvasRenderingContext2D, left: number, top: number, right: number, bottom: number) {
  const x = Math.floor(left);
  const y = Math.floor(top);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(x, y, Math.ceil(right) - x, Math.ceil(bottom) - y);
  ctx.clip();
}

/** `page`'s bitmap for the current zoom, brought up to date. */
function bitmapFor(page: NotePage, scale: number): HTMLCanvasElement {
  let bitmap = bitmaps.get(page.id);
  // While zooming, the last bitmap is stretched and drawn sharp at the end.
  if (!bitmap || (bitmap.scale !== scale && !moving)) {
    const canvas = bitmap?.canvas ?? document.createElement('canvas');
    canvas.width = Math.ceil(page.w * scale);
    canvas.height = Math.ceil(page.h * scale);
    bitmap = { canvas, scale, dirty: { x: 0, y: 0, w: page.w, h: page.h } };
    bitmaps.set(page.id, bitmap);
  }
  const { dirty } = bitmap;
  if (dirty) {
    bitmap.dirty = null;
    const ctx = bitmap.canvas.getContext('2d', { alpha: false })!;
    ctx.save();
    clipWhole(ctx, dirty.x * bitmap.scale, dirty.y * bitmap.scale, (dirty.x + dirty.w) * bitmap.scale, (dirty.y + dirty.h) * bitmap.scale);
    ctx.setTransform(bitmap.scale, 0, 0, bitmap.scale, 0, 0);
    drawPage(ctx, page, dirty, tone);
    ctx.restore();
  }
  return bitmap.canvas;
}

/** Draws the pages on screen, or only the part of them in `part`, in document units. */
function paint(part: Rect | null) {
  const ctx = baseCtx;
  const from = toDoc(0, 0);
  const visible: Rect = { ...from, w: width / view.scale, h: height / view.scale };
  const region = part ?? visible;
  ctx.save();
  if (part) {
    const left = view.x + part.x * view.scale;
    const top = view.y + part.y * view.scale;
    clipWhole(ctx, left * dpr, top * dpr, (left + part.w * view.scale) * dpr, (top + part.h * view.scale) * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  const scale = view.scale * dpr;
  const shown = new Set<string>();
  for (const at of placed) {
    const { page, x, y } = at;
    if (!intersects({ x, y, w: page.w, h: page.h }, visible)) continue;
    shown.add(page.id);
    if (!contents.has(page.id)) void needPage(page.id);
    const { left, top } = cornerOf(at);
    const w = page.w * view.scale;
    const h = page.h * view.scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, w, h);
    ctx.clip();
    if (page.w * page.h * scale * scale <= MAX_BITMAP) {
      const bitmap = bitmapFor(page, scale);
      const drawn = bitmaps.get(page.id)!.scale;
      ctx.drawImage(bitmap, left, top, (bitmap.width / drawn) * view.scale, (bitmap.height / drawn) * view.scale);
      ctx.translate(left, top);
      ctx.scale(view.scale, view.scale);
    } else {
      bitmaps.delete(page.id);
      ctx.translate(left, top);
      ctx.scale(view.scale, view.scale);
      drawPage(ctx, page, { x: region.x - x, y: region.y - y, w: region.w, h: region.h }, tone);
    }
    drawTapes(ctx, page);
    ctx.restore();
  }
  for (const id of bitmaps.keys()) if (!shown.has(id)) bitmaps.delete(id);
  // Have the neighbours ready before they scroll in.
  const first = placed.findIndex(({ page }) => shown.has(page.id));
  if (first >= 0) for (const at of [placed[first - 1], placed[first + shown.size]]) if (at && !contents.has(at.page.id)) void needPage(at.page.id);

  if (pages.length && !readOnly && intersects(addButton, visible)) {
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    ctx.strokeStyle = theme.tint;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.roundRect(addButton.x, addButton.y, addButton.w, addButton.h, 16);
    ctx.stroke();
    // A plus.
    const x = addButton.x + addButton.w / 2;
    const y = addButton.y + addButton.h / 2;
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 13, y);
    ctx.lineTo(x + 13, y);
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x, y + 13);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** The line being drawn, the lasso, the selection and the eraser. */
function paintLive() {
  const ctx = liveCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  live.style.mixBlendMode = gesture?.kind === 'draw' && gesture.tool.id === 'highlighter' && multiplies(tone) ? 'multiply' : 'normal';
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.scale, view.scale);
  const g = gesture;
  if (g?.kind === 'draw') {
    const { at } = g;
    ctx.beginPath();
    ctx.rect(at.x, at.y, at.page.w, at.page.h);
    ctx.clip();
    ctx.translate(at.x, at.y);
    drawItem(ctx, drawnItem(g, 'live'), tone, imageFor, false);
  } else if (g?.kind === 'tape') {
    ctx.translate(g.at.x, g.at.y);
    if (g.tape) drawTape(ctx, g.tape, false);
  } else if (g?.kind === 'figure') {
    ctx.translate(g.at.x, g.at.y);
    for (const item of g.items) drawItem(ctx, item, tone, imageFor, false);
  } else if (g?.kind === 'lasso' && g.pts.length > 2) {
    ctx.translate(g.at.x, g.at.y);
    ctx.beginPath();
    for (let i = 0; i < g.pts.length; i += 2) ctx.lineTo(g.pts[i], g.pts[i + 1]);
    dashed(ctx);
  } else if (g?.kind === 'erase') {
    ctx.beginPath();
    ctx.arc(g.last.x, g.last.y, g.radius, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(128, 134, 150, 0.25)';
    ctx.fill();
    ctx.lineWidth = 1.5 / view.scale;
    ctx.strokeStyle = 'rgba(128, 134, 150, 0.9)';
    ctx.stroke();
  }
  ctx.restore();
  if (selection && !editing) paintSelection(ctx);
}

function dashed(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = theme.tint;
  ctx.lineWidth = 1.8 / view.scale;
  ctx.setLineDash([7 / view.scale, 5 / view.scale]);
  ctx.stroke();
}

function paintSelection(ctx: CanvasRenderingContext2D) {
  const at = selection && placeOf(selection.page);
  if (!selection || !at) return;
  const move = selectionMove();
  ctx.save();
  ctx.translate(view.x + at.x * view.scale, view.y + at.y * view.scale);
  ctx.scale(view.scale, view.scale);
  if (move) {
    for (const item of selectedItems()) {
      drawItem(ctx, transformItem(item, move.scale, selection.rect.x, selection.rect.y, move.dx, move.dy), tone, imageFor, openTapes.has(item.id));
    }
  }
  const box = selectionBox();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  dashed(ctx);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(box.x + box.w, box.y + box.h, (HANDLE - 3) / view.scale, 0, 2 * Math.PI);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.5 / view.scale;
  ctx.strokeStyle = theme.tint;
  ctx.stroke();
  ctx.restore();
}

let frame = 0;
let baseStale = false;
/** The part of the pages to draw again when not everything is, in document units. */
let stalePart: Rect | null = null;
interface Stamp {
  id: string;
  items: readonly NoteItem[];
  rect: Rect;
}
/** Items to draw over what is on screen on the next frame. */
let stamps: Stamp[] = [];

function addStale(id: string, rect: Rect) {
  const at = placeOf(id);
  if (at) stalePart = union(stalePart, inflate({ ...rect, x: rect.x + at.x, y: rect.y + at.y }, 3));
}

/** Draws part of a page again on the next frame. */
function scheduleRect(id: string, rect: Rect) {
  addStale(id, rect);
  schedule(false);
}

/** Draws on the next frame: everything, or only the live layer. */
function schedule(everything = true) {
  baseStale ||= everything;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const added = stamps;
    stamps = [];
    if (!baseStale && !stalePart) for (const one of added) paintStamp(one);
    else {
      for (const { id, rect } of added) addStale(id, rect);
      const part = baseStale ? null : stalePart;
      baseStale = false;
      stalePart = null;
      paint(part);
      placeEditor();
      reportState();
    }
    paintLive();
  });
}

// ----------------------------------------------------------------- editing

type Contents = Map<string, readonly NoteItem[]>;
/** One undoable step: the pages it changed, before and after. */
interface Step {
  before: Contents;
  after: Contents;
}
let undoSteps: Step[] = [];
let redoSteps: Step[] = [];

/** Shows `items` on a page, drawing again only what changed. */
function setItems(id: string, items: readonly NoteItem[]) {
  const before = contents.get(id) ?? [];
  contents.set(id, items);
  const patch = diffItems(before, items);
  const gone = new Set(patch.remove);
  let rect: Rect | null = null;
  for (const item of before) if (gone.has(item.id)) rect = union(rect, paintedRect(item));
  for (const { item } of patch.add) rect = union(rect, paintedRect(item));
  if (!rect) return;
  // A finished line goes on top of the rest, which then need not be drawn again.
  if (!gone.size && patch.add.every(({ index }) => index >= before.length)) stamp(id, patch.add.map(({ item }) => item), rect);
  else invalidate(id, rect);
}

function save(before: Contents, after: Contents) {
  for (const [id, items] of after) {
    const patch = diffItems(before.get(id) ?? [], items);
    if (patch.remove.length || patch.add.length) post({ type: 'patch', page: id, patch });
  }
}

/** Saves what changed since `before` as one step. */
function commit(before: Contents) {
  const changed = [...before].filter(([id, items]) => contents.get(id) !== items);
  if (!changed.length) return;
  const step: Step = { before: new Map(changed), after: new Map(changed.map(([id]) => [id, contents.get(id)!])) };
  undoSteps = [...undoSteps, step].slice(-MAX_HISTORY);
  redoSteps = [];
  save(step.before, step.after);
  reportState();
}

/** Changes one page in one step. */
function edit(id: string, change: (items: readonly NoteItem[]) => readonly NoteItem[]) {
  const items = contents.get(id);
  if (!items) return;
  setItems(id, change(items));
  commit(new Map([[id, items]]));
}

function travel(from: 'undo' | 'redo') {
  finishText();
  cancelGesture();
  select(null);
  const step = from === 'undo' ? undoSteps.pop() : redoSteps.pop();
  if (!step) return;
  (from === 'undo' ? redoSteps : undoSteps).push(step);
  const [now, next] = from === 'undo' ? [step.after, step.before] : [step.before, step.after];
  for (const [id, items] of next) setItems(id, items);
  save(now, next);
  // Undoing something off screen would look like nothing happened.
  const [id] = next.keys();
  const at = placeOf(id);
  if (at) {
    const top = view.y + at.y * view.scale;
    if (top > height || top + at.page.h * view.scale < 0) showPage(id);
  }
  reportState();
}

// --------------------------------------------------------------- selection

interface Selection {
  page: string;
  ids: string[];
  rect: Rect;
}
let selection: Selection | null = null;

function selectedItems(): NoteItem[] {
  const ids = new Set(selection?.ids);
  return (contents.get(selection?.page ?? '') ?? []).filter((item) => ids.has(item.id));
}

/** Copies with their own ids; the lines of a figure stay one figure, apart from the one they were copied from. */
function copied(items: readonly NoteItem[]): NoteItem[] {
  const groups = new Map<string, string>();
  return items.map((item) => {
    if (item.type !== 'shape' || !item.group) return { ...item, id: newId() };
    const group = groups.get(item.group) ?? newId();
    groups.set(item.group, group);
    return { ...item, id: newId(), group };
  });
}

/** Selects items, and with any line of a figure the rest of it. */
function select(page: string | null, chosen: string[] = []) {
  selection = null;
  if (page && chosen.length) {
    const first = new Set(chosen);
    const items = contents.get(page) ?? [];
    const groups = new Set(items.flatMap((item) => (item.type === 'shape' && item.group && first.has(item.id) ? [item.group] : [])));
    const ids = groups.size ? items.filter((item) => first.has(item.id) || (item.type === 'shape' && item.group && groups.has(item.group))).map((item) => item.id) : chosen;
    selection = { page, ids, rect: { x: 0, y: 0, w: 0, h: 0 } };
    selection.rect = selectedItems().reduce<Rect | null>((rect, item) => union(rect, itemRect(item)), null)!;
  }
  schedule(false);
  reportState();
}

/** Where the selection is being dragged or scaled to, if it is. */
function selectionMove(): { scale: number; dx: number; dy: number } | null {
  if (gesture?.kind === 'move') return { scale: 1, dx: gesture.dx, dy: gesture.dy };
  if (gesture?.kind === 'scale') return { scale: gesture.scale, dx: 0, dy: 0 };
  return null;
}

/** The outline round the selection, in its page's units. */
function selectionBox(): Rect {
  const { rect } = selection!;
  const move = selectionMove() ?? { scale: 1, dx: 0, dy: 0 };
  return inflate({ x: rect.x + move.dx, y: rect.y + move.dy, w: rect.w * move.scale, h: rect.h * move.scale }, 6 / view.scale);
}

/** Moves the selected items to the live layer while they are dragged, and back. */
function lift(on: boolean) {
  for (const item of selectedItems()) {
    if (on) lifted.add(item.id);
    else lifted.delete(item.id);
    invalidate(selection!.page, paintedRect(item));
  }
}

/** Puts the selection down; dragged onto another page, it moves there. */
function dropSelection(scale: number, dx: number, dy: number) {
  const { page: id, ids, rect } = selection!;
  const from = placeOf(id)!;
  const chosen = new Set(ids);
  const items = contents.get(id)!;
  const cx = from.x + rect.x + (rect.w * scale) / 2 + dx;
  const cy = from.y + rect.y + (rect.h * scale) / 2 + dy;
  const target = pageAt(cx, cy)?.at;
  if (target && target.page.id !== id && contents.has(target.page.id)) {
    const there = contents.get(target.page.id)!;
    const moved = copied(
      items.filter((item) => chosen.has(item.id)).map((item) => transformItem(item, scale, rect.x, rect.y, dx + from.x - target.x, dy + from.y - target.y)),
    );
    setItems(id, items.filter((item) => !chosen.has(item.id)));
    setItems(target.page.id, [...there, ...moved]);
    commit(new Map([[id, items], [target.page.id, there]]));
    select(target.page.id, moved.map((item) => item.id));
    return;
  }
  // Keep its middle on the page, so nothing is lost off the edge.
  const mx = Math.min(from.page.w, Math.max(0, cx - from.x)) - (cx - from.x);
  const my = Math.min(from.page.h, Math.max(0, cy - from.y)) - (cy - from.y);
  edit(id, (now) => now.map((item) => (chosen.has(item.id) ? transformItem(item, scale, rect.x, rect.y, dx + mx, dy + my) : item)));
  select(id, ids);
}

function selectionAction(action: SelectionAction) {
  if (!selection) return;
  const { page: id, ids } = selection;
  const chosen = new Set(ids);
  if (action === 'clear') select(null);
  else if (action === 'delete') {
    edit(id, (items) => items.filter((item) => !chosen.has(item.id)));
    select(null);
  } else if (action === 'duplicate') {
    const copies = copied(selectedItems().map((item) => transformItem(item, 1, 0, 0, 24, 24)));
    edit(id, (items) => [...items, ...copies]);
    select(id, copies.map((item) => item.id));
  } else if (action === 'front' || action === 'back') {
    const moved = selectedItems().map((item) => ({ ...item }));
    edit(id, (items) => {
      const rest = items.filter((item) => !chosen.has(item.id));
      return action === 'front' ? [...rest, ...moved] : [...moved, ...rest];
    });
    select(id, ids);
  } else if (action === 'edit') {
    const [item] = selectedItems();
    if (item?.type === 'text') startText(id, item, false);
  } else {
    const { color } = action;
    edit(id, (items) => items.map((item) => (chosen.has(item.id) && colorable(item) ? { ...item, color } : item)));
    select(id, ids);
  }
}

/** Highlighters keep their pale colours: a dark one would hide the words. */
function colorable(item: NoteItem): item is Exclude<NoteItem, ImageItem> {
  return item.type !== 'image' && !((item.type === 'stroke' || item.type === 'shape') && item.tool === 'highlighter');
}

// -------------------------------------------------------------- typed text

const editor = document.getElementById('text') as HTMLTextAreaElement;
let editing: { page: string; item: TextItem; isNew: boolean } | null = null;
/** How far the view moved to clear the keyboard, put back after typing. */
let typingShift = 0;

function placeEditor() {
  const at = editing && placeOf(editing.page);
  if (!editing || !at) return;
  const { item } = editing;
  editor.style.transform = `translate(${view.x + (at.x + item.x) * view.scale}px, ${view.y + (at.y + item.y) * view.scale}px) scale(${view.scale})`;
}

function growEditor() {
  editor.style.height = '0px';
  editor.style.height = `${editor.scrollHeight}px`;
}

function startText(page: string, item: TextItem, isNew: boolean) {
  finishText();
  const at = placeOf(page);
  if (!at) return;
  select(null);
  editing = { page, item, isNew };
  if (!isNew) {
    lifted.add(item.id);
    invalidate(page, itemRect(item));
  }
  editor.value = item.text;
  Object.assign(editor.style, {
    display: 'block',
    width: `${item.w}px`,
    fontSize: `${item.size}px`,
    lineHeight: String(LINE_HEIGHT),
    color: resolveColor(item.color, tone),
    caretColor: theme.tint,
    outlineColor: theme.tint,
  });
  // The keyboard takes the lower half of a phone, so type in the upper part.
  const y = view.y + (at.y + item.y) * view.scale;
  typingShift = y > height * 0.32 ? height * 0.2 - y : 0;
  view.y += typingShift;
  stopFling();
  schedule();
  placeEditor();
  growEditor();
  editor.focus({ preventScroll: true });
  reportState();
}

function finishText() {
  if (!editing) return;
  const { page, item, isNew } = editing;
  editing = null;
  const text = editor.value.replace(/\s+$/, '');
  editor.style.display = 'none';
  editor.blur();
  if (lifted.delete(item.id)) invalidate(page, itemRect(item));
  const next: TextItem = { ...item, text, h: round1(textHeight(measureCtx, text, item.size, item.w)) };
  if (isNew) {
    if (text) edit(page, (items) => [...items, next]);
  } else if (!text) edit(page, (items) => items.filter((other) => other.id !== item.id));
  else if (text !== item.text) edit(page, (items) => items.map((other) => (other.id === item.id ? next : other)));
  view.y -= typingShift;
  typingShift = 0;
  clampView();
  schedule();
  reportState();
}

editor.addEventListener('input', growEditor);
editor.addEventListener('blur', finishText);
// iOS scrolls the page to the field by itself; the canvas already did.
window.addEventListener('scroll', () => window.scrollTo(0, 0));

/** A tap with the text tool: type into the text there, or start a new one. */
function tapText(at: Placed, x: number, y: number) {
  const items = contents.get(at.page.id);
  if (!items || tool.id !== 'text') return;
  const existing = [...items].reverse().find((item): item is TextItem => item.type === 'text' && hit(item, x, y, 10 / view.scale));
  if (existing) {
    startText(at.page.id, existing, false);
    return;
  }
  const { size, color } = tool;
  const left = Math.min(at.page.w - 140, Math.max(12, x));
  startText(
    at.page.id,
    { id: newId(), type: 'text', text: '', size, color, x: round1(left), y: round1(y - (size * LINE_HEIGHT) / 2), w: round1(Math.min(420, at.page.w - left - 16)), h: size * LINE_HEIGHT },
    true,
  );
}

// ---------------------------------------------------------------- gestures

type InkTool = Extract<ActiveTool, { id: 'pen' | 'highlighter' }>;

interface DrawGesture extends InkTrace {
  kind: 'draw';
  pointer: number;
  at: Placed;
  tool: InkTool;
  /** Where the system expects the pen next, drawn until it gets there. */
  ahead: number[];
  /** Straightened by holding still. */
  shape: Pick<ShapeItem, 'pts' | 'closed' | 'smooth'> | null;
  isLine: boolean;
  /** When it began to settle into `shape`; null once it has. */
  morph: number | null;
  hold: ReturnType<typeof setTimeout> | undefined;
  still: { x: number; y: number };
}

type Gesture =
  | DrawGesture
  | { kind: 'erase'; pointer: number; before: Map<string, readonly NoteItem[]>; last: { x: number; y: number }; radius: number; whole: boolean }
  | { kind: 'lasso'; pointer: number; at: Placed; pts: number[] }
  | { kind: 'tape'; pointer: number; at: Placed; x: number; y: number; tape: TapeItem | null }
  | { kind: 'figure'; pointer: number; at: Placed; x: number; y: number; items: ShapeItem[] }
  | { kind: 'move'; pointer: number; x: number; y: number; dx: number; dy: number }
  | { kind: 'scale'; pointer: number; scale: number }
  | { kind: 'pan'; pointer: number; vx: number; vy: number; time: number }
  | { kind: 'press'; pointer: number }
  | { kind: 'pinch'; a: number; b: number; distance: number; scale: number; doc: { x: number; y: number } };

let gesture: Gesture | null = null;
/** Fingers on the screen. */
const fingers = new Map<number, { x: number; y: number }>();
/** Where and when the gesture's touch began, and whether it is still a tap. */
let start = { x: 0, y: 0, time: 0, tap: true };
let lastX = 0;
let lastY = 0;
/** When the stylus last touched: a palm often lands just after it lifts. */
let stylusTime = -Infinity;
let fling = 0;

function stopFling() {
  cancelAnimationFrame(fling);
  fling = 0;
}

function drawnItem(g: DrawGesture, id: string): StrokeItem | ShapeItem {
  const common = { id, tool: g.tool.id === 'pen' ? g.tool.pen : ('highlighter' as const), color: g.tool.color, width: g.tool.width };
  if (g.shape && g.morph !== null && id === 'live') {
    const t = Math.min(1, (performance.now() - g.morph) / MORPH_MS);
    return { type: 'shape', ...common, pts: morph(g.pts, g.shape, 1 - (1 - t) ** 3), closed: false, smooth: false };
  }
  if (g.shape) return { type: 'shape', ...common, pts: g.shape.pts, closed: g.shape.closed, smooth: g.shape.smooth };
  return { type: 'stroke', ...common, ...inkPoints(g, view.scale, decimalsAt(view.scale * dpr), id === 'live' ? g.ahead : []) };
}

/** Where an event is on a page, kept inside it. */
function inkSample(at: Placed, event: PointerEvent): InkSample {
  const doc = toDoc(event.clientX, event.clientY);
  return {
    x: Math.min(at.page.w, Math.max(0, doc.x - at.x)),
    y: Math.min(at.page.h, Math.max(0, doc.y - at.y)),
    pressure: event.pressure,
    time: event.timeStamp,
  };
}

function figureItems({ color, width: line }: Extract<ActiveTool, { id: 'shape' }>, outlines: readonly Outline[]): ShapeItem[] {
  const group = outlines.length > 1 ? { group: newId() } : null;
  return outlines.map((outline) => ({ id: newId(), type: 'shape', tool: 'ball', color, ...inkedLine(outline, line), ...group }));
}

/** Ends the gesture without keeping what it did. */
function cancelGesture() {
  const g = gesture;
  if (!g) return;
  if (g.kind === 'draw') clearTimeout(g.hold);
  if (g.kind === 'erase') for (const [id, items] of g.before) setItems(id, items);
  if (g.kind === 'move' || g.kind === 'scale') lift(false);
  gesture = null;
  if (moving) {
    moving = false;
    schedule();
  }
  schedule(false);
}

function begin(event: PointerEvent) {
  const { pointerId: pointer, clientX, clientY } = event;
  const doc = toDoc(clientX, clientY);
  const found = pageAt(doc.x, doc.y);
  const drawing = !readOnly && (event.pointerType !== 'touch' || !stylusOnly);
  start = { x: clientX, y: clientY, time: event.timeStamp, tap: true };
  lastX = clientX;
  lastY = clientY;

  if (selection && (tool.id === 'select' || drawing)) {
    // The selection can be dragged with a finger even when only a stylus writes.
    const at = placeOf(selection.page)!;
    const box = selectionBox();
    const x = doc.x - at.x;
    const y = doc.y - at.y;
    if (Math.hypot(x - box.x - box.w, y - box.y - box.h) <= (HANDLE * 2) / view.scale) {
      gesture = { kind: 'scale', pointer, scale: 1 };
      lift(true);
      return;
    }
    if (contains(box, x, y)) {
      gesture = { kind: 'move', pointer, x: doc.x, y: doc.y, dx: 0, dy: 0 };
      lift(true);
      return;
    }
  }
  if (!found || !drawing || !contents.has(found.at.page.id)) {
    gesture = { kind: 'pan', pointer, vx: 0, vy: 0, time: event.timeStamp };
    return;
  }
  const { at, x, y } = found;
  // The eraser end or the barrel button of a stylus erases with any tool.
  const erasing = tool.id === 'eraser' || (event.pointerType === 'pen' && (event.buttons & 34) !== 0);
  if (erasing) {
    const settings = tool.id === 'eraser' ? tool : { whole: true, radius: 12 };
    gesture = { kind: 'erase', pointer, before: new Map(), last: doc, radius: settings.radius / view.scale, whole: settings.whole };
    eraseTo(doc.x, doc.y);
    return;
  }
  switch (tool.id) {
    case 'pen':
    case 'highlighter': {
      const g: DrawGesture = {
        kind: 'draw',
        pointer,
        at,
        tool,
        ...startInk({ x, y, pressure: event.pressure, time: event.timeStamp }, event.pointerType === 'pen' && event.pressure > 0, decimalsAt(view.scale * dpr)),
        ahead: [],
        shape: null,
        isLine: false,
        morph: null,
        hold: undefined,
        still: { x: clientX, y: clientY },
      };
      gesture = g;
      break;
    }
    case 'select':
      gesture = { kind: 'lasso', pointer, at, pts: [x, y] };
      break;
    case 'tape':
      gesture = { kind: 'tape', pointer, at, x, y, tape: null };
      break;
    case 'shape':
      gesture = { kind: 'figure', pointer, at, x, y, items: [] };
      break;
    case 'text':
      gesture = { kind: 'press', pointer };
      break;
  }
  schedule(false);
}

function straighten(g: DrawGesture) {
  if (gesture !== g || g.shape) return;
  const shape = recognizeShape(g.pts);
  if (!shape) return;
  g.shape = shape;
  g.isLine = shape.kind === 'line';
  post({ type: 'snapped' });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) settle(g);
  schedule(false);
}

/** Draws the line turning into its shape, frame by frame. */
function settle(g: DrawGesture) {
  const began = performance.now();
  g.morph = began;
  const step = () => {
    if (gesture !== g) return;
    if (performance.now() - began >= MORPH_MS) g.morph = null;
    else requestAnimationFrame(step);
    schedule(false);
  };
  requestAnimationFrame(step);
}

function drawTo(g: DrawGesture, event: PointerEvent) {
  const sample = inkSample(g.at, event);
  const { x, y } = sample;
  if (g.shape) {
    // A straightened line still follows the pen by its end.
    if (g.isLine) g.shape = { ...g.shape, pts: snapLine(g.shape.pts[0], g.shape.pts[1], x, y, 3).map(round1) };
    return;
  }
  extendInk(g, sample, view.scale, decimalsAt(view.scale * dpr));
  if (g.hold === undefined || Math.hypot(event.clientX - g.still.x, event.clientY - g.still.y) > HOLD_SLOP) {
    g.still = { x: event.clientX, y: event.clientY };
    clearTimeout(g.hold);
    g.hold = setTimeout(() => straighten(g), HOLD_MS);
  }
}

function eraseTo(x: number, y: number) {
  const g = gesture;
  if (g?.kind !== 'erase') return;
  const found = pageAt(x, y);
  if (found) {
    const id = found.at.page.id;
    const items = contents.get(id);
    const path = [g.last.x - found.at.x, g.last.y - found.at.y, found.x, found.y] as const;
    if (items) {
      let changed = false;
      // Whole lines: a figure goes with all of its lines.
      const figures = new Set(g.whole ? items.flatMap((item) => (item.type === 'shape' && item.group && touchesLine(item, path, g.radius) ? [item.group] : [])) : []);
      const next = items.flatMap((item): NoteItem[] => {
        if (item.type === 'shape' && item.group && figures.has(item.group)) {
          changed = true;
          return [];
        }
        if (item.type === 'text' || item.type === 'image' || !touchesLine(item, path, g.radius)) return [item];
        const left = g.whole || item.type === 'tape' ? [] : eraseLine(item, path, g.radius, newId);
        if (left[0] !== item) changed = true;
        return left;
      });
      if (changed) {
        if (!g.before.has(id)) g.before.set(id, items);
        setItems(id, next);
      }
    }
  }
  g.last = { x, y };
}

function pinch(): Gesture | null {
  const [[a, p], [b, q]] = [...fingers];
  return {
    kind: 'pinch',
    a,
    b,
    distance: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)),
    scale: view.scale,
    doc: toDoc((p.x + q.x) / 2, (p.y + q.y) / 2),
  };
}

function onDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  const touch = event.pointerType === 'touch';
  stopFling();
  if (!touch) {
    if (event.pointerType === 'pen') {
      stylusTime = Infinity;
      if (!seenStylus) {
        seenStylus = true;
        post({ type: 'stylus' });
      }
    }
    // The hand holding the pen may have touched first.
    fingers.clear();
    cancelGesture();
  } else {
    if (event.timeStamp - stylusTime < 350 || stylusTime === Infinity) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) {
      // A second finger turns what just began into a zoom; a long line under way keeps going.
      const settled = gesture && gesture.kind !== 'pan' && gesture.kind !== 'press' && !start.tap && event.timeStamp - start.time > 220;
      if (settled) return;
      cancelGesture();
      gesture = pinch();
      moving = true;
      return;
    }
  }
  if (gesture) return;
  if (editing) {
    // The first touch outside only ends typing.
    finishText();
    gesture = { kind: 'pan', pointer: event.pointerId, vx: 0, vy: 0, time: event.timeStamp };
    start = { x: event.clientX, y: event.clientY, time: event.timeStamp, tap: false };
    lastX = event.clientX;
    lastY = event.clientY;
    return;
  }
  live.setPointerCapture?.(event.pointerId);
  begin(event);
}

function onMove(event: PointerEvent) {
  const finger = fingers.get(event.pointerId);
  if (finger) {
    finger.x = event.clientX;
    finger.y = event.clientY;
  }
  const g = gesture;
  if (!g) return;
  if (g.kind === 'pinch') {
    const p = fingers.get(g.a);
    const q = fingers.get(g.b);
    if (!p || !q) return;
    view.scale = (g.scale * Math.max(20, Math.hypot(p.x - q.x, p.y - q.y))) / g.distance;
    const fit = fitScale();
    view.scale = Math.min(fit * 7, Math.max(fit * 0.5, view.scale));
    view.x = (p.x + q.x) / 2 - g.doc.x * view.scale;
    view.y = (p.y + q.y) / 2 - g.doc.y * view.scale;
    clampView();
    schedule();
    return;
  }
  if (event.pointerId !== g.pointer) return;
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) start.tap = false;
  const doc = toDoc(event.clientX, event.clientY);
  switch (g.kind) {
    case 'draw': {
      const steps = event.getCoalescedEvents?.() ?? [];
      for (const step of steps.length ? steps : [event]) drawTo(g, step);
      g.ahead = (event.getPredictedEvents?.() ?? []).flatMap((next) => {
        const { x, y } = inkSample(g.at, next);
        return [x, y];
      });
      break;
    }
    case 'erase': {
      const steps = event.getCoalescedEvents?.() ?? [];
      for (const step of steps.length ? steps : [event]) {
        const point = toDoc(step.clientX, step.clientY);
        eraseTo(point.x, point.y);
      }
      break;
    }
    case 'lasso':
      g.pts.push(doc.x - g.at.x, doc.y - g.at.y);
      break;
    case 'tape': {
      if (tool.id !== 'tape') break;
      const clampX = Math.min(g.at.page.w, Math.max(0, doc.x - g.at.x));
      const pts = snapLine(g.x, g.y, clampX, doc.y - g.at.y, 10).map(round1);
      g.tape = start.tap ? null : { id: 'live', type: 'tape', color: tool.color, width: tool.width, pts };
      break;
    }
    case 'figure': {
      if (tool.id !== 'shape') break;
      const { page } = g.at;
      const x = Math.min(page.w, Math.max(0, doc.x - g.at.x));
      const y = Math.min(page.h, Math.max(0, doc.y - g.at.y));
      g.items = start.tap ? [] : figureItems(tool, figureOutlines(tool.figure, g.x, g.y, x, y, page, tool.width));
      break;
    }
    case 'move':
      g.dx = doc.x - g.x;
      g.dy = doc.y - g.y;
      break;
    case 'scale': {
      const at = placeOf(selection!.page)!;
      const { rect } = selection!;
      const reach = Math.hypot(rect.w, rect.h) || 1;
      // How far along the diagonal the handle has been dragged.
      const along = ((doc.x - at.x - rect.x) * rect.w + (doc.y - at.y - rect.y) * rect.h) / reach;
      g.scale = Math.min(8, Math.max(Math.min(1, 14 / reach), along / reach));
      break;
    }
    case 'press':
      if (!start.tap) gesture = { kind: 'pan', pointer: g.pointer, vx: 0, vy: 0, time: event.timeStamp };
      break;
    case 'pan': {
      if (start.tap) break;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const dt = Math.max(1, event.timeStamp - g.time);
      g.vx = 0.7 * (dx / dt) + 0.3 * g.vx;
      g.vy = 0.7 * (dy / dt) + 0.3 * g.vy;
      g.time = event.timeStamp;
      view.x += dx;
      view.y += dy;
      clampView();
      lastX = event.clientX;
      lastY = event.clientY;
      schedule();
      return;
    }
  }
  schedule(false);
}

function toggleTape(at: Placed, x: number, y: number): boolean {
  const tape = [...(contents.get(at.page.id) ?? [])].reverse().find((item) => item.type === 'tape' && hit(item, x, y, 4 / view.scale));
  if (!tape) return false;
  if (!openTapes.delete(tape.id)) openTapes.add(tape.id);
  schedule();
  return true;
}

/** A touch that did not move, for what a tap means rather than a line. */
function tapAt(clientX: number, clientY: number, drawing: boolean): boolean {
  const doc = toDoc(clientX, clientY);
  if (!readOnly && contains(addButton, doc.x, doc.y)) {
    post({ type: 'addPage' });
    return true;
  }
  const found = pageAt(doc.x, doc.y);
  if (!found) {
    select(null);
    return true;
  }
  const { at, x, y } = found;
  if (readOnly) return toggleTape(at, x, y);
  if (tool.id === 'select') {
    const item = [...(contents.get(at.page.id) ?? [])].reverse().find((other) => hit(other, x, y, 8 / view.scale));
    select(item ? at.page.id : null, item ? [item.id] : []);
    return true;
  }
  if (tool.id !== 'eraser' && toggleTape(at, x, y)) return true;
  if (tool.id === 'text') {
    tapText(at, x, y);
    return true;
  }
  return !drawing;
}

function onUp(event: PointerEvent) {
  if (event.pointerType === 'pen') stylusTime = event.timeStamp;
  fingers.delete(event.pointerId);
  const g = gesture;
  if (!g) return;
  if (g.kind === 'pinch') {
    if (event.pointerId !== g.a && event.pointerId !== g.b) return;
    gesture = null;
    moving = false;
    schedule();
    return;
  }
  if (event.pointerId !== g.pointer) return;
  gesture = null;
  const { tap } = start;
  const [x, y] = [event.clientX, event.clientY];
  switch (g.kind) {
    case 'draw': {
      clearTimeout(g.hold);
      if (tap && tapAt(x, y, true)) break;
      select(null);
      edit(g.at.page.id, (items) => [...items, drawnItem(g, newId())]);
      break;
    }
    case 'erase':
      commit(g.before);
      break;
    case 'lasso': {
      if (tap) {
        tapAt(x, y, true);
        break;
      }
      const inside = (contents.get(g.at.page.id) ?? []).filter((item) => lassoed(item, g.pts));
      select(g.at.page.id, inside.map((item) => item.id));
      break;
    }
    case 'tape': {
      const { tape } = g;
      if (!tape || tap) tapAt(x, y, true);
      else if (Math.hypot(tape.pts[2] - tape.pts[0], tape.pts[3] - tape.pts[1]) >= 10) {
        edit(g.at.page.id, (items) => [...items, { ...tape, id: newId() }]);
      }
      break;
    }
    case 'figure': {
      if (tool.id !== 'shape' || (tap && tapAt(x, y, true))) break;
      const { page } = g.at;
      const added = tap ? figureItems(tool, tappedFigure(tool.figure, g.x, g.y, page, tool.width)) : g.items;
      // A drag off the edge it began at has no room for anything.
      const { w, h } = outlinesRect(added);
      if (Math.max(w, h) >= 10) edit(page.id, (items) => [...items, ...added]);
      break;
    }
    case 'move':
    case 'scale':
      lift(false);
      if (tap) {
        // A second tap on one typed text edits it.
        const [item] = selectedItems();
        if (g.kind === 'move' && selection!.ids.length === 1 && item.type === 'text') startText(selection!.page, item, false);
      } else if (g.kind === 'move') dropSelection(1, g.dx, g.dy);
      else dropSelection(g.scale, 0, 0);
      break;
    case 'press':
      tapAt(x, y, true);
      break;
    case 'pan':
      if (tap) tapAt(x, y, false);
      else if (event.timeStamp - g.time < 60) flingFrom(g.vx, g.vy);
      break;
  }
  schedule(false);
}

function onCancel(event: PointerEvent) {
  if (event.pointerType === 'pen') stylusTime = event.timeStamp;
  fingers.delete(event.pointerId);
  const g = gesture;
  if (g && (g.kind === 'pinch' ? event.pointerId === g.a || event.pointerId === g.b : event.pointerId === g.pointer)) cancelGesture();
}

function flingFrom(vx: number, vy: number) {
  let last = performance.now();
  const step = (now: number) => {
    const dt = Math.min(40, now - last);
    last = now;
    const slow = Math.pow(0.9965, dt);
    vx *= slow;
    vy *= slow;
    const { x, y } = view;
    view.x += vx * dt;
    view.y += vy * dt;
    clampView();
    if (view.x === x) vx = 0;
    if (view.y === y) vy = 0;
    schedule();
    fling = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : 0;
  };
  stopFling();
  if (Math.hypot(vx, vy) > 0.05) fling = requestAnimationFrame(step);
}

live.addEventListener('pointerdown', onDown);
live.addEventListener('pointermove', onMove);
live.addEventListener('pointerup', onUp);
live.addEventListener('pointercancel', onCancel);
// Without this iOS starts its magnifier and text selection under the pen.
for (const name of ['touchstart', 'touchmove'] as const) live.addEventListener(name, (event) => event.preventDefault(), { passive: false });
// A trackpad or mouse wheel on an iPad.
let wheelEnd: ReturnType<typeof setTimeout> | undefined;
live.addEventListener('wheel', (event) => {
  event.preventDefault();
  stopFling();
  if (event.ctrlKey) {
    const doc = toDoc(event.clientX, event.clientY);
    const fit = fitScale();
    view.scale = Math.min(fit * 7, Math.max(fit * 0.5, view.scale * Math.exp(-event.deltaY * 0.01)));
    view.x = event.clientX - doc.x * view.scale;
    view.y = event.clientY - doc.y * view.scale;
    moving = true;
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => {
      moving = false;
      schedule();
    }, 160);
  } else {
    view.x -= event.deltaX;
    view.y -= event.deltaY;
  }
  clampView();
  schedule();
}, { passive: false });
window.addEventListener('resize', () => {
  // The keyboard shrinks an Android WebView; the text in hand should stay put.
  if (editing && document.documentElement.clientWidth === width) return;
  resize();
});

// ----------------------------------------------------------------- the app

let reported = '';

function reportState() {
  const chosen = selection ? selectedItems() : [];
  const state: EngineState = {
    canUndo: undoSteps.length > 0,
    canRedo: redoSteps.length > 0,
    page: currentPage()?.page.id ?? '',
    selection: chosen.length
      ? { count: chosen.length, text: chosen.length === 1 && chosen[0].type === 'text', colorable: chosen.some(colorable) }
      : null,
    hasTape: placed.some(({ page }) => contents.get(page.id)?.some((item) => item.type === 'tape')),
  };
  const text = JSON.stringify(state);
  if (text === reported) return;
  reported = text;
  post({ type: 'state', state });
}

function setPages(next: NotePage[], show?: string) {
  finishText();
  cancelGesture();
  const fit = fitScale();
  const at = currentPage()?.page.id;
  // A page on another paper can have another size.
  for (const page of next) {
    const before = placeOf(page.id)?.page;
    if (before && (before.w !== page.w || before.h !== page.h)) bitmaps.delete(page.id);
  }
  pages = next;
  const ids = new Set(pages.map((page) => page.id));
  for (const map of [contents, bitmaps]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
  // A step on a page that is gone can no longer be undone.
  const possible = (step: Step) => [...step.before.keys()].every((id) => ids.has(id));
  undoSteps = undoSteps.filter(possible);
  redoSteps = redoSteps.filter(possible);
  if (selection && !ids.has(selection.page)) select(null);
  layout();
  for (const page of pages) invalidate(page.id);
  const refit = fitScale() / fit;
  view.scale *= refit;
  clampView();
  schedule();
  if (show) showPage(show);
  else if (refit !== 1 && at) showPage(at);
}

function insertImage(asset: string, uri: string, ratio: number) {
  const at = currentPage();
  if (!at || !contents.has(at.page.id)) return;
  receiveImage(asset, uri);
  const { page } = at;
  const w = Math.min(page.w * 0.6, page.h * 0.5 * ratio);
  const h = w / ratio;
  const middle = toDoc(width / 2, height / 2);
  const item: ImageItem = {
    id: newId(),
    type: 'image',
    asset,
    x: round1(Math.min(page.w - w, Math.max(0, middle.x - at.x - w / 2))),
    y: round1(Math.min(page.h - h, Math.max(0, middle.y - at.y - h / 2))),
    w: round1(w),
    h: round1(h),
  };
  edit(page.id, (items) => [...items, item]);
  select(page.id, [item.id]);
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** 595 points is A4's width. */
const POINTS = 595 / 800;
const EXPORT_SCALE = 2;
/** A multiple of three, so the pieces of base64 can be joined. */
const EXPORT_CHUNK = 786_432;

async function exportPdf(title: string) {
  finishText();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const out: PdfPage[] = [];
  for (const page of [...pages]) {
    const items = await needPage(page.id);
    await loadImages(page, items);
    canvas.width = Math.round(page.w * EXPORT_SCALE);
    canvas.height = Math.round(page.h * EXPORT_SCALE);
    ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
    // Dark paper would waste a printer's ink, so it is exported as white.
    drawPage(ctx, page, { x: 0, y: 0, w: page.w, h: page.h }, tone === 'dark' ? 'white' : tone);
    drawTapes(ctx, page);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error('Could not encode a page.');
    out.push({
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      width: page.w * POINTS,
      height: page.h * POINTS,
    });
    post({ type: 'exportProgress', done: out.length, total: pages.length });
  }
  held = new Set();
  const pdf = buildPdf(out, title);
  for (let i = 0; i < pdf.length; i += EXPORT_CHUNK) {
    post({ type: 'exportChunk', data: toBase64(pdf.subarray(i, i + EXPORT_CHUNK)), first: i === 0, last: i + EXPORT_CHUNK >= pdf.length });
  }
}

/** Draws what the note's cover shows and returns its edge's colour. */
async function drawCoverOn(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, { page, tone: onTone, items, print, front, scale: times = 1 }: Extract<ToEngine, { type: 'cover' }>): Promise<string> {
  if (front?.style.kind === 'design') {
    drawCoverDesign(ctx, front.style.pattern, front.style.color, front.title, front.folder);
    return front.style.color;
  }
  const photo = front?.style.kind === 'photo' ? front.style.asset : undefined;
  if (photo) {
    await imageLoaded(photo);
    const image = imageFor(photo);
    if (image) {
      drawCoverPhoto(ctx, image);
      return 'rgba(0, 0, 0, 0.25)';
    }
  }
  await loadImages(page, items);
  // An answer sheet shows its right half, where the writing starts.
  const across = isAnswerSheet(page) ? Math.min(page.w, (page.h * COVER_WIDTH) / COVER_HEIGHT) : page.w;
  const scale = (COVER_WIDTH * times) / across;
  // A longer page shows its top.
  canvas.height = Math.max(1, Math.min(COVER_HEIGHT * times, Math.round(page.h * scale)));
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(scale, 0, 0, scale, (across - page.w) * scale, 0);
  contents.set(page.id, items);
  drawPage(ctx, page, { x: 0, y: 0, w: page.w, h: page.h }, onTone, print);
  drawTapes(ctx, page);
  contents.delete(page.id);
  held = new Set();
  return TONE_COLORS[onTone].border;
}

async function drawCover(message: Extract<ToEngine, { type: 'cover' }>) {
  const canvas = document.createElement('canvas');
  canvas.width = COVER_WIDTH * (message.scale ?? 1);
  canvas.height = COVER_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.imageSmoothingQuality = 'high';
  const edge = await drawCoverOn(canvas, ctx, message);
  // An edge, as white paper would not show on a white list.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, canvas.width, canvas.height);
  post({ type: 'cover', key: message.key, data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] });
}

window.receive = (message) => {
  switch (message.type) {
    case 'init':
      ({ tone, theme, tool, stylusOnly, readOnly = false } = message);
      pages = message.pages;
      layout();
      resize();
      view.scale = fitScale();
      clampView();
      if (message.page) showPage(message.page);
      schedule();
      break;
    case 'page': {
      const waiting = pageRequests.get(message.id);
      pageRequests.delete(message.id);
      if (!contents.has(message.id)) {
        contents.set(message.id, message.items);
        invalidate(message.id);
      }
      for (const resolve of waiting ?? []) resolve(contents.get(message.id)!);
      break;
    }
    case 'asset':
      receiveImage(message.id, message.uri);
      break;
    case 'tool':
      // Settings of the same tool change without dropping the selection.
      if (message.tool.id !== tool.id) {
        finishText();
        cancelGesture();
        select(null);
      }
      tool = message.tool;
      break;
    case 'stylusOnly':
      stylusOnly = message.value;
      break;
    case 'look':
      ({ tone, theme } = message);
      for (const page of pages) invalidate(page.id);
      schedule();
      break;
    case 'pages':
      setPages(message.pages, message.show);
      break;
    case 'undo':
    case 'redo':
      travel(message.type);
      break;
    case 'tapes':
      openTapes.clear();
      if (message.open) for (const items of contents.values()) for (const item of items) if (item.type === 'tape') openTapes.add(item.id);
      schedule();
      break;
    case 'image':
      insertImage(message.asset, message.uri, message.ratio);
      break;
    case 'selection':
      selectionAction(message.action);
      break;
    case 'flush':
      finishText();
      post({ type: 'flushed', token: message.token });
      break;
    case 'export':
      exportPdf(message.title).catch((error: unknown) => {
        held = new Set();
        post({ type: 'exportFailed', message: String(error) });
      });
      break;
    case 'cover':
      drawCover(message).catch((error: unknown) => post({ type: 'error', message: String(error) }));
      break;
  }
};

window.addEventListener('error', (event) => post({ type: 'error', message: event.message }));
resize();
post({ type: 'ready' });
