import { Capacitor } from '@capacitor/core';

export const isAndroidApp = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const getAppEntryPath = (
  isAuthenticated: boolean,
  onboardingCompleted: boolean
): '/' | '/login' | '/onboarding' | '/home' => {
  if (!isAuthenticated) return isAndroidApp() ? '/login' : '/';
  return onboardingCompleted ? '/home' : '/onboarding';
};

export const getLogoutPath = (): '/' | '/login' => (isAndroidApp() ? '/login' : '/');
