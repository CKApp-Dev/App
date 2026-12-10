import { describe, expect, test } from '@jest/globals';

import { onboardingSteps, shouldAskNotifications, stepAfter, stepProgress } from './steps';

describe('shouldAskNotifications', () => {
  test('a fresh install on a build with push is asked', () => {
    expect(shouldAskNotifications(null, { automaticPermissionHandled: false })).toBe(true);
  });

  test('a choice already made (an earlier tour, 設定, or a reset since) is not asked again', () => {
    expect(shouldAskNotifications(null, { automaticPermissionHandled: true })).toBe(false);
  });

  test('a build without push (simulator, Expo Go, no Firebase) leaves the step out', () => {
    expect(shouldAskNotifications('unsupported', { automaticPermissionHandled: false })).toBe(false);
    expect(shouldAskNotifications('unconfigured', { automaticPermissionHandled: false })).toBe(false);
  });
});

describe('onboardingSteps', () => {
  test('with notifications: intro, class, notifications, ready', () => {
    expect(onboardingSteps({ askNotifications: true })).toEqual(['intro', 'class', 'notifications', 'ready']);
  });

  test('without: the notifications step is left out', () => {
    expect(onboardingSteps({ askNotifications: false })).toEqual(['intro', 'class', 'ready']);
  });
});

describe('stepAfter', () => {
  const steps = onboardingSteps({ askNotifications: false });

  test('goes in order and skips a step not in this run', () => {
    expect(stepAfter(steps, 'intro')).toBe('class');
    expect(stepAfter(steps, 'class')).toBe('ready');
  });

  test('the last step has nothing after it', () => {
    expect(stepAfter(steps, 'ready')).toBeNull();
  });

  test('a step not in this run has nothing after it', () => {
    expect(stepAfter(steps, 'notifications')).toBeNull();
  });
});

describe('stepProgress', () => {
  test('counts from one over this run\'s steps', () => {
    const steps = onboardingSteps({ askNotifications: true });
    expect(stepProgress(steps, 'intro')).toBe('第 1 步，共 4 步');
    expect(stepProgress(steps, 'ready')).toBe('第 4 步，共 4 步');
    expect(stepProgress(onboardingSteps({ askNotifications: false }), 'ready')).toBe('第 3 步，共 3 步');
  });

  test('a step not in this run has no line', () => {
    expect(stepProgress(onboardingSteps({ askNotifications: false }), 'notifications')).toBe('');
  });
});
