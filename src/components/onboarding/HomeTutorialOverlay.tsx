import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../../contexts/AppContext';
import { FL_EASE_STANDARD } from '../../utils/motion';

interface TutorialStep {
  id: string;
  targetAttr: string;
  titleEn: string;
  titleId: string;
  bodyEn: string;
  bodyId: string;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'home-dashboard',
    targetAttr: 'home-hero',
    titleEn: '1. Home Dashboard',
    titleId: '1. Beranda Utama',
    bodyEn:
      'See your daily focus target, today’s completed minutes, and quick activity summary in one calm view.',
    bodyId:
      'Lihat target fokus harian, menit selesai hari ini, dan ringkasan aktivitas utama dalam satu tampilan tenang.',
  },
  {
    id: 'focus-session',
    targetAttr: 'home-start-focus',
    titleEn: '2. Focus Session',
    titleId: '2. Sesi Fokus',
    bodyEn:
      'Tap Start Focus Session (or open Focus in the navigation bar) to choose a duration, start the timer, pause, or end anytime.',
    bodyId:
      'Tekan Mulai Sesi Fokus (atau buka menu Focus) untuk memilih durasi, menjalankan timer, menjeda, atau mengakhiri sesi.',
  },
  {
    id: 'dashboard-analytics',
    targetAttr: 'home-stats',
    titleEn: '3. Dashboard & Progress',
    titleId: '3. Dashboard & Progres',
    bodyEn:
      'Review detailed focus trends, session history, XP level, and daily streaks from the Dashboard.',
    bodyId:
      'Tinjau tren fokus, riwayat sesi, level XP, dan streak harian Anda melalui halaman Dashboard.',
  },
  {
    id: 'smart-device',
    targetAttr: 'home-device',
    titleEn: '4. Smart Device',
    titleId: '4. Perangkat Pintar',
    bodyEn:
      'Manage FocusLamp FL-01 pairing via QR Code & Wi-Fi on the Device page. Smart lamp features require compatible hardware.',
    bodyId:
      'Kelola pemasangan FocusLamp FL-01 melalui QR Code & Wi-Fi di halaman Device. Fitur lampu pintar memerlukan perangkat yang kompatibel.',
  },
  {
    id: 'focusmate-ai',
    targetAttr: 'home-focusmate',
    titleEn: '5. FocusMate AI',
    titleId: '5. FocusMate AI',
    bodyEn:
      'Get study tips, productivity recommendations, and habit guidance from FocusMate whenever AI service is connected.',
    bodyId:
      'Dapatkan tips belajar, rekomendasi produktivitas, dan panduan kebiasaan dari FocusMate saat layanan AI terhubung.',
  },
];

export const HomeTutorialOverlay: React.FC = () => {
  const { currentUser, language, completeInHomeTutorial } = useApp();
  const [stepIndex, setStepIndex] = useState(0);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);

  const shouldShow = Boolean(
    currentUser && currentUser.inHomeTutorialCompleted === false
  );

  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || (language === 'id' ? 'Teman' : 'there');
  const activeStep = TUTORIAL_STEPS[stepIndex];

  useEffect(() => {
    if (!shouldShow) return;

    const updateRect = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-tutorial-target="${activeStep.targetAttr}"]`
      );
      if (!el) {
        setHighlightRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const rect = el.getBoundingClientRect();
      setHighlightRect(rect);
    };

    const raf = window.requestAnimationFrame(updateRect);
    const timer = window.setTimeout(updateRect, 220);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [activeStep.targetAttr, shouldShow, stepIndex]);

  const tooltipPlacement = useMemo(() => {
    if (!highlightRect || typeof window === 'undefined') {
      return { top: '50%', transform: 'translateY(-50%)' as const };
    }
    const spaceBelow = window.innerHeight - highlightRect.bottom;
    if (spaceBelow >= 240) {
      return {
        top: `${Math.min(window.innerHeight - 240, highlightRect.bottom + 12)}px`,
      };
    }
    return {
      top: `${Math.max(16, highlightRect.top - 220)}px`,
    };
  }, [highlightRect]);

  if (!shouldShow) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={language === 'id' ? 'Tutorial Interaktif FocusLamp' : 'FocusLamp Interactive Tutorial'}
      data-testid="in-home-tutorial-overlay"
      className="fixed inset-0 z-[105] pointer-events-none"
    >
      {/* Subtle backdrop that dims outside without permanently locking */}
      <div className="pointer-events-auto fixed inset-0 bg-[#0B1222]/45 backdrop-blur-[1px]" />

      {/* Spotlight Ring */}
      {highlightRect && (
        <motion.div
          layout
          transition={{ duration: 0.22, ease: FL_EASE_STANDARD }}
          aria-hidden="true"
          style={{
            top: Math.max(4, highlightRect.top - 6),
            left: Math.max(4, highlightRect.left - 6),
            width: Math.min(window.innerWidth - 8, highlightRect.width + 12),
            height: highlightRect.height + 12,
          }}
          className="pointer-events-none fixed z-[106] rounded-2xl border-2 border-[#8BA8FF] shadow-[0_0_0_9999px_rgba(11,18,34,0.38)]"
        />
      )}

      {/* Responsive Tooltip Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeStep.id}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.2, ease: FL_EASE_STANDARD }}
          style={tooltipPlacement}
          className="pointer-events-auto fixed inset-x-4 z-[107] mx-auto max-w-md rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-4 shadow-2xl sm:p-5"
        >
          {/* Home Introduction Banner on Step 1 */}
          {isFirst && (
            <div className="mb-3 flex items-start gap-2.5 rounded-xl bg-[#EAF0FC] p-3 text-[#0028B3] dark:bg-[#202B42] dark:text-[#8BA8FF]">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {language === 'id'
                    ? `Semuanya siap, ${firstName}!`
                    : `You're all set, ${firstName}!`}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {language === 'id'
                    ? 'Mari lihat sekilas fitur utama dan mulai sesi fokus pertama Anda.'
                    : "Let's take a look around and get your first focus session started."}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0028B3] dark:text-[#8BA8FF]">
                {stepIndex + 1} / {TUTORIAL_STEPS.length}
              </span>
              <h2 className="mt-0.5 text-base font-bold text-[var(--fl-text)]">
                {language === 'id' ? activeStep.titleId : activeStep.titleEn}
              </h2>
            </div>
            <button
              type="button"
              onClick={completeInHomeTutorial}
              data-testid="tutorial-skip-btn"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--fl-muted)] hover:bg-[var(--fl-soft-blue)] hover:text-[var(--fl-text)]"
            >
              <span>{language === 'id' ? 'Lewati Tutorial' : 'Skip Tutorial'}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--fl-muted)] sm:text-sm">
            {language === 'id' ? activeStep.bodyId : activeStep.bodyEn}
          </p>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--fl-border)] pt-3">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="fl-btn-secondary !min-h-[38px] !px-3.5 !text-xs disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'id' ? 'Kembali' : 'Back'}</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={completeInHomeTutorial}
                data-testid="tutorial-finish-btn"
                className="fl-btn-primary !min-h-[38px] !px-4 !text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{language === 'id' ? 'Selesai Tutorial' : 'Finish Tutorial'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                data-testid="tutorial-next-btn"
                className="fl-btn-primary !min-h-[38px] !px-4 !text-xs"
              >
                <span>{language === 'id' ? 'Lanjut' : 'Next'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
