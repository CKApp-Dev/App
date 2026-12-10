import { useQuery } from '@tanstack/react-query';

import { fetchPublishedTerms, type PublishedDoc } from '@/lib/published-terms';
import { FRESH_FOR_MS, fetchDataFile, readCachedData } from '@/lib/remote-data';
import { readJson, writeJson } from '@/lib/storage';

import {
  CLASS_SCHEDULES_COLLECTION,
  buildTimetables,
  isGradeFile,
  pickPublishedSchedule,
  type GradeFile,
  type Timetables,
} from './timetable';

/** The Data repo's files, read while the admin website has no term published. */
const GRADE_FILES = [
  'schedules/gaoyi_schedules.json',
  'schedules/gaoer_schedules.json',
  'schedules/gaosan_schedules.json',
] as const;

/** The grade files last shown, from either source, so a launch without network still has them. */
const CACHE_KEY = 'classScheduleCache';

function cachedGrades(): GradeFile[] {
  const cached = readJson<unknown>(CACHE_KEY);
  if (Array.isArray(cached) && cached.length > 0 && cached.every(isGradeFile)) return cached;
  // Installs from before the admin website cached each Data repo file on its own.
  return GRADE_FILES.map((path) => readCachedData(path, isGradeFile)).filter(
    (grade): grade is GradeFile => grade !== null,
  );
}

/** Each grade file falls back to its own cached copy if its fetch fails. */
async function loadDataFiles(signal?: AbortSignal): Promise<GradeFile[]> {
  const results = await Promise.allSettled(
    GRADE_FILES.map((path) => fetchDataFile(path, isGradeFile, signal)),
  );
  return results
    .map((result, index) =>
      result.status === 'fulfilled' ? result.value : readCachedData(GRADE_FILES[index], isGradeFile),
    )
    .filter((grade): grade is GradeFile => grade !== null);
}

/** The term published on the admin website, else the Data repo's files. */
async function loadGrades(signal?: AbortSignal): Promise<GradeFile[]> {
  let docs: PublishedDoc[] | null;
  try {
    docs = await fetchPublishedTerms(CLASS_SCHEDULES_COLLECTION);
  } catch {
    // Offline: keep what was last shown, rather than letting an older Data
    // repo file replace a published term. A first launch has only the files.
    const cached = cachedGrades();
    if (cached.length > 0) return cached;
    return loadDataFiles(signal);
  }
  const published = docs && pickPublishedSchedule(docs);
  return published ? [published] : loadDataFiles(signal);
}

async function loadTimetables(signal?: AbortSignal): Promise<Timetables> {
  const grades = await loadGrades(signal);
  const timetables = buildTimetables(grades);
  if (!timetables) {
    throw new Error('Class timetables are unavailable.');
  }
  writeJson(CACHE_KEY, grades);
  return timetables;
}

export function useTimetables() {
  return useQuery({
    queryKey: ['data', 'timetables'],
    queryFn: ({ signal }) => loadTimetables(signal),
    // Starts from the cached copy, treated as stale so it is refreshed on first use.
    initialData: () => buildTimetables(cachedGrades()) ?? undefined,
    initialDataUpdatedAt: 0,
    staleTime: FRESH_FOR_MS,
  });
}
