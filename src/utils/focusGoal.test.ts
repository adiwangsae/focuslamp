import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDefaultFocusMinutesToDailyTarget,
  clampDurationToRemainingGoal,
  getDailyFocusGoalProgress,
} from './focusGoal';
import { FocusSession } from '../types';
import { toLocalDateString } from './gamification';

function makeSession(overrides: Partial<FocusSession>): FocusSession {
  const today = toLocalDateString(new Date());
  return {
    id: `sess-${Math.random().toString(36).slice(2)}`,
    userId: 'usr-1',
    date: today,
    startTime: '09:00',
    startedAtIso: new Date().toISOString(),
    endedAtIso: new Date().toISOString(),
    plannedMinutes: 25,
    actualFocusSeconds: 25 * 60,
    awaySeconds: 0,
    awayEvents: 0,
    phoneLiftEvents: 0,
    disconnectEvents: 0,
    status: 'Completed',
    xpEarned: 30,
    ...overrides,
  };
}

test('Scenario 1: target 120m, requested 150m is clamped to 120m', () => {
  const progress = getDailyFocusGoalProgress([], 120);
  assert.equal(progress.remainingMinutes, 120);
  assert.equal(clampDurationToRemainingGoal(150, progress.remainingMinutes), 120);
});

test('Scenario 2: target 120m, 45m completed leaves 75m max', () => {
  const sessions = [makeSession({ actualFocusSeconds: 45 * 60 })];
  const progress = getDailyFocusGoalProgress(sessions, 120);
  assert.equal(progress.completedFocusMinutes, 45);
  assert.equal(progress.remainingMinutes, 75);
  assert.equal(progress.goalReached, false);
  assert.equal(clampDurationToRemainingGoal(90, progress.remainingMinutes), 75);
});

test('Scenario 3: daily goal reached blocks new session', () => {
  const sessions = [makeSession({ actualFocusSeconds: 120 * 60 })];
  const progress = getDailyFocusGoalProgress(sessions, 120);
  assert.equal(progress.remainingMinutes, 0);
  assert.equal(progress.goalReached, true);
  assert.equal(clampDurationToRemainingGoal(25, progress.remainingMinutes), 0);
});

test('Scenario 4: lowering daily target clamps saved defaultFocusMinutes', () => {
  assert.equal(clampDefaultFocusMinutesToDailyTarget(45, 30), 30);
  assert.equal(clampDefaultFocusMinutesToDailyTarget(25, 90), 25);
});

test('Scenario 7: previous day sessions do not count toward today remaining target', () => {
  const yesterday = new Date(Date.now() - 86_400_000);
  const yesterdayStr = toLocalDateString(yesterday);
  const sessions = [makeSession({ date: yesterdayStr, actualFocusSeconds: 120 * 60 })];
  const progress = getDailyFocusGoalProgress(sessions, 120);
  assert.equal(progress.completedFocusMinutes, 0);
  assert.equal(progress.remainingMinutes, 120);
  assert.equal(progress.goalReached, false);
});
