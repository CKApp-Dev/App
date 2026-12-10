// 約開會's callable functions (CK-App-Admin firebase/students) and the one
// thing the app writes itself: the student's own free hours, which
// firestore.rules lets a member write directly so each tap shows at once
// (Firestore applies it locally before the server answers).
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

import { call } from '@/features/study/api';
import { getFirebaseClient } from '@/lib/firebase';

import type { Decision, planPayload, Slots } from './model';

type Plan = ReturnType<typeof planPayload>;

export const meetApi = {
  create: (plan: Plan) => call<{ meetingId: string; inviteCode: string }>('meetingCreate', plan),
  join: (inviteCode: string) => call<{ meetingId: string }>('meetingJoin', { inviteCode }),
  update: (meetingId: string, changes: Partial<Plan> & { decision?: Decision | null }) =>
    call<{ ok: true }>('meetingUpdate', { meetingId, ...changes }),
  leave: (meetingId: string) => call<{ ok: true }>('meetingLeave', { meetingId }),
};

/** Saves the student's free hours for the meeting. */
export async function saveSlots(meetingId: string, studentId: string, slots: Slots): Promise<void> {
  const firebase = getFirebaseClient();
  if (!firebase) throw new Error('這個版本的 App 沒有連上伺服器。');
  await setDoc(doc(firebase.db, 'meetings', meetingId, 'availability', studentId), { slots, updatedAt: serverTimestamp() });
}
