// 建中卷王's background work, mounted once in the root layout: it keeps a
// running timer's time saved on the phone, tells the account (and so the
// groups) the student's status, and in 專注模式 stops the timer when the
// student leaves the app. Nothing runs for those who never opened 建中卷王.
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useStudyStore } from '@/store/study';

import { CHECKPOINT_MS, HEARTBEAT_MS } from './model';
import { startStudentSession, useStudentSession } from './session';
import { syncStudy } from './sync';

/** A timer left running longer than this (the phone off, say) ends where it was last saved. */
const MAX_UNSEEN_MS = 12 * 60 * 60 * 1000;

const KEEP_AWAKE_TAG = 'study-timer';

/**
 * The screen stays on while the timer runs, as in YPT: in 專注模式 locking
 * the phone leaves the app, which would stop the timer.
 */
function keepAwake(on: boolean) {
  if (on) void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
  else void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
}

/** What to do with a session found running at launch. */
function settleLeftoverSession() {
  const store = useStudyStore.getState();
  const session = store.session;
  if (!session) return;
  // In 專注模式 leaving the app stops the timer, so a session still running
  // at launch means the app was closed while counting: count up to the last save.
  if (store.pauseInBackground || Date.now() - session.checkpointAt > MAX_UNSEEN_MS) store.stop(session.checkpointAt);
}

export function StudyRuntime() {
  useEffect(() => {
    settleLeftoverSession();
    keepAwake(!!useStudyStore.getState().session);
    if (useStudyStore.getState().signedInAs) void startStudentSession();

    let lastSync = 0;
    const sync = () => {
      lastSync = Date.now();
      void syncStudy();
    };

    // Save on the phone every CHECKPOINT_MS, to the account every HEARTBEAT_MS.
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active' || !useStudyStore.getState().session) return;
      useStudyStore.getState().checkpoint(Date.now());
      if (Date.now() - lastSync >= HEARTBEAT_MS) sync();
    }, CHECKPOINT_MS);

    const appState = AppState.addEventListener('change', (state) => {
      const store = useStudyStore.getState();
      if (state === 'background') {
        if (store.session && store.pauseInBackground) store.stop(Date.now());
        else store.checkpoint(Date.now());
        sync();
      } else if (state === 'active' && store.session) {
        sync();
      }
    });

    // Starting or stopping the timer, or signing in, is told at once.
    const unsubscribeStore = useStudyStore.subscribe((state, previous) => {
      if (state.session?.subject !== previous.session?.subject || !state.session !== !previous.session) {
        keepAwake(!!state.session);
        sync();
      }
    });
    const unsubscribeSession = useStudentSession.subscribe((state, previous) => {
      const ready = state.status === 'signedIn' && !!state.profile;
      const wasReady = previous.status === 'signedIn' && !!previous.profile;
      if (ready && !wasReady) sync();
    });

    return () => {
      clearInterval(timer);
      appState.remove();
      unsubscribeStore();
      unsubscribeSession();
      keepAwake(false);
    };
  }, []);
  return null;
}
