// Whether the system asks for more contrast: iOS Increase Contrast
// (darker system colours), Android high-contrast text. System colours follow
// it on their own; a screen with its own hex colours (約開會's greens) reads
// this to switch to a set that is further apart.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

const ANDROID = process.env.EXPO_OS === 'android';

export function useIncreasedContrast(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    const read = ANDROID ? AccessibilityInfo.isHighTextContrastEnabled() : AccessibilityInfo.isDarkerSystemColorsEnabled();
    read.then((value) => { if (live) setOn(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener(
      ANDROID ? 'highTextContrastChanged' : 'darkerSystemColorsChanged',
      (value: boolean) => setOn(value),
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return on;
}
