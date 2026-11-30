package com.focuslamp.app.core.database

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import com.focuslamp.app.domain.model.ActiveSessionRuntime
import com.focuslamp.app.domain.model.ActiveSessionState

@Entity(tableName = "active_sessions")
data class ActiveSessionEntity(
    @PrimaryKey val sessionId: String,
    val plannedMinutes: Int,
    val subjectTag: String,
    val state: String,
    val startedAtEpochMs: Long,
    val pausedAtEpochMs: Long?,
    val accumulatedPausedSeconds: Long,
    val awaySeconds: Long,
    val awayEvents: Int,
    val phoneLiftEvents: Int,
    val disconnectEvents: Int,
) {
    fun toDomain(): ActiveSessionRuntime = ActiveSessionRuntime(
        sessionId = sessionId,
        plannedMinutes = plannedMinutes,
        subjectTag = subjectTag,
        state = ActiveSessionState.valueOf(state),
        startedAtEpochMs = startedAtEpochMs,
        pausedAtEpochMs = pausedAtEpochMs,
        accumulatedPausedSeconds = accumulatedPausedSeconds,
        awaySeconds = awaySeconds,
        awayEvents = awayEvents,
        phoneLiftEvents = phoneLiftEvents,
        disconnectEvents = disconnectEvents,
    )

    companion object {
        fun fromDomain(model: ActiveSessionRuntime): ActiveSessionEntity = ActiveSessionEntity(
            sessionId = model.sessionId,
            plannedMinutes = model.plannedMinutes,
            subjectTag = model.subjectTag,
            state = model.state.name,
            startedAtEpochMs = model.startedAtEpochMs,
            pausedAtEpochMs = model.pausedAtEpochMs,
            accumulatedPausedSeconds = model.accumulatedPausedSeconds,
            awaySeconds = model.awaySeconds,
            awayEvents = model.awayEvents,
            phoneLiftEvents = model.phoneLiftEvents,
            disconnectEvents = model.disconnectEvents,
        )
    }
}

@Dao
interface ActiveSessionDao {
    @Query("SELECT * FROM active_sessions LIMIT 1")
    suspend fun getActiveSession(): ActiveSessionEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: ActiveSessionEntity)

    @Query("DELETE FROM active_sessions")
    suspend fun clear()
}

@Database(entities = [ActiveSessionEntity::class], version = 1, exportSchema = false)
abstract class FocusLampDatabase : RoomDatabase() {
    abstract fun activeSessionDao(): ActiveSessionDao
}
