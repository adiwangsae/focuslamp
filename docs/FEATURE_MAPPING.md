# FocusLamp — Feature Mapping (`FEATURE_MAPPING.md`)

This document maps every existing FocusLamp feature from the React web codebase to **Android Native (Kotlin + Jetpack Compose)** and the **Retained React Website**, ensuring 100% feature parity and shared business rules via the FastAPI backend.

---

## 1. Complete Feature Mapping Matrix

| # | Feature / Flow | Legacy Web Source | Android Native Target (`android/`) | Website Target (`web/`) | Shared Backend / Rules |
|---|---|---|---|---|---|
| 1 | **Landing Page** | `src/pages/LandingPage.tsx` | Optional welcome/intro or direct route to Auth/Home based on session state | **Retained** as public entry (`/`) | Public marketing content; no auth required |
| 2 | **Auth Landing** | `src/pages/AuthLandingPage.tsx` | `feature/auth`: `AuthLandingScreen` | **Retained** (`/auth`) | Links to Login & Register |
| 3 | **Login** | `src/pages/LoginPage.tsx` | `feature/auth`: `LoginScreen` (Material 3 inputs, remember email) | **Retained** (`/login`) | `POST /api/auth/login` (JWT + refresh token) |
| 4 | **Register** | `src/pages/RegisterPage.tsx` | `feature/auth`: `RegisterScreen` (name, email, password, ToS/Privacy) | **Retained** (`/register`) | `POST /api/auth/register` (server-side password hash) |
| 5 | **Email Verification** | `src/pages/EmailVerificationPage.tsx` | `feature/auth`: `EmailVerificationScreen` + Deep Link (`focuslamp://verify-email`) | **Retained** (`/verify-email`) | `POST /api/auth/verify-email`, `POST /api/auth/resend-verification` |
| 6 | **Forgot Password** | `src/pages/ForgotPasswordPage.tsx` | `feature/auth`: `ForgotPasswordScreen` | **Retained** (`/forgot-password`) | `POST /api/auth/forgot-password` |
| 7 | **Password Reset** | `src/pages/PasswordResetPage.tsx` | `feature/auth`: `PasswordResetScreen` + Deep Link | **Retained** (`/reset-password`) | `POST /api/auth/reset-password` |
| 8 | **Onboarding** | `src/pages/OnboardingPage.tsx` | `feature/onboarding`: `OnboardingScreen` (focus duration, daily target, theme, language) | **Retained** (`/onboarding`) | `PATCH /api/users/me/preferences` |
| 9 | **Home** | `src/pages/HomePage.tsx` | `feature/home`: `HomeScreen` (greeting, daily target ring, quick start, streak, XP, insight, latest achievement) | **Retained** (`/home`) | `GET /api/analytics/summary`, `GET /api/gamification/summary` |
| 10 | **Focus Timer** | `src/pages/FocusPage.tsx` | `feature/focus`: `FocusScreen` + Foreground Service + Lifecycle-aware timer | **Retained** (`/focus`) | `POST /api/sessions/start`, `PATCH /api/sessions/{id}/pause`, `POST /api/sessions/{id}/complete` |
| 11 | **Active Focus Mode (New Spec)** | *Missing in legacy* | Full-screen immersive Compose route; bottom nav hidden; BackHandler triggers confirmation | Hide sidebar, header, bottom nav, and FloatingFocusMate during `activeSession` | Consistent state machine (`FOCUSING`, `PAUSED`, `AWAY`, `PHONE_LIFTED`, `CONNECTION_LOST`) |
| 12 | **End Session Confirmation (New Spec)** | *Missing in legacy* | `AlertDialog`: *"Apakah Anda yakin ingin mengakhiri sesi?"* (`Ya, Akhiri Sesi` / `Lanjutkan Fokus`) | Modal dialog with exact same prompt & actions; `beforeunload` / route guard | Only persists session as ended after explicit confirmation |
| 13 | **Dashboard** | `src/pages/DashboardPage.tsx` | `feature/dashboard`: `DashboardScreen` (KPI cards, charts, session history, search/filter, CSV export, ML status) | **Retained** (`/dashboard`) | `GET /api/analytics/summary`, `GET /api/sessions`, `GET /api/ml/recommendation` |
| 14 | **Device (FL-01)** | `src/pages/DevicePage.tsx` | `feature/device`: `DeviceScreen` + Android BLE GATT client + MQTT status | **Retained** (`/device`) — server-synced monitoring & control only (honest about browser BLE limits) | `GET/POST /api/devices`, `POST /api/devices/{id}/telemetry` |
| 15 | **Achievement** | `src/components/profile/AchievementCatalogSection.tsx` | `feature/achievement`: `AchievementScreen` (accessible from Profile & Top Bar pill, 26 achievements across 5 categories) | **Retained** (`/profile?tab=achievements` + tablet pill) | `GET /api/gamification/achievements` (server-evaluated) |
| 16 | **XP System** | `src/utils/gamification.ts` | `core/domain` + `HomeScreen` / `ProfileScreen` / `SessionResult` | **Retained** | `XP = floor(actual_focus_minutes) + (5 if Completed else 0)`, 6 levels |
| 17 | **Streak System** | `src/utils/gamification.ts` | `core/domain` + `HomeScreen` / `DashboardScreen` / `ProfileScreen` | **Retained** | Min 5 min/day (user timezone), max 3 monthly recoveries |
| 18 | **FocusMate AI** | `src/pages/FocusMatePage.tsx`, `FloatingFocusMate.tsx` | `feature/focusmate`: `FocusMateScreen` (threads, suggested prompts, retry on error, AI unavailable banner) | **Retained** (`/ai` + `FloatingFocusMate`) | `POST /api/ai/chat`, `GET /api/ai/conversations` |
| 19 | **Notification Center** | `src/components/notifications/NotificationCenter.tsx` | `feature/home` / top bar sheet: `NotificationCenterSheet` + Android system notifications | **Retained** (header popover) | `GET /api/notifications`, `PATCH /api/notifications/{id}/read` |
| 20 | **Profile** | `src/pages/ProfilePage.tsx` | `feature/profile`: `ProfileScreen` (edit profile, preferences, retention, lift tolerance, logout) | **Retained** (`/profile`) | `GET/PATCH /api/users/me` |
| 21 | **Light & Dark Mode** | `src/index.css` | `core/ui/theme`: Material 3 `LightColorScheme` & `DarkColorScheme` | **Retained** | Synced via `UserPreferences.theme` |
| 22 | **Bahasa Indonesia & English** | `src/data/i18n.ts` | `res/values/strings.xml` (`en`) & `res/values-in/strings.xml` (`id`) + dynamic override | **Retained** | Synced via `UserPreferences.language` |

---

## 2. Focus Session Behavior Parity (Android & Web)

1. **Duration Validation:** Remove the `60` minute cap on both platforms and backend. Allow any positive integer within safe technical bounds (e.g., `1` to `480` minutes / 8 hours) with clear validation messages.
2. **Active Session UI:** Hide all primary navigation (Bottom Navigation, Navigation Rail/Sidebar, Floating FocusMate) while a session is active.
3. **Pause vs. End Session:**
   - **Pause:** Freezes active focus countdown, records pause timestamp/duration, allows **Resume** without ending or saving the session.
   - **End Session:** Opens confirmation dialog `"Apakah Anda yakin ingin mengakhiri sesi?"` with `"Ya, Akhiri Sesi"` and `"Lanjutkan Fokus"`.
   - **Back Button / Gesture:** Intercepted during active session to trigger the same confirmation dialog.
