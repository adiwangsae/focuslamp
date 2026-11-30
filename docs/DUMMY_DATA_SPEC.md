# FocusLamp — Dummy Data & Environment Isolation Spec (`DUMMY_DATA_SPEC.md`)

---

## 1. Environment Separation Rules

| Environment | Purpose | Data Source | Mock Allowed? |
|---|---|---|---|
| `development` | Local UI/feature development & scenario testing | `Mock*Repository` (switchable) or local FastAPI dev DB | **Yes** (explicitly labeled `[DEV/MOCK]`) |
| `testing` | Automated unit, UI, and integration tests | Deterministic fixtures (`TestFixtures`) | **Yes** |
| `staging` | Pre-production integration with PostgreSQL, Gemini, MQTT | `Api*Repository` → Staging FastAPI | **No** |
| `production` | Live Android & Web users | `Api*Repository` → Production FastAPI | **STRICTLY FORBIDDEN** |

### Guardrails
1. **No Silent Fallback:** In `staging` and `production`, if an API request fails, the Repository MUST return an error state (`Result.Error`), never mock data.
2. **Explicit Tagging:** Every mock user, session, device, and telemetry record carries `isMockData = true` / `environment = "development"`.
3. **No Fake Hardware:** Simulated device telemetry in `development` is clearly badged as `"Simulated (Dev)"` in debug builds and never presented as live ESP32 hardware.
4. **No Production Seeding:** `database/seed/development/` scripts check `FOCUSLAMP_ENV == "development"` and refuse to run in staging/production.

---

## 2. Repository Pattern Interface

Both Android (`domain/repository/*`) and Web (`src/services/repositories/*`) use identical repository contracts:

- `SessionRepository`: `MockSessionRepository` vs `ApiSessionRepository`
- `AuthRepository`: `MockAuthRepository` vs `ApiAuthRepository`
- `DeviceRepository`: `MockDeviceRepository` vs `ApiDeviceRepository`
- `AiRepository`: `MockAiRepository` vs `ApiAiRepository`
- `AnalyticsRepository`: `MockAnalyticsRepository` vs `ApiAnalyticsRepository`
- `GamificationRepository`: `MockGamificationRepository` vs `ApiGamificationRepository`
- `NotificationRepository`: `MockNotificationRepository` vs `ApiNotificationRepository`

---

## 3. Minimum 12 Dummy Data Scenarios

| # | Scenario ID | Profile / State | Expected UI & Business Behavior |
|---|---|---|---|
| 1 | `fresh_account` | Newly registered user, 0 sessions, 0 XP, Level 1, 0/26 achievements, no device | Empty dashboard, 0% daily target, AI notes `< 3` sessions needed for patterns |
| 2 | `active_student` | 18 sessions over 14 days, 25–90 min blocks (testing >60 min!), 10-day streak, Level 3 | Populated charts, >60m sessions rendered accurately, active streak badge |
| 3 | `inconsistent_student` | 6 sessions with 3-day gaps, 2 monthly recoveries used, 2 `Interrupted` sessions | Streak shows `1` or `2` with `1/3` recoveries left; completion rate reflects interruptions |
| 4 | `achievement_progress` | 12 of 26 achievements unlocked, 14 in progress (partial progress bars) | Achievement screen shows accurate `12/26` count and progress percentages |
| 5 | `connected_device` | Simulated FL-01 connected (`-54 dBm`, `phoneDocked: true`, `userPresent: true`, `380 lux`, `4000K`) | Device screen shows simulated badge + live controls; Focus allows start |
| 6 | `disconnected_device` | Paired FL-01 currently offline (`lastSyncAt` 2 hours ago, `connected: false`) | Shows last sync timestamp + offline badge; Focus runs in Software Timer mode |
| 7 | `connection_drop` | Active session transitions `FOCUSING` → `RECONNECTING` → `CONNECTION_LOST` | Timer continues safely; banner explains session is not auto-terminated |
| 8 | `ai_available` | Mock AI provider returns deterministic dev-tagged study coaching | FocusMate displays reply cleanly without error banner |
| 9 | `ai_unavailable` | Mock AI provider simulates HTTP `503` / `AI_UNAVAILABLE` | FocusMate displays honest unavailable error + Retry button |
| 10 | `empty_state` | Empty search filter on Dashboard, 0 notifications, 0 AI threads | `EmptyState` primitive rendered cleanly without broken charts |
| 11 | `loading_state` | Simulated 1500ms network latency across Home, Dashboard, FocusMate | Skeleton loaders (`fl-skeleton` / Compose shimmer) shown without layout shift |
| 12 | `error_state` | Simulated HTTP `500` / network timeout on Session list & Analytics | Honest error banner with Retry action; **no fallback to mock data** |
