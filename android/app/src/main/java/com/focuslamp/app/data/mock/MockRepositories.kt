package com.focuslamp.app.data.mock

import com.focuslamp.app.core.database.ActiveSessionDao
import com.focuslamp.app.core.database.ActiveSessionEntity
import com.focuslamp.app.domain.model.ActiveSessionRuntime
import com.focuslamp.app.domain.model.ActiveSessionState
import com.focuslamp.app.domain.model.AppLanguage
import com.focuslamp.app.domain.model.ChatMessage
import com.focuslamp.app.domain.model.DeviceState
import com.focuslamp.app.domain.model.FocusSession
import com.focuslamp.app.domain.model.SessionStatus
import com.focuslamp.app.domain.model.ThemeMode
import com.focuslamp.app.domain.model.UserPreferences
import com.focuslamp.app.domain.model.UserProfile
import com.focuslamp.app.domain.repository.AiRepository
import com.focuslamp.app.domain.repository.AuthRepository
import com.focuslamp.app.domain.repository.DeviceRepository
import com.focuslamp.app.domain.repository.RepoResult
import com.focuslamp.app.domain.repository.SessionRepository
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.time.Instant
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Development/Testing Mock Repositories.
 * Bound ONLY when BuildConfig.USE_MOCK_DATA == true. Never used as a silent fallback in production.
 */
@Singleton
class DevScenarioHolder @Inject constructor() {
    var currentScenario: DevScenario = DevScenario.ACTIVE_STUDENT
}

@Singleton
class MockAuthRepository @Inject constructor(
    private val scenarioHolder: DevScenarioHolder,
) : AuthRepository {
    private val _user = MutableStateFlow<UserProfile?>(
        UserProfile(
            id = "dev_usr_001",
            name = "Nadia (Dev Mock)",
            email = "dev@focuslamp.local",
            emailVerified = true,
            major = "Computer Science",
            roleLabel = "FocusLamp Dev Member",
            onboardingCompleted = true,
            preferences = UserPreferences(language = AppLanguage.ID, theme = ThemeMode.LIGHT),
            isMockData = true,
        )
    )
    override val currentUser: Flow<UserProfile?> = _user.asStateFlow()

    override suspend fun login(email: String, password: String): RepoResult<UserProfile> {
        if (scenarioHolder.currentScenario == DevScenario.ERROR_STATE) {
            return RepoResult.Error("Simulated network error [DEV]", "NETWORK_ERROR")
        }
        val profile = _user.value ?: return RepoResult.Error("No mock user")
        return RepoResult.Success(profile)
    }

    override suspend fun register(name: String, email: String, password: String, language: String): RepoResult<UserProfile> {
        val created = UserProfile(
            id = "dev_usr_${System.currentTimeMillis()}",
            name = "$name (Dev Mock)",
            email = email,
            emailVerified = false,
            major = "",
            roleLabel = "FocusLamp Dev Member",
            onboardingCompleted = false,
            preferences = UserPreferences(language = if (language == "id") AppLanguage.ID else AppLanguage.EN),
            isMockData = true,
        )
        _user.value = created
        return RepoResult.Success(created)
    }

    override suspend fun logout() {
        _user.value = null
    }

    override suspend fun updatePreferences(patch: UserPreferences): RepoResult<UserProfile> {
        val current = _user.value ?: return RepoResult.Error("Not signed in")
        val updated = current.copy(preferences = patch)
        _user.value = updated
        return RepoResult.Success(updated)
    }
}

@Singleton
class MockSessionRepository @Inject constructor(
    private val activeSessionDao: ActiveSessionDao,
    private val scenarioHolder: DevScenarioHolder,
) : SessionRepository {
    private val _active = MutableStateFlow<ActiveSessionRuntime?>(null)
    private val _sessions = MutableStateFlow<List<FocusSession>>(seedSessions(DevScenario.ACTIVE_STUDENT))

    override val activeSession: Flow<ActiveSessionRuntime?> = _active.asStateFlow()
    override val sessions: Flow<List<FocusSession>> = _sessions.asStateFlow()

    override suspend fun refreshSessions(): RepoResult<List<FocusSession>> {
        if (scenarioHolder.currentScenario == DevScenario.LOADING_STATE) delay(1200)
        if (scenarioHolder.currentScenario == DevScenario.ERROR_STATE) {
            return RepoResult.Error("Simulated API 500 error [DEV]", "HTTP_500")
        }
        val list = seedSessions(scenarioHolder.currentScenario)
        _sessions.value = list
        return RepoResult.Success(list)
    }

    override suspend fun recoverActiveSession(): ActiveSessionRuntime? {
        val entity = activeSessionDao.getActiveSession() ?: return null
        val domain = entity.toDomain()
        _active.value = domain
        return domain
    }

    override suspend fun startSession(plannedMinutes: Int, subjectTag: String): RepoResult<ActiveSessionRuntime> {
        if (plannedMinutes < 1 || plannedMinutes > 480) {
            return RepoResult.Error("Duration must be between 1 and 480 minutes.", "INVALID_DURATION")
        }
        val runtime = ActiveSessionRuntime(
            sessionId = "dev_sess_${System.currentTimeMillis()}",
            plannedMinutes = plannedMinutes,
            subjectTag = subjectTag.ifBlank { "General Study" },
            state = ActiveSessionState.FOCUSING,
            startedAtEpochMs = System.currentTimeMillis(),
        )
        activeSessionDao.upsert(ActiveSessionEntity.fromDomain(runtime))
        _active.value = runtime
        return RepoResult.Success(runtime)
    }

    override suspend fun pauseSession(): RepoResult<ActiveSessionRuntime> {
        val curr = _active.value ?: return RepoResult.Error("No active session")
        if (curr.state == ActiveSessionState.PAUSED) return RepoResult.Success(curr)
        val paused = curr.copy(state = ActiveSessionState.PAUSED, pausedAtEpochMs = System.currentTimeMillis())
        activeSessionDao.upsert(ActiveSessionEntity.fromDomain(paused))
        _active.value = paused
        return RepoResult.Success(paused)
    }

    override suspend fun resumeSession(): RepoResult<ActiveSessionRuntime> {
        val curr = _active.value ?: return RepoResult.Error("No active session")
        val pausedAt = curr.pausedAtEpochMs
        val addedPause = if (pausedAt != null) ((System.currentTimeMillis() - pausedAt).coerceAtLeast(0L)) / 1000L else 0L
        val resumed = curr.copy(
            state = ActiveSessionState.FOCUSING,
            pausedAtEpochMs = null,
            accumulatedPausedSeconds = curr.accumulatedPausedSeconds + addedPause,
        )
        activeSessionDao.upsert(ActiveSessionEntity.fromDomain(resumed))
        _active.value = resumed
        return RepoResult.Success(resumed)
    }

    override suspend fun updateSessionState(state: ActiveSessionState): RepoResult<ActiveSessionRuntime> {
        val curr = _active.value ?: return RepoResult.Error("No active session")
        val next = curr.copy(
            state = state,
            phoneLiftEvents = if (state == ActiveSessionState.PHONE_LIFTED) curr.phoneLiftEvents + 1 else curr.phoneLiftEvents,
            disconnectEvents = if (state == ActiveSessionState.CONNECTION_LOST) curr.disconnectEvents + 1 else curr.disconnectEvents,
        )
        activeSessionDao.upsert(ActiveSessionEntity.fromDomain(next))
        _active.value = next
        return RepoResult.Success(next)
    }

    override suspend fun completeSession(status: SessionStatus, reflection: String?): RepoResult<FocusSession> {
        val curr = _active.value ?: return RepoResult.Error("No active session")
        val actualSeconds = curr.computeElapsedFocusSeconds().toInt()
        val xp = (actualSeconds / 60) + if (status == SessionStatus.COMPLETED && actualSeconds >= 60) 5 else 0
        val record = FocusSession(
            id = curr.sessionId,
            userId = "dev_usr_001",
            localDate = LocalDate.now().toString(),
            startTime = "10:00",
            startedAtIso = Instant.ofEpochMilli(curr.startedAtEpochMs).toString(),
            endedAtIso = Instant.now().toString(),
            plannedMinutes = curr.plannedMinutes,
            actualFocusSeconds = actualSeconds,
            awaySeconds = curr.awaySeconds.toInt(),
            awayEvents = curr.awayEvents,
            phoneLiftEvents = curr.phoneLiftEvents,
            disconnectEvents = curr.disconnectEvents,
            status = status,
            xpEarned = xp,
            subjectTag = curr.subjectTag,
            reflection = reflection,
            isMockData = true,
        )
        activeSessionDao.clear()
        _active.value = null
        _sessions.value = listOf(record) + _sessions.value
        return RepoResult.Success(record)
    }

    companion object {
        fun seedSessions(scenario: DevScenario): List<FocusSession> = when (scenario) {
            DevScenario.FRESH_ACCOUNT, DevScenario.EMPTY_STATE -> emptyList()
            DevScenario.INCONSISTENT_STUDENT -> listOf(
                FocusSession("dev_s1", "dev_usr_001", LocalDate.now().minusDays(4).toString(), "19:00", "", "", 45, 20 * 60, 120, 1, 2, 0, SessionStatus.INTERRUPTED, 20, "Calculus", isMockData = true),
                FocusSession("dev_s2", "dev_usr_001", LocalDate.now().minusDays(1).toString(), "20:00", "", "", 25, 25 * 60, 0, 0, 0, 0, SessionStatus.COMPLETED, 30, "Physics", isMockData = true),
            )
            else -> listOf(
                // Includes a 90-minute block to verify >60m support
                FocusSession("dev_s1", "dev_usr_001", LocalDate.now().toString(), "09:00", "", "", 90, 90 * 60, 0, 0, 0, 0, SessionStatus.COMPLETED, 95, "Algorithms", isMockData = true),
                FocusSession("dev_s2", "dev_usr_001", LocalDate.now().minusDays(1).toString(), "14:00", "", "", 45, 45 * 60, 0, 0, 0, 0, SessionStatus.COMPLETED, 50, "System Design", isMockData = true),
            )
        }
    }
}

@Singleton
class MockDeviceRepository @Inject constructor(
    private val scenarioHolder: DevScenarioHolder,
) : DeviceRepository {
    private val _device = MutableStateFlow(
        DeviceState(
            deviceId = "DEV-SIM-FL01",
            deviceName = "FocusLamp FL-01 [Simulated]",
            firmwareVersion = "1.0.0-dev",
            connected = false,
            connectionStatus = "Disconnected",
            lampOn = false,
            lampBrightness = 0,
            lampColorTempK = 4000,
            phoneDocked = false,
            userPresent = false,
            ambientLightLux = 0f,
            signalStrengthDbm = 0,
            dndActive = false,
            lastSyncAt = "",
            isSimulated = true,
        )
    )
    override val deviceState: Flow<DeviceState> = _device.asStateFlow()

    override suspend fun refreshDevice(): RepoResult<DeviceState> {
        val isConn = scenarioHolder.currentScenario == DevScenario.CONNECTED_DEVICE
        val next = _device.value.copy(
            connected = isConn,
            connectionStatus = if (isConn) "Connected (Simulated)" else "Disconnected",
            lampOn = isConn,
            lampBrightness = if (isConn) 70 else 0,
            phoneDocked = isConn,
            userPresent = isConn,
            ambientLightLux = if (isConn) 360f else 0f,
            signalStrengthDbm = if (isConn) -55 else 0,
            lastSyncAt = Instant.now().toString(),
            isSimulated = true,
        )
        _device.value = next
        return RepoResult.Success(next)
    }

    override suspend fun updateLamp(lampOn: Boolean?, brightness: Int?, colorTempK: Int?): RepoResult<DeviceState> {
        val next = _device.value.copy(
            lampOn = lampOn ?: _device.value.lampOn,
            lampBrightness = brightness ?: _device.value.lampBrightness,
            lampColorTempK = colorTempK ?: _device.value.lampColorTempK,
            lastSyncAt = Instant.now().toString(),
            isSimulated = true,
        )
        _device.value = next
        return RepoResult.Success(next)
    }
}

@Singleton
class MockAiRepository @Inject constructor(
    private val scenarioHolder: DevScenarioHolder,
) : AiRepository {
    override suspend fun sendMessage(message: String, language: String, conversationId: String?): RepoResult<ChatMessage> {
        if (scenarioHolder.currentScenario == DevScenario.AI_UNAVAILABLE) {
            return RepoResult.Error(
                message = if (language == "id") "Layanan AI sementara tidak tersedia." else "AI service temporarily unavailable.",
                code = "AI_UNAVAILABLE",
            )
        }
        return RepoResult.Success(
            ChatMessage(
                id = "dev_ai_${System.currentTimeMillis()}",
                role = "assistant",
                content = "[DEV MOCK] Received: $message",
                timestampIso = Instant.now().toString(),
            )
        )
    }
}
