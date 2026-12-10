// The 熱食部 widget's timeline: the day's dishes from the Data repo's week
// file (features/menu/menu-data.ts), today's until lunch is over and then the
// next school day's, as 今天's 午餐 row picks the day. One entry at each
// lunch's end and each midnight over the next week. A week without the file
// (the Data repo publishes only images for it) shows the day's printed menu,
// which the app saves for the widget (menu-photo.ts), or else a link to the
// menu. Pure, so it is unit-tested (menu-timeline.test.ts).
import { LUNCH_GAP } from '@/features/home/now';
import { formatPrice, menuGroups, menuItems, type MenuWeek } from '@/features/menu/menu-data';
import type { MenuDay } from '@/features/menu/menu-week';
import type { Period } from '@/features/schedule/timetable';
import { nextSchoolDay, schoolDayOf, type SchoolCalendarContext } from '@/features/todo/school-days';
import { addDays, minutesOfDay, parseClockTime, startOfWeekMonday, toDateKey } from '@/lib/dates';

import type { MenuPhoto, MenuPhotos } from './menu-photo';
import { widgetDayTitle } from './schedule-timeline';

/** What one widget entry shows; plain JSON, as the widget extension receives it. */
export interface MenuWidgetProps {
  /** e.g. 今天 星期三, 明天 星期四, 12/15 星期一 */
  title: string;
  /** The menu's day, "YYYY-MM-DD", which a tap opens 熱食部 on. */
  date?: string;
  /** The rice dishes and the rest, as the printed menu divides them; absent when `photo` or `message` stands in. */
  groups?: MenuWidgetItem[][];
  /** The day's printed menu, cut to its dishes, when the week has no dishes as data. */
  photo?: MenuPhoto;
  /** Without dishes or a photo, e.g. 點一下查看菜單 */
  message?: string;
}

export interface MenuWidgetItem {
  /** The sheet's 項次. */
  number: number;
  name: string;
  /** e.g. $120, 時價; '' without a price. */
  price: string;
}

export interface MenuTimelineInput extends SchoolCalendarContext {
  /** The bell times, for when lunch is over; without them lunch ends at 13:00. */
  periods: readonly Period[];
}

/** Each week's file by its Monday ("YYYY-MM-DD"); null or missing where there is none. */
export type MenuWeeks = Readonly<Record<string, MenuWeek | null | undefined>>;

/** What the widget shows before the app has written a timeline (and WidgetKit's placeholder). */
export const MENU_PLACEHOLDER: MenuWidgetProps = { title: '熱食部', message: '打開 App 查看菜單' };

/** Shown when the week has no dishes as data: the menu screen still has the day's image. */
const NO_DATA = '點一下查看菜單';

/** As 今天 assumes when the bell data has no lunch break. */
const DEFAULT_LUNCH_END = 13 * 60;

/** A week of entries; the app rewrites them whenever it is opened. */
const HORIZON_DAYS = 7;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** When lunch is over (minutes since midnight): the first bell after a gap of LUNCH_GAP or more. */
export function lunchEndOf(periods: readonly Period[]): number {
  const bells = periods
    .flatMap((period) => {
      const start = parseClockTime(period.start);
      const end = parseClockTime(period.end);
      return start === null || end === null ? [] : [{ start, end }];
    })
    .sort((a, b) => a.start - b.start);
  const after = bells.find((bell, index) => index > 0 && bell.start - bells[index - 1].end >= LUNCH_GAP);
  return after?.start ?? DEFAULT_LUNCH_END;
}

/** The day whose menu shows at `now`: today until lunch is over, then the next school day. */
export function menuDay(input: MenuTimelineInput, now: Date, lunchEnd = lunchEndOf(input.periods)): Date | null {
  if (schoolDayOf(now, input).kind === 'school' && minutesOfDay(now) < lunchEnd) return startOfDay(now);
  return nextSchoolDay(now, input);
}

/** The week file (its Monday) that holds `day`'s menu. */
const weekOf = (day: Date) => toDateKey(startOfWeekMonday(day));

/** `day`'s dishes, from its week's file; none without one. */
function dishesOn(weeks: MenuWeeks, day: Date) {
  const week = weeks[weekOf(day)];
  return week ? menuItems(week, day.getDay() as MenuDay) : [];
}

/** The widget's content at `now`; `photos` stand in for days without dishes as data. */
export function menuProps(
  input: MenuTimelineInput,
  weeks: MenuWeeks,
  now: Date,
  lunchEnd = lunchEndOf(input.periods),
  photos: MenuPhotos = {},
): MenuWidgetProps {
  const day = menuDay(input, now, lunchEnd);
  if (!day) return MENU_PLACEHOLDER;
  const title = widgetDayTitle(day, now);
  const date = toDateKey(day);
  const items = dishesOn(weeks, day);
  if (items.length === 0) {
    const photo = photos[date];
    return photo ? { title, date, photo } : { title, date, message: NO_DATA };
  }
  const groups = menuGroups(items).map((group) =>
    group.map((item) => ({ number: item.number, name: item.name, price: formatPrice(item.price) })),
  );
  return { title, date, groups };
}

/** The moments the menu changes from `from` over the next HORIZON_DAYS: now, each midnight and each lunch's end. */
function menuMoments(input: MenuTimelineInput, from: Date, lunchEnd: number): number[] {
  const start = startOfDay(from);
  const end = addDays(start, HORIZON_DAYS).getTime();
  const moments = new Set<number>([from.getTime()]);
  for (let day = start; day.getTime() < end; day = addDays(day, 1)) {
    moments.add(day.getTime());
    if (schoolDayOf(day, input).kind === 'school') {
      moments.add(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, lunchEnd).getTime());
    }
  }
  return [...moments].filter((moment) => moment >= from.getTime() && moment < end).sort((a, b) => a - b);
}

/** The school days whose menus the timeline from `from` shows, in order. */
function menuTimelineDays(input: MenuTimelineInput, from: Date): Date[] {
  const lunchEnd = lunchEndOf(input.periods);
  const days = new Map<string, Date>();
  for (const moment of menuMoments(input, from, lunchEnd)) {
    const day = menuDay(input, new Date(moment), lunchEnd);
    if (day) days.set(toDateKey(day), day);
  }
  return [...days.values()];
}

/** The week files (Mondays) the timeline from `from` shows menus from, in order. */
export function menuTimelineWeeks(input: MenuTimelineInput, from: Date): string[] {
  return [...new Set(menuTimelineDays(input, from).map(weekOf))];
}

/** The days ("YYYY-MM-DD") the timeline from `from` shows without dishes as data: they need the printed menu. */
export function menuDaysWithoutDishes(input: MenuTimelineInput, weeks: MenuWeeks, from: Date): string[] {
  return menuTimelineDays(input, from).filter((day) => dishesOn(weeks, day).length === 0).map(toDateKey);
}

/** Entries from `from` over the next HORIZON_DAYS: one now, then at each lunch's end and each midnight. */
export function menuTimeline(
  input: MenuTimelineInput,
  weeks: MenuWeeks,
  from: Date,
  photos: MenuPhotos = {},
): { date: Date; props: MenuWidgetProps }[] {
  const lunchEnd = lunchEndOf(input.periods);
  return menuMoments(input, from, lunchEnd).map((moment) => {
    const date = new Date(moment);
    return { date, props: menuProps(input, weeks, date, lunchEnd, photos) };
  });
}
