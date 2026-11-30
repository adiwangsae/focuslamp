# FocusLamp — Shared API Contract (`API_CONTRACT.md`)

**Version:** `v1` (Base path: `/api/v1` — with `/api/health` and `/api/ai/chat` compatibility aliases during web transition)  
**Clients:** Android Native (`Retrofit`) & Website React (`apiClient.ts`)  
**Auth Header:** `Authorization: Bearer <access_token>` (except public auth/health endpoints)

---

## 1. Standard Response & Error Envelope

All error responses follow a consistent JSON structure:
```json
{
  "ok": false,
  "code": "AI_UNAVAILABLE",
  "error": "AI service temporarily unavailable.",
  "details": null
}
```

Common HTTP Status Codes: `200`, `201`, `400` (validation), `401` (unauthorized), `403` (forbidden / ownership violation), `404` (not found), `409` (conflict, e.g., email exists), `429` (rate limit), `503` (provider unavailable).

---

## 2. Health & Auth Endpoints (`/api/v1/auth`)

| Method | Path | Auth | Request Body | Response / Notes |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | — | `{ ok, service, aiConfigured, dbConnected, timestamp }` |
| `POST` | `/api/v1/auth/register` | Public | `{ name, email, password, language }` | `201`: `{ user, tokens: { accessToken, refreshToken } }` |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `200`: `{ user, tokens: { accessToken, refreshToken } }` |
| `POST` | `/api/v1/auth/refresh` | Public | `{ refreshToken }` | `200`: `{ accessToken, refreshToken }` |
| `POST` | `/api/v1/auth/logout` | Bearer | `{ refreshToken }` | `200`: `{ ok: true }` |
| `POST` | `/api/v1/auth/verify-email` | Public | `{ token }` | `200`: `{ ok: true, emailVerified: true }` |
| `POST` | `/api/v1/auth/resend-verification` | Bearer | — | `200`: `{ ok: true }` (sends email server-side) |
| `POST` | `/api/v1/auth/forgot-password` | Public | `{ email }` | `200`: `{ ok: true }` (always 200 to avoid email enumeration) |
| `POST` | `/api/v1/auth/reset-password` | Public | `{ token, newPassword }` | `200`: `{ ok: true }` |

---

## 3. User & Preferences (`/api/v1/users`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/users/me` | Bearer | — | `UserProfile` (id, name, email, emailVerified, major, roleLabel, avatarUrl, onboardingCompleted, preferences) |
| `PATCH` | `/api/v1/users/me` | Bearer | `{ name?, major?, email? }` | Updated `UserProfile` (email change triggers verification token) |
| `PATCH` | `/api/v1/users/me/preferences` | Bearer | Partial `UserPreferences` (`language`, `theme`, `defaultFocusMinutes`, `dailyTargetMinutes`, `notificationsEnabled`, `soundCuesEnabled`, `studyRemindersEnabled`, `notificationRetention`, `phoneLiftToleranceSeconds`, `onboardingCompleted?`) | Updated `UserProfile` |

---

## 4. Focus Sessions & Recovery (`/api/v1/sessions`)

> **Timer Rule:** `plannedMinutes` has **no 60-minute cap**. Validated as integer `1 <= plannedMinutes <= 480` (safe technical upper bound of 8 hours).

| Method | Path | Auth | Request / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/sessions` | Bearer | `?limit=50&offset=0&status=&q=` | `{ items: FocusSession[], total: number }` |
| `GET` | `/api/v1/sessions/active` | Bearer | — | `ActiveSessionRuntime \| null` (for cross-device/process recovery) |
| `POST` | `/api/v1/sessions/start` | Bearer | `{ sessionId?, plannedMinutes, subjectTag, startedAtIso }` | `201`: `ActiveSessionRuntime` |
| `PATCH` | `/api/v1/sessions/{id}/state` | Bearer | `{ state, actualFocusSeconds, awaySeconds, awayEvents, phoneLiftEvents, disconnectEvents, pausedAtIso? }` | `ActiveSessionRuntime` (syncs pause/resume/away/lift telemetry) |
| `POST` | `/api/v1/sessions/{id}/complete` | Bearer | `{ status: "Completed" \| "Manually Ended" \| "Interrupted" \| "Abandoned", actualFocusSeconds, awaySeconds, awayEvents, phoneLiftEvents, disconnectEvents, endedAtIso, localDate }` | `200`: `{ session: FocusSession, unlockedAchievements: AchievementStatus[], streak: StreakInfo, levelInfo: LevelInfo }` |
| `PATCH` | `/api/v1/sessions/{id}/reflection` | Bearer | `{ reflection: string }` | `200`: `FocusSession` |

---

## 5. Analytics & Gamification (`/api/v1/analytics`, `/api/v1/gamification`)

| Method | Path | Auth | Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/analytics/summary` | Bearer | `?tz=Asia/Jakarta` | `{ metrics, daily, weekly, monthly, distribution, frequency, insights }` |
| `GET` | `/api/v1/gamification/summary` | Bearer | `?tz=Asia/Jakarta` | `{ totalXp, levelInfo, streakInfo, achievements: AchievementStatus[] }` |
| `POST` | `/api/v1/gamification/facts/{factId}/explored` | Bearer | — | `{ ok: true, factsExploredCount: number }` |

---

## 6. Device & Telemetry (`/api/v1/devices`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/devices` | Bearer | — | `DeviceState[]` (empty if no device paired) |
| `POST` | `/api/v1/devices/pair` | Bearer | `{ deviceId, deviceName, firmwareVersion, pairingToken }` | `201`: `DeviceState` |
| `DELETE` | `/api/v1/devices/{deviceId}` | Bearer | — | `200`: `{ ok: true }` |
| `POST` | `/api/v1/devices/{deviceId}/command` | Bearer | `{ lampOn?, lampBrightness?, lampColorTempK?, dndActive? }` | `200`: `DeviceState` (dispatched via MQTT/BLE) |
| `POST` | `/api/v1/devices/{deviceId}/telemetry` | Bearer / Device | `{ phoneDocked, userPresent, ambientLightLux, signalStrengthDbm, timestampIso }` | `200`: `{ ok: true }` |

---

## 7. FocusMate AI & ML (`/api/v1/ai`, `/api/v1/ml`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/ai/conversations` | Bearer | — | `ChatConversation[]` |
| `POST` | `/api/v1/ai/conversations` | Bearer | `{ title? }` | `201`: `ChatConversation` |
| `POST` | `/api/v1/ai/chat` | Bearer | `{ conversationId?, message, language: "en" \| "id" }` | `200`: `{ ok: true, reply, model, messageId }` or `503`/`429` error envelope |
| `GET` | `/api/v1/ml/recommendation` | Bearer | — | `MlPredictionSummary` (`available: false` until trained & evaluated model is live) |

---

## 8. Notifications (`/api/v1/notifications`)

| Method | Path | Auth | Request / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/notifications` | Bearer | `?category=&unreadOnly=` | `NotificationItem[]` |
| `PATCH` | `/api/v1/notifications/{id}/read` | Bearer | — | `200`: `{ ok: true }` |
| `POST` | `/api/v1/notifications/read-all` | Bearer | — | `200`: `{ ok: true }` |
