import { describe, expect, test } from '@jest/globals';

import { buildMonthGrid, groupTodosByDate, itemsForDay } from './calendar-grid';
import { isSchoolCalendarFile, isSchoolEvent, pickPublishedCalendar, toSchoolEvents, type SchoolCalendarFile } from './school-calendar';
import type { CalendarEvent, Todo } from './types';

describe('calendar dates and items', () => {
  test('shows six Sunday-first weeks across the year boundary with a correct today marker', () => {
    const days = buildMonthGrid(2027, 0, new Date(2027, 0, 1));
    expect(days).toHaveLength(42);
    expect(days[0].key).toBe('2026-12-27');
    expect(days[41].key).toBe('2027-02-06');
    expect(days.filter((day) => day.inMonth)).toHaveLength(31);
    expect(days.find((day) => day.isToday)?.key).toBe('2027-01-01');
  });

  test('keeps multi-day events inclusive and todos tied to their own calendar date', () => {
    const event: CalendarEvent = { id: 'event', title: '考試', startDate: '2026-12-31', endDate: '2027-01-02', category: { name: '考試', color: '#C62828' } };
    const todo: Todo = { id: 'todo', title: '複習', date: '2027-01-02', category: null };
    expect(itemsForDay('2027-01-02', [event], [todo]).map((item) => item.type)).toEqual(['event', 'todo']);
    expect(itemsForDay('2027-01-03', [event], [todo])).toEqual([]);
  });

  test('lists a day\'s open todos before those checked off', () => {
    const done: Todo = { id: 'done', title: '交作業', date: '2027-01-02', category: null, completedAt: new Date(2027, 0, 2, 8).toISOString() };
    const todo: Todo = { id: 'todo', title: '複習', date: '2027-01-02', category: null };
    expect(itemsForDay('2027-01-02', [], [done, todo]).map((item) => item.key)).toEqual(['todo-todo', 'todo-done']);
  });

  test('sorts across different years and keeps undated todos last', () => {
    const todos: Todo[] = [
      { id: '1', title: 'a', date: null, category: null },
      { id: '2', title: 'b', date: '2027-01-01', category: null },
      { id: '3', title: 'c', date: '2026-12-31', category: null },
    ];
    expect(groupTodosByDate(todos).map((group) => group.dateKey)).toEqual(['2026-12-31', '2027-01-01', null]);
  });
});

describe('read-only school calendar', () => {
  test('ignores malformed or reversed dates without dropping the valid school activity', () => {
    const file = { term: '115-1', events: [
      null,
      { title: '無效日期', startDate: '2026-02-30', endDate: '2026-02-30' },
      { title: '倒序日期', startDate: '2026-10-05', endDate: '2026-10-04' },
      { title: '校慶', startDate: '2026-10-04', endDate: '2026-10-04', department: '學務處', tentative: true },
    ] };
    expect(isSchoolCalendarFile(file)).toBe(true);
    const events = toSchoolEvents(file as unknown as SchoolCalendarFile);
    expect(events).toHaveLength(1);
    expect(events[0].school).toMatchObject({ department: '學務處', tentative: true });
    expect(isSchoolEvent(events[0])).toBe(true);
    expect(isSchoolCalendarFile({ term: [], events: [] })).toBe(false);
  });

  test('reads the term published on the admin website and ignores drafts', () => {
    const term = (id: string, status: string) => ({
      id,
      data: {
        term: `${id.slice(0, 3)}學年度第${id.slice(4)}學期`, status, source: '行事曆.pdf',
        events: [{ title: '開學', startDate: '2026-08-31', endDate: '2026-08-31', department: null, tentative: false, approximate: false }],
        createdAt: { seconds: 1 }, updatedAt: { seconds: 2 }, createdBy: 'admin', updatedBy: 'admin',
      },
    });
    const picked = pickPublishedCalendar([term('115-2', 'draft'), term('115-1', 'published')]);
    // Only the fields a term file has, so the copy can be cached as JSON.
    expect(picked).toEqual({ term: '115學年度第1學期', events: term('115-1', 'published').data.events });
    expect(toSchoolEvents(picked!)).toHaveLength(1);
    // Two published at once (mid-switch): the later term wins.
    expect(pickPublishedCalendar([term('115-1', 'published'), term('115-2', 'published')])?.term).toBe('115學年度第2學期');
    expect(pickPublishedCalendar([term('115-1', 'draft')])).toBeNull();
    expect(pickPublishedCalendar([])).toBeNull();
    expect(pickPublishedCalendar([{ id: 'current', data: term('115-1', 'published').data }, { id: '115-1', data: { status: 'published', events: 'x' } }])).toBeNull();
  });
});
