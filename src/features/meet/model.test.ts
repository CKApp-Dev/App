import { describe, expect, it } from '@jest/globals';

import {
  bestTimes, consecutiveDays, dayPages, defaultPlan, freeAt, hasAnswered, HEAT_STEPS, heatColor, inDecision, isDecision, isPast, pageLabel,
  parseMeeting, parseSlots, planOf, planPayload, planProblem, planSummary, rangeLabel, setHours, toggleHour, type Availability, type Meeting,
} from './model';

const hours = (free: number[]) => Array.from({ length: 24 }, (_, hour) => (free.includes(hour) ? '1' : '0')).join('');

const meeting: Meeting = {
  id: 'm',
  title: '專題討論',
  place: '',
  note: '',
  dates: ['2026-12-11', '2026-12-12'],
  startHour: 8,
  endHour: 22,
  decision: null,
  ownerId: 'a',
  memberIds: ['a', 'b', 'c'],
  inviteCode: 'ABCDEF',
};

describe('reading', () => {
  it('keeps what is well formed and drops the rest', () => {
    const parsed = parseMeeting('m', {
      title: 't', memberIds: ['a', 3], dates: ['2026-12-12', 'soon', '2026-12-11', '2026-12-11'], startHour: 9, endHour: 18,
      decision: { date: '2026-12-11', start: 10, end: 12 },
    });
    expect(parsed?.dates).toEqual(['2026-12-11', '2026-12-12']);
    expect(parsed?.memberIds).toEqual(['a']);
    expect(parsed?.decision).toEqual({ date: '2026-12-11', start: 10, end: 12 });
    expect(parseMeeting('m', { title: 't', memberIds: [], dates: [], startHour: 9, endHour: 18 })).toBeNull();
    expect(parseMeeting('m', { title: 't', memberIds: [], dates: ['2026-12-11'], decision: { date: '2026-12-13', start: 1, end: 2 } })?.decision).toBeNull();
    expect(parseSlots({ slots: { '2026-12-11': hours([9]), '2026-12-12': '01', today: hours([]) } })).toEqual({ '2026-12-11': hours([9]) });
  });
});

describe('availability', () => {
  it('toggles hours and keeps only the meeting’s days', () => {
    let slots = toggleHour({ '2026-01-01': hours([1]) }, meeting.dates, '2026-12-11', 9);
    expect(slots).toEqual({ '2026-12-11': hours([9]) });
    slots = setHours(slots, meeting.dates, '2026-12-12', [14, 15], true);
    slots = toggleHour(slots, meeting.dates, '2026-12-11', 9);
    expect(slots).toEqual({ '2026-12-11': hours([]), '2026-12-12': hours([14, 15]) });
    expect(hasAnswered(meeting, slots)).toBe(true);
    expect(hasAnswered(meeting, { '2026-12-11': hours([3]) })).toBe(false);
  });

  it('ranks the times most people can make, then the longest, then the earliest', () => {
    const availability: Availability[] = [
      { studentId: 'a', slots: { '2026-12-11': hours([9, 10, 11, 14]), '2026-12-12': hours([14, 15]) } },
      { studentId: 'b', slots: { '2026-12-11': hours([10, 11, 14]), '2026-12-12': hours([14, 15]) } },
      { studentId: 'c', slots: { '2026-12-11': hours([14]), '2026-12-12': hours([15]) } },
      { studentId: 'gone', slots: { '2026-12-11': hours([9]) } },
    ];
    expect(freeAt(meeting, availability, '2026-12-11', 9)).toEqual(['a']);
    const best = bestTimes(meeting, availability, 3);
    expect(best.map(({ date, start, end, free }) => [date, start, end, free.length])).toEqual([
      ['2026-12-11', 14, 15, 3],
      ['2026-12-12', 15, 16, 3],
      ['2026-12-11', 10, 12, 2],
    ]);
    expect(bestTimes(meeting, [])).toEqual([]);
  });
});

describe('plans', () => {
  it('makes consecutive days across months', () => {
    expect(consecutiveDays('2026-12-30', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('starts tomorrow and round-trips through a meeting', () => {
    const plan = { ...defaultPlan(Date.UTC(2026, 11, 10, 17)), title: ' 專題 ' };
    expect(plan.start).toBe('2026-12-12');
    expect(planProblem(plan)).toBeNull();
    const payload = planPayload(plan);
    expect(payload.title).toBe('專題');
    expect(payload.dates).toHaveLength(5);
    expect(planOf({ ...meeting, ...payload, decision: null })).toEqual({ ...plan, title: '專題' });
  });

  it('explains what to fix', () => {
    const plan = defaultPlan(0);
    expect(planProblem(plan)).toMatch(/名稱/);
    expect(planProblem({ ...plan, title: 'x', startHour: 20, endHour: 9 })).toMatch(/結束時間/);
    expect(planProblem({ ...plan, title: 'x', place: '地'.repeat(61) })).toMatch(/地點/);
  });
});

describe('labels and colours', () => {
  it('reads as Taiwanese dates', () => {
    expect(rangeLabel({ date: '2026-12-11', start: 14, end: 16 })).toBe('12/11（五） 14:00–16:00');
    expect(planSummary(meeting)).toBe('12/11（五）–12/12（六） · 08:00–22:00');
    expect(isPast(meeting, Date.UTC(2026, 11, 12, 15))).toBe(false);
    expect(isPast(meeting, Date.UTC(2026, 11, 12, 16))).toBe(true);
  });

  it('greens by the share of members free', () => {
    expect(heatColor(0, 3, 'light')).toBeUndefined();
    expect(heatColor(3, 3, 'light')).toEqual(HEAT_STEPS.light.normal[3]);
    expect(heatColor(3, 3, 'light', true)).toEqual(HEAT_STEPS.light.increased[3]);
    expect(heatColor(1, 3, 'dark')).not.toEqual(heatColor(2, 3, 'dark'));
  });

  it('keeps every count readable: ink at least 4.5:1 on its green', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    for (const scheme of Object.values(HEAT_STEPS)) {
      for (const steps of [scheme.normal, scheme.increased]) {
        for (const step of steps) expect(contrast(step.color, step.ink)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('pages a week into five days and finds the chosen time', () => {
    const week = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
    expect(dayPages(week).map(pageLabel)).toEqual(['12/11–12/15', '12/16–12/17']);
    expect(dayPages(week.slice(0, 1)).map(pageLabel)).toEqual(['12/11']);
    const decided = { decision: { date: '2026-12-11', start: 14, end: 16 } };
    expect(isDecision(decided, { date: '2026-12-11', start: 14, end: 16 })).toBe(true);
    expect(isDecision(decided, { date: '2026-12-11', start: 14, end: 15 })).toBe(false);
    expect([13, 14, 15, 16].map((hour) => inDecision(decided, '2026-12-11', hour))).toEqual([false, true, true, false]);
  });
});
