# FocusLamp — Android Native Architecture (`ANDROID_ARCHITECTURE.md`)

**Platform:** Android Native (Primary Platform)  
**Language & UI:** Kotlin, Jetpack Compose, Material 3  
**Architecture:** Clean MVVM + Repository Pattern in a single Android app module with feature packages
**Min SDK / Target SDK:** Min SDK 26 (Android 8.0) / Target SDK 35 (Android 15) *(Open Decision: confirm exact minSdk)*

---

## 1. Technology Stack

| Layer | Choice | Rationale |
|---|---|---|
| UI | Jetpack Compose + Material 3 | Native declarative UI, adaptive layouts, smooth animations |
| Navigation | Navigation Compose (string routes in the P0 shell) | P0 routes cover Focus, Dashboard, Home, Device, and Profile; typed routes and auth deep links remain future work |
| State Management | `ViewModel` + `StateFlow` / `SharedFlow` | Lifecycle-aware, unidirectional data flow |
| Dependency Injection | Hilt (`dagger.hilt`) | Standard Android DI; cleanly swaps `Mock*Repository` vs `Api*Repository` via BuildConfig/Flavors |
| Networking | Retrofit + OkHttp + Kotlinx Serialization | Consistent REST client with Auth Interceptor (JWT refresh) |
| Local Persistence | Room (SQLite) + Preferences DataStore + EncryptedSharedPreferences | Room for offline session queue & cache; DataStore for theme/language; EncryptedSharedPreferences/Keystore for JWT tokens |
| Background Timer | Android `ForegroundService` (`specialUse` / `dataSync`) + `AlarmManager` / Timestamp-based calculation | Prevents OS sleep from breaking focus timer; survives app backgrounding and process death |
| Hardware / IoT | Android BLE API (`BluetoothLeScanner`, `BluetoothGatt`) | Direct BLE pairing & GATT telemetry with ESP32 FL-01 |

---

## 2. Package & Module Structure

The tree below is the intended feature structure. P0 currently keeps the existing demo screens and the new shell under `feature/demo`; the other feature packages are not yet implemented.

```text
android/app/src/main/java/com/focuslamp/app/
├── FocusLampApplication.kt          # @HiltAndroidApp
├── MainActivity.kt                  # Edge-to-edge Compose host + DeepLink + Theme
├── core/
│   ├── common/                      # Result wrapper, DispatcherProvider, DateTimeUtils
│   ├── designsystem/                # Theme.kt, Color.kt, Type.kt (Google Sans), Components
│   ├── network/                     # Retrofit setup, AuthInterceptor, ApiErrorParser
│   ├── database/                    # RoomDatabase, DAOs, Entities (PendingSessionEntity, etc.)
│   ├── datastore/                   # UserPreferencesDataStore, TokenStorage
│   └── ble/                         # BleManager, FL01GattProfile, BleConnectionState
├── domain/
│   ├── model/                       # User, FocusSession, ActiveSessionState, Device, Achievement, Streak, ChatMessage
│   └── repository/                  # Interfaces: AuthRepository, SessionRepository, AnalyticsRepository,
│                                    # DeviceRepository, GamificationRepository, AiRepository, NotificationRepository
├── data/
│   ├── repository/                  # Api*Repository implementations (production/staging)
│   └── mock/                        # Mock*Repository implementations + ScenarioFixtures (dev/test flavor ONLY)
└── feature/
    ├── auth/                        # AuthLanding, Login, Register, VerifyEmail, ForgotPassword, ResetPassword
    ├── onboarding/                  # OnboardingScreen + ViewModel
    ├── home/                        # HomeScreen + NotificationSheet
    ├── focus/                       # FocusSetup, ActiveFocusScreen, SessionSummary, FocusForegroundService
    ├── dashboard/                   # DashboardScreen, Charts, SessionHistory, CSV Export
    ├── device/                      # DeviceScreen, BLE Scan/Pair sheet, Lamp Controls
    ├── achievement/                 # AchievementScreen (26 badges, 5 categories)
    ├── focusmate/                   # FocusMateScreen (chat threads, suggested prompts, error/retry)
    └── profile/                     # ProfileScreen (edit profile, preferences, theme, language, logout)
```

---

## 3. Design System Tokens (`core/designsystem`)

- **Typography:** Google Sans (Weights `400`, `500`, `600`, `700`) bundled in `res/font/`. Tabular numerals (`fontFeatureSettings = "tnum"`) for timers and stats.
- **Light Theme:** Primary `#0028B3`, Secondary `#1746C8`, Soft Blue `#EAF0FC`, Background `#F5F7FB`, Surface `#FFFFFF`, OnBackground/Main Text `#252B38`.
- **Dark Theme:** Primary `#8BA8FF`, Secondary `#5479E8`, Soft Blue `#202B42`, Background `#111827`, Surface `#1C2638`, OnBackground/Main Text `#F3F5FA`.
- **Accent (restrained):** Warm `#F5C26B`, Warm Glow `#FFE8B8`.

---

## 4. Lifecycle-Aware Focus Timer & Recovery Design

1. **Timestamp-Based State (Not `delay(1000)` accumulation):**
   - `ActiveSessionEntity` persisted in Room immediately on start: `sessionId`, `plannedMinutes`, `startedAtEpochMs`, `pausedAtEpochMs`, `accumulatedPausedMs`, `accumulatedAwayMs`, `state` (`FOCUSING`, `PAUSED`, `AWAY`, `PHONE_LIFTED`, `CONNECTION_LOST`), `subjectTag`.
   - Remaining time is computed dynamically:  
     `elapsedFocusMs = (nowEpochMs - startedAtEpochMs) - accumulatedPausedMs - accumulatedAwayMs`  
     `remainingSeconds = max(0, plannedMinutes * 60 - floor(elapsedFocusMs / 1000))`
2. **Foreground Service (`FocusTimerService`):**
   - Displays a persistent notification with live chronometer/countdown and Pause/Resume action.
   - Emits `StateFlow` updates to `FocusViewModel` while UI is visible.
3. **Process Death & Restart Recovery:**
   - On app launch, `FocusRepository` checks Room for an unfinalized `ActiveSessionEntity`.
   - If found and `remainingSeconds > 0`, restores the active session screen.
   - If `remainingSeconds == 0` while the process was dead, prompts/finalizes cleanly using the planned completion timestamp.
   - *Note:* Background execution reliability must be verified on physical Android devices (Doze mode / OEM battery optimizations) in Phase 5.
4. **Active Mode Navigation & Back Interception:**
   - When `activeSession != null`, `FocusLampNavHost` hides `NavigationBar` / `NavigationRail`.
   - `BackHandler(enabled = true)` intercepts system back press/gesture and opens the confirmation `AlertDialog`: *"Apakah Anda yakin ingin mengakhiri sesi?"*.

---

## 5. Build Variants & Repository Isolation

- `dev` (`BuildConfig.USE_MOCK_DATA = true` configurable via developer scenario switcher): binds `MockSessionRepository`, `MockDeviceRepository`, etc.
- `staging` / `prod` (`BuildConfig.USE_MOCK_DATA = false`): strictly binds `Api*Repository` via Hilt. **Zero silent fallback to mock data on API failure**; network/server errors surface explicit error UI states.
