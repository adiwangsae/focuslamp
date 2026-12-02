import React from 'react';
import { BrowserRouter, Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { App as CapacitorApp } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AppProvider, useApp } from './contexts/AppContext';
import { AppShell } from './components/navigation/AppShell';
import { AuthSplitShell } from './components/auth/AuthSplitShell';
import { AnimatedPage } from './components/motion/MotionPrimitives';
import { LenisProvider } from './components/common/LenisProvider';
import { SplashScreen } from './components/common/SplashScreen';
import { ToastContainer } from './components/common/StatePrimitives';
import { NotificationPopupContainer } from './components/notifications/NotificationPopupContainer';
import { LandingPage } from './pages/LandingPage';
import { AuthLandingPage } from './pages/AuthLandingPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PasswordResetPage } from './pages/PasswordResetPage';
import { EmailVerificationPage } from './pages/EmailVerificationPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { FocusPage } from './pages/FocusPage';
import { DashboardPage } from './pages/DashboardPage';
import { DevicePage } from './pages/DevicePage';
import { ProfilePage } from './pages/ProfilePage';
import { FocusMatePage } from './pages/FocusMatePage';
import { getAppEntryPath, isAndroidApp } from './utils/platformRouting';

const AUTH_SHELL_PATHS = new Set(['/home', '/focus', '/dashboard', '/device', '/profile', '/ai']);
const FocusMode = registerPlugin<{ setImmersiveMode(options: { enabled: boolean }): Promise<void> }>(
  'FocusMode'
);
const PUBLIC_PATHS = new Set([
  '/',
  '/auth',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/onboarding',
]);

type BackPrompt = 'exit-app' | 'leave-focus' | null;

interface BackNavigationState {
  pathname: string;
  isAuthenticated: boolean;
  activeFocusMode: boolean;
  prompt: BackPrompt;
  setPrompt: React.Dispatch<React.SetStateAction<BackPrompt>>;
  navigate: ReturnType<typeof useNavigate>;
  endFocusSessionManually: () => void;
}

const closeTopmostModal = (): boolean => {
  const modals = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"], [data-back-modal="true"]'
    )
  ).filter((modal) => {
    if (modal.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(modal);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      modal.getClientRects().length > 0
    );
  });

  if (modals.length === 0) return false;

  const getStackingOrder = (element: HTMLElement) => {
    let order = 0;
    let current: HTMLElement | null = element;
    while (current && current !== document.body) {
      const zIndex = Number.parseInt(window.getComputedStyle(current).zIndex, 10);
      if (Number.isFinite(zIndex)) order = Math.max(order, zIndex);
      current = current.parentElement;
    }
    return order;
  };

  let topmostModal = modals[0];
  let topmostZIndex = getStackingOrder(topmostModal);
  for (const modal of modals.slice(1)) {
    const zIndex = getStackingOrder(modal);
    if (zIndex >= topmostZIndex) {
      topmostModal = modal;
      topmostZIndex = zIndex;
    }
  }

  const closeButton = topmostModal.querySelector<HTMLElement>('[data-back-close]');
  if (closeButton) {
    closeButton.click();
  } else {
    console.error('The topmost dialog does not provide an Android Back close action.');
  }
  return true;
};

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useApp();
  const location = useLocation();
  if (!currentUser) {
    if (
      AUTH_SHELL_PATHS.has(location.pathname) &&
      AUTH_SHELL_PATHS.has(window.location.pathname)
    ) {
      return <Navigate to="/login" replace />;
    }
    return null;
  }
  return <>{children}</>;
};

const renderShellPage = (pathname: string) => {
  switch (pathname) {
    case '/home':
      return <HomePage />;
    case '/focus':
      return <FocusPage />;
    case '/dashboard':
      return <DashboardPage />;
    case '/device':
      return <DevicePage />;
    case '/profile':
      return <ProfilePage />;
    case '/ai':
      return <FocusMatePage />;
    default:
      return <HomePage />;
  }
};

const ProtectedAppLayout: React.FC = () => {
  const { activeSession, currentUser } = useApp();
  const location = useLocation();
  const isFullAi = location.pathname === '/ai';
  const isActiveFocusPage = Boolean(activeSession && location.pathname === '/focus');

  if (
    currentUser &&
    !(currentUser.preHomeOnboardingCompleted ?? currentUser.onboardingCompleted)
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  if (activeSession && location.pathname !== '/focus') {
    return <Navigate to="/focus" replace />;
  }

  return (
    <ProtectedRoute>
      <AppShell>
        <AnimatePresence mode="wait" initial={false}>
          <AnimatedPage
            key={location.pathname}
            className={
              isFullAi
                ? 'flex min-h-0 flex-1 flex-col'
                : isActiveFocusPage
                  ? 'flex min-h-full flex-1 flex-col'
                  : undefined
            }
          >
            {renderShellPage(location.pathname)}
          </AnimatedPage>
        </AnimatePresence>
      </AppShell>
    </ProtectedRoute>
  );
};

const AppRoutes: React.FC = () => {
  const {
    currentUser,
    language,
    theme,
    activeSession,
    endFocusSessionManually,
    toasts,
    dismissToast,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const isAppShellRoute = AUTH_SHELL_PATHS.has(location.pathname);
  const isSplitAuthRoute = location.pathname === '/login' || location.pathname === '/register';
  const isAndroidNative = isAndroidApp();
  const shouldUseImmersiveFocus = Boolean(activeSession && location.pathname === '/focus');
  const [backPrompt, setBackPrompt] = React.useState<BackPrompt>(null);
  const routeHistoryRef = React.useRef<string[]>([]);
  const backStateRef = React.useRef<BackNavigationState | null>(null);

  React.useLayoutEffect(() => {
    const routeHistory = routeHistoryRef.current;
    if (navigationType === 'PUSH') {
      routeHistory.push(location.key);
    } else if (navigationType === 'REPLACE') {
      if (routeHistory.length === 0) routeHistory.push(location.key);
      else routeHistory[routeHistory.length - 1] = location.key;
    } else {
      const currentIndex = routeHistory.lastIndexOf(location.key);
      if (currentIndex >= 0) routeHistory.splice(currentIndex + 1);
      else {
        routeHistory.length = 0;
        routeHistory.push(location.key);
      }
    }
  }, [location.key, navigationType]);

  backStateRef.current = {
    pathname: location.pathname,
    isAuthenticated: Boolean(currentUser),
    activeFocusMode: shouldUseImmersiveFocus,
    prompt: backPrompt,
    setPrompt: setBackPrompt,
    navigate,
    endFocusSessionManually,
  };

  React.useEffect(() => {
    if (!isAndroidNative) return;

    let disposed = false;
    let listener: PluginListenerHandle | undefined;

    const registerBackHandler = async () => {
      const registeredListener = await CapacitorApp.addListener('backButton', () => {
        const state = backStateRef.current;
        if (!state) return;

        if (state.prompt) {
          state.setPrompt(null);
          return;
        }

        if (closeTopmostModal()) return;

        if (state.activeFocusMode) {
          state.setPrompt('leave-focus');
          return;
        }

        if (state.pathname === '/login' && !state.isAuthenticated) {
          state.setPrompt('exit-app');
          return;
        }

        if (state.pathname === '/home' || state.pathname === '/') {
          state.setPrompt('exit-app');
          return;
        }

        if (routeHistoryRef.current.length > 1) {
          state.navigate(-1);
        } else if (AUTH_SHELL_PATHS.has(state.pathname)) {
          state.navigate('/home', { replace: true });
        } else if (state.pathname !== '/') {
          state.navigate('/', { replace: true });
        } else {
          state.setPrompt('exit-app');
        }
      });

      if (disposed) {
        await registeredListener.remove();
      } else {
        listener = registeredListener;
      }
    };

    void registerBackHandler().catch((error) => {
      console.error('Unable to register Android Back navigation.', error);
    });

    return () => {
      disposed = true;
      if (listener) {
        void listener.remove().catch((error) => {
          console.error('Unable to remove Android Back navigation listener.', error);
        });
      }
    };
  }, [isAndroidNative]);

  React.useEffect(() => {
    if (!isAndroidNative) return;

    void StatusBar.setOverlaysWebView({ overlay: false }).catch((error) => {
      console.error('Unable to apply Android system-bar insets to the web view.', error);
    });
  }, [isAndroidNative]);

  React.useEffect(() => {
    const themeColor = theme === 'dark' ? '#0B1222' : '#F6F8FC';
    document
      .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute('content', themeColor);
    if (!isAndroidNative) return;

    void Promise.all([
      StatusBar.setBackgroundColor({ color: themeColor }),
      StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }),
    ]).catch((error) => {
      console.error('Unable to synchronize the Android status bar with the app theme.', error);
    });
  }, [isAndroidNative, theme]);

  React.useEffect(() => {
    if (!isAndroidNative) return;

    document.documentElement.classList.toggle('fl-focus-immersive', shouldUseImmersiveFocus);
    void FocusMode.setImmersiveMode({ enabled: shouldUseImmersiveFocus }).catch((error) => {
      document.documentElement.classList.remove('fl-focus-immersive');
      console.error('Unable to synchronize Android immersive focus mode.', error);
    });
  }, [isAndroidNative, shouldUseImmersiveFocus]);

  React.useEffect(
    () => () => {
      document.documentElement.classList.remove('fl-focus-immersive');
      if (!isAndroidNative) return;

      void FocusMode.setImmersiveMode({ enabled: false }).catch((error) => {
        console.error('Unable to restore Android system bars when the app route unmounts.', error);
      });
    },
    [isAndroidNative]
  );

  if (!isAppShellRoute) {
    const preHomeDone = Boolean(
      currentUser?.preHomeOnboardingCompleted ?? currentUser?.onboardingCompleted
    );
    if (
      (location.pathname === '/login' ||
        location.pathname === '/register' ||
        location.pathname === '/auth') &&
      currentUser
    ) {
      return <Navigate to={preHomeDone ? '/home' : '/onboarding'} replace />;
    }
    if (location.pathname === '/onboarding' && !currentUser) {
      return <Navigate to="/login" replace />;
    }
    if (location.pathname === '/onboarding' && currentUser && preHomeDone) {
      return <Navigate to="/home" replace />;
    }
    if (!PUBLIC_PATHS.has(location.pathname)) {
      return <Navigate to="/" replace />;
    }
  }

  const renderPublicContent = () => {
    switch (location.pathname) {
      case '/': {
        const entryPath = getAppEntryPath(
          Boolean(currentUser),
          Boolean(currentUser?.onboardingCompleted)
        );
        return entryPath === '/' ? <LandingPage /> : <Navigate to={entryPath} replace />;
      }
      case '/auth':
        return <AuthLandingPage />;
      case '/forgot-password':
        return <ForgotPasswordPage />;
      case '/reset-password':
        return <PasswordResetPage />;
      case '/verify-email':
        return <EmailVerificationPage />;
      case '/onboarding':
        return <OnboardingPage />;
      default:
        return <LandingPage />;
    }
  };

  return (
    <>
      <SplashScreen language={language} isAndroidNative={isAndroidNative} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <AnimatePresence>
        {backPrompt && (
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="android-back-prompt-title"
            aria-describedby="android-back-prompt-description"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              className="fl-panel w-full max-w-sm p-6"
            >
              <h2 id="android-back-prompt-title" className="fl-type-card text-[var(--fl-text)]">
                {backPrompt === 'leave-focus'
                  ? language === 'id'
                    ? 'Keluar dari Focus Mode?'
                    : 'Leave Focus Mode?'
                  : language === 'id'
                    ? 'Keluar dari FocusLamp?'
                    : 'Exit FocusLamp?'}
              </h2>
              <p
                id="android-back-prompt-description"
                className="fl-type-body mt-2 text-[var(--fl-muted)]"
              >
                {backPrompt === 'leave-focus'
                  ? language === 'id'
                    ? 'Sesi fokus akan diakhiri dan dicatat sesuai mekanisme yang berlaku.'
                    : 'Your focus session will end and be recorded using the existing session flow.'
                  : language === 'id'
                    ? 'Apakah Anda ingin keluar dari aplikasi FocusLamp?'
                    : 'Would you like to close the FocusLamp app?'}
              </p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setBackPrompt(null)}
                  className="fl-btn min-h-10 rounded-full border border-[var(--fl-border)] px-4 py-2 text-sm font-semibold text-[var(--fl-text)] hover:bg-[var(--fl-soft-blue)]"
                >
                  {backPrompt === 'leave-focus'
                    ? language === 'id'
                      ? 'Tetap Fokus'
                      : 'Keep Focusing'
                    : language === 'id'
                      ? 'Tetap di Aplikasi'
                      : 'Stay in App'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (backPrompt === 'leave-focus') {
                      endFocusSessionManually();
                      setBackPrompt(null);
                      return;
                    }

                    setBackPrompt(null);
                    void CapacitorApp.exitApp().catch((error) => {
                      console.error('Unable to exit FocusLamp from the Android Back prompt.', error);
                      setBackPrompt('exit-app');
                    });
                  }}
                  className="fl-btn min-h-10 rounded-full bg-[var(--fl-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  {backPrompt === 'leave-focus'
                    ? language === 'id'
                      ? 'Akhiri Sesi'
                      : 'End Session'
                    : language === 'id'
                      ? 'Keluar'
                      : 'Exit'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="fl-safe-area-viewport">
        <AnimatePresence mode="wait" initial={false}>
          {isAppShellRoute ? (
            <motion.div
              key="__app_shell__"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              <ProtectedAppLayout />
            </motion.div>
          ) : isSplitAuthRoute ? (
            <AnimatedPage key="__auth_split__" className="h-full">
              <AuthSplitShell mode={location.pathname === '/register' ? 'register' : 'login'} />
            </AnimatedPage>
          ) : (
            <AnimatedPage key={location.pathname} className="h-full">
              {renderPublicContent()}
            </AnimatedPage>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter>
          <LenisProvider>
            <NotificationPopupContainer />
            <AppRoutes />
          </LenisProvider>
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}
