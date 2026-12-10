// The onboarding's shared state: which steps this run has, the way from one
// step to the next, and the one way out to 今天. The layout
// (src/app/welcome/_layout.tsx) provides it around the steps' stack.
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { pushAvailability } from '@/features/announcements/push/registration';
import { usePushStore } from '@/features/announcements/push/store';
import { useSettingsStore } from '@/store/settings';

import { onboardingSteps, shouldAskNotifications, STEP_HREF, stepAfter, stepProgress, type OnboardingStep } from './steps';

interface OnboardingValue {
  steps: readonly OnboardingStep[];
  finish: () => void;
}

const OnboardingContext = createContext<OnboardingValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  // Decided once, when the tour opens: answering the notifications step must
  // not take it out of the count it is part of.
  const [steps] = useState(() =>
    onboardingSteps({ askNotifications: shouldAskNotifications(pushAvailability(), usePushStore.getState()) }));
  const welcomed = useSettingsStore((state) => state.welcomed);

  // Save the open question as soon as the tour shows. The legacy import can
  // still land while it is up (after the splash timeout, see
  // features/legacy-import/legacy-importer.tsx) and writes the stores, so an
  // install killed before finishing would otherwise relaunch with saved state
  // and no flag, which the merge in src/store/settings.ts takes for an upgrade
  // from before the onboarding: it would never be shown. With false saved
  // here, that inference only ever sees storage that really predates the
  // flag. (Unless answered meanwhile: the import sets true when the previous
  // app knew the class, and the tour then leaves, below.)
  useEffect(() => {
    const settings = useSettingsStore.getState();
    if (!settings.welcomed) settings.setWelcomed(false);
  }, []);

  // On to 今天, once: 略過, 開始使用 and the effect below can each get here
  // first, since the import can land during the exit.
  const left = useRef(false);
  const finish = useCallback(() => {
    if (left.current) return;
    left.current = true;
    useSettingsStore.getState().setWelcomed(true);
    router.replace('/(tabs)/home');
  }, []);

  // welcomed turns true under the tour only when the import lands with the
  // class the previous app knew: the question is answered, so leave as if the
  // reader had been in time. Staying would let the class step replace the
  // imported timetable, notes and colours included, with the bundled one.
  useEffect(() => {
    if (welcomed) finish();
  }, [welcomed, finish]);

  const value = useMemo(() => ({ steps, finish }), [steps, finish]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

/** A step's place in the tour: its progress line, the way on and the way out. */
export function useOnboardingStep(step: OnboardingStep) {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboardingStep is only for the onboarding steps (src/app/welcome)');
  const { steps, finish } = context;
  const next = useCallback(() => {
    const after = stepAfter(steps, step);
    // navigate, not push: a second tap while the next step slides in does not stack it twice.
    if (after) router.navigate(STEP_HREF[after]);
    else finish();
  }, [steps, step, finish]);
  return { progress: stepProgress(steps, step), next, finish };
}

/** 略過 in the navigation bar: straight to 今天, leaving the rest as the app's defaults. */
export function SkipTourButton({ onPress }: { onPress: () => void }) {
  return (
    <HeaderActions
      right={[{ kind: 'text', key: 'skip', label: '略過', accessibilityLabel: '略過導覽，直接開始使用', onPress }]}
    />
  );
}
