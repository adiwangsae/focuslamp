package com.focuslamp.app.domain.model

enum class AppLanguage { EN, ID }
enum class ThemeMode { LIGHT, DARK }

enum class SessionStatus {
    COMPLETED,
    INTERRUPTED,
    ABANDONED,
    MANUALLY_ENDED,
}

enum class ActiveSessionState {
    FOCUSING,
    PAUSED,
    AWAY,
    PHONE_LIFTED,
    RECONNECTING,
    CONNECTION_LOST,
}

data class UserPreferences(
    val language: AppLanguage = AppLanguage.EN,
    val theme: ThemeMode = ThemeMode.LIGHT,
    val defaultFocusMinutes: Int = 25,
    val dailyTargetMinutes: Int = 60,
    val notificationsEnabled: Boolean = true,
    val soundCuesEnabled: Boolean = true,
    val studyRemindersEnabled: Boolean = true,
    val notificationRetention: String = "1m",
    val phoneLiftToleranceSeconds: Int = 10,
)

data class UserProfile(
    val id: String,
    val name: String,
    val email: String,
    val emailVerified: Boolean,
    val major: String,
    val roleLabel: String,
    val onboardingCompleted: Boolean,
    val preferences: UserPreferences,
    val isMockData: Boolean = false,
)

data class ActiveSessionRuntime(
    val sessionId: String,
    val plannedMinutes: Int,
    val subjectTag: String,
    val state: ActiveSessionState,
    val startedAtEpochMs: Long,
    val pausedAtEpochMs: Long? = null,
    val accumulatedPausedSeconds: Long = 0L,
    val awaySeconds: Long = 0L,
    val awayEvents: Int = 0,
    val phoneLiftEvents: Int = 0,
    val disconnectEvents: Int = 0,
) {
    /**
     * Timestamp-based calculation so timer remains accurate across backgrounding and process recovery.
     * Supports any positive plannedMinutes without a 60-minute cap.
     */
    fun computeElapsedFocusSeconds(nowEpochMs: Long = System.currentTimeMillis()): Long {
        val totalWallSeconds = ((nowEpochMs - startedAtEpochMs).coerceAtLeast(0L)) / 1000L
        val currentPauseSeconds = if (pausedAtEpochMs != null && (state == ActiveSessionState.PAUSED || state == ActiveSessionState.AWAY)) {
            ((nowEpochMs - pausedAtEpochMs).coerceAtLeast(0L)) / 1000L
        } else 0L
        return (totalWallSeconds - accumulatedPausedSeconds - currentPauseSeconds - awaySeconds).coerceAtLeast(0L)
    }

    fun computeRemainingSeconds(nowEpochMs: Long = System.currentTimeMillis()): Long {
        val plannedSeconds = plannedMinutes.toLong() * 60L
        return (plannedSeconds - computeElapsedFocusSeconds(nowEpochMs)).coerceAtLeast(0L)
    }
}

data class FocusSession(
    val id: String,
    val userId: String,
    val localDate: String,
    val startTime: String,
    val startedAtIso: String,
    val endedAtIso: String,
    val plannedMinutes: Int,
    val actualFocusSeconds: Int,
    val awaySeconds: Int,
    val awayEvents: Int,
    val phoneLiftEvents: Int,
    val disconnectEvents: Int,
    val status: SessionStatus,
    val xpEarned: Int,
    val subjectTag: String,
    val reflection: String? = null,
    val isMockData: Boolean = false,
)

data class DeviceState(
    val deviceId: String,
    val deviceName: String,
    val firmwareVersion: String,
    val connected: Boolean,
    val connectionStatus: String,
    val lampOn: Boolean,
    val lampBrightness: Int,
    val lampColorTempK: Int,
    val phoneDocked: Boolean,
    val userPresent: Boolean,
    val ambientLightLux: Float,
    val signalStrengthDbm: Int,
    val dndActive: Boolean,
    val lastSyncAt: String,
    val isSimulated: Boolean = false,
)

data class StreakInfo(
    val currentStreak: Int,
    val longestStreak: Int,
    val todayFocusMinutes: Int,
    val todayQualified: Boolean,
    val recoveriesRemaining: Int,
)

data class LevelInfo(
    val level: Int,
    val currentXp: Int,
    val progressPercent: Int,
    val xpToNextLevel: Int,
)

data class AchievementStatus(
    val id: String,
    val category: String,
    val titleEn: String,
    val titleId: String,
    val descriptionEn: String,
    val descriptionId: String,
    val target: Int,
    val progress: Int,
    val unlocked: Boolean,
)

data class ChatMessage(
    val id: String,
    val role: String,
    val content: String,
    val timestampIso: String,
    val isError: Boolean = false,
    val errorCode: String? = null,
)
