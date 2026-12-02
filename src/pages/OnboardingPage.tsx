import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Bot, LampDesk, Sparkles, Timer, Wifi } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../contexts/AppContext';
import { FL_EASE_STANDARD } from '../utils/motion';

export const OnboardingPage: React.FC = () => {
  const { currentUser, completePreHomeOnboarding, copy, language } = useApp();
  const navigate = useNavigate();
  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  const fullName = currentUser?.name?.trim() || (language === 'id' ? 'Teman Fokus' : 'Focused Learner');

  const slides = [
    {
      id: 'personal-greeting',
      icon: Sparkles,
      title: language === 'id' ? 'Selamat Datang di FocusLamp' : 'Welcome to FocusLamp',
      subtitle:
        language === 'id'
          ? `Hai, ${fullName}! Ruang Anda untuk fokus, berkembang, dan memaksimalkan setiap momen dimulai di sini.`
          : `Hi, ${fullName}! Your space to focus, grow, and make every moment count starts here.`,
      description:
        language === 'id'
          ? 'FocusLamp hadir sebagai pendamping belajar untuk membantu Anda membangun kebiasaan fokus yang tenang dan konsisten setiap hari.'
          : 'FocusLamp is your study companion designed to help you build calm, consistent focus habits every day.',
      pills:
        language === 'id'
          ? ['Kebiasaan Fokus', 'Terarah & Tenang']
          : ['Focus Habits', 'Calm & Intentional'],
    },
    {
      id: 'what-is-focuslamp',
      icon: LampDesk,
      title: language === 'id' ? 'Lebih dari Sekadar Timer' : 'More Than Just a Timer',
      subtitle:
        language === 'id'
          ? 'Ekosistem produktivitas yang menyatukan belajar terarah dan perangkat pintar.'
          : 'A productivity ecosystem that brings together intentional study and smart hardware.',
      description:
        language === 'id'
          ? 'FocusLamp menggabungkan pendamping belajar, focus timer, pemantauan produktivitas, asisten AI, dan integrasi lampu belajar pintar agar Anda tetap konsisten.'
          : 'FocusLamp combines a study companion, focus timer, productivity tracking, AI assistance, and smart study lamp integration to help you stay consistent.',
      pills:
        language === 'id'
          ? ['Timer Fokus', 'Analitik Belajar', 'Asisten AI', 'Lampu Pintar']
          : ['Focus Timer', 'Analytics', 'AI Companion', 'Smart Lamp'],
    },
    {
      id: 'discover-experience',
      icon: Timer,
      title:
        language === 'id'
          ? 'Semua yang Anda Butuhkan untuk Tetap Fokus'
          : 'Everything You Need to Stay Focused',
      subtitle:
        language === 'id'
          ? 'Kenali empat fitur utama yang siap menemani sesi belajar Anda.'
          : 'Explore the four core capabilities built to support your study sessions.',
      description: '',
      features: [
        {
          icon: Timer,
          title: language === 'id' ? 'Focus Session' : 'Focus Session',
          detail:
            language === 'id'
              ? 'Jalankan blok belajar terukur dengan timer berbasis waktu nyata.'
              : 'Run structured study blocks with a reliable timestamp-based timer.',
        },
        {
          icon: BarChart3,
          title: language === 'id' ? 'Dashboard' : 'Dashboard',
          detail:
            language === 'id'
              ? 'Pantau progres harian, riwayat sesi, XP, dan streak belajar.'
              : 'Track daily progress, session history, XP, and study streaks.',
        },
        {
          icon: Wifi,
          title: language === 'id' ? 'Smart Device' : 'Smart Device',
          detail:
            language === 'id'
              ? 'Integrasi lampu pintar FL-01 (memerlukan perangkat & koneksi Wi-Fi).'
              : 'FL-01 smart lamp integration (requires compatible hardware & Wi-Fi).',
        },
        {
          icon: Bot,
          title: 'FocusMate',
          detail:
            language === 'id'
              ? 'Pendamping produktivitas berbasis AI (memerlukan koneksi layanan AI).'
              : 'AI-powered productivity companion (requires active AI connection).',
        },
      ],
    },
  ];

  const finishAndGoHome = () => {
    completePreHomeOnboarding();
    if (window.history.length <= 2) {
      window.history.replaceState(null, '', '/');
      navigate('/home');
    } else {
      navigate('/home', { replace: true });
    }
  };

  const goNext = () => {
    if (slideIndex >= slides.length - 1) {
      finishAndGoHome();
      return;
    }
    setDirection(1);
    setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
  };

  const goBack = () => {
    if (slideIndex <= 0) return;
    setDirection(-1);
    setSlideIndex((i) => Math.max(0, i - 1));
  };

  const activeSlide = slides[slideIndex];
  const Icon = activeSlide.icon;

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-x-clip bg-[#F5F7FB] px-4 py-6 text-[#252B38] dark:bg-[#111827] dark:text-[#F3F5FA]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[-8%] h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(234,240,252,0.95)_0%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(32,43,66,0.6)_0%,transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-[-8%] h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(234,240,252,0.85)_0%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(32,43,66,0.5)_0%,transparent_72%)]"
      />

      <div className="fl-panel relative flex w-full max-w-xl flex-col justify-between p-5 sm:p-8">
        {/* Top bar: Step label + Skip button */}
        <div className="flex items-center justify-between gap-4">
          <span className="fl-lang fl-type-overline text-[#0028B3] tabular-nums dark:text-[#8BA8FF]">
            {copy.onboarding.stepOf} {slideIndex + 1} / {slides.length}
          </span>
          <button
            type="button"
            onClick={finishAndGoHome}
            data-testid="onboarding-skip-btn"
            className="fl-btn fl-type-label rounded-full px-3.5 py-1.5 font-semibold text-[var(--fl-muted)] transition-colors hover:bg-[#EAF0FC] hover:text-[#0028B3] dark:hover:bg-[#202B42] dark:hover:text-[#8BA8FF]"
          >
            <span className="fl-lang">{language === 'id' ? 'Lewati' : 'Skip'}</span>
          </button>
        </div>

        {/* Slide Content with smooth horizontal transition */}
        <div className="my-5 min-h-[290px] overflow-hidden sm:my-7 sm:min-h-[310px]">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={activeSlide.id}
              custom={direction}
              initial={{ opacity: 0, x: direction > 0 ? 32 : -32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction > 0 ? -32 : 32 }}
              transition={{ duration: 0.24, ease: FL_EASE_STANDARD }}
              className="flex flex-col items-center text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF0FC] text-[#0028B3] dark:bg-[#202B42] dark:text-[#8BA8FF]">
                <Icon className="h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
              </div>

              <h1 className="fl-type-page mt-4 text-[var(--fl-text)]" data-testid="onboarding-slide-title">
                {activeSlide.title}
              </h1>

              <p className="fl-type-body mt-2.5 max-w-md font-medium text-[var(--fl-text)]">
                {activeSlide.subtitle}
              </p>

              {activeSlide.description && (
                <p className="fl-type-support mt-2 max-w-md text-[var(--fl-muted)]">
                  {activeSlide.description}
                </p>
              )}

              {activeSlide.pills && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {activeSlide.pills.map((pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-[#0028B3]/15 bg-[#EAF0FC] px-3.5 py-1.5 text-xs font-semibold text-[#0028B3] dark:border-[#8BA8FF]/20 dark:bg-[#202B42] dark:text-[#8BA8FF]"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              )}

              {activeSlide.features && (
                <div className="mt-4 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                  {activeSlide.features.map((feat) => {
                    const FeatIcon = feat.icon;
                    return (
                      <div
                        key={feat.title}
                        className="flex items-start gap-2.5 rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-bg)] p-3"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FC] text-[#0028B3] dark:bg-[#202B42] dark:text-[#8BA8FF]">
                          <FeatIcon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--fl-text)]">{feat.title}</p>
                          <p className="mt-0.5 text-[11px] leading-snug text-[var(--fl-muted)]">
                            {feat.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Pagination Dots */}
        <div className="mb-5 flex items-center justify-center gap-2" role="tablist" aria-label="Onboarding slides">
          {slides.map((slide, idx) => {
            const isActive = idx === slideIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setDirection(idx >= slideIndex ? 1 : -1);
                  setSlideIndex(idx);
                }}
                className={`h-2 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'w-7 bg-[#0028B3] dark:bg-[#8BA8FF]'
                    : 'w-2 bg-[var(--fl-border)] hover:bg-[var(--fl-muted)]/50'
                }`}
              />
            );
          })}
        </div>

        {/* Bottom Navigation Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--fl-border)] pt-4">
          {slideIndex > 0 ? (
            <button
              type="button"
              onClick={goBack}
              data-testid="onboarding-back-btn"
              className="fl-btn-secondary !min-h-[44px]"
            >
              <span className="fl-lang">{copy.onboarding.back}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={goNext}
            data-testid="onboarding-next-btn"
            className="fl-btn-primary !min-h-[44px] !px-6"
          >
            <span className="fl-lang">
              {slideIndex < slides.length - 1
                ? copy.onboarding.next
                : language === 'id'
                  ? 'Mulai Sekarang'
                  : 'Get Started'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
