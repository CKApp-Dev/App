import { describe, expect, test } from '@jest/globals';

import type { MenuWeek } from '@/features/menu/menu-data';
import { PERIOD_NAMES, type Period } from '@/features/schedule/timetable';
import { toSchoolEvents } from '@/features/todo/school-calendar';

import { lunchEndOf, menuDaysWithoutDishes, menuProps, menuTimeline, menuTimelineWeeks, MENU_PLACEHOLDER } from './menu-timeline';

const periods = (bells: [string, string][]): Period[] => bells.map(([start, end], index) => ({ name: PERIOD_NAMES[index], start, end }));

const PERIODS = periods([
  ['08:10', '09:00'], ['09:10', '10:00'], ['10:10', '11:00'], ['11:10', '12:00'],
  ['13:00', '13:50'], ['14:00', '14:50'], ['15:10', '16:00'], ['16:10', '17:00'],
]);

const INPUT = {
  periods: PERIODS,
  events: toSchoolEvents({ events: [{ title: '國慶日補假', startDate: '2026-10-09', endDate: '2026-10-09' }] }),
  term: '115學年度第1學期',
  grade: 2 as const,
};

const THIS_WEEK: MenuWeek = {
  week: '2026-10-05',
  days: [
    { date: '2026-10-07', items: [] },
    {
      date: '2026-10-08',
      items: [
        { number: 6, name: '滷味燙套餐', price: 80 },
        { number: 1, name: '雞腿飯', price: 120 },
        { number: 2, name: '宮保雞丁', price: 85 },
        { number: 3, name: '直火烤肉', price: 85 },
        { number: 4, name: '馬鈴薯燉肉', price: 85 },
        { number: 5, name: '南洋炒飯', price: 80 },
        { number: 7, name: '什錦烏龍麵', price: 80 },
        { number: 8, name: '招牌炸醬麵', price: '時價' },
      ],
    },
  ],
};

const NEXT_WEEK: MenuWeek = {
  week: '2026-10-12',
  days: [{ date: '2026-10-12', items: [{ number: 1, name: '雞腿飯', price: 120 }, { number: 2, name: '例湯', price: null }] }],
};

const WEEKS = { '2026-10-05': THIS_WEEK, '2026-10-12': NEXT_WEEK };

/** 2026-10-08 is a Thursday; the 9th is a holiday, then the weekend. */
const at = (day: number, hours: number, minutes = 0) => new Date(2026, 9, day, hours, minutes);
const time = (date: Date) => `${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

describe('the 熱食部 widget', () => {
  test('lunch is over at the first bell after the long gap', () => {
    expect(lunchEndOf(PERIODS)).toBe(13 * 60);
    expect(lunchEndOf(periods([['08:00', '12:10'], ['13:10', '14:00']]))).toBe(13 * 60 + 10);
    // Without bells, or without a gap, as 今天 assumes.
    expect(lunchEndOf([])).toBe(13 * 60);
    expect(lunchEndOf(periods([['08:00', '09:00'], ['09:10', '10:00']]))).toBe(13 * 60);
  });

  test("shows today's dishes until lunch is over, as the printed menu groups them", () => {
    const props = menuProps(INPUT, WEEKS, at(8, 11, 30));
    expect(props).toMatchObject({ title: '今天 星期四', date: '2026-10-08' });
    expect(props.groups?.map((group) => group.map((dish) => dish.number))).toEqual([[1, 2, 3, 4, 5], [6, 7, 8]]);
    expect(props.groups?.[0][0]).toEqual({ number: 1, name: '雞腿飯', price: '$120' });
    expect(props.groups?.[1][2]).toEqual({ number: 8, name: '招牌炸醬麵', price: '時價' });
  });

  test("after lunch it shows the next school day's, from next week's file past a holiday", () => {
    const props = menuProps(INPUT, WEEKS, at(8, 13, 0));
    expect(props).toMatchObject({ title: '10/12 星期一', date: '2026-10-12' });
    expect(props.groups).toEqual([[{ number: 1, name: '雞腿飯', price: '$120' }, { number: 2, name: '例湯', price: '' }]]);
  });

  test('a day without dishes as data links to the menu, which has its image', () => {
    expect(menuProps(INPUT, WEEKS, at(7, 9, 0))).toEqual({ title: '今天 星期三', date: '2026-10-07', message: '點一下查看菜單' });
    expect(menuProps(INPUT, {}, at(8, 9, 0))).toEqual({ title: '今天 星期四', date: '2026-10-08', message: '點一下查看菜單' });
  });

  test('a day without dishes as data shows its printed menu once the app has saved it', () => {
    const photo = { band: 'file:///group/menu-photos/2026-10-07-band.png' };
    expect(menuProps(INPUT, WEEKS, at(7, 9, 0), undefined, { '2026-10-07': photo })).toEqual({ title: '今天 星期三', date: '2026-10-07', photo });
    // Dishes as data win over a photo.
    expect(menuProps(INPUT, WEEKS, at(8, 9, 0), undefined, { '2026-10-08': photo }).photo).toBeUndefined();
  });

  test('lists the days the widget will show without dishes as data, for their photos', () => {
    // Wednesday's file has none; next week has no file. After Tuesday's lunch the widget shows Wednesday's.
    expect(menuDaysWithoutDishes(INPUT, { '2026-10-05': THIS_WEEK }, at(7, 9, 0))).toEqual([
      '2026-10-07', '2026-10-12', '2026-10-13', '2026-10-14',
    ]);
    expect(menuDaysWithoutDishes(INPUT, WEEKS, at(8, 9, 0))).toEqual(['2026-10-13', '2026-10-14', '2026-10-15']);
  });

  test('with no school day near it shows the placeholder', () => {
    const summer = toSchoolEvents({ events: [{ title: '暑假放假', startDate: '2026-10-01', endDate: '2026-12-31' }] });
    expect(menuProps({ ...INPUT, events: summer }, WEEKS, at(8, 9, 0))).toEqual(MENU_PLACEHOLDER);
  });

  test('needs this week and, from Thursday, the next', () => {
    expect(menuTimelineWeeks(INPUT, at(8, 0, 0))).toEqual(['2026-10-05', '2026-10-12']);
    expect(menuTimelineWeeks(INPUT, at(5, 0, 0))).toEqual(['2026-10-05', '2026-10-12']);
  });

  test('the timeline changes when lunch is over and at midnight, for a week', () => {
    const entries = menuTimeline(INPUT, WEEKS, at(8, 11, 0));
    expect(entries.map((entry) => time(entry.date))).toEqual([
      '8 11:00', '8 13:00', '9 00:00', '10 00:00', '11 00:00', '12 00:00', '12 13:00', '13 00:00', '13 13:00', '14 00:00', '14 13:00',
    ]);
    expect(entries.map((entry) => entry.props.title)).toEqual([
      '今天 星期四', '10/12 星期一', '10/12 星期一', '10/12 星期一', '明天 星期一', '今天 星期一', '明天 星期二', '今天 星期二', '明天 星期三', '今天 星期三', '明天 星期四',
    ]);
  });
});
