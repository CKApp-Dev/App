// The term 行事曆. Admins upload the school's PDF on the admin website
// (CK-App-Admin, 行事曆 page), which publishes one term at a time to Firestore
// as schoolCalendars/{115-1}; a new term needs no app release.
import { isDateKey } from '@/lib/dates';

import type { CalendarEvent, EventCategory } from './types';

/** Where the admin website publishes each term, one document per term id. */
export const SCHOOL_CALENDARS_COLLECTION = 'schoolCalendars';

/**
 * The Data repo's term file, written by tools/convert_calendar_pdf.py. Read
 * only while no term is published on the admin website (or Firebase is not
 * configured); safe to remove once a term is live there.
 */
export const SCHOOL_CALENDAR_FALLBACK_FILE = 'calendar/115-1.json';

/** Events in this category came from the school and cannot be edited. */
export const SCHOOL_EVENT_CATEGORY: EventCategory = { name: '學校事務', color: '#00897B' };

interface RawSchoolEvent {
  title: string;
  startDate: string;
  endDate: string;
  department?: string;
  tentative?: boolean;
  approximate?: boolean;
}

export interface SchoolCalendarFile {
  term?: string;
  events: RawSchoolEvent[];
}

export function isSchoolCalendarFile(data: unknown): data is SchoolCalendarFile {
  return typeof data === 'object' && data !== null && !Array.isArray(data) &&
    Array.isArray((data as SchoolCalendarFile).events) &&
    ((data as SchoolCalendarFile).term === undefined || typeof (data as SchoolCalendarFile).term === 'string');
}

/**
 * The published term among schoolCalendars documents, as a term file; null
 * when none is. The website keeps one published, but if two overlap briefly
 * the later term wins. Entries are checked later by toSchoolEvents.
 */
export function pickPublishedCalendar(docs: readonly { id: string; data: unknown }[]): SchoolCalendarFile | null {
  const published = docs
    .filter((doc) => /^\d{3}-[12]$/.test(doc.id) && isSchoolCalendarFile(doc.data) &&
      (doc.data as { status?: unknown }).status === 'published')
    .sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  const latest = published[0]?.data as SchoolCalendarFile | undefined;
  // Only the plain fields: the document's timestamps cannot be cached as JSON.
  return latest ? { term: latest.term, events: latest.events } : null;
}

/** Converts the term file into calendar events, skipping malformed entries. */
export function toSchoolEvents(file: SchoolCalendarFile): CalendarEvent[] {
  return file.events.flatMap((event, index): CalendarEvent[] => {
    if (!event || typeof event !== 'object' || typeof event.title !== 'string' || !event.title.trim() ||
      !isDateKey(event.startDate) || !isDateKey(event.endDate) || event.endDate < event.startDate) {
      return [];
    }
    return [
      {
        id: `school-${index}`,
        title: event.title,
        startDate: event.startDate,
        endDate: event.endDate,
        category: SCHOOL_EVENT_CATEGORY,
        school: {
          department: typeof event.department === 'string' ? event.department : undefined,
          tentative: event.tentative === true,
          approximate: event.approximate === true,
        },
      },
    ];
  });
}

export function isSchoolEvent(event: CalendarEvent): boolean {
  return event.school !== undefined || event.category.name === SCHOOL_EVENT_CATEGORY.name;
}
