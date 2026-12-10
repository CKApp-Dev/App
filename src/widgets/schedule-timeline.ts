// The 課表 widget's timeline: the user's periods on the day that matters,
// today until its last lesson ends and then the next school day, with the
// period in session marked. Built from the same slots as 今天
// (features/home/now.ts); one entry per bell and midnight over the next few
// days, so the mark moves and the day turns over without the app. Pure, so it
// is unit-tested (schedule-timeline.test.ts).
import { isLesson, LUNCH_GAP, slotsOn, type NowInput, type Slot } from '@/features/home/now';
import { nextSchoolDay, schoolDayOf } from '@/features/todo/school-days';
import { addDays, clock, isSameDay, minutesOfDay, WEEKDAY_ZH } from '@/lib/dates';

/** What one widget entry shows; plain JSON, as the widget extension receives it. */
export interface ScheduleWidgetProps {
  /** e.g. 今天 星期三, 明天 星期四, 12/15 星期一 */
  title: string;
  /** The day from its first lesson to its last, with lunch, in bell order; absent when `message` stands in. */
  rows?: ScheduleWidgetRow[];
  /** In place of rows, e.g. 第二次期中考 第1天, 打開 App 選擇班級 */
  message?: string;
}

export interface ScheduleWidgetRow {
  kind: 'lesson' | 'free' | 'lunch';
  /** 一 … 八; '' for lunch. */
  period: string;
  /** The subject, else the note, else 空堂; 午餐 for lunch. */
  title: string;
  /** e.g. 08:10 */
  start: string;
  /** e.g. 09:00 */
  end: string;
  /** Against the clock; every row is ahead on a later day. */
  state: 'past' | 'now' | 'ahead';
}

export type ScheduleTimelineInput = Omit<NowInput, 'now' | 'userClass'>;

/** What the widget shows before the app has written a timeline (and WidgetKit's placeholder). */
export const SCHEDULE_PLACEHOLDER: ScheduleWidgetProps = { title: '課表', message: '打開 App 選擇班級' };

/** Far enough to carry a Friday afternoon over the weekend to Monday's lessons. */
const HORIZON_DAYS = 4;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** 今天 星期三, 明天 星期四, or 12/15 星期一 further ahead. */
export function widgetDayTitle(day: Date, now: Date): string {
  const weekday = `星期${WEEKDAY_ZH[day.getDay()]}`;
  if (isSameDay(day, now)) return `今天 ${weekday}`;
  if (isSameDay(day, addDays(now, 1))) return `明天 ${weekday}`;
  return `${day.getMonth() + 1}/${day.getDate()} ${weekday}`;
}

/** The day to show at `now`: today until its last lesson ends, then the next school day; null when none is near. */
export function scheduleDay(input: ScheduleTimelineInput, now: Date): Date | null {
  if (schoolDayOf(now, input).kind === 'school') {
    const lessons = slotsOn(now, input.periods, input.rows, input.semesterStart).filter(isLesson);
    const last = lessons[lessons.length - 1];
    if (last && minutesOfDay(now) < last.end) return startOfDay(now);
  }
  return nextSchoolDay(now, input);
}

function stateAt(start: number, end: number, time: number | null): ScheduleWidgetRow['state'] {
  if (time === null || time < start) return 'ahead';
  return time < end ? 'now' : 'past';
}

/** The rows of `slots`, from the first lesson to the last, with lunch where the bells leave a long gap. */
export function scheduleRows(slots: readonly Slot[], time: number | null): ScheduleWidgetRow[] {
  const first = slots.findIndex(isLesson);
  if (first < 0) return [];
  const last = slots.length - 1 - [...slots].reverse().findIndex(isLesson);
  const day = slots.slice(first, last + 1);
  const rows: ScheduleWidgetRow[] = [];
  day.forEach((slot, index) => {
    const previous = day[index - 1];
    if (previous && slot.start - previous.end >= LUNCH_GAP) {
      rows.push({
        kind: 'lunch',
        period: '',
        title: '午餐',
        start: clock(previous.end),
        end: clock(slot.start),
        state: stateAt(previous.end, slot.start, time),
      });
    }
    rows.push({
      kind: isLesson(slot) ? 'lesson' : 'free',
      period: slot.period.name,
      title: slot.subject || slot.note || '空堂',
      start: clock(slot.start),
      end: clock(slot.end),
      state: stateAt(slot.start, slot.end, time),
    });
  });
  return rows;
}

/** The widget's content at `now`. */
export function scheduleProps(input: ScheduleTimelineInput, now: Date): ScheduleWidgetProps {
  if (input.rows.length === 0) return SCHEDULE_PLACEHOLDER;
  const day = scheduleDay(input, now);
  if (!day) {
    const today = schoolDayOf(now, input);
    return { title: widgetDayTitle(now, now), message: today.kind === 'off' ? today.name : '最近沒有課' };
  }
  const title = widgetDayTitle(day, now);
  const school = schoolDayOf(day, input);
  if (school.kind === 'school' && school.exam) {
    const { exam } = school;
    return { title, message: exam.days > 1 ? `${exam.title} 第${exam.day}天` : exam.title };
  }
  const slots = slotsOn(day, input.periods, input.rows, input.semesterStart);
  const rows = scheduleRows(slots, isSameDay(day, now) ? minutesOfDay(now) : null);
  return rows.length ? { title, rows } : { title, message: '這天沒有課' };
}

/**
 * Entries from `from` over the next HORIZON_DAYS: one now, then one at every
 * bell of each school day (so the period in session is marked from its start
 * to its end) and at each midnight (so 明天 becomes 今天).
 */
export function scheduleTimeline(input: ScheduleTimelineInput, from: Date): { date: Date; props: ScheduleWidgetProps }[] {
  const start = startOfDay(from);
  const end = addDays(start, HORIZON_DAYS).getTime();
  const moments = new Set<number>([from.getTime()]);
  for (let day = start; day.getTime() < end; day = addDays(day, 1)) {
    moments.add(day.getTime());
    if (schoolDayOf(day, input).kind !== 'school') continue;
    for (const slot of slotsOn(day, input.periods, input.rows, input.semesterStart)) {
      moments.add(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, slot.start).getTime());
      moments.add(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, slot.end).getTime());
    }
  }
  return [...moments]
    .filter((moment) => moment >= from.getTime() && moment < end)
    .sort((a, b) => a - b)
    .map((moment) => {
      const date = new Date(moment);
      return { date, props: scheduleProps(input, date) };
    });
}
