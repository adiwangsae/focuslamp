package com.focuslamp.app.domain.repository

import com.focuslamp.app.domain.model.ActiveSessionRuntime
import com.focuslamp.app.domain.model.ActiveSessionState
import com.focuslamp.app.domain.model.AchievementStatus
import com.focuslamp.app.domain.model.ChatMessage
import com.focuslamp.app.domain.model.DeviceState
import com.focuslamp.app.domain.model.FocusSession
import com.focuslamp.app.domain.model.LevelInfo
import com.focuslamp.app.domain.model.SessionStatus
import com.focuslamp.app.domain.model.StreakInfo
import com.focuslamp.app.domain.model.UserPreferences
import com.focuslamp.app.domain.model.UserProfile
import kotlinx.coroutines.flow.Flow

sealed interface RepoResult<out T> {
    data class Success<T>(val data: T) : RepoResult<T>
    data class Error(val message: String, val code: String? = null) : RepoResult<Nothing>
}

interface AuthRepository {
    val currentUser: Flow<UserProfile?>
    suspend fun login(email: String, password: String): RepoResult<UserProfile>
    suspend fun register(name: String, email: String, password: String, language: String): RepoResult<UserProfile>
    suspend fun logout()
    suspend fun updatePreferences(patch: UserPreferences): RepoResult<UserProfile>
}

interface SessionRepository {
    val activeSession: Flow<ActiveSessionRuntime?>
    val sessions: Flow<List<FocusSession>>
    suspend fun refreshSessions(): RepoResult<List<FocusSession>>
    suspend fun recoverActiveSession(): ActiveSessionRuntime?
    suspend fun startSession(plannedMinutes: Int, subjectTag: String): RepoResult<ActiveSessionRuntime>
    suspend fun pauseSession(): RepoResult<ActiveSessionRuntime>
    suspend fun resumeSession(): RepoResult<ActiveSessionRuntime>
    suspend fun updateSessionState(state: ActiveSessionState): RepoResult<ActiveSessionRuntime>
    suspend fun completeSession(status: SessionStatus, reflection: String? = null): RepoResult<FocusSession>
}

interface GamificationRepository {
    suspend fun getSummary(tz: String): RepoResult<Triple<LevelInfo, StreakInfo, List<AchievementStatus>>>
}

interface DeviceRepository {
    val deviceState: Flow<DeviceState>
    suspend fun refreshDevice(): RepoResult<DeviceState>
    suspend fun updateLamp(lampOn: Boolean?, brightness: Int?, colorTempK: Int?): RepoResult<DeviceState>
}

interface AiRepository {
    suspend fun sendMessage(message: String, language: String, conversationId: String? = null): RepoResult<ChatMessage>
}
