// Saves the day's printed 熱食部 menu, cut into the pieces menu-photo.ts
// describes, into the folder the app shares with the widget extension, for
// the school days whose week has no dishes as data. Each day is fetched at
// most every few hours; a failed fetch (offline, or a day the Data repo has no
// image for) keeps the pieces saved before, and days the widget no longer
// shows are deleted.
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { menuImageUrl, type MenuDay } from '@/features/menu/menu-week';
import { fromDateKey, startOfWeekMonday, toDateKey } from '@/lib/dates';

import { MENU_PHOTO_PARTS, menuPhotoCrops, menuPhotoDate, menuPhotoFileName, type MenuPhoto, type MenuPhotos } from './menu-photo';

/** A menu changed in the Data repo shows in the widget by the next fetch after this. */
const FRESH_FOR_MS = 6 * 60 * 60 * 1000;

/** After a failed fetch (often a day not published yet), wait this long before asking again. */
const RETRY_AFTER_MS = 30 * 60 * 1000;

const FOLDER = 'menu-photos';

/** When each date's last fetch failed, this launch. */
const failedAt = new Map<string, number>();

/** The pieces of `date` already in `folder`, if its band is there. */
function savedPhoto(folder: Directory, date: string): MenuPhoto | null {
  const photo: Partial<MenuPhoto> = {};
  for (const part of MENU_PHOTO_PARTS) {
    const file = new File(folder, menuPhotoFileName(date, part));
    if (file.exists) photo[part] = file.uri;
  }
  return photo.band ? (photo as MenuPhoto) : null;
}

/** Downloads `date`'s image and saves its pieces in `folder`, replacing any saved before. */
async function fetchPhoto(folder: Directory, date: string): Promise<MenuPhoto> {
  const day = fromDateKey(date);
  const url = menuImageUrl(toDateKey(startOfWeekMonday(day)), day.getDay() as MenuDay);
  const source = await File.downloadFileAsync(url, new File(Paths.cache, `menu-photo-${date}.png`), { idempotent: true });
  try {
    const image = await ImageManipulator.manipulate(source.uri).renderAsync();
    const crops = menuPhotoCrops(image.width, image.height);
    const photo: Partial<MenuPhoto> = {};
    for (const part of MENU_PHOTO_PARTS) {
      const target = new File(folder, menuPhotoFileName(date, part));
      const crop = crops[part];
      if (!crop) {
        // A piece an earlier image had and this one does not.
        if (target.exists) target.delete();
        continue;
      }
      const piece = await ImageManipulator.manipulate(image).crop(crop).renderAsync();
      const saved = await piece.saveAsync({ format: SaveFormat.PNG });
      new File(saved.uri).moveSync(target, { overwrite: true });
      photo[part] = target.uri;
    }
    return photo as MenuPhoto;
  } finally {
    if (source.exists) source.delete();
  }
}

/**
 * The pieces of each of `dates` ("YYYY-MM-DD"), fetched where none are saved
 * or they are older than FRESH_FOR_MS. `directory` is the widgets' shared
 * folder; a date with no image anywhere is left out.
 */
export async function saveMenuPhotos(directory: string, dates: readonly string[], now = Date.now()): Promise<MenuPhotos> {
  const folder = new Directory(directory, FOLDER);
  folder.create({ intermediates: true, idempotent: true });
  const wanted = new Set(dates);
  for (const entry of folder.list()) {
    const date = menuPhotoDate(entry.name);
    if (date === null || !wanted.has(date)) entry.delete();
  }

  const photos: Record<string, MenuPhoto> = {};
  for (const date of wanted) {
    const saved = savedPhoto(folder, date);
    const modified = saved ? new File(saved.band).lastModified : null;
    const failed = failedAt.get(date);
    const fresh = modified !== null && now - modified < FRESH_FOR_MS;
    if ((saved && fresh) || (failed !== undefined && now - failed < RETRY_AFTER_MS)) {
      if (saved) photos[date] = saved;
      continue;
    }
    try {
      photos[date] = await fetchPhoto(folder, date);
      failedAt.delete(date);
    } catch (error) {
      failedAt.set(date, now);
      if (saved) photos[date] = saved;
      else console.warn(`No 熱食部 menu image for ${date}`, error);
    }
  }
  return photos;
}
