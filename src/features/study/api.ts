// 建中卷王's callable functions (CK-App-Admin firebase/students). Each call
// runs as this device's anonymous account; the server says, in Chinese, why
// it refused, and that text is shown as is.
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';

import { getDeviceAuth, getStudyFunctions } from '@/lib/firebase';

import type { profilePayload } from './model';

type ProfilePayload = ReturnType<typeof profilePayload>;

/** What the student is verifying for, which picks the email with the code. */
export type VerifyPurpose = 'study' | 'notes';

const OFFLINE = '無法連線，請確認網路後再試一次。';

// Codes whose message the server wrote for students; anything else (internal
// errors, timeouts) gets the generic line instead of English internals.
const SERVER_WORDED = new Set([
  'functions/invalid-argument', 'functions/resource-exhausted', 'functions/failed-precondition', 'functions/deadline-exceeded',
  'functions/permission-denied', 'functions/not-found', 'functions/unavailable', 'functions/unauthenticated',
]);

export function errorMessage(error: unknown): string {
  if (error instanceof FirebaseError && SERVER_WORDED.has(error.code) && /[一-鿿]/.test(error.message)) return error.message;
  return OFFLINE;
}

/** Whether the server no longer counts this device as a signed-in student. */
export function isSignedOutError(error: unknown): boolean {
  return error instanceof FirebaseError && error.code === 'functions/permission-denied';
}

/** Calls one of firebase/students' callables (建中卷王's and 約開會's) as this device. */
export async function call<T>(name: string, data: object = {}): Promise<T> {
  const functions = getStudyFunctions();
  if (!functions) throw new Error('這個版本的 App 沒有連上建中卷王伺服器。');
  try {
    await getDeviceAuth();
  } catch {
    throw new Error(OFFLINE);
  }
  const result = await httpsCallable<object, T>(functions, name, { timeout: 30_000 })(data);
  return result.data;
}

export const studyApi = {
  requestCode: (studentId: string, profile: ProfilePayload, purpose: VerifyPurpose) =>
    call<{ email: string; expiresInSeconds: number }>('studentRequestCode', { studentId, ...profile, purpose }),
  verifyCode: (studentId: string, code: string) => call<{ studentId: string }>('studentVerifyCode', { studentId, code }),
  updateProfile: (profile: ProfilePayload) => call<{ ok: true }>('studentUpdateProfile', profile),
  signOut: () => call<{ ok: true }>('studentSignOut'),
  deleteAccount: () => call<{ ok: true }>('studentDeleteAccount'),
  createGroup: (name: string) => call<{ groupId: string; inviteCode: string }>('studyCreateGroup', { name }),
  joinGroup: (inviteCode: string) => call<{ groupId: string }>('studyJoinGroup', { inviteCode }),
  leaveGroup: (groupId: string) => call<{ ok: true }>('studyLeaveGroup', { groupId }),
};
