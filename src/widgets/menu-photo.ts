// The day's printed 熱食部 menu (the Data repo's menus/<Monday>_<n>.png), cut
// for the widget when the week has no dishes as data. The app crops it (the
// extension can only show a file): the dish rows without the date band and the
// blank tail for the large widget, and rows 1–4 and 5–8 apart so the small and
// medium widgets can show them large enough to read. Pure, so it is
// unit-tested (menu-photo.test.ts); save-menu-photos.ts does the files.
import { isMenuTemplate } from '@/features/menu/menu-view';

/** The pieces of one day's menu, as file URIs the widget extension can read. */
export interface MenuPhoto {
  /** The dish rows (the whole image when it is not the printed template). */
  band: string;
  /** Rows 1–4; template images only. */
  top?: string;
  /** Rows 5–8; template images only. */
  bottom?: string;
}

/** Each school day's pieces by its "YYYY-MM-DD". */
export type MenuPhotos = Readonly<Record<string, MenuPhoto>>;

export type MenuPhotoPart = keyof MenuPhoto;

export const MENU_PHOTO_PARTS: readonly MenuPhotoPart[] = ['band', 'top', 'bottom'];

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

// The printed template (the Data repo's menu_visualizer.py), in its 420 × 1000
// units: a date band to 80, then dish rows of 80 from 120, names from x 40 and
// prices to x 380. Eight rows fill it; a ninth would be cut, as on 熱食部.
const TEMPLATE_HEIGHT = 1000;
const ROWS_TOP = 120;
const ROW = 80;
const LEFT = 24;
const RIGHT = 396;

/** Where to cut an image of `width` × `height` pixels: rows for the printed template, else the whole image. */
export function menuPhotoCrops(width: number, height: number): Partial<Record<MenuPhotoPart, CropRect>> {
  if (!isMenuTemplate(width, height)) {
    return { band: { originX: 0, originY: 0, width: Math.round(width), height: Math.round(height) } };
  }
  const unit = height / TEMPLATE_HEIGHT;
  const rows = (first: number, count: number): CropRect => ({
    originX: Math.round(LEFT * unit),
    originY: Math.round((ROWS_TOP + (first - 1) * ROW) * unit),
    width: Math.round((RIGHT - LEFT) * unit),
    height: Math.round(count * ROW * unit),
  });
  return { band: rows(1, 8), top: rows(1, 4), bottom: rows(5, 4) };
}

/** e.g. 2026-12-09-band.png */
export function menuPhotoFileName(date: string, part: MenuPhotoPart): string {
  return `${date}-${part}.png`;
}

/** The date of one of the widget's files, or null for anything else in the folder. */
export function menuPhotoDate(fileName: string): string | null {
  return /^(\d{4}-\d{2}-\d{2})-(?:band|top|bottom)\.png$/.exec(fileName)?.[1] ?? null;
}
