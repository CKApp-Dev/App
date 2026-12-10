// The 課表 and 熱食部 widgets' timelines. The extension can neither fetch nor
// compute, so the app registers both layouts at launch and 今天 rewrites each
// timeline whenever what it shows changes, and once a day. As with the 現在
// widget (./use-now-widget.ts), only in iOS builds with the widget extension;
// elsewhere nothing here loads a layout or fetches a menu. For days whose week
// has no dishes as data, the 熱食部 widget shows the printed menu, which the
// app saves into the folder it shares with the extension (save-menu-photos.ts).
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { requireOptionalNativeModule } from 'expo';
import { useEffect, useMemo } from 'react';

import type { MenuWeek } from '@/features/menu/menu-data';
import { menuWeekQuery } from '@/features/menu/use-menu-week';
import { fromDateKey } from '@/lib/dates';

import type { MenuPhotos } from './menu-photo';
import {
  MENU_PLACEHOLDER,
  menuDaysWithoutDishes,
  menuTimeline,
  menuTimelineWeeks,
  type MenuTimelineInput,
  type MenuWeeks,
} from './menu-timeline';
import { SCHEDULE_PLACEHOLDER, scheduleTimeline, type ScheduleTimelineInput } from './schedule-timeline';
import { WIDGETS_DIRECTORY, WIDGETS_ENABLED } from './use-now-widget';

/** Whether a timeline was written this launch, so a slow first read does not overwrite it with the placeholder. */
const written = { schedule: false, menu: false };

/* eslint-disable @typescript-eslint/no-require-imports -- The layouts import the optional native module. */
function scheduleHandle() {
  const { scheduleWidget } = require('./schedule-widget') as typeof import('./schedule-widget');
  return scheduleWidget();
}

function menuHandle() {
  const { menuWidget } = require('./menu-widget') as typeof import('./menu-widget');
  return menuWidget();
}

/**
 * The photo saver, or null in a binary built before expo-image-manipulator
 * was added: its modules throw on import without their native halves, so they
 * are looked up first, and such a build just goes without photos.
 */
function photoSaver(): typeof import('./save-menu-photos').saveMenuPhotos | null {
  if (!requireOptionalNativeModule('ExpoImageManipulator') || !requireOptionalNativeModule('FileSystem')) return null;
  try {
    return (require('./save-menu-photos') as typeof import('./save-menu-photos')).saveMenuPhotos;
  } catch (error) {
    console.warn('The 熱食部 widget cannot save menu images in this build', error);
    return null;
  }
}
/* eslint-enable @typescript-eslint/no-require-imports */

/** Photo saves run one at a time, so two rewrites never write the same files at once. */
let photoQueue: Promise<unknown> = Promise.resolve();

interface WidgetHandle<Props extends object> {
  getTimeline(): Promise<{ date: Date; props: Props }[]>;
  updateSnapshot(props: Props): void;
  reload(): void;
}

/** Keep a saved timeline; only seed an empty installation, so the widget gallery has something to show. */
function seed<Props extends object>(widget: WidgetHandle<Props>, placeholder: Props, key: keyof typeof written) {
  void widget.getTimeline().then((entries) => {
    // A timeline may have been written while the native read was in flight.
    if (entries.length || written[key]) {
      widget.reload();
      return;
    }
    widget.updateSnapshot(placeholder);
    written[key] = true;
  }).catch((error: unknown) => {
    console.warn(`Unable to initialize the ${key} widget`, error);
  });
}

/** Register both layouts at launch, including while the welcome screen is open or no data has loaded. */
export function useInitializeDayWidgets() {
  useEffect(() => {
    if (!WIDGETS_ENABLED) return;
    seed(scheduleHandle(), SCHEDULE_PLACEHOLDER, 'schedule');
    seed(menuHandle(), MENU_PLACEHOLDER, 'menu');
  }, []);
}

/** Rewrites the 課表 widget's timeline (the next four days, one entry per bell) when its inputs change, and daily. */
export function useScheduleWidget(input: ScheduleTimelineInput | null, dayKey: string) {
  const { periods, rows, semesterStart, events, term, grade } = input ?? {};
  useEffect(() => {
    if (!WIDGETS_ENABLED || !periods || !rows || semesterStart === undefined || !events || term === undefined || grade === undefined) return;
    scheduleHandle().updateTimeline(scheduleTimeline({ periods, rows, semesterStart, events, term, grade }, new Date()));
    written.schedule = true;
  }, [periods, rows, semesterStart, events, term, grade, dayKey]);
}

/** The fetched weeks, in the order asked, and whether any is still loading for the first time. */
function combineWeeks(results: UseQueryResult<MenuWeek>[]) {
  return { pending: results.some((result) => result.isPending), weeks: results.map((result) => result.data ?? null) };
}

/**
 * Fetches the week files the 熱食部 widget's next seven days need (this week's,
 * and next week's from Friday) and rewrites its timeline when they or the
 * calendar change, and daily. Days without dishes as data get the printed menu
 * saved first; a day without that either links to the menu.
 */
export function useMenuWidget(input: MenuTimelineInput | null, dayKey: string) {
  const { periods, events, term, grade } = input ?? {};
  // From the start of the day, so the list holds for all of it.
  const weekKeys = useMemo(
    () =>
      WIDGETS_ENABLED && periods && events && term !== undefined && grade !== undefined
        ? menuTimelineWeeks({ periods, events, term, grade }, fromDateKey(dayKey))
        : [],
    [periods, events, term, grade, dayKey],
  );
  const menus = useQueries({ queries: weekKeys.map(menuWeekQuery), combine: combineWeeks });

  useEffect(() => {
    if (!WIDGETS_DIRECTORY || !periods || !events || term === undefined || grade === undefined || menus.pending) return;
    const directory = WIDGETS_DIRECTORY;
    const input = { periods, events, term, grade };
    const weeks: MenuWeeks = Object.fromEntries(weekKeys.map((week, index) => [week, menus.weeks[index]]));
    const from = new Date();
    let current = true;
    const write = (photos: MenuPhotos) => {
      // A newer run (new data, or the next day) writes instead.
      if (!current) return;
      menuHandle().updateTimeline(menuTimeline(input, weeks, from, photos));
      written.menu = true;
    };
    const save = photoSaver();
    if (!save) {
      write({});
      return;
    }
    // Saved even with no day missing, so the folder drops days gone by.
    const job = photoQueue.then(() => save(directory, menuDaysWithoutDishes(input, weeks, from)));
    photoQueue = job.catch(() => undefined);
    job.then(write, (error: unknown) => {
      console.warn('Unable to save the 熱食部 menu images', error);
      write({});
    });
    return () => { current = false; };
  }, [periods, events, term, grade, dayKey, weekKeys, menus]);
}
