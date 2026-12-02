import { FocusSession } from '../types';
import { toLocalDateString } from './gamification';

export interface DailyFocusGoalProgress {
  localDate: string;
  dailyTargetMinutes: number;
  dailyTargetSeconds: number;
  completedFocusSeconds: number;
  completedFocusMinutes: number;
  remainingSeconds: number;
  remainingMinutes: number;
  goalReached: boolean;
}

/**
 * Computes today's focus progress against the user's daily target using local calendar date.
 */
export function getDailyFocusGoalProgress(
  sessions: FocusSession[],
  dailyTargetMinutes: number,
  referenceDate: Date = new Date()
): DailyFocusGoalProgress {
  const safeTargetMinutes = Math.max(1, Math.round(dailyTargetMinutes || 60));
  const dailyTargetSeconds = safeTargetMinutes * 60;
  const localDate = toLocalDateString(referenceDate);

  const completedFocusSeconds = sessions
    .filter((session) => session.date === localDate)
    .reduce((sum, session) => sum + Math.max(0, Math.floor(session.actualFocusSeconds)), 0);

  const remainingSeconds = Math.max(0, dailyTargetSeconds - completedFocusSeconds);
  const remainingMinutes = Math.floor(remainingSeconds / 60);
  const completedFocusMinutes = Math.floor(completedFocusSeconds / 60);

  return {
    localDate,
    dailyTargetMinutes: safeTargetMinutes,
    dailyTargetSeconds,
    completedFocusSeconds,
    completedFocusMinutes,
    remainingSeconds,
    remainingMinutes,
    goalReached: remainingMinutes < 1,
  };
}

/**
 * Clamps a requested session duration (in minutes) so it never exceeds the remaining daily target.
 * Returns 0 if the daily target is already reached.
 */
export function clampDurationToRemainingGoal(
  requestedMinutes: number,
  remainingMinutes: number
): number {
  if (remainingMinutes < 1) return 0;
  const normalized = Number.isFinite(requestedMinutes) ? Math.round(requestedMinutes) : 1;
  return Math.max(1, Math.min(normalized, remainingMinutes));
}

/**
 * Clamps the saved default focus duration when the daily target setting is updated.
 */
export function clampDefaultFocusMinutesToDailyTarget(
  defaultFocusMinutes: number,
  dailyTargetMinutes: number
): number {
  const safeTarget = Math.max(1, Math.round(dailyTargetMinutes || 60));
  const safeDefault = Math.max(1, Math.round(defaultFocusMinutes || 25));
  return Math.min(safeDefault, safeTarget);
}
