// Writes this phone's study status and totals to the account. One write runs
// at a time and waits for the server's acknowledgement before its time
// counts as synced: Firestore keeps a write queued while offline, so giving
// up on it early and sending the same time again would count it twice.
import { FirebaseError } from 'firebase/app';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';

import { getFirebaseClient } from '@/lib/firebase';
import { useStudyStore } from '@/store/study';

import { dayTotal, nextDaySeconds, taipeiDay } from './model';
import { refreshStudentClaim, useStudentSession } from './session';

let running: Promise<void> | null = null;
let again = false;

/** Saves now, or right after the write in progress. */
export function syncStudy(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
  })().finally(() => { running = null; });
  return running;
}

async function syncOnce() {
  const session = useStudentSession.getState();
  const firebase = getFirebaseClient();
  if (session.status !== 'signedIn' || !session.profile || !firebase) return;
  const remote = session.profile;
  const now = Date.now();
  useStudyStore.getState().checkpoint(now);
  const { session: running, unsynced, dirtyDays, days } = useStudyStore.getState();
  // Never behind the account's day (firestore.rules), even with a slow clock.
  const today = taipeiDay(now) < remote.day ? remote.day : taipeiDay(now);
  const base = remote.day === today ? remote.daySeconds : 0;

  async function write(daySeconds: number, withDays: readonly string[]) {
    const batch = writeBatch(firebase!.db);
    batch.update(doc(firebase!.db, 'studyProfiles', remote.id), {
      status: running ? 'studying' : 'idle',
      subject: running?.subject ?? '',
      statusSince: serverTimestamp(),
      day: today,
      daySeconds,
      updatedAt: serverTimestamp(),
    });
    for (const day of withDays) {
      const subjects = days[day] ?? {};
      batch.set(doc(firebase!.db, 'studyProfiles', remote.id, 'days', day), { subjects, total: dayTotal(subjects), updatedAt: serverTimestamp() });
    }
    await batch.commit();
  }

  const daySeconds = nextDaySeconds(remote, today, unsynced[today] ?? 0, now);
  try {
    await write(daySeconds, dirtyDays);
    useStudyStore.getState().markSynced(today, daySeconds - base, dirtyDays);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied') return;
    // Either the device was signed out, or the clock disagreed with the
    // server's limit on time gained. Check the first; for the second, save the
    // status alone and let this time go rather than fail on every write.
    await refreshStudentClaim().catch(() => {});
    if (useStudentSession.getState().status !== 'signedIn') return;
    try {
      await write(base, []);
      useStudyStore.getState().markSynced(today, unsynced[today] ?? 0, []);
    } catch {
      // Left for the next sync.
    }
  }
}
