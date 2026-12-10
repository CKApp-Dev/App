// Live data for 建中卷王's screens. Every listener runs only while its
// screen is focused and the app is in the foreground, like 公告's.
import { useIsFocused } from 'expo-router';
import {
  collection, doc, documentId, limit, onSnapshot, orderBy, query, where, type DocumentData, type Unsubscribe,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getFirebaseClient } from '@/lib/firebase';

import { taipeiDay, type StudyGroup, type StudyProfile } from './model';
import { parseProfile } from './session';

/**
 * The time, once a second while `live` (someone's timer is on screen), else
 * every 30 seconds so a closed app's 讀書中 still turns stale. Only while focused.
 */
export function useTicker(live: boolean): number {
  const focused = useIsFocused();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!focused) return;
    const tick = () => setNow(Date.now());
    const frame = requestAnimationFrame(tick);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') tick();
    }, live ? 1000 : 30_000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, [focused, live]);
  return now;
}

export interface Live<T> {
  data: T | null;
  error: boolean;
}

/** Runs `subscribe` while focused and in the foreground; it reports through the setters. */
export function useLive<T>(key: string | null, subscribe: (set: (data: T) => void, fail: () => void) => Unsubscribe | null): Live<T> {
  const focused = useIsFocused();
  const [state, setState] = useState<Live<T> & { key: string | null }>({ data: null, error: false, key });
  useEffect(() => {
    if (!focused || !key) return;
    let unsubscribe: Unsubscribe | null = null;
    const connect = () => {
      unsubscribe?.();
      unsubscribe = subscribe(
        (data) => setState({ data, error: false, key }),
        () => setState((previous) => ({ ...previous, error: true, key })),
      );
    };
    if (AppState.currentState === 'active') connect();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') connect();
      else if (next === 'background') { unsubscribe?.(); unsubscribe = null; }
    });
    return () => {
      unsubscribe?.();
      subscription.remove();
    };
    // `subscribe` is rebuilt every render; `key` names everything it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, key]);
  // Data for another key (a different group) is not this one's.
  return state.key === key ? state : { data: null, error: false };
}

function parseGroup(id: string, data: DocumentData | undefined): StudyGroup | null {
  if (!data || typeof data.name !== 'string' || !Array.isArray(data.memberIds)) return null;
  return {
    id,
    name: data.name,
    ownerId: String(data.ownerId ?? ''),
    memberIds: data.memberIds.filter((member: unknown): member is string => typeof member === 'string'),
    inviteCode: String(data.inviteCode ?? ''),
  };
}

/** The student's groups, by name. */
export function useMyGroups(studentId: string | null): Live<StudyGroup[]> {
  return useLive(studentId, (set, fail) => {
    const firebase = getFirebaseClient();
    if (!firebase || !studentId) return null;
    return onSnapshot(query(collection(firebase.db, 'studyGroups'), where('memberIds', 'array-contains', studentId)), (snapshot) => {
      const groups = snapshot.docs.flatMap((entry) => parseGroup(entry.id, entry.data()) ?? []);
      set(groups.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')));
    }, fail);
  });
}

/** One group and its members' study status. */
export function useGroup(groupId: string | null): Live<{ group: StudyGroup | null; members: StudyProfile[] }> {
  return useLive(groupId, (set, fail) => {
    const firebase = getFirebaseClient();
    if (!firebase || !groupId) return null;
    let members: Unsubscribe | null = null;
    let memberKey = '';
    let latestGroup: StudyGroup | null = null;
    let latestMembers: StudyProfile[] = [];
    const unsubscribeGroup = onSnapshot(doc(firebase.db, 'studyGroups', groupId), (snapshot) => {
      latestGroup = snapshot.exists() ? parseGroup(snapshot.id, snapshot.data()) : null;
      const ids = latestGroup?.memberIds.slice(0, 30) ?? [];
      const key = ids.join(',');
      if (key !== memberKey) {
        memberKey = key;
        members?.();
        members = null;
        // Keep the members still in the group until the new query answers.
        latestMembers = latestMembers.filter((member) => ids.includes(member.id));
        // Firestore takes up to 30 values in an `in` filter; groups hold 30.
        if (ids.length > 0) {
          members = onSnapshot(query(collection(firebase.db, 'studyProfiles'), where(documentId(), 'in', ids)), (profiles) => {
            latestMembers = profiles.docs.flatMap((entry) => parseProfile(entry.id, entry.data({ serverTimestamps: 'estimate' })) ?? []);
            set({ group: latestGroup, members: latestMembers });
          }, fail);
        }
      }
      set({ group: latestGroup, members: latestMembers });
    }, fail);
    return () => {
      unsubscribeGroup();
      members?.();
    };
  });
}

export const RANKING_SIZE = 50;

/** Today's most studied across the school (time saved so far, refreshed every few minutes by each phone). */
export function useSchoolRanking(enabled: boolean, now: number): Live<StudyProfile[]> {
  const day = taipeiDay(now);
  return useLive(enabled ? day : null, (set, fail) => {
    const firebase = getFirebaseClient();
    if (!firebase) return null;
    return onSnapshot(
      query(collection(firebase.db, 'studyProfiles'), where('day', '==', day), orderBy('daySeconds', 'desc'), limit(RANKING_SIZE)),
      (snapshot) => set(snapshot.docs.flatMap((entry) => parseProfile(entry.id, entry.data({ serverTimestamps: 'estimate' })) ?? [])),
      fail,
    );
  });
}
