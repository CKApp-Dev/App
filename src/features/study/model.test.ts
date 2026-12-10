import { describe, expect, it } from '@jest/globals';

import {
  addStudyTime, clock, dayLabel, dayTotal, duration, liveSeconds, MAX_SUBJECTS, mergeDay, nextDaySeconds, profileGaps, profilePayload,
  profileProblem, ranked, recentDays, splitByDay, STALE_MS, studentEmail, subjectProblem, taipeiDay, type StudyProfile,
} from './model';

// 2026-12-09 23:50 in Taipei.
const lateNight = Date.UTC(2026, 11, 9, 15, 50);

describe('Taipei days', () => {
  it('turns over at Taipei midnight, not UTC', () => {
    expect(taipeiDay(Date.UTC(2026, 11, 9, 15, 59))).toBe('2026-12-09');
    expect(taipeiDay(Date.UTC(2026, 11, 9, 16, 0))).toBe('2026-12-10');
    expect(recentDays(lateNight, 3)).toEqual(['2026-12-09', '2026-12-08', '2026-12-07']);
  });

  it('splits a session across midnight', () => {
    expect(splitByDay(lateNight, lateNight + 30 * 60_000)).toEqual([
      { day: '2026-12-09', seconds: 600 },
      { day: '2026-12-10', seconds: 1200 },
    ]);
    expect(splitByDay(lateNight, lateNight)).toEqual([]);
  });

  it('adds time per subject and day', () => {
    let days = addStudyTime({}, '數學', lateNight, lateNight + 5 * 60_000);
    days = addStudyTime(days, '數學', lateNight + 5 * 60_000, lateNight + 20 * 60_000);
    days = addStudyTime(days, '英文', lateNight + 20 * 60_000, lateNight + 21 * 60_000);
    expect(days).toEqual({ '2026-12-09': { 數學: 600 }, '2026-12-10': { 數學: 600, 英文: 60 } });
    expect(dayTotal(days['2026-12-10'])).toBe(660);
  });

  it('merges another device’s history by the larger figure', () => {
    expect(mergeDay({ 數學: 600, 英文: 60 }, { 數學: 300, 國文: 120, bad: 'x' })).toEqual({ 數學: 600, 英文: 60, 國文: 120 });
  });
});

const profile = (over: Partial<StudyProfile> = {}): StudyProfile => ({
  id: '1130524', nickname: '小明', grade: 2, classId: '212', status: 'idle', subject: '',
  statusSince: lateNight - 60_000, day: '2026-12-09', daySeconds: 1000, updatedAt: lateNight - 60_000, ...over,
});

describe('live totals', () => {
  it('adds the session in progress', () => {
    expect(liveSeconds(profile(), lateNight)).toBe(1000);
    expect(liveSeconds(profile({ status: 'studying' }), lateNight)).toBe(1060);
  });

  it('ignores a stale 讀書中 and yesterday’s total', () => {
    expect(liveSeconds(profile({ status: 'studying', updatedAt: lateNight - STALE_MS }), lateNight)).toBe(1000);
    expect(liveSeconds(profile({ day: '2026-12-08' }), lateNight)).toBe(0);
    // Studying across midnight counts only the part after it.
    const after = lateNight + 20 * 60_000;
    expect(liveSeconds(profile({ status: 'studying', statusSince: lateNight, updatedAt: after - 60_000 }), after)).toBe(600);
  });

  it('ranks by live time', () => {
    const order = ranked([profile({ id: 'a', nickname: 'A' }), profile({ id: 'b', nickname: 'B', status: 'studying' })], lateNight);
    expect(order.map((entry) => entry.profile.id)).toEqual(['b', 'a']);
  });

  it('never claims more than the rules allow', () => {
    const remote = { day: '2026-12-09', daySeconds: 1000, updatedAt: lateNight - 5 * 60_000 };
    expect(nextDaySeconds(remote, '2026-12-09', 120, lateNight)).toBe(1120);
    expect(nextDaySeconds(remote, '2026-12-09', 3600, lateNight)).toBe(1000 + 360);
    expect(nextDaySeconds(remote, '2026-12-10', 120, lateNight)).toBe(120);
  });
});

describe('text', () => {
  it('formats times', () => {
    expect(clock(3909)).toBe('1:05:09');
    expect(duration(7500)).toBe('2 小時 5 分');
    expect(duration(7200)).toBe('2 小時');
    expect(duration(59)).toBe('0 分');
    expect(dayLabel('2026-12-09')).toBe('12月9日 週三');
  });

  it('builds the school email from the 學號', () => {
    expect(studentEmail(' 1130524 ')).toBe('ck1130524@gl.ck.tp.edu.tw');
    expect(studentEmail('12345')).toBe('');
  });

  it('checks the sign-up form', () => {
    const form = { grade: 2 as const, classId: '212', seatNumber: '7', name: ' 王小明 ', nickname: '小明' };
    expect(profileProblem(form)).toBeNull();
    expect(profilePayload(form)).toEqual({ grade: 2, classId: '212', seatNumber: 7, name: '王小明', nickname: '小明' });
    expect(profileProblem({ ...form, classId: '112' })).toBe('112 班不是高二的班級。');
    expect(profileProblem({ ...form, seatNumber: '0' })).toMatch(/座號/);
    expect(profileProblem({ ...form, nickname: 'x'.repeat(17) })).toMatch(/暱稱/);
  });

  it('lists what the form still needs, in order', () => {
    const empty = { grade: 1 as const, classId: '', seatNumber: '', name: '', nickname: '' };
    expect(profileGaps(empty, '')).toEqual(['班級', '座號', '姓名', '學號', '暱稱']);
    expect(profileGaps(empty)).toEqual(['班級', '座號', '姓名', '暱稱']);
    const form = { grade: 2 as const, classId: '212', seatNumber: '7', name: '王小明', nickname: '小明' };
    expect(profileGaps(form, '1130524')).toEqual([]);
    expect(profileGaps({ ...form, classId: '112', seatNumber: '61' }, '113')).toEqual(['班級', '座號', '學號']);
    // Every form profileGaps passes, profileProblem passes too.
    expect(profileProblem(form)).toBeNull();
  });

  it('checks a new subject as it is typed', () => {
    const subjects = ['國文', '英文'];
    expect(subjectProblem('  ', subjects)).toBeNull();
    expect(subjectProblem('專題寫作', subjects)).toBeNull();
    expect(subjectProblem(' 英文 ', subjects)).toBe('已經有「英文」了。');
    expect(subjectProblem('x'.repeat(13), subjects)).toMatch(/最多 12 個字/);
    expect(subjectProblem('新科目', Array.from({ length: MAX_SUBJECTS }, (_, index) => `科目${index}`))).toMatch(/最多 20 個科目/);
  });
});
