// 約開會: find a time (and a place) for a group of 建中 students to meet.
// A meeting asks about 1–7 candidate days and a span of hours; each member
// marks the hours they are free, and any member chooses the time. The server
// (CK-App-Admin firebase/students) checks the meeting's fields; this module
// mirrors those checks so most mistakes never leave the phone, reads what
// Firestore returns defensively, and works out the best times.
import type { DocumentData } from 'firebase/firestore';

import { cleanText } from '@/features/study/model';
import { pad2 } from '@/lib/dates';

export const MAX_MEETING_DATES = 7;
export const MAX_MEETINGS = 10;
export const MAX_MEMBERS = 30;
export const MAX_TITLE = 30;
export const MAX_PLACE = 60;
export const MAX_NOTE = 200;
/** Hours in a day's availability string: one character per hour from 00:00. */
export const HOURS = 24;
export const DEFAULT_START_HOUR = 8;
export const DEFAULT_END_HOUR = 22;

const DAY_MS = 24 * 60 * 60 * 1000;
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_SLOTS = /^[01]{24}$/;

/** The time chosen for the meeting: `start` to `end` o'clock on `date`. */
export interface Decision {
  date: string;
  start: number;
  end: number;
}

export interface Meeting {
  id: string;
  title: string;
  place: string;
  note: string;
  /** Candidate days, "YYYY-MM-DD", sorted. */
  dates: string[];
  /** The grid's first hour (0–23) and the hour it ends at (1–24). */
  startHour: number;
  endHour: number;
  decision: Decision | null;
  ownerId: string;
  memberIds: string[];
  inviteCode: string;
}

/** A member's free hours: per day, 24 characters, '1' free. */
export type Slots = Record<string, string>;

export interface Availability {
  studentId: string;
  slots: Slots;
}

// Reading ----------------------------------------------------------------------

function isHour(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function parseDecision(value: unknown, meeting: Pick<Meeting, 'dates' | 'startHour' | 'endHour'>): Decision | null {
  if (!value || typeof value !== 'object') return null;
  const { date, start, end } = value as Record<string, unknown>;
  if (typeof date !== 'string' || !meeting.dates.includes(date)) return null;
  if (!isHour(start, meeting.startHour, meeting.endHour) || !isHour(end, meeting.startHour, meeting.endHour) || start >= end) return null;
  return { date, start, end };
}

export function parseMeeting(id: string, data: DocumentData | undefined): Meeting | null {
  if (!data || typeof data.title !== 'string' || !Array.isArray(data.memberIds) || !Array.isArray(data.dates)) return null;
  const dates = [...new Set(data.dates.filter((day: unknown): day is string => typeof day === 'string' && DAY_KEY.test(day)))].sort();
  const startHour = isHour(data.startHour, 0, 23) ? data.startHour : DEFAULT_START_HOUR;
  const endHour = isHour(data.endHour, startHour + 1, 24) ? data.endHour : Math.max(startHour + 1, DEFAULT_END_HOUR);
  if (dates.length === 0) return null;
  const meeting = {
    id,
    title: data.title,
    place: typeof data.place === 'string' ? data.place : '',
    note: typeof data.note === 'string' ? data.note : '',
    dates,
    startHour,
    endHour,
    ownerId: String(data.ownerId ?? ''),
    memberIds: data.memberIds.filter((member: unknown): member is string => typeof member === 'string'),
    inviteCode: String(data.inviteCode ?? ''),
  };
  return { ...meeting, decision: parseDecision(data.decision, meeting) };
}

/** The well-formed days of an availability document; anything else is left out. */
export function parseSlots(data: DocumentData | undefined): Slots {
  const raw = data?.slots;
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      (entry): entry is [string, string] => DAY_KEY.test(entry[0]) && typeof entry[1] === 'string' && DAY_SLOTS.test(entry[1]),
    ),
  );
}

// Availability -----------------------------------------------------------------

export function isFree(slots: Slots | undefined, date: string, hour: number): boolean {
  return slots?.[date]?.[hour] === '1';
}

/**
 * `slots` with `hour` on `date` set to `free`, keeping only `dates` (the
 * rules allow seven days, and days the meeting dropped are of no use).
 */
export function setHours(slots: Slots, dates: readonly string[], date: string, hours: readonly number[], free: boolean): Slots {
  const next: Slots = {};
  for (const day of dates) {
    const current = slots[day] ?? '0'.repeat(HOURS);
    if (day !== date) {
      if (slots[day]) next[day] = current;
      continue;
    }
    const chars = current.split('');
    for (const hour of hours) if (hour >= 0 && hour < HOURS) chars[hour] = free ? '1' : '0';
    next[day] = chars.join('');
  }
  return next;
}

/** Flips one hour. */
export function toggleHour(slots: Slots, dates: readonly string[], date: string, hour: number): Slots {
  return setHours(slots, dates, date, [hour], !isFree(slots, date, hour));
}

/** Hours `startHour`..`endHour - 1`. */
export function gridHours(meeting: Pick<Meeting, 'startHour' | 'endHour'>): number[] {
  return Array.from({ length: meeting.endHour - meeting.startHour }, (_, index) => meeting.startHour + index);
}

/** Whether the member marked any hour the meeting still asks about. */
export function hasAnswered(meeting: Meeting, slots: Slots | undefined): boolean {
  return meeting.dates.some((date) => gridHours(meeting).some((hour) => isFree(slots, date, hour)));
}

/** Who (of the members) is free at `hour` on `date`. */
export function freeAt(meeting: Meeting, availability: readonly Availability[], date: string, hour: number): string[] {
  return availability
    .filter(({ studentId, slots }) => meeting.memberIds.includes(studentId) && isFree(slots, date, hour))
    .map(({ studentId }) => studentId);
}

export interface TimeRange extends Decision {
  /** Members free for the whole range. */
  free: string[];
}

/**
 * The best times to meet, most people first, then the longest, then the
 * earliest: each a run of consecutive hours on one day where the same members
 * are free. Times nobody is free are left out.
 */
export function bestTimes(meeting: Meeting, availability: readonly Availability[], count = 5): TimeRange[] {
  const ranges: TimeRange[] = [];
  for (const date of meeting.dates) {
    let current: TimeRange | null = null;
    for (const hour of gridHours(meeting)) {
      const free = freeAt(meeting, availability, date, hour);
      const same = current && current.free.length === free.length && current.free.every((id) => free.includes(id));
      if (current && same) {
        current.end = hour + 1;
        continue;
      }
      if (current) ranges.push(current);
      current = free.length > 0 ? { date, start: hour, end: hour + 1, free } : null;
    }
    if (current) ranges.push(current);
  }
  return ranges
    .sort((a, b) => b.free.length - a.free.length || (b.end - b.start) - (a.end - a.start) || a.date.localeCompare(b.date) || a.start - b.start)
    .slice(0, count);
}

// Creating and editing ---------------------------------------------------------

/** Taiwan's calendar day of `ms`. */
export function taipeiDay(ms: number): string {
  return new Date(ms + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}

/** `count` consecutive days from `start` ("YYYY-MM-DD"). */
export function consecutiveDays(start: string, count: number): string[] {
  const [year, month, day] = start.split('-').map(Number);
  const first = Date.UTC(year, month - 1, day);
  return Array.from({ length: count }, (_, index) => new Date(first + index * DAY_MS).toISOString().slice(0, 10));
}

export interface PlanForm {
  title: string;
  place: string;
  note: string;
  /** The first candidate day. */
  start: string;
  /** How many days from `start`, 1–7. */
  days: number;
  startHour: number;
  endHour: number;
}

export function defaultPlan(now: number): PlanForm {
  return {
    title: '',
    place: '',
    note: '',
    start: taipeiDay(now + DAY_MS),
    days: 5,
    startHour: DEFAULT_START_HOUR,
    endHour: DEFAULT_END_HOUR,
  };
}

/** A meeting's plan, for editing it. Non-consecutive days become the run from the first. */
export function planOf(meeting: Meeting): PlanForm {
  const first = meeting.dates[0];
  const last = meeting.dates[meeting.dates.length - 1];
  const span = Math.round((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / DAY_MS) + 1;
  return {
    title: meeting.title,
    place: meeting.place,
    note: meeting.note,
    start: first,
    days: Math.min(MAX_MEETING_DATES, Math.max(1, span)),
    startHour: meeting.startHour,
    endHour: meeting.endHour,
  };
}

/** What is wrong with the form, in the words shown under it; null when it can be saved. */
export function planProblem(form: PlanForm): string | null {
  if (!cleanText(form.title, MAX_TITLE)) return `請輸入名稱（最多 ${MAX_TITLE} 個字）。`;
  if ([...form.place.trim()].length > MAX_PLACE) return `地點最多 ${MAX_PLACE} 個字。`;
  if ([...form.note.trim()].length > MAX_NOTE) return `備註最多 ${MAX_NOTE} 個字。`;
  if (form.startHour >= form.endHour) return '結束時間要晚於開始時間。';
  return null;
}

/** The fields meetingCreate / meetingUpdate take. */
export function planPayload(form: PlanForm) {
  return {
    title: cleanText(form.title, MAX_TITLE),
    place: form.place.replace(/\s+/g, ' ').trim(),
    note: form.note.trim(),
    dates: consecutiveDays(form.start, form.days),
    startHour: form.startHour,
    endHour: form.endHour,
  };
}

// Labels -----------------------------------------------------------------------

function parts(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return { month, date, weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] };
}

/** 12/11（五） */
export function shortDay(day: string): string {
  const { month, date, weekday } = parts(day);
  return `${month}/${date}（${weekday}）`;
}

/** The grid's column header: 五 over 11. */
export function dayColumn(day: string) {
  const { month, date, weekday } = parts(day);
  return { label: weekday, detail: String(date), accessibilityLabel: `${month}月${date}日 星期${weekday}` };
}

/** 14:00; 24 is midnight at the end of the day. */
export function hourLabel(hour: number): string {
  return `${pad2(hour)}:00`;
}

/** 12/11（五）14:00–16:00 */
export function rangeLabel(range: Decision): string {
  return `${shortDay(range.date)} ${hourLabel(range.start)}–${hourLabel(range.end)}`;
}

/** 12/11（五）– 12/15（二）· 08:00–22:00 */
export function planSummary(meeting: Pick<Meeting, 'dates' | 'startHour' | 'endHour'>): string {
  const first = meeting.dates[0];
  const last = meeting.dates[meeting.dates.length - 1];
  const days = first === last ? shortDay(first) : `${shortDay(first)}–${shortDay(last)}`;
  return `${days} · ${hourLabel(meeting.startHour)}–${hourLabel(meeting.endHour)}`;
}

/** Whether every candidate day is over (Taiwan time). */
export function isPast(meeting: Pick<Meeting, 'dates' | 'decision'>, now: number): boolean {
  const last = meeting.decision?.date ?? meeting.dates[meeting.dates.length - 1];
  return last < taipeiDay(now);
}

// Colours ----------------------------------------------------------------------

type Step = { color: string; ink: string };

/**
 * Four greens, from "a few are free" to "everyone is", each with an ink of at
 * least 4.5:1 (model.test.ts checks it), for light and dark, and a set that
 * is further apart for Increase Contrast.
 */
export const HEAT_STEPS: Record<'light' | 'dark', { normal: readonly Step[]; increased: readonly Step[] }> = {
  light: {
    normal: [
      { color: '#C2EBCD', ink: '#0B3D1C' },
      { color: '#7FCF97', ink: '#06210F' },
      { color: '#3E9E5E', ink: '#00170A' },
      { color: '#1A6B33', ink: '#FFFFFF' },
    ],
    increased: [
      { color: '#A6DDB5', ink: '#00230D' },
      { color: '#4FB873', ink: '#00170A' },
      { color: '#1B7A3A', ink: '#FFFFFF' },
      { color: '#0A4D20', ink: '#FFFFFF' },
    ],
  },
  dark: {
    normal: [
      { color: '#1F4A31', ink: '#E8F8ED' },
      { color: '#2B6E46', ink: '#FFFFFF' },
      { color: '#3E9E63', ink: '#000000' },
      { color: '#6DDC93', ink: '#06210F' },
    ],
    increased: [
      { color: '#2A6143', ink: '#FFFFFF' },
      { color: '#3A9A62', ink: '#000000' },
      { color: '#6FD896', ink: '#00170A' },
      { color: '#D2FADF', ink: '#00170A' },
    ],
  },
};

/**
 * A cell's fill for `count` of `total` free: four steps of green (the last
 * only when everyone is free); undefined (the plain cell) for nobody.
 */
export function heatColor(count: number, total: number, scheme: 'light' | 'dark', increasedContrast = false): Step | undefined {
  if (count <= 0 || total <= 0) return undefined;
  const steps = HEAT_STEPS[scheme][increasedContrast ? 'increased' : 'normal'];
  if (count >= total) return steps[3];
  return steps[Math.min(2, Math.floor((count / total) * 3))];
}

// Pages ------------------------------------------------------------------------

/** Days a grid shows at once: more and a phone's cells drop under 44 pt. */
export const DAYS_PER_PAGE = 5;

/** The candidate days in pages of DAYS_PER_PAGE. */
export function dayPages(dates: readonly string[]): string[][] {
  const pages: string[][] = [];
  for (let index = 0; index < dates.length; index += DAYS_PER_PAGE) pages.push(dates.slice(index, index + DAYS_PER_PAGE));
  return pages;
}

/** 12/11–12/15, or 12/16 for a page of one day. */
export function pageLabel(page: readonly string[]): string {
  const short = (day: string) => {
    const [, month, date] = day.split('-').map(Number);
    return `${month}/${date}`;
  };
  return page.length === 1 ? short(page[0]) : `${short(page[0])}–${short(page[page.length - 1])}`;
}

/** Whether `range` is the meeting's chosen time. */
export function isDecision(meeting: Pick<Meeting, 'decision'>, range: Decision): boolean {
  const decision = meeting.decision;
  return !!decision && decision.date === range.date && decision.start === range.start && decision.end === range.end;
}

/** Whether `hour` on `date` falls in the chosen time. */
export function inDecision(meeting: Pick<Meeting, 'decision'>, date: string, hour: number): boolean {
  const decision = meeting.decision;
  return !!decision && decision.date === date && hour >= decision.start && hour < decision.end;
}
