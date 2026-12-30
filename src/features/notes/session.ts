// One open note's pages: read from files as the canvas asks for them, changed
// by its patches, and written back shortly after. The canvas sends each edit
// as it is made, so what is here is never behind what is on screen.
import { applyPatch, pageText, type ItemPatch, type NoteItem } from './model';

export interface PageStorage {
  /** The page's items, [] for one never written on. */
  read: (page: string) => NoteItem[];
  write: (page: string, items: readonly NoteItem[]) => void;
}

const SAVE_AFTER_MS = 700;

export class NoteSession {
  private readonly pages = new Map<string, NoteItem[]>();
  private readonly unsaved = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly storage: PageStorage,
    private readonly events: { onSaved: (page: string, text: string) => void; onError: (error: unknown) => void },
  ) {}

  items(page: string): NoteItem[] {
    let items = this.pages.get(page);
    if (!items) {
      items = this.storage.read(page);
      this.pages.set(page, items);
    }
    return items;
  }

  apply(page: string, patch: ItemPatch) {
    this.pages.set(page, applyPatch(this.items(page), patch));
    this.unsaved.add(page);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), SAVE_AFTER_MS);
  }

  /** Puts a whole page in place, e.g. a copy of another one. */
  put(page: string, items: NoteItem[]) {
    this.pages.set(page, items);
    this.unsaved.add(page);
    this.flush();
  }

  /** The page was deleted: nothing of it is written any more. */
  drop(page: string) {
    this.pages.delete(page);
    this.unsaved.delete(page);
  }

  /** Writes every unsaved page now. A page that fails stays unsaved for the next try. */
  flush() {
    clearTimeout(this.timer);
    let failure: { error: unknown } | null = null;
    for (const page of [...this.unsaved]) {
      const items = this.pages.get(page) ?? [];
      try {
        this.storage.write(page, items);
        this.unsaved.delete(page);
        this.events.onSaved(page, pageText(items));
      } catch (error) {
        failure = { error };
      }
    }
    if (failure) this.events.onError(failure.error);
  }
}
