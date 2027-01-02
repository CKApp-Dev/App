// The messages between the app and the canvas in its WebView. The app holds
// the note (session.ts) and the canvas draws and edits it: pages and images
// are asked for as they come into view, and each edit comes back as a patch.
import type { CoverStyle, InkColor, ItemPatch, NoteItem, NotePage, StrokeTool, Tone } from '../model';
import type { FigureId } from './figure-catalog';

export type ToolId = 'pen' | 'highlighter' | 'eraser' | 'select' | 'text' | 'tape' | 'shape';

/** The tool in hand with its settings. */
export type ActiveTool =
  | { id: 'pen'; pen: Exclude<StrokeTool, 'highlighter'>; color: InkColor; width: number }
  | { id: 'highlighter'; color: InkColor; width: number }
  /** `whole` erases whole lines; `radius` is in screen points. */
  | { id: 'eraser'; whole: boolean; radius: number }
  | { id: 'select' }
  | { id: 'text'; color: InkColor; size: number }
  | { id: 'tape'; color: InkColor; width: number }
  | { id: 'shape'; figure: FigureId; color: InkColor; width: number };

export interface EngineTheme {
  /** Behind the pages. */
  background: string;
  /** Selection, and 加一頁. */
  tint: string;
}

export type SelectionAction = 'delete' | 'duplicate' | 'front' | 'back' | 'edit' | 'clear' | { color: InkColor };

/** A cover the student chose, with the words a design shows. */
export interface CoverFront {
  style: CoverStyle;
  title: string;
  folder: string;
}

export type ToEngine =
  /** `readOnly` leaves scrolling, zooming and lifting tapes: someone else's public note. */
  | { type: 'init'; pages: NotePage[]; tone: Tone; theme: EngineTheme; tool: ActiveTool; stylusOnly: boolean; page?: string; readOnly?: boolean }
  | { type: 'page'; id: string; items: NoteItem[] }
  /** `uri` is a data: URI, or null when the file is missing. */
  | { type: 'asset'; id: string; uri: string | null }
  | { type: 'tool'; tool: ActiveTool }
  /** When true a finger scrolls and only a stylus writes. */
  | { type: 'stylusOnly'; value: boolean }
  | { type: 'look'; tone: Tone; theme: EngineTheme }
  /** Pages were added, removed, moved or changed; `show` scrolls to one. */
  | { type: 'pages'; pages: NotePage[]; show?: string }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'tapes'; open: boolean }
  /** Puts a photo in the middle of the page on screen, `ratio` = width / height. */
  | { type: 'image'; asset: string; uri: string; ratio: number }
  | { type: 'selection'; action: SelectionAction }
  /** Finish typed text; answered with `flushed` once every patch is sent. */
  | { type: 'flush'; token: number }
  | { type: 'export'; title: string }
  /**
   * Draws a small picture for a list of notes, papers or covers: `front`, or
   * without it `page`, which need not be one of the note's. `print` over 1
   * prints the paper heavier.
   */
  | { type: 'cover'; key: string; page: NotePage; tone: Tone; items: NoteItem[]; print?: number; front?: CoverFront; scale?: number };

export interface EngineState {
  canUndo: boolean;
  canRedo: boolean;
  /** The page on screen. */
  page: string;
  /** What is selected, or null. `text` when it is one typed text. */
  selection: { count: number; text: boolean; colorable: boolean } | null;
  hasTape: boolean;
}

export type FromEngine =
  | { type: 'ready' }
  | { type: 'needPage'; id: string }
  | { type: 'needAsset'; id: string }
  | { type: 'patch'; page: string; patch: ItemPatch }
  | { type: 'state'; state: EngineState }
  /** The first stylus touch: from then on a finger can be left to scroll. */
  | { type: 'stylus' }
  | { type: 'addPage' }
  /** 停筆成形 straightened a line. */
  | { type: 'snapped' }
  | { type: 'flushed'; token: number }
  | { type: 'exportProgress'; done: number; total: number }
  /** The PDF in base64, in order; `last` ends it. */
  | { type: 'exportChunk'; data: string; first: boolean; last: boolean }
  | { type: 'exportFailed'; message: string }
  /** A JPEG in base64. */
  | { type: 'cover'; key: string; data: string }
  | { type: 'error'; message: string };

export type ToImporter =
  /** The PDF in base64, in pieces. */
  | { type: 'chunk'; data: string }
  | { type: 'open'; maxPages: number }
  /** The last page is saved; send the next. */
  | { type: 'next' };

export type FromImporter =
  | { type: 'ready' }
  | { type: 'opened'; pages: number }
  | { type: 'page'; index: number; ratio: number; data: string }
  | { type: 'done' }
  | { type: 'failed'; reason: 'password' | 'invalid' | 'other'; message: string };
