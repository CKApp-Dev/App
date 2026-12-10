import { describe, expect, test } from '@jest/globals';

import { PERIOD_NAMES, WEEKDAYS, type Period, type ScheduleRow } from '@/features/schedule/timetable';
import { toSchoolEvents } from '@/features/todo/school-calendar';

import { scheduleProps, scheduleTimeline, SCHEDULE_PLACEHOLDER, widgetDayTitle } from './schedule-timeline';

const PERIODS: Period[] = [
  ['08:10', '09:00'], ['09:10', '10:00'], ['10:10', '11:00'], ['11:10', '12:00'],
  ['13:00', '13:50'], ['14:00', '14:50'], ['15:10', '16:00'], ['16:10', '17:00'],
].map(([start, end], index) => ({ name: PERIOD_NAMES[index], start, end }));

// Class 201 (schedules/gaoer_schedules.json).
const TIMETABLE: Record<(typeof WEEKDAYS)[number], string[]> = {
  Monday: ['公民與社會', '公民與社會', '體育', '數學(彈性學習)', '化學', '國語文', '國語文', ''],
  Tuesday: ['選修生物', '選修生物', '國語文', '國語文', '英語文', '英語文', '音樂', ''],
  Wednesday: ['各類文學選讀', '各類文學選讀', '物理', '英語文', '地理', '地理', '班會', ''],
  Thursday: ['體育', '音樂', '歷史', '歷史', '數學', '數學', '英語文', ''],
  Friday: ['生活科技', '生活科技', '彈性學習', '彈性學習', '綜合活動', '數學', '數學', ''],
};
const ROWS: ScheduleRow[] = PERIOD_NAMES.map((name, index) => {
  const row = { name } as ScheduleRow;
  for (const day of WEEKDAYS) row[day] = { subject: TIMETABLE[day][index] };
  return row;
});

const INPUT = {
  periods: PERIODS,
  rows: ROWS,
  semesterStart: '2026-08-31',
  events: toSchoolEvents({
    events: [
      { title: '國慶日補假', startDate: '2026-10-09', endDate: '2026-10-09' },
      { title: '高一、高二、高三第1次定期考(◆考後大掃除)', startDate: '2026-10-13', endDate: '2026-10-14', department: '教務處' },
    ],
  }),
  term: '115學年度第1學期',
  grade: 2 as const,
};

/** 2026-10-07 is a Wednesday; the 9th is a holiday, then the weekend. */
const at = (day: number, hours: number, minutes = 0) => new Date(2026, 9, day, hours, minutes);
const time = (date: Date) => `${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

describe('the 課表 widget', () => {
  test('names the day as 今天, 明天 or its date', () => {
    expect(widgetDayTitle(at(7, 0), at(7, 10))).toBe('今天 星期三');
    expect(widgetDayTitle(at(8, 0), at(7, 23))).toBe('明天 星期四');
    expect(widgetDayTitle(at(12, 0), at(8, 16))).toBe('10/12 星期一');
  });

  test('shows today from the first lesson to the last, with lunch, marking the period in session', () => {
    const props = scheduleProps(INPUT, at(7, 10, 37));
    expect(props.title).toBe('今天 星期三');
    // 第八節 has no lesson, so the day ends with 班會.
    expect(props.rows?.map((row) => `${row.period}${row.title}`)).toEqual([
      '一各類文學選讀', '二各類文學選讀', '三物理', '四英語文', '午餐', '五地理', '六地理', '七班會',
    ]);
    expect(props.rows?.map((row) => row.state)).toEqual(['past', 'past', 'now', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
    expect(props.rows?.[4]).toEqual({ kind: 'lunch', period: '', title: '午餐', start: '12:00', end: '13:00', state: 'ahead' });
    expect(props.rows?.[2]).toMatchObject({ kind: 'lesson', start: '10:10', end: '11:00' });
  });

  test('marks lunch while it lasts, and nothing in a 下課', () => {
    expect(scheduleProps(INPUT, at(7, 12, 30)).rows?.find((row) => row.state === 'now')?.title).toBe('午餐');
    expect(scheduleProps(INPUT, at(7, 11, 5)).rows?.some((row) => row.state === 'now')).toBe(false);
  });

  test('after the last lesson it turns to the next school day, over holidays and weekends', () => {
    const tomorrow = scheduleProps(INPUT, at(7, 16, 0));
    expect(tomorrow.title).toBe('明天 星期四');
    expect(tomorrow.rows?.[0]).toMatchObject({ period: '一', title: '體育', state: 'ahead' });
    expect(tomorrow.rows?.every((row) => row.state === 'ahead')).toBe(true);
    // Friday the 9th is 國慶日補假.
    expect(scheduleProps(INPUT, at(8, 16, 30)).title).toBe('10/12 星期一');
    expect(scheduleProps(INPUT, at(10, 9, 0)).rows?.[0]).toMatchObject({ title: '公民與社會' });
  });

  test('a 空堂 between lessons stays, as a free period', () => {
    const rows = ROWS.map((row) => (row.name === '三' ? { ...row, Wednesday: { subject: '' } } : row));
    expect(scheduleProps({ ...INPUT, rows }, at(7, 8, 0)).rows?.[2]).toMatchObject({ kind: 'free', period: '三', title: '空堂' });
  });

  test('an exam day shows the exam instead of the timetable', () => {
    expect(scheduleProps(INPUT, at(13, 9, 0))).toEqual({ title: '今天 星期二', message: '第1次定期考 第1天' });
    // The day before, after school, it is what comes next.
    expect(scheduleProps(INPUT, at(12, 17, 0))).toEqual({ title: '明天 星期二', message: '第1次定期考 第1天' });
  });

  test('without a timetable it asks for the class', () => {
    expect(scheduleProps({ ...INPUT, rows: [] }, at(7, 10, 0))).toEqual(SCHEDULE_PLACEHOLDER);
  });

  test('the timeline changes at every bell and midnight, over the next four days', () => {
    const entries = scheduleTimeline(INPUT, at(7, 10, 37));
    expect(entries.slice(0, 5).map((entry) => time(entry.date))).toEqual(['7 10:37', '7 11:00', '7 11:10', '7 12:00', '7 13:00']);
    const stamps = entries.map((entry) => entry.date.getTime());
    expect(stamps).toEqual([...new Set(stamps)].sort((a, b) => a - b));
    // Friday is a holiday and Saturday a weekend: only their midnights.
    expect(entries.filter((entry) => entry.date.getDate() >= 9).map((entry) => time(entry.date))).toEqual(['9 00:00', '10 00:00']);
    expect(entries.find((entry) => time(entry.date) === '8 00:00')?.props.title).toBe('今天 星期四');
    expect(entries.find((entry) => time(entry.date) === '7 16:00')?.props.title).toBe('明天 星期四');
  });
});
