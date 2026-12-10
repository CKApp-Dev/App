import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { fetchPublishedTerms } from '@/lib/published-terms';
import { FRESH_FOR_MS, fetchDataFile, readCachedData } from '@/lib/remote-data';
import { readJson, writeJson } from '@/lib/storage';

import {
  SCHOOL_CALENDAR_FALLBACK_FILE,
  SCHOOL_CALENDARS_COLLECTION,
  isSchoolCalendarFile,
  pickPublishedCalendar,
  toSchoolEvents,
  type SchoolCalendarFile,
} from './school-calendar';
import type { CalendarEvent } from './types';

const EMPTY: CalendarEvent[] = [];

/** The term last shown, from either source, so a launch without network still has it. */
const CACHE_KEY = 'schoolCalendarCache';

/** The term published on the admin website; null when there is none to read. */
async function fetchPublishedCalendar(): Promise<SchoolCalendarFile | null> {
  const docs = await fetchPublishedTerms(SCHOOL_CALENDARS_COLLECTION);
  return docs && pickPublishedCalendar(docs);
}

/**
 * The published term, or the Data repo's file while none is published. A
 * failed request throws, so the cached term stays on screen instead of an
 * older file replacing it.
 */
export async function fetchSchoolCalendar(signal?: AbortSignal): Promise<SchoolCalendarFile> {
  const file = (await fetchPublishedCalendar()) ?? (await fetchDataFile(SCHOOL_CALENDAR_FALLBACK_FILE, isSchoolCalendarFile, signal));
  writeJson(CACHE_KEY, file);
  return file;
}

function readCachedCalendar(): SchoolCalendarFile | undefined {
  const cached = readJson<unknown>(CACHE_KEY);
  if (cached !== null && isSchoolCalendarFile(cached)) return cached;
  // Installs from before the admin website cached only the Data repo file.
  return readCachedData(SCHOOL_CALENDAR_FALLBACK_FILE, isSchoolCalendarFile) ?? undefined;
}

/** The term 行事曆 as read-only calendar events (empty while unavailable). */
export function useSchoolEvents() {
  const { data, isPending, isRefetching, error, refetch } = useQuery({
    queryKey: ['schoolCalendar'],
    queryFn: ({ signal }) => fetchSchoolCalendar(signal),
    // Starts from the cached copy, treated as stale so it is refreshed on first use.
    initialData: readCachedCalendar,
    initialDataUpdatedAt: 0,
    staleTime: FRESH_FOR_MS,
  });
  // The same array until the term changes, so screens (and the widget timeline) can depend on it.
  const events = useMemo(() => (data ? toSchoolEvents(data) : EMPTY), [data]);
  return {
    events,
    term: data?.term ?? '',
    isPending,
    isRefetching,
    error,
    refetch,
  };
}
