# FocusLamp — Migration Roadmap (`MIGRATION_ROADMAP.md`)

---

## 1. Phased Execution Plan

### Phase 1: Foundation & Backend Consolidation
- **Tasks:**
  1. Create baseline Git tag/branch (`migration/phase-1-foundation`).
  2. Install & verify existing web dependencies (`npm install`) and Python `.venv` (`pip install -r backend/requirements.txt`), and run baseline tests.
  3. Set up PostgreSQL + SQLAlchemy + Alembic migrations (`users`, `user_preferences`, `auth_tokens`, `focus_sessions`, `active_sessions`, `devices`, `device_telemetry`, `user_achievements`, `notifications`, `chat_conversations`, `chat_messages`).
  4. Implement FastAPI auth (Argon2/bcrypt, JWT access/refresh, email verification & reset tokens) and strict `user_id` ownership isolation.
  5. Remove `le=60` cap in `backend/schemas/models.py`; implement `/api/v1/sessions` (start, pause/state, complete, active recovery), `/api/v1/analytics`, `/api/v1/gamification`.
  6. Migrate `POST /api/ai/chat` from `server.ts` into FastAPI `backend/routers/ai.py` (using `google-genai`) and test parity.
  7. Initialize `android/` Gradle + Kotlin + Jetpack Compose + Hilt + Material 3 project with `core/designsystem` (`Plus Jakarta Sans`, Light/Dark tokens), `domain/repository` interfaces, and `data/mock` (12 scenarios).
- **Acceptance Criteria:**
  - Data persists across FastAPI restarts in PostgreSQL.
  - `pytest` passes auth, user data isolation, session persistence, and XP/streak tests.
  - Android project compiles debug APK (`./gradlew assembleDebug`).

### Phase 2: Android Native Feature Implementation
- **Tasks:**
  1. Implement `feature/auth` (AuthLanding, Login, Register, VerifyEmail, ForgotPassword, ResetPassword) + `feature/onboarding`.
  2. Implement `feature/home` + Notification sheet.
  3. Implement `feature/focus` with **New Focus Session Spec**:
     - Remove 60-minute cap (`1..480` min).
     - Hide bottom navigation during active session.
     - Pause/Resume controls (distinct from End Session).
     - End Session & `BackHandler` confirmation dialog: *"Apakah Anda yakin ingin mengakhiri sesi?"* (`Ya, Akhiri Sesi` / `Lanjutkan Fokus`).
     - `ForegroundService` + Room timestamp-based timer recovery.
  4. Implement `feature/dashboard`, `feature/achievement` (26 badges), `feature/focusmate`, `feature/profile` (Light/Dark, EN/ID), and `feature/device` (Repository-backed + BLE scaffolding).
- **Acceptance Criteria:**
  - Every screen wired to ViewModel + Repository (no static-only UI).
  - Active Focus Mode & End Session confirmation verified by UI tests.

### Current Workspace Checkpoint (2026-11-30)
- Phase 1 remains preserved on `migration/phase-1-foundation`; this checkpoint does not repeat Phase 0 or rebuild the foundation.
- An initial repository-backed Compose demo slice now covers Login, Home, Focus Timer, Dashboard, and Device in the `dev` flavor. Focus duration, pause/resume, active-mode navigation hiding, and end confirmation are included.
- Phase 2 is still in progress. Refer to [`ANDROID_DEMO_STATUS.md`](./ANDROID_DEMO_STATUS.md) for implemented scope, outstanding work, and verification limits.

### Phase 3: Website Compatibility & Parity
- **Tasks:**
  1. Update `index.html` & `src/index.css` to `Plus Jakarta Sans` (400–800) and reconcile design tokens.
  2. Refactor web `src/services/*` to use `apiClient.ts` against FastAPI `/api/v1/*` (removing `localStorage` as auth/session source of truth in staging/prod; isolating `Mock*Repository` to dev).
  3. Apply **New Focus Session Spec** to web (`AppShell.tsx` hides nav & `FloatingFocusMate` during `activeSession`; `FocusPage.tsx` removes 60-min cap, adds Pause/Resume, timestamp-based timer, and End Session confirmation dialog + route/back guard).
  4. Verify `npm run lint` and `npm run build` pass cleanly; retire `server.ts` only after FastAPI parity is verified.
- **Acceptance Criteria:**
  - Web app runs against FastAPI with full feature parity and zero mock fallback in production.

### Phase 4: AI, ML, and IoT Integration
- **Tasks:**
  1. Verify unified `POST /api/ai/chat` across Android & Web (error handling for 503/429/timeout).
  2. Evaluate `backend/ml/recommender.py` on real/curated session dataset; keep `available: false` unless evaluation meets threshold.
  3. Implement Android BLE GATT client (`core/ble`) and backend MQTT subscriber for ESP32 FL-01; test with physical hardware (or clearly labeled dev simulator if hardware unavailable).
- **Acceptance Criteria:**
  - Honest status reporting for AI, ML, and hardware; no simulated telemetry disguised as real hardware.

### Phase 5: End-to-End QA & Release Readiness
- **Tasks:**
  1. Cross-platform sync tests (same account logged into Android & Web).
  2. Timer accuracy & process-kill recovery tests on Android emulator/device.
  3. Security & user isolation audit (no secrets in APK/web bundle).
  4. Final builds & test reports for Android, Web, and Backend.

---

## 2. Open Decisions (To Confirm Before/During Implementation)

1. **Website Focus Scope:** Should the React website retain the full Focus Timer flow (with the new distraction-free Active Focus Mode) in addition to Dashboard/Analytics? *(Recommended: Yes, keep full parity as planned in Phase 3.)*
2. **Android Process-Kill Timer Behavior:** If Android OS kills the process despite `ForegroundService`, should recovery resume from the last persisted Room timestamp (`startedAtEpochMs`)? *(Recommended: Yes, timestamp-based recovery.)*
3. **Phone Lifted from Dock Rule:** When FL-01 detects phone lifted during an active session, keep current behavior (tolerance countdown → `Interrupted` if not returned) or switch to auto-pause? *(Current code uses tolerance countdown → `Interrupted`.)*
4. **FocusMate Cross-Device History:** Should FocusMate conversations sync across Android & Web via PostgreSQL? *(Recommended: Yes, via `/api/v1/ai/conversations`.)*
5. **Email Provider & Hosting:** Which SMTP/email provider (e.g., Resend, SendGrid, Postmark) and PostgreSQL/MQTT host (e.g., Supabase + EMQX Cloud) will be used for staging/production?
6. **Android Min SDK:** Confirm `minSdk = 26` (Android 8.0) and `targetSdk = 35`.
7. **ML Dataset & Hardware Availability:** Confirm whether real ESP32 FL-01 hardware and a labeled session dataset are available for Phase 4 physical testing.
