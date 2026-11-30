# FocusLamp — Backend Architecture (`BACKEND_ARCHITECTURE.md`)

**Target Stack:** Python 3.11+, FastAPI, PostgreSQL, SQLAlchemy 2.0 (async), Alembic (migrations), Pydantic v2, Uvicorn.

---

## 1. Consolidation Strategy (Express `server.ts` → FastAPI)

1. **Inventory of `server.ts`:**
   - `GET /api/health`: Health + AI key configuration status.
   - `POST /api/ai/chat`: Calls `@google/genai` (`gemini-4-hydrogen`) with `buildSystemInstruction(language, contextSummary)` and sanitized `history` (last 8 turns, alternating user/model).
   - Static/Vite SPA serving for web dev/prod.
2. **Migration Plan:**
   - Port `GET /api/health` and `POST /api/ai/chat` (using `google-genai` Python SDK) into `backend/routers/ai.py` with identical truthfulness rules, error codes (`AI_UNAVAILABLE`, `AI_RATE_LIMITED`, `AI_EMPTY_RESPONSE`, `INVALID_REQUEST`), and timeout handling.
   - Keep `server.ts` intact until FastAPI `/api/ai/chat` is tested and verified with the React web app. Thereafter, Vite serves the web frontend in dev (proxying `/api/*` to FastAPI) and FastAPI serves as the single unified API for both Android and Web.

---

## 2. Target Backend Directory Structure

```text
backend/
├── app/
│   ├── main.py              # FastAPI app, CORS, lifespan, exception handlers
│   ├── config.py            # Pydantic BaseSettings (DATABASE_URL, JWT_SECRET, GEMINI_API_KEY, MQTT_*)
│   ├── database.py          # Async SQLAlchemy engine & session dependency
│   └── security.py          # Argon2/bcrypt password hashing, JWT access & refresh tokens, get_current_user
├── models/                  # SQLAlchemy ORM models
│   ├── user.py              # User, UserPreferences, AuthToken
│   ├── session.py           # FocusSession, ActiveSessionState
│   ├── device.py            # Device, DeviceOwnership, DeviceTelemetry
│   ├── gamification.py      # UserAchievement, StreakState
│   ├── notification.py      # Notification
│   └── ai.py                # ChatConversation, ChatMessage, AiRequestLog
├── schemas/                 # Pydantic v2 request/response schemas (versioned / v1)
├── repositories/            # Data access layer (enforcing user_id ownership on every query)
├── services/                # Business logic (auth, session, gamification, analytics, ai_provider, mqtt_worker)
├── routers/                 # auth.py, users.py, sessions.py, analytics.py, gamification.py,
│                            # devices.py, ai.py, ml.py, notifications.py
├── ml/
│   └── recommender.py       # Evaluated recommendation pipeline (only enabled when dataset & metrics pass)
├── alembic/                 # Database migrations (non-destructive)
└── tests/                   # pytest + httpx AsyncClient tests (auth, user isolation, sessions, streak, AI)
```

---

## 3. PostgreSQL Data Model & Ownership Rules

Every private table (`focus_sessions`, `active_sessions`, `devices`, `device_telemetry`, `user_achievements`, `notifications`, `chat_conversations`, `chat_messages`) includes a `user_id` foreign key (`users.id`).

- **Authorization Rule:** Every repository query for private data MUST filter by `user_id == current_user.id`. Accessing another user's resource ID returns `403 Forbidden` or `404 Not Found`.
- **Timestamps:** All timestamps stored as `TIMESTAMPTZ` in **UTC**. Streak/daily aggregation accepts the user's IANA timezone (e.g., `Asia/Jakarta`) or explicit local date validated against UTC bounds.
- **Password & Token Security:**
  - Passwords hashed server-side with `argon2` or `bcrypt` (never trusting client-side hashes).
  - Email verification & password reset tokens stored as SHA-256 hashes in `auth_tokens` with `expires_at` and `used_at`.
  - `GEMINI_API_KEY` and MQTT credentials stored exclusively in server environment variables.

---

## 4. AI, ML, and IoT Integration Architecture

### 4.1 FocusMate AI
- Single endpoint `POST /api/ai/chat` shared by Android and Web.
- Server fetches user's verified session/streak/XP/device summary from PostgreSQL (preventing client spoofing of stats) and calls Gemini API.
- On missing API key, timeout, or upstream 429/5xx, returns structured `503`/`429` error — **never** fabricates template responses.

### 4.2 ML Recommendations
- `GET /api/ml/recommendation` checks `completed_sessions >= 5` and whether a trained/evaluated artifact exists.
- Until real user/training data and offline evaluation metrics (e.g., cross-validated accuracy/F1) are verified, returns `available: false` honestly.

### 4.3 IoT (ESP32 FL-01 ↔ MQTT ↔ FastAPI)
- **BLE:** Android connects directly to ESP32 FL-01 for local pairing, Wi-Fi/MQTT provisioning, and low-latency dock/presence events.
- **MQTT:** ESP32 publishes telemetry (`focuslamp/{device_id}/telemetry`) and receives lamp commands (`focuslamp/{device_id}/command`) via EMQX/Mosquitto with per-device credentials.
- **Backend MQTT Subscriber:** Ingests telemetry into `device_telemetry` only for paired/owned devices, updating `devices.last_sync_at` and `connected` status.
- **Honesty Guardrail:** Sensors report only physical measurements (`phone_docked`, `user_present`, `ambient_light_lux`, `lamp_brightness`, `lamp_color_temp_k`). No cognitive attention claims.
