import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedErrorMessage,
  AnimatedNumber,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { StatusBadge } from '../components/common/StatePrimitives';
import { useApp } from '../contexts/AppContext';
import { SessionStatus } from '../types';
import { FL_EASE_STANDARD } from '../utils/motion';
import {
  clampDurationToRemainingGoal,
  getDailyFocusGoalProgress,
} from '../utils/focusGoal';

const PRESET_DURATIONS = [15, 25, 30, 45];

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const FocusPage: React.FC = () => {
  const {
    currentUser,
    copy,
    language,
    device,
    sessions,
    activeSession,
    lastCompletedSession,
    startFocusSession,
    pauseFocusSession,
    resumeFocusSession,
    endFocusSessionManually,
    saveSessionReflection,
    clearLastCompletedSession,
    levelInfo,
  } = useApp();

  const navigate = useNavigate();
  const goalProgress = getDailyFocusGoalProgress(
    sessions,
    currentUser?.preferences.dailyTargetMinutes ?? 60
  );
  const maxAllowedMinutes = goalProgress.remainingMinutes;

  const [plannedMinutes, setPlannedMinutes] = useState<number>(() => {
    const def = currentUser?.preferences.defaultFocusMinutes ?? 25;
    return maxAllowedMinutes >= 1 ? clampDurationToRemainingGoal(def, maxAllowedMinutes) : 1;
  });
  const [subjectTag, setSubjectTag] = useState('');
  const [setupError, setSetupError] = useState('');
  const [reflectionInput, setReflectionInput] = useState('');
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const [isEndSessionDialogOpen, setIsEndSessionDialogOpen] = useState(false);
  const endSessionButtonRef = useRef<HTMLButtonElement>(null);
  const cancelEndSessionButtonRef = useRef<HTMLButtonElement>(null);

  const hasActiveSession = Boolean(activeSession);
  const completedSessionId = lastCompletedSession?.id;

  useEffect(() => {
    if (!isEndSessionDialogOpen) return;

    cancelEndSessionButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsEndSessionDialogOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isEndSessionDialogOpen]);

  useEffect(() => {
    if (hasActiveSession || completedSessionId) {
      const appScrollEl = document.querySelector<HTMLElement>('[data-app-scroll-container="true"]');
      if (appScrollEl) {
        appScrollEl.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, [hasActiveSession, completedSessionId]);

  const statusLabels: Record<SessionStatus, string> =
    language === 'id'
      ? {
          Completed: 'Selesai',
          'Manually Ended': 'Diakhiri Manual',
          Interrupted: 'Terputus',
          Abandoned: 'Ditinggalkan',
        }
      : {
          Completed: 'Completed',
          'Manually Ended': 'Manually Ended',
          Interrupted: 'Interrupted',
          Abandoned: 'Abandoned',
        };

  useEffect(() => {
    if (maxAllowedMinutes >= 1 && plannedMinutes > maxAllowedMinutes) {
      setPlannedMinutes(maxAllowedMinutes);
    }
  }, [maxAllowedMinutes, plannedMinutes]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (goalProgress.goalReached) {
      setSetupError(
        language === 'id'
          ? 'Target fokus harian Anda sudah tercapai hari ini.'
          : 'Your daily focus goal has already been reached today.'
      );
      return;
    }
    if (device.connected && !device.phoneDocked) {
      setSetupError(copy.focus.dockRequiredWarning);
      return;
    }
    if (!Number.isFinite(plannedMinutes) || plannedMinutes < 1 || plannedMinutes > maxAllowedMinutes) {
      setSetupError(
        language === 'id'
          ? `Durasi harus antara 1 hingga ${maxAllowedMinutes} menit sesuai sisa target harian Anda.`
          : `Duration must be between 1 and ${maxAllowedMinutes} minutes based on your remaining daily goal.`
      );
      return;
    }
    setSetupError('');
    setReflectionInput('');
    setReflectionSaved(false);
    startFocusSession(plannedMinutes, subjectTag);
  };

  // VIEW B: ACTIVE FOCUS SESSION
  if (activeSession) {
    const stateLabels: Record<typeof activeSession.state, { text: string; toneClass: string; stroke: string }> = {
      FOCUSING: {
        text: language === 'id' ? 'FOKUS AKTIF' : 'FOCUSING',
        toneClass: 'bg-[var(--fl-sage-soft)] text-[var(--fl-sage)]',
        stroke: 'var(--fl-sage)',
      },
      AWAY: {
        text: language === 'id' ? 'MENINGGALKAN MEJA (JEDA)' : 'AWAY (PAUSED)',
        toneClass: 'bg-[#FDF4E4] text-[#8F590A] dark:bg-amber-950/45 dark:text-[#F5C26B]',
        stroke: '#D97706',
      },
      PHONE_LIFTED: {
        text:
          language === 'id'
            ? `PONSEL DIANGKAT (${activeSession.liftCountdownSeconds ?? 0}s)`
            : `PHONE LIFTED (${activeSession.liftCountdownSeconds ?? 0}s)`,
        toneClass: 'bg-red-50 text-red-700 dark:bg-red-950/45 dark:text-red-300',
        stroke: '#DC2626',
      },
      RECONNECTING: {
        text: language === 'id' ? 'MENYAMBUNG ULANG WI-FI' : 'RECONNECTING',
        toneClass: 'bg-[var(--fl-soft-blue)] text-[var(--fl-primary)]',
        stroke: 'var(--fl-primary)',
      },
      CONNECTION_LOST: {
        text: language === 'id' ? 'KONEKSI TERPUTUS (SESI BERLANJUT)' : 'CONNECTION LOST',
        toneClass: 'bg-[#FDF4E4] text-[#8F590A] dark:bg-amber-950/45 dark:text-[#F5C26B]',
        stroke: '#D97706',
      },
    };

    const isPausedByUser = Boolean(activeSession.isPausedByUser);
    const currentBadge = isPausedByUser
      ? {
          text: language === 'id' ? 'DIJEDA' : 'PAUSED',
          toneClass: 'bg-[#FDF4E4] text-[#8F590A] dark:bg-amber-950/45 dark:text-[#F5C26B]',
          stroke: '#D97706',
        }
      : stateLabels[activeSession.state];
    const totalPlannedSeconds = Math.max(1, activeSession.plannedMinutes * 60);
    const progressRatio = Math.max(
      0,
      Math.min(1, (totalPlannedSeconds - activeSession.remainingSeconds) / totalPlannedSeconds)
    );
    const ringRadius = 104;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - progressRatio);

    return (
      <StaggerGrid className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col">
        <StaggerItem className="flex flex-1 flex-col">
          <section
            aria-label={copy.focus.activeSessionTitle}
            className="fl-panel mx-auto flex h-full w-full max-w-lg flex-1 flex-col justify-between p-5 text-center sm:p-8"
          >
            <div
              className={`mx-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--fl-border)]/70 px-3.5 py-1 fl-type-label font-semibold transition-colors duration-200 ${currentBadge.toneClass}`}
              role="status"
            >
              <span className="fl-lang">{currentBadge.text}</span>
            </div>

            <div className="relative mx-auto mt-5 flex h-[min(64vw,244px,34dvh)] w-[min(64vw,244px,34dvh)] items-center justify-center">
              <svg
                viewBox="0 0 240 240"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="120"
                  cy="120"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--fl-soft-blue)"
                  strokeWidth="10"
                />
                <circle
                  cx="120"
                  cy="120"
                  r={ringRadius}
                  fill="none"
                  stroke={currentBadge.stroke}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset,stroke] duration-300 ease-out"
                />
              </svg>

              <div className="absolute inset-0 flex items-center justify-center px-4">
                <div
                  data-testid="active-focus-timer"
                  data-lang-exempt="true"
                  aria-label={formatMmSs(activeSession.remainingSeconds)}
                  className="fl-type-timer text-[var(--fl-text)]"
                >
                  {formatMmSs(activeSession.remainingSeconds)}
                </div>
              </div>
            </div>

            <div className="mx-auto mt-6 grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={isPausedByUser ? resumeFocusSession : pauseFocusSession}
                className="fl-btn-primary inline-flex min-h-12 items-center justify-center gap-2"
              >
                {isPausedByUser ? (
                  <Play className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Pause className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                )}
                <span className="fl-lang">
                  {isPausedByUser ? copy.focus.resumeSession : copy.focus.pauseSession}
                </span>
              </button>
              <button
                ref={endSessionButtonRef}
                type="button"
                onClick={() => setIsEndSessionDialogOpen(true)}
                className="fl-btn-secondary inline-flex min-h-12 items-center justify-center"
              >
                <span className="fl-lang">{copy.focus.endSession}</span>
              </button>
            </div>
          </section>
        </StaggerItem>

        <AnimatePresence>
          {isEndSessionDialogOpen && (
            <motion.div
              key="end-focus-session-dialog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: FL_EASE_STANDARD }}
              className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B1222]/55 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setIsEndSessionDialogOpen(false);
                }
              }}
            >
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="end-focus-session-title"
                aria-describedby="end-focus-session-description"
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: FL_EASE_STANDARD }}
                className="fl-panel max-h-full w-full max-w-md overflow-y-auto p-5 text-left sm:p-6"
              >
                <h2 id="end-focus-session-title" className="fl-type-section">
                  {copy.focus.endSessionConfirmTitle}
                </h2>
                <p
                  id="end-focus-session-description"
                  className="fl-type-body mt-3 text-[var(--fl-muted)]"
                >
                  {copy.focus.endSessionConfirmDescription}
                </p>
                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    ref={cancelEndSessionButtonRef}
                    type="button"
                    data-back-close
                    onClick={() => setIsEndSessionDialogOpen(false)}
                    className="fl-btn-secondary min-h-11"
                  >
                    {copy.focus.cancelEndSession}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEndSessionDialogOpen(false);
                      endFocusSessionManually();
                    }}
                    className="fl-btn-primary min-h-11"
                  >
                    {copy.focus.confirmEndSession}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </StaggerGrid>
    );
  }

  // VIEW C: SESSION RESULT
  if (lastCompletedSession) {
    const actualMins = Math.floor(lastCompletedSession.actualFocusSeconds / 60);
    const actualRemSecs = lastCompletedSession.actualFocusSeconds % 60;

    return (
      <StaggerGrid className="mx-auto max-w-xl space-y-6">
        <StaggerItem>
          <section className="fl-panel p-6 text-center sm:p-8 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--fl-sage-soft)] px-3 py-1 text-[var(--fl-sage)]">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span className="fl-lang fl-type-label font-semibold uppercase">
                {statusLabels[lastCompletedSession.status]}
              </span>
            </div>

            <h1 className="fl-type-page mt-3">{copy.focus.resultTitle}</h1>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {lastCompletedSession.subjectTag ||
                (language === 'id' ? 'Belajar Umum' : 'General Study')}{' '}
              · {lastCompletedSession.date}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4 text-center lg:text-left">
              <div className="rounded-2xl bg-[var(--fl-surface-subtle)] p-4">
                <p className="fl-type-label text-[var(--fl-muted)]">
                  {copy.focus.actualFocusLabel}
                </p>
                <p className="fl-type-stat mt-1">
                  {actualMins}m {actualRemSecs}s
                </p>
              </div>
              <div className="fl-card-sage p-4">
                <p className="fl-type-label text-[var(--fl-sage)]">
                  {copy.focus.xpEarnedLabel}
                </p>
                <p className="fl-type-stat mt-1 text-[var(--fl-sage)]">
                  +<AnimatedNumber value={lastCompletedSession.xpEarned} suffix=" XP" />
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="fl-type-support flex items-center justify-between text-[var(--fl-muted)]">
                <span>
                  {copy.common.level} {levelInfo.level}
                </span>
                <span className="font-semibold tabular-nums">
                  {levelInfo.currentXp} XP ({levelInfo.progressPercent}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--fl-border)]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${levelInfo.progressPercent}%` }}
                  transition={{ duration: 0.45, ease: FL_EASE_STANDARD }}
                  className="h-full rounded-full bg-gradient-to-r from-[#0F2557] to-[#4B735C] dark:from-[#8BA8FF] dark:to-[#7FB395]"
                />
              </div>
            </div>

            {/* Optional Reflection */}
            <div className="mt-6 border-t border-[var(--fl-border)] pt-5">
              <label htmlFor="session-reflection" className="fl-type-support block text-center font-semibold lg:text-left">
                {copy.focus.reflectionLabel}
              </label>
              <textarea
                id="session-reflection"
                rows={3}
                value={reflectionInput}
                onChange={(e) => {
                  setReflectionInput(e.target.value);
                  setReflectionSaved(false);
                }}
                placeholder={copy.focus.reflectionPlaceholder}
                className="fl-input fl-type-body mt-2 w-full border border-[var(--fl-border)] bg-[var(--fl-bg)] p-3.5 text-[var(--fl-text)]"
              />
              <div className="mt-2.5 flex flex-col items-center justify-between gap-2 lg:flex-row">
                <span className="fl-lang fl-type-support text-[var(--fl-sage)] font-medium">
                  {reflectionSaved
                    ? language === 'id'
                      ? 'Catatan refleksi tersimpan.'
                      : 'Reflection note saved.'
                    : ''}
                </span>
                <button
                  type="button"
                  disabled={!reflectionInput.trim()}
                  onClick={() => {
                    saveSessionReflection(lastCompletedSession.id, reflectionInput);
                    setReflectionSaved(true);
                  }}
                  className="fl-btn-secondary !min-h-[38px] !px-4 !text-xs disabled:opacity-45"
                >
                  <span className="fl-lang">{copy.focus.saveReflection}</span>
                </button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3 border-t border-[var(--fl-border)] pt-5 lg:justify-start">
              <button
                type="button"
                onClick={() => {
                  clearLastCompletedSession();
                  navigate('/home');
                }}
                className="fl-btn-primary"
              >
                <span className="fl-lang">{copy.focus.returnHome}</span>
              </button>
              <button
                type="button"
                onClick={clearLastCompletedSession}
                className="fl-btn-secondary"
              >
                <span className="fl-lang">{copy.focus.startAnother}</span>
              </button>
            </div>
          </section>
        </StaggerItem>
      </StaggerGrid>
    );
  }

  // VIEW A: FOCUS SETUP
  const canStartSession = !goalProgress.goalReached && (!device.connected || device.phoneDocked);

  return (
    <StaggerGrid className="mx-auto flex w-full max-w-3xl flex-col gap-3.5 pb-2 sm:gap-5">
      <StaggerItem className="flex flex-col items-center justify-between gap-2 text-center lg:flex-row lg:items-center lg:text-left">
        <div>
          <h1 className="fl-type-page">{copy.focus.setupTitle}</h1>
          <p className="fl-type-support mt-0.5 text-[var(--fl-muted)]">
            {language === 'id'
              ? `Progres hari ini: ${goalProgress.completedFocusMinutes}/${goalProgress.dailyTargetMinutes} menit · Sisa target: ${maxAllowedMinutes} menit`
              : `Today's progress: ${goalProgress.completedFocusMinutes}/${goalProgress.dailyTargetMinutes} min · Remaining: ${maxAllowedMinutes} min`}
          </p>
        </div>
        {!device.connected ? (
          <StatusBadge tone="sage">
            {language === 'id' ? 'Timer Perangkat Lunak' : 'Software Timer'}
          </StatusBadge>
        ) : (
          <StatusBadge tone={device.phoneDocked ? 'sage' : 'warning'}>
            {device.phoneDocked ? copy.common.ready : copy.common.notDocked}
          </StatusBadge>
        )}
      </StaggerItem>

      <StaggerItem>
        <form
          onSubmit={handleStart}
          className="fl-panel relative overflow-hidden space-y-3.5 p-4 sm:space-y-4 sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none -top-24 -right-24 absolute h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(36,84,255,0.1)_0%,transparent_72%)] blur-lg dark:bg-[radial-gradient(circle,rgba(93,135,255,0.14)_0%,transparent_72%)]"
          />

          {goalProgress.goalReached && (
            <div
              role="status"
              data-testid="daily-goal-reached-banner"
              className="relative flex flex-col items-center justify-between gap-2 rounded-2xl border border-[var(--fl-sage-border)] bg-[var(--fl-sage-soft)] p-3.5 text-center sm:flex-row sm:text-left"
            >
              <div className="flex items-center gap-2.5 text-[var(--fl-sage)]">
                <CheckCircle2 className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <p className="fl-type-support font-semibold text-[var(--fl-text)]">
                    {language === 'id'
                      ? 'Target fokus harian tercapai!'
                      : 'Daily focus goal reached!'}
                  </p>
                  <p className="fl-type-label text-[var(--fl-muted)]">
                    {language === 'id'
                      ? `Anda telah menyelesaikan ${goalProgress.completedFocusMinutes} dari ${goalProgress.dailyTargetMinutes} menit hari ini. Sesi baru dapat dimulai besok.`
                      : `You completed ${goalProgress.completedFocusMinutes} of ${goalProgress.dailyTargetMinutes} minutes today. New sessions unlock tomorrow.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="fl-btn-secondary !min-h-[36px] shrink-0 !px-3.5 !text-xs"
              >
                <span className="fl-lang">{language === 'id' ? 'Lihat Statistik' : 'View Stats'}</span>
              </button>
            </div>
          )}

          {/* Duration Selector */}
          <div className="relative">
            <label className="fl-type-card block text-center lg:text-left">
              {copy.focus.durationLabel}
            </label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {PRESET_DURATIONS.map((mins) => {
                const disabled = goalProgress.goalReached || mins > maxAllowedMinutes;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setPlannedMinutes(mins);
                      setSetupError('');
                    }}
                    className={`fl-btn fl-type-btn min-h-[40px] rounded-full border py-1.5 text-xs sm:text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-40 ${
                      plannedMinutes === mins && !disabled
                        ? 'border-[#1B42CC] bg-gradient-to-br from-[#2454FF] via-[#1B42CC] to-[#0F2557] text-white shadow-[0_8px_20px_-6px_rgba(36,84,255,0.42)] dark:border-[#8BA8FF] dark:from-[#8BA8FF] dark:via-[#5D87FF] dark:to-[#2954D6] dark:text-[#0B1222]'
                        : 'border-[var(--fl-border)] bg-[var(--fl-bg)]/90 text-[var(--fl-text)] hover:bg-[var(--fl-soft-blue)]'
                    }`}
                  >
                    <span className="fl-lang">
                      {mins} {language === 'id' ? 'mnt' : 'min'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 text-center lg:justify-start lg:text-left">
              <label
                htmlFor="custom-duration"
                className="fl-type-label text-[var(--fl-muted)]"
              >
                {copy.focus.customDurationLabel}:
              </label>
              <input
                id="custom-duration"
                type="number"
                min={1}
                max={Math.max(1, maxAllowedMinutes)}
                disabled={goalProgress.goalReached}
                value={plannedMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPlannedMinutes(val);
                  if (!goalProgress.goalReached && val > maxAllowedMinutes) {
                    setSetupError(
                      language === 'id'
                        ? `Maksimal ${maxAllowedMinutes} menit sesuai sisa target harian Anda.`
                        : `Maximum ${maxAllowedMinutes} minutes based on your remaining daily goal.`
                    );
                  } else {
                    setSetupError('');
                  }
                }}
                className="fl-input fl-type-body w-20 border border-[var(--fl-border)] bg-[var(--fl-bg)] px-2.5 py-1 text-center text-[var(--fl-text)] tabular-nums disabled:opacity-50 lg:text-left"
              />
              <span className="fl-lang fl-type-label text-[var(--fl-muted)]">
                {goalProgress.goalReached
                  ? language === 'id'
                    ? 'Target harian tercapai'
                    : 'Daily goal reached'
                  : language === 'id'
                    ? `Maks ${maxAllowedMinutes} menit (sisa target harian)`
                    : `Max ${maxAllowedMinutes} min (remaining daily goal)`}
              </span>
            </div>
          </div>

          {/* Study Topic */}
          <div>
            <label htmlFor="study-subject" className="fl-type-card block text-center lg:text-left">
              {copy.focus.subjectLabel}
            </label>
            <input
              id="study-subject"
              type="text"
              value={subjectTag}
              onChange={(e) => setSubjectTag(e.target.value)}
              placeholder={copy.focus.subjectPlaceholder}
              className="fl-input fl-type-body mt-1.5 w-full border border-[var(--fl-border)] bg-[var(--fl-bg)] px-3.5 py-2 text-[var(--fl-text)]"
            />
          </div>

          {/* Compact Device Readiness or Software Timer Notice */}
          {!device.connected ? (
            <div
              data-testid="focus-software-mode-card"
              className="fl-card-sage flex flex-col gap-1 p-3 text-center sm:p-3.5 lg:text-left"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-between">
                <h2 className="fl-type-support font-semibold text-[var(--fl-text)]">
                  {language === 'id' ? 'Timer Perangkat Lunak' : 'Software Study Timer'}
                </h2>
                <span className="fl-type-label text-[var(--fl-muted)]">
                  {language === 'id' ? 'Tanpa perangkat terhubung' : 'No device connected'}
                </span>
              </div>
              <p className="fl-type-label text-[var(--fl-muted)]">
                {language === 'id'
                  ? 'Sesi berjalan sebagai timer belajar mandiri dan tersimpan langsung ke riwayat akun Anda.'
                  : 'Runs as a standalone study timer and logs directly to your account history.'}
              </p>
            </div>
          ) : (
            <div className="fl-card-soft p-3 text-center sm:p-3.5 lg:text-left">
              <div className="fl-type-label flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 lg:justify-start">
                <div className="flex items-center gap-1.5">
                  <Wifi
                    className={`h-3.5 w-3.5 ${device.connected ? 'text-[var(--fl-sage)]' : 'text-[#D99B38]'}`}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>
                    {copy.device.connectionLabel}:{' '}
                    <strong className="font-semibold">
                      {device.connected ? copy.common.connected : copy.common.disconnected}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Smartphone
                    className={`h-3.5 w-3.5 ${device.phoneDocked ? 'text-[var(--fl-sage)]' : 'text-red-600'}`}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>
                    {copy.device.dockLabel}:{' '}
                    <strong className="font-semibold">
                      {device.phoneDocked ? copy.common.docked : copy.common.notDocked}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fl-primary)]" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {language === 'id' ? 'DND: ' : 'DND: '}
                    <strong className="font-semibold">
                      {language === 'id' ? 'Siap' : 'Ready'}
                    </strong>
                  </span>
                </div>
              </div>

              <AnimatePresence>
                {!device.phoneDocked && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: FL_EASE_STANDARD }}
                    className="fl-type-label mt-2 flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2 text-amber-900 lg:justify-start dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span>{copy.focus.dockRequiredWarning}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <AnimatedErrorMessage
            message={setupError}
            className="fl-type-support text-center font-semibold text-red-600 lg:text-left dark:text-red-400"
          />

          <div className="flex items-center justify-center pt-0.5 lg:justify-end">
            <button
              type="submit"
              disabled={!canStartSession}
              className="fl-btn-primary w-full !min-h-[46px] !px-7 sm:w-auto disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className="fl-lang">{copy.focus.startFocus}</span>
            </button>
          </div>
        </form>
      </StaggerItem>
    </StaggerGrid>
  );
};
