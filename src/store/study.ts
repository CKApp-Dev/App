import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { addStudyTime, DEFAULT_SUBJECTS, recentDays, subjectProblem, taipeiDay, type DayTotals } from '@/features/study/model';
import { persistStorage } from '@/lib/storage';

/** History kept on the phone; the account keeps it too (studyProfiles/{id}/days). */
const KEEP_DAYS = 120;

export interface StudySession {
  subject: string;
  /** When the session began (for its own length). */
  startedAt: number;
  /** Time up to here is already in `days` and `unsynced`. */
  checkpointAt: number;
}

interface StudyState {
  subjects: string[];
  /** Seconds per subject per Taipei day, on this phone. */
  days: DayTotals;
  session: StudySession | null;
  /** Seconds per day studied here and not yet added to the public total. */
  unsynced: Record<string, number>;
  /** Days whose totals changed since they were last saved to the account. */
  dirtyDays: string[];
  /** 專注模式: leaving the app stops the timer, as in a study room. */
  pauseInBackground: boolean;
  /**
   * The 學號 this phone was last signed in as, or ''. Only a hint, so the app
   * starts the student session at launch only for those who use 建中卷王; the
   * account's claim decides.
   */
  signedInAs: string;
  addSubject: (name: string) => boolean;
  removeSubject: (name: string) => void;
  moveSubject: (name: string, offset: -1 | 1) => void;
  start: (subject: string, now: number) => void;
  /** Moves the session's time up to `now` into the totals. */
  checkpoint: (now: number) => void;
  /** Ends the session at `at` (the time studied up to there counts). */
  stop: (at: number) => void;
  /** A successful public write took `seconds` of `day`'s unsynced time. */
  markSynced: (day: string, seconds: number, days: readonly string[]) => void;
  /** Another device's (or a previous install's) history from the account. */
  mergeRemote: (remote: DayTotals) => void;
  setPauseInBackground: (value: boolean) => void;
  setSignedInAs: (studentId: string) => void;
  reset: () => void;
}

const initialState = () => ({
  subjects: [...DEFAULT_SUBJECTS] as string[],
  days: {} as DayTotals,
  session: null as StudySession | null,
  unsynced: {} as Record<string, number>,
  dirtyDays: [] as string[],
  pauseInBackground: true,
  signedInAs: '',
});

function withTime(state: StudyState, to: number) {
  const session = state.session;
  if (!session || to <= session.checkpointAt) return {};
  const days = addStudyTime(state.days, session.subject, session.checkpointAt, to);
  const unsynced = { ...state.unsynced };
  const dirty = new Set(state.dirtyDays);
  for (const [day, subjects] of Object.entries(days)) {
    const before = state.days[day]?.[session.subject] ?? 0;
    const gained = (subjects[session.subject] ?? 0) - before;
    if (gained > 0) {
      unsynced[day] = (unsynced[day] ?? 0) + gained;
      dirty.add(day);
    }
  }
  // Old days fall off the phone; they stay in the account.
  const keep = new Set(recentDays(to, KEEP_DAYS));
  for (const day of Object.keys(days)) if (!keep.has(day)) delete days[day];
  for (const day of Object.keys(unsynced)) if (!keep.has(day)) delete unsynced[day];
  return { days, unsynced, dirtyDays: [...dirty].filter((day) => keep.has(day)), session: { ...session, checkpointAt: to } };
}

export const useStudyStore = create<StudyState>()(
  persist(
    (set, get) => ({
      ...initialState(),
      addSubject: (name) => {
        const subject = name.trim();
        const { subjects } = get();
        if (!subject || subjectProblem(subject, subjects)) return false;
        set({ subjects: [...subjects, subject] });
        return true;
      },
      removeSubject: (name) => set((state) => ({ subjects: state.subjects.filter((subject) => subject !== name) })),
      moveSubject: (name, offset) => set((state) => {
        const index = state.subjects.indexOf(name);
        const target = index + offset;
        if (index < 0 || target < 0 || target >= state.subjects.length) return {};
        const subjects = [...state.subjects];
        [subjects[index], subjects[target]] = [subjects[target], subjects[index]];
        return { subjects };
      }),
      // Switching subjects first counts the running one up to now.
      start: (subject, now) => set((state) => ({ ...withTime(state, now), session: { subject, startedAt: now, checkpointAt: now } })),
      checkpoint: (now) => set((state) => withTime(state, now)),
      stop: (at) => set((state) => ({ ...withTime(state, at), session: null })),
      markSynced: (day, seconds, days) => set((state) => {
        const unsynced = { ...state.unsynced };
        // Earlier days can no longer reach the public total, which counts today only.
        for (const key of Object.keys(unsynced)) if (key < day) delete unsynced[key];
        const left = (unsynced[day] ?? 0) - seconds;
        if (left > 0) unsynced[day] = left;
        else delete unsynced[day];
        return { unsynced, dirtyDays: state.dirtyDays.filter((key) => !days.includes(key)) };
      }),
      mergeRemote: (remote) => set((state) => {
        const days = { ...state.days };
        const keep = new Set(recentDays(Date.now(), KEEP_DAYS));
        for (const [day, subjects] of Object.entries(remote)) {
          if (!keep.has(day)) continue;
          const merged = { ...days[day] };
          for (const [subject, seconds] of Object.entries(subjects)) merged[subject] = Math.max(merged[subject] ?? 0, seconds);
          days[day] = merged;
        }
        return { days };
      }),
      setPauseInBackground: (pauseInBackground) => set({ pauseInBackground }),
      setSignedInAs: (signedInAs) => set({ signedInAs }),
      reset: () => set(initialState()),
    }),
    {
      name: 'ck.study',
      storage: persistStorage,
      version: 1,
      partialize: ({ subjects, days, session, unsynced, dirtyDays, pauseInBackground, signedInAs }) =>
        ({ subjects, days, session, unsynced, dirtyDays, pauseInBackground, signedInAs }),
    },
  ),
);

/** Today's seconds per subject, counting the running session up to `now`. */
export function todayTotals(state: Pick<StudyState, 'days' | 'session'>, now: number): Record<string, number> {
  const today = taipeiDay(now);
  const { session } = state;
  if (!session || now <= session.checkpointAt) return state.days[today] ?? {};
  return addStudyTime({ [today]: { ...state.days[today] } }, session.subject, session.checkpointAt, now)[today] ?? {};
}
