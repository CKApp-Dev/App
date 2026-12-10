// Who is signed in to 建中卷王 on this phone. The device's anonymous
// Firebase account (shared with push notifications) carries a `studentId`
// claim once the student verified their school email; this follows that
// claim and, while it is there, the student's own two documents.
import { onIdTokenChanged, type Auth, type User } from 'firebase/auth';
import { collection, doc, documentId, getDocs, onSnapshot, query, where, type DocumentData, type Unsubscribe } from 'firebase/firestore';
import { create } from 'zustand';

import { getDeviceAuth, getFirebaseClient } from '@/lib/firebase';
import { useStudyStore } from '@/store/study';

import { cleanStudentId, recentDays, type Student, type StudyProfile } from './model';

export type StudentSession =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; studentId: string; student: Student | null; profile: StudyProfile | null };

export const useStudentSession = create<StudentSession>(() => ({ status: 'loading' }));

function millis(value: unknown): number {
  return value && typeof (value as { toMillis?: unknown }).toMillis === 'function' ? (value as { toMillis: () => number }).toMillis() : 0;
}

export function parseProfile(id: string, data: DocumentData | undefined): StudyProfile | null {
  if (!data || typeof data.nickname !== 'string') return null;
  return {
    id,
    nickname: data.nickname,
    grade: typeof data.grade === 'number' ? data.grade : 0,
    classId: typeof data.classId === 'string' ? data.classId : '',
    status: data.status === 'studying' ? 'studying' : 'idle',
    subject: typeof data.subject === 'string' ? data.subject : '',
    statusSince: millis(data.statusSince),
    day: typeof data.day === 'string' ? data.day : '',
    daySeconds: typeof data.daySeconds === 'number' ? data.daySeconds : 0,
    updatedAt: millis(data.updatedAt),
  };
}

function parseStudent(data: DocumentData | undefined): Student | null {
  if (!data || typeof data.studentId !== 'string') return null;
  return {
    studentId: data.studentId,
    email: String(data.email ?? ''),
    name: String(data.name ?? ''),
    grade: data.grade === 1 || data.grade === 2 || data.grade === 3 ? data.grade : 1,
    classId: String(data.classId ?? ''),
    seatNumber: Number(data.seatNumber ?? 0),
    nickname: String(data.nickname ?? ''),
    groupIds: Array.isArray(data.groupIds) ? data.groupIds.filter((id): id is string => typeof id === 'string') : [],
  };
}

let started: Promise<void> | undefined;
let auth: Auth | undefined;
let listeners: Unsubscribe[] = [];
let watching = '';

function stopWatching() {
  for (const unsubscribe of listeners) unsubscribe();
  listeners = [];
  watching = '';
}

/** Brings the account's history of the last 60 days onto this phone. */
async function mergeHistory(studentId: string) {
  const firebase = getFirebaseClient();
  if (!firebase) return;
  const oldest = recentDays(Date.now(), 60).at(-1) ?? '';
  try {
    const snapshot = await getDocs(query(collection(firebase.db, 'studyProfiles', studentId, 'days'), where(documentId(), '>=', oldest)));
    const remote: Record<string, Record<string, number>> = {};
    for (const entry of snapshot.docs) {
      const subjects = entry.data().subjects;
      if (subjects && typeof subjects === 'object') {
        remote[entry.id] = Object.fromEntries(Object.entries(subjects).filter((pair): pair is [string, number] => typeof pair[1] === 'number'));
      }
    }
    useStudyStore.getState().mergeRemote(remote);
  } catch {
    // Offline: the next sign-in or launch tries again.
  }
}

function watch(user: User, studentId: string) {
  if (watching === studentId) return;
  stopWatching();
  watching = studentId;
  const firebase = getFirebaseClient();
  if (!firebase) return;
  useStudentSession.setState({ status: 'signedIn', studentId, student: null, profile: null });
  useStudyStore.getState().setSignedInAs(studentId);
  void mergeHistory(studentId);
  listeners.push(onSnapshot(doc(firebase.db, 'students', studentId), (snapshot) => {
    const uids = snapshot.data()?.uids;
    // Signed out from elsewhere (a fourth phone, or the account deleted): the
    // token still names the student until it is refreshed.
    if (!snapshot.exists() || (Array.isArray(uids) && !uids.includes(user.uid))) {
      void user.getIdToken(true).catch(() => {});
      return;
    }
    const current = useStudentSession.getState();
    if (current.status === 'signedIn' && current.studentId === studentId) {
      useStudentSession.setState({ ...current, student: parseStudent(snapshot.data()) });
    }
  }, () => { void user.getIdToken(true).catch(() => {}); }));
  listeners.push(onSnapshot(doc(firebase.db, 'studyProfiles', studentId), (snapshot) => {
    const current = useStudentSession.getState();
    if (current.status === 'signedIn' && current.studentId === studentId) {
      // Our own pending write's serverTimestamp() reads as the local estimate, not null.
      useStudentSession.setState({ ...current, profile: parseProfile(studentId, snapshot.data({ serverTimestamps: 'estimate' })) });
    }
  }, () => {}));
}

/**
 * Starts following the account; safe to call often. This signs the device in
 * anonymously, as push notifications do, so only call it once the student
 * opens 建中卷王 (or this phone has signed in before).
 */
export function startStudentSession(): Promise<void> {
  if (started) return started;
  started = (async () => {
    if (!getFirebaseClient()) {
      useStudentSession.setState({ status: 'unavailable' });
      return;
    }
    try {
      auth = await getDeviceAuth();
    } catch {
      started = undefined;
      useStudentSession.setState({ status: 'unavailable' });
      return;
    }
    onIdTokenChanged(auth, (user) => {
      if (!user) {
        stopWatching();
        useStudentSession.setState({ status: 'signedOut' });
        return;
      }
      user.getIdTokenResult().then((result) => {
        const studentId = cleanStudentId(typeof result.claims.studentId === 'string' ? result.claims.studentId : '');
        if (studentId) {
          watch(user, studentId);
        } else {
          stopWatching();
          useStudyStore.getState().setSignedInAs('');
          useStudentSession.setState({ status: 'signedOut' });
        }
      }, () => {
        if (useStudentSession.getState().status === 'loading') useStudentSession.setState({ status: 'unavailable' });
      });
    });
  })();
  return started;
}

/** Fetches a new token, whose claims say whether the device is (still) a student's. */
export async function refreshStudentClaim(): Promise<void> {
  await startStudentSession();
  await auth?.currentUser?.getIdToken(true);
}
