// Per-term documents the admin website (ckapp.cksc.tw) publishes: the 行事曆
// (schoolCalendars/{termId}) and the 課表 (classSchedules/{termId}). The
// Firestore rules let anyone read a published one, so this needs no sign-in.

import { collection, getDocs, limit, query, where } from 'firebase/firestore';

import { getFirebaseClient } from '@/lib/firebase';

const TIMEOUT_MS = 8000;

export interface PublishedDoc {
  id: string;
  data: unknown;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`[${label}] request timed out`)), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error: unknown) => { clearTimeout(timer); reject(error); },
    );
  });
}

/**
 * The published documents of a collection; at most one is meant to be, but a
 * few are read so a half-finished switch still finds the newest. Null when
 * there is nothing to read: Firebase is not configured, or the rules that
 * allow the read are not deployed yet. A failed request throws.
 */
export async function fetchPublishedTerms(collectionName: string): Promise<PublishedDoc[] | null> {
  const firebase = getFirebaseClient();
  if (!firebase) return null;
  const published = query(collection(firebase.db, collectionName), where('status', '==', 'published'), limit(5));
  try {
    const snapshot = await withTimeout(getDocs(published), TIMEOUT_MS, collectionName);
    return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'permission-denied') return null;
    throw error;
  }
}
