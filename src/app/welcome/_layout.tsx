import { Stack } from 'expo-router';

import { OnboardingProvider } from '@/features/welcome/onboarding';
import { useStackScreenOptions } from '@/navigation/stack-options';

// The onboarding on a new install: a full-screen modal over 今天
// (src/app/_layout.tsx) with its own stack, so each step slides in the
// platform's way and back returns to the step before. The steps carry their
// own titles; the bar holds only back and 略過.
export default function WelcomeLayout() {
  const options = useStackScreenOptions();
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ ...options, title: '' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="class" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="ready" />
      </Stack>
    </OnboardingProvider>
  );
}
