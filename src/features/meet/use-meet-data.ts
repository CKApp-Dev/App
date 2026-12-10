// Live data for 約開會's screens: like 建中卷王's, each listener runs only
// while its screen is focused and the app is in the foreground.
import { collection, doc, documentId, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';

import type { StudyProfile } from '@/features/study/model';
import { parseProfile } from '@/features/study/session';
import { useLive, type Live } from '@/features/study/use-study-data';
import { getFirebaseClient } from '@/lib/firebase';

import { MAX_MEMBERS, parseMeeting, parseSlots, type Availability, type Meeting } from './model';

/** The student's meetings, soonest first. */
export function useMyMeetings(studentId: string | null): Live<Meeting[]> {
  return useLive(studentId, (set, fail) => {
    const firebase = getFirebaseClient();
    if (!firebase || !studentId) return null;
    return onSnapshot(query(collection(firebase.db, 'meetings'), where('memberIds', 'array-contains', studentId)), (snapshot) => {
      const meetings = snapshot.docs.flatMap((entry) => parseMeeting(entry.id, entry.data()) ?? []);
      const when = (meeting: Meeting) => meeting.decision?.date ?? meeting.dates[0];
      set(meetings.sort((a, b) => when(a).localeCompare(when(b)) || a.title.localeCompare(b.title, 'zh-Hant')));
    }, fail);
  });
}

export interface MeetingData {
  meeting: Meeting | null;
  /** Nickname, grade and class of each member, from 建中卷王's profiles. */
  members: StudyProfile[];
  availability: Availability[];
}

/** One meeting, its members and everyone's free hours. */
export function useMeeting(meetingId: string | null): Live<MeetingData> {
  return useLive(meetingId, (set, fail) => {
    const firebase = getFirebaseClient();
    if (!firebase || !meetingId) return null;
    const meetingRef = doc(firebase.db, 'meetings', meetingId);
    const latest: MeetingData = { meeting: null, members: [], availability: [] };
    let loaded = { meeting: false, availability: false };
    const publish = () => {
      if (loaded.meeting && (loaded.availability || !latest.meeting)) set({ ...latest });
    };

    let members: Unsubscribe | null = null;
    let memberKey = '';
    let availability: Unsubscribe | null = null;

    const unsubscribeMeeting = onSnapshot(meetingRef, (snapshot) => {
      latest.meeting = snapshot.exists() ? parseMeeting(snapshot.id, snapshot.data()) : null;
      loaded = { ...loaded, meeting: true };
      // The availability rules read the meeting, so listen only once we are seen as a member.
      if (latest.meeting && !availability) {
        availability = onSnapshot(collection(meetingRef, 'availability'), (entries) => {
          latest.availability = entries.docs.map((entry) => ({ studentId: entry.id, slots: parseSlots(entry.data()) }));
          loaded = { ...loaded, availability: true };
          publish();
        }, fail);
      }
      const ids = latest.meeting?.memberIds.slice(0, MAX_MEMBERS) ?? [];
      const key = ids.join(',');
      if (key !== memberKey) {
        memberKey = key;
        members?.();
        members = null;
        latest.members = latest.members.filter((member) => ids.includes(member.id));
        if (ids.length > 0) {
          members = onSnapshot(query(collection(firebase.db, 'studyProfiles'), where(documentId(), 'in', ids)), (profiles) => {
            latest.members = profiles.docs.flatMap((entry) => parseProfile(entry.id, entry.data({ serverTimestamps: 'estimate' })) ?? []);
            publish();
          }, () => {});
        }
      }
      publish();
    }, fail);

    return () => {
      unsubscribeMeeting();
      members?.();
      availability?.();
    };
  });
}
