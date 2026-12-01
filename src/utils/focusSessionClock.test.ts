import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActiveSessionRuntime } from '../types/index.ts';
import {
  advanceFocusSessionClock,
  pauseFocusSessionClock,
  resumeFocusSessionClock,
} from './focusSessionClock.ts';

function makeRuntime(overrides: Partial<ActiveSessionRuntime> = {}): ActiveSessionRuntime {
  return {
    sessionId: 'session-1',
    plannedMinutes: 25,
    startedAtIso: '2026-12-01T10:00:00.000Z',
    subjectTag: 'Study',
    state: 'FOCUSING',
    remainingSeconds: 100,
    actualFocusSeconds: 0,
    awaySeconds: 0,
    awayEvents: 0,
    phoneLiftEvents: 0,
    disconnectEvents: 0,
    liftCountdownSeconds: null,
    pausedByAway: false,
    timerUpdatedAtMs: 1_000,
    ...overrides,
  };
}

test('focus time follows elapsed timestamps and retains fractional interval time', () => {
  const first = advanceFocusSessionClock(makeRuntime(), 2_500);
  assert.equal(first.runtime.remainingSeconds, 99);
  assert.equal(first.runtime.actualFocusSeconds, 1);
  assert.equal(first.runtime.timerUpdatedAtMs, 2_000);

  const second = advanceFocusSessionClock(first.runtime, 3_000);
  assert.equal(second.runtime.remainingSeconds, 98);
  assert.equal(second.runtime.actualFocusSeconds, 2);
});

test('a background gap updates elapsed focus time without exceeding planned time', () => {
  const update = advanceFocusSessionClock(
    makeRuntime({ remainingSeconds: 5, actualFocusSeconds: 95 }),
    21_000
  );
  assert.equal(update.runtime.remainingSeconds, 0);
  assert.equal(update.runtime.actualFocusSeconds, 100);
  assert.equal(update.finalStatus, 'Completed');
});

test('pause preserves time and resume restarts from a fresh timestamp', () => {
  const pauseUpdate = pauseFocusSessionClock(makeRuntime(), 3_500);
  assert.equal(pauseUpdate.runtime.isPausedByUser, true);
  assert.equal(pauseUpdate.runtime.remainingSeconds, 98);
  assert.equal(pauseUpdate.runtime.actualFocusSeconds, 2);

  const whilePaused = advanceFocusSessionClock(pauseUpdate.runtime, 100_000);
  assert.equal(whilePaused.runtime.remainingSeconds, 98);
  assert.equal(whilePaused.runtime.actualFocusSeconds, 2);

  const resumed = resumeFocusSessionClock(whilePaused.runtime, 200_000);
  assert.equal(resumed.isPausedByUser, false);
  assert.equal(resumed.timerUpdatedAtMs, 200_000);

  const nextSecond = advanceFocusSessionClock(resumed, 201_000);
  assert.equal(nextSecond.runtime.remainingSeconds, 97);
  assert.equal(nextSecond.runtime.actualFocusSeconds, 3);
});

test('away time advances without consuming the focus countdown', () => {
  const update = advanceFocusSessionClock(
    makeRuntime({ state: 'AWAY', remainingSeconds: 42 }),
    6_000
  );
  assert.equal(update.runtime.remainingSeconds, 42);
  assert.equal(update.runtime.awaySeconds, 5);
});

test('phone-lift timeout is measured from elapsed time', () => {
  const update = advanceFocusSessionClock(
    makeRuntime({ state: 'PHONE_LIFTED', liftCountdownSeconds: 10 }),
    11_000
  );
  assert.equal(update.runtime.liftCountdownSeconds, 0);
  assert.equal(update.finalStatus, 'Interrupted');
});
