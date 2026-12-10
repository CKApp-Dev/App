// The onboarding's steps, in order, as pure rules so they can be tested
// without the screens. See docs/design/native-ui.md, "Onboarding".

export type OnboardingStep = 'intro' | 'class' | 'notifications' | 'ready';

/** Each step's route under src/app/welcome. */
export const STEP_HREF = {
  intro: '/welcome',
  class: '/welcome/class',
  notifications: '/welcome/notifications',
  ready: '/welcome/ready',
} as const satisfies Record<OnboardingStep, string>;

/**
 * Whether the tour asks about 公告通知: only where push works on this build
 * (`pushAvailability()` is null) and the user has never been asked or made a
 * choice. After 重設個人資料與設定, or on a build without push, the step is
 * left out rather than shown with nothing to decide.
 */
export function shouldAskNotifications(
  availability: 'unsupported' | 'unconfigured' | null,
  push: { automaticPermissionHandled: boolean },
): boolean {
  return availability === null && !push.automaticPermissionHandled;
}

/** The steps for this run of the tour, fixed when it opens so the count never shifts. */
export function onboardingSteps({ askNotifications }: { askNotifications: boolean }): readonly OnboardingStep[] {
  return askNotifications ? ['intro', 'class', 'notifications', 'ready'] : ['intro', 'class', 'ready'];
}

/** The step after `step`, or null after the last (or for a step not in this run). */
export function stepAfter(steps: readonly OnboardingStep[], step: OnboardingStep): OnboardingStep | null {
  const index = steps.indexOf(step);
  return index >= 0 && index < steps.length - 1 ? steps[index + 1] : null;
}

/** The line over each step's title, e.g. 第 2 步，共 4 步. Empty for a step not in this run. */
export function stepProgress(steps: readonly OnboardingStep[], step: OnboardingStep): string {
  const index = steps.indexOf(step);
  return index < 0 ? '' : `第 ${index + 1} 步，共 ${steps.length} 步`;
}
