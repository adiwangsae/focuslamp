import type { ActiveSessionRuntime, SessionStatus } from '../types';

export type FocusSessionClockFinalStatus = Extract<SessionStatus, 'Completed' | 'Interrupted'>;

export interface FocusSessionClockUpdate {
  runtime: ActiveSessionRuntime;
  finalStatus?: FocusSessionClockFinalStatus;
}

export function advanceFocusSessionClock(
  runtime: ActiveSessionRuntime,
  nowMs: number
): FocusSessionClockUpdate {
  if (runtime.isPausedByUser) return { runtime };

  const lastUpdatedAtMs = runtime.timerUpdatedAtMs;
  if (typeof lastUpdatedAtMs !== 'number' || !Number.isFinite(lastUpdatedAtMs)) {
    return { runtime: { ...runtime, timerUpdatedAtMs: nowMs } };
  }

  if (nowMs < lastUpdatedAtMs) {
    return { runtime: { ...runtime, timerUpdatedAtMs: nowMs } };
  }

  const elapsedSeconds = Math.floor((nowMs - lastUpdatedAtMs) / 1000);
  if (elapsedSeconds === 0) return { runtime };

  const timerUpdatedAtMs = lastUpdatedAtMs + elapsedSeconds * 1000;

  if (runtime.state === 'AWAY') {
    return {
      runtime: {
        ...runtime,
        timerUpdatedAtMs,
        awaySeconds: runtime.awaySeconds + elapsedSeconds,
      },
    };
  }

  if (runtime.state === 'PHONE_LIFTED') {
    const liftCountdownSeconds = Math.max(
      0,
      (runtime.liftCountdownSeconds ?? 10) - elapsedSeconds
    );
    return {
      runtime: { ...runtime, timerUpdatedAtMs, liftCountdownSeconds },
      finalStatus: liftCountdownSeconds === 0 ? 'Interrupted' : undefined,
    };
  }

  const remainingSeconds = Math.max(0, runtime.remainingSeconds - elapsedSeconds);
  const focusedSeconds = Math.min(elapsedSeconds, runtime.remainingSeconds);
  const nextRuntime = {
    ...runtime,
    timerUpdatedAtMs,
    remainingSeconds,
    actualFocusSeconds: runtime.actualFocusSeconds + focusedSeconds,
  };

  return {
    runtime: nextRuntime,
    finalStatus: remainingSeconds === 0 ? 'Completed' : undefined,
  };
}

export function pauseFocusSessionClock(
  runtime: ActiveSessionRuntime,
  nowMs: number
): FocusSessionClockUpdate {
  if (runtime.isPausedByUser) return { runtime };

  const update = advanceFocusSessionClock(runtime, nowMs);
  if (update.finalStatus) return update;
  return {
    runtime: {
      ...update.runtime,
      isPausedByUser: true,
      timerUpdatedAtMs: nowMs,
    },
  };
}

export function resumeFocusSessionClock(
  runtime: ActiveSessionRuntime,
  nowMs: number
): ActiveSessionRuntime {
  if (!runtime.isPausedByUser) return runtime;
  return { ...runtime, isPausedByUser: false, timerUpdatedAtMs: nowMs };
}
