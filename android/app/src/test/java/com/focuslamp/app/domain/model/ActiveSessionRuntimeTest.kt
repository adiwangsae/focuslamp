package com.focuslamp.app.domain.model

import org.junit.Assert.assertEquals
import org.junit.Test

class ActiveSessionRuntimeTest {
    @Test
    fun remainingTimeSupportsFocusSessionsLongerThanOneHour() {
        val session = ActiveSessionRuntime(
            sessionId = "test",
            plannedMinutes = 90,
            subjectTag = "Study",
            state = ActiveSessionState.FOCUSING,
            startedAtEpochMs = 0L,
        )

        assertEquals(5_400L, session.computeRemainingSeconds(nowEpochMs = 0L))
    }

    @Test
    fun pausedTimeDoesNotReduceRemainingFocusTime() {
        val session = ActiveSessionRuntime(
            sessionId = "test",
            plannedMinutes = 1,
            subjectTag = "Study",
            state = ActiveSessionState.PAUSED,
            startedAtEpochMs = 0L,
            pausedAtEpochMs = 30_000L,
        )

        assertEquals(30L, session.computeRemainingSeconds(nowEpochMs = 90_000L))
    }
}
