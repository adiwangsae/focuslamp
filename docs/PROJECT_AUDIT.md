# FocusLamp — Project Audit (`PROJECT_AUDIT.md`)

**Phase:** 0 (Audit & Migration Planning — No source code modified)  
**Date:** 2026-11-30  
**Sources:** Workspace `d:\focuslamp` (git `main` @ `c3f97cb`), `FOCUSLAMP_MASTER_MIGRATION_BLUEPRINT.md`, Master Prompt.

---

## 1. Executive Summary & Key Risks

FocusLamp currently exists as a **React 19 + TypeScript + Vite** web application backed by a lightweight **Express (`server.ts`)** server for `/api/ai/chat` (Gemini) and a **Python FastAPI (`backend/`)** scaffold that is not yet wired to persistent storage or authentication.

### Critical Risks Identified
1. **No Persistent Database & No Server-Side Auth:** All user accounts, PBKDF2 password hashes, focus sessions, notifications, and AI conversations live in browser `localStorage` (`src/services/authStorage.ts`). FastAPI (`backend/routers/sessions.py`) uses `_IN_MEMORY_SESSION_STORE`, which loses all data on restart and has no authentication or user isolation.
2. **Colliding AI Backends:** `server.ts` implements `POST /api/ai/chat` via `@google/genai`, while `backend/routers/ai.py` has a `POST /api/ai/chat` scaffold returning HTTP `503`. Meanwhile `src/services/aiService.ts` calls `fetch('/api/ai/chat')` directly instead of `src/services/apiClient.ts`.
3. **Focus Session Specification Gaps:**
   - 60-minute maximum cap is hardcoded in `src/pages/FocusPage.tsx:90`, `src/contexts/AppContext.tsx:829`, and `backend/schemas/models.py:17`.
   - Active Focus Mode does **not** hide navigation (`AppShell.tsx` keeps sidebar, header, bottom nav, and `FloatingFocusMate` visible).
   - Clicking End Session (`FocusPage.tsx:330`) immediately ends the session with **no confirmation dialog** and no Back/gesture interception.
   - No manual Pause/Resume controls exist in `FocusPage.tsx`.
   - Timer (`AppContext.tsx:464-510`) relies on `window.setInterval(..., 1000)` decrementing `remainingSeconds`, not timestamp-based calculation.
4. **Client-Side Auth Tokens:** Email verification and password reset tokens (`src/services/authService.ts`) are generated and validated in `localStorage` without server-side email delivery or verification.
5. **Hardware & ML Not Live:** `DevicePage.tsx` and `mlService.ts` honestly report disconnected/unavailable states. `backend/ml/recommender.py` is an unverified `LogisticRegression` scaffold. No BLE or MQTT transport exists.
6. **Design Token & Font Drift:** `index.html:21` and `src/index.css:5,38` use `'Google Sans'` instead of `'Plus Jakarta Sans'` (400–800), and several hex tokens in `src/index.css` differ slightly from the Master Prompt specification.

---

## 2. Baseline Build, Lint, and Test Execution

> **Note:** Per Phase 0 rules, no packages were installed and no source files were modified.

| Check | Command | Result | Evidence / Reason |
|---|---|---|---|
| TypeScript Lint | `npm run lint` (`tsc --noEmit`) | **Failed (exit 1)** | `'tsc' is not recognized` (`node_modules/` not installed in workspace) |
| Web Build | `npm run build` (`vite build`) | **Failed (exit 1)** | `'vite' is not recognized` (`node_modules/` not installed in workspace) |
| Backend Tests | `python -m pytest backend/tests` | **Failed (exit 1)** | `No module named pytest` (`backend/.venv` not created/activated) |
| Runtime Versions | `node -v`, `python --version` | **Available** | Node `v22.20.0`, Python `3.13` |

Existing test files found in repository (not yet executed due to missing dependencies):
- Frontend: `src/services/authStorage.test.ts`, `src/utils/achievementsUi.test.ts`, `src/utils/authDraft.test.ts`, `src/utils/focusEngine.test.ts`, `src/utils/languageTransition.test.ts`, `src/utils/navigation.test.ts`, `src/utils/userAvatar.test.ts`
- Backend: `backend/tests/test_gamification.py`

---

## 3. Repository & Dependency Inventory

### 3.1 Root & Website (`package.json`, `vite.config.ts`, `tsconfig.json`)
- **Frontend Stack:** React `19.0.1`, React DOM `19.0.1`, React Router DOM `7.18.6`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), Motion `12.23.24`, Lenis `1.3.28`, Recharts `3.11.0`, `lucide-react` `0.546.0`, TypeScript `7.0.2`, Vite `8.3.0`.
- **Express Server (`server.ts`):** `express` `4.21.2`, `@google/genai` `3.6.1`, `dotenv` `17.2.3`, `tsx` `4.21.0`.
- **Environment Variables (`.env.example`):** `GEMINI_API_KEY`, `APP_URL`, plus `PORT` (default `3000`) and `NODE_ENV` in `server.ts`, and `VITE_API_BASE_URL` in `src/services/apiClient.ts`.

### 3.2 Backend (`backend/`)
- **Dependencies (`backend/requirements.txt`):** `fastapi>=0.115.0`, `uvicorn[standard]>=0.32.0`, `pydantic>=2.9.0`, `pandas>=2.2.0`, `numpy>=2.1.0`, `scikit-learn>=1.5.0`, `python-dotenv>=1.0.1`, `pytest>=8.3.0`.
- **Environment Variables (`backend/.env.example`):** `FOCUSLAMP_ENV`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`.
- **Files:** `app/main.py`, `routers/ai.py`, `routers/analytics.py`, `routers/sessions.py`, `schemas/models.py`, `services/gamification_service.py`, `analytics/behavior.py`, `ml/recommender.py`, `tests/test_gamification.py`.

---

## 4. Feature & Component Classification

| Feature / Module | Classification | File Evidence | Notes |
|---|---|---|---|
| Landing Page | **Implemented (unverified runtime)** | `src/pages/LandingPage.tsx`, `src/components/navigation/PublicHeader.tsx` | Public marketing/overview page with theme & language toggles. |
| Auth Landing, Login, Register | **Mock/Simulation (localStorage)** | `src/pages/AuthLandingPage.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `src/services/authStorage.ts` | Uses PBKDF2 in Web Crypto (`authService.ts`), but stores credentials & sessions in `localStorage`. |
| Email Verification & Password Reset | **Mock/Simulation (localStorage)** | `src/pages/EmailVerificationPage.tsx`, `ForgotPasswordPage.tsx`, `PasswordResetPage.tsx`, `src/contexts/AppContext.tsx:600-703` | Tokens (`vrf-*`, `chg-*`, `rst-*`) stored in `localStorage`; no email sending or backend validation. |
| Onboarding | **Implemented (localStorage)** | `src/pages/OnboardingPage.tsx`, `src/contexts/AppContext.tsx:705-720` | Saves `UserPreferences` to `localStorage`. |
| Home | **Implemented (localStorage)** | `src/pages/HomePage.tsx` | Displays greeting, daily target progress, streak, XP/level, deterministic insights, latest achievement. |
| Focus Timer & Active Mode | **Broken/Inconsistent vs Spec** | `src/pages/FocusPage.tsx`, `src/contexts/AppContext.tsx:460-513,819-855`, `src/components/navigation/AppShell.tsx` | 60-min cap (`FocusPage.tsx:90`, `AppContext.tsx:829`, `models.py:17`); nav not hidden; no End Session confirmation; no Pause/Resume; interval-only timer. |
| Dashboard & Analytics | **Implemented (localStorage)** | `src/pages/DashboardPage.tsx`, `src/utils/analytics.ts`, `src/services/analyticsService.ts` | Recharts visualizations, CSV export, search/filter; FastAPI `/api/analytics/summary` (`backend/analytics/behavior.py`) is separate and unused by web. |
| Device (FL-01) | **Mock/Simulation / Honest Empty** | `src/pages/DevicePage.tsx`, `src/services/deviceService.ts`, `src/services/authStorage.ts:78-99` | Defaults to disconnected state; no BLE or MQTT transport implemented. |
| Achievement, XP & Streak | **Implemented (client-side)** | `src/utils/gamification.ts`, `src/components/profile/AchievementCatalogSection.tsx`, `backend/services/gamification_service.py` | 26 achievements (`ACHIEVEMENT_CATALOG`), 6 levels, 5-min/day streak with 3 monthly recoveries. Backend only has XP & level formulas. |
| FocusMate AI | **Implemented via Express / Scaffold in FastAPI** | `src/pages/FocusMatePage.tsx`, `src/components/ai/FloatingFocusMate.tsx`, `src/services/aiService.ts`, `server.ts:112-228`, `backend/routers/ai.py:15-20` | Express calls Gemini (`gemini-4-hydrogen`); FastAPI returns 503. Chat history stored only in `localStorage`. |
| ML Recommendations | **Scaffold / Honest Unavailable** | `src/services/mlService.ts`, `backend/ml/recommender.py` | Frontend honestly returns `available: false`. Backend `LogisticRegression` requires >= 5 sessions and is not wired to UI. |
| Notification Center | **Implemented (localStorage)** | `src/components/notifications/NotificationCenter.tsx`, `src/services/notificationService.ts`, `src/utils/notifications.ts` | In-app notification inbox with retention pruning (`3d`, `1w`, `1m`); no push notifications. |
| Profile, Theme & i18n | **Implemented (localStorage)** | `src/pages/ProfilePage.tsx`, `src/data/i18n.ts`, `src/utils/languageTransition.ts` | Light/Dark mode, EN/ID bilingual support, profile edit, preferences. |

---

## 5. Blueprint vs. Source Code Discrepancies

1. **Typography:** Blueprint/Prompt specifies **Plus Jakarta Sans (400–800)**, whereas `index.html:21` and `src/index.css:5,38` use **Google Sans**.
2. **Color Tokens:** `src/index.css` uses `#0F2557` (Primary Light), `#1E3F9E` (Secondary Light), `#F6F8FC` (Bg Light), `#141E36` (Text Light), `#0B1222` (Bg Dark), `#131D33` (Surface Dark), whereas the Master Prompt specifies `#0028B3`, `#1746C8`, `#F5F7FB`, `#252B38`, `#111827`, `#1C2638`.
3. **API Client Usage:** `src/services/apiClient.ts` checks `VITE_API_BASE_URL` for FastAPI, but `src/services/aiService.ts:142` bypasses it and calls `fetch('/api/ai/chat')` directly.
4. **Onboarding Flag:** `sessionService.createNewUserProfile` (`src/services/sessionService.ts:73`) sets `onboardingCompleted: true` by default on registration, skipping `OnboardingPage.tsx` unless explicitly reset.
5. **Backend Parity:** `backend/schemas/models.py` has `le=60` on `planned_minutes`, lacks `started_at_iso` and `ended_at_iso`, and lacks auth/user/device/notification/achievement endpoints.
