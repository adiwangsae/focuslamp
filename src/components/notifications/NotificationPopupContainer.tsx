import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Bell, Bot, Info, Sparkles, Timer, Wifi, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../../contexts/AppContext';
import { NotificationCategory, NotificationItem } from '../../types';
import { FL_EASE_STANDARD } from '../../utils/motion';

function getCategoryMeta(category: NotificationCategory): {
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
  accentClass: string;
  route: string;
} {
  switch (category) {
    case 'Focus Session':
      return {
        icon: Timer,
        accentClass: 'bg-[var(--fl-soft-blue)] text-[var(--fl-primary)]',
        route: '/focus',
      };
    case 'Achievement':
      return {
        icon: Award,
        accentClass: 'bg-[#FDF4E4] text-[#9A5D0A] dark:bg-amber-950/50 dark:text-[#F5C26B]',
        route: '/profile',
      };
    case 'Device':
      return {
        icon: Wifi,
        accentClass: 'bg-[var(--fl-sage-soft)] text-[var(--fl-sage)]',
        route: '/device',
      };
    case 'AI Insight':
      return {
        icon: Bot,
        accentClass: 'bg-[var(--fl-soft-blue)] text-[var(--fl-primary)]',
        route: '/ai',
      };
    case 'Fun Facts':
      return {
        icon: Sparkles,
        accentClass: 'bg-[var(--fl-sage-soft)] text-[var(--fl-sage)]',
        route: '/home',
      };
    case 'Reminder':
      return {
        icon: Bell,
        accentClass: 'bg-[#FDF4E4] text-[#9A5D0A] dark:bg-amber-950/50 dark:text-[#F5C26B]',
        route: '/focus',
      };
    case 'System':
    default:
      return {
        icon: Info,
        accentClass: 'bg-[var(--fl-soft-blue)] text-[var(--fl-primary)]',
        route: '/home',
      };
  }
}

export const NotificationPopupContainer: React.FC = () => {
  const {
    currentUser,
    notifications,
    language,
    activeSession,
    markNotificationRead,
  } = useApp();
  const navigate = useNavigate();

  const [queue, setQueue] = useState<NotificationItem[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const activeUserIdRef = useRef<string | null>(null);

  // Reset seen tracker when switching accounts; seed with initial unread/read IDs
  // so historical notifications do not pop up again on login or page mount.
  useEffect(() => {
    const uid = currentUser?.id ?? null;
    if (activeUserIdRef.current !== uid) {
      activeUserIdRef.current = uid;
      seenIdsRef.current = new Set(notifications.map((n) => n.id));
      setQueue([]);
      return;
    }

    if (!uid) return;

    const notificationsEnabled = currentUser?.preferences.notificationsEnabled ?? true;
    const newlyArrived: NotificationItem[] = [];

    for (const item of notifications) {
      if (seenIdsRef.current.has(item.id)) continue;
      seenIdsRef.current.add(item.id);
      if (notificationsEnabled && !item.read && !activeSession) {
        newlyArrived.push(item);
      }
    }

    if (newlyArrived.length > 0) {
      setQueue((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNew = newlyArrived.filter((n) => !existingIds.has(n.id));
        return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
      });
    }
  }, [activeSession, currentUser?.id, currentUser?.preferences.notificationsEnabled, notifications]);

  const currentPopup = queue[0] ?? null;

  useEffect(() => {
    if (!currentPopup) return;
    const timer = window.setTimeout(() => {
      setQueue((prev) => prev.slice(1));
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [currentPopup?.id]);

  if (!currentUser || !currentPopup) return null;

  const meta = getCategoryMeta(currentPopup.category);
  const Icon = meta.icon;
  const title = language === 'id' ? currentPopup.titleId : currentPopup.titleEn;
  const body = language === 'id' ? currentPopup.messageId : currentPopup.messageEn;
  const timeLabel = new Date(currentPopup.timestampIso).toLocaleTimeString(
    language === 'id' ? 'id-ID' : 'en-US',
    { hour: '2-digit', minute: '2-digit' }
  );

  const dismissCurrent = () => {
    setQueue((prev) => prev.slice(1));
  };

  const handleOpen = () => {
    markNotificationRead(currentPopup.id);
    dismissCurrent();
    navigate(meta.route);
  };

  return (
    <div
      aria-live="polite"
      data-testid="notification-popup-container"
      className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[110] flex justify-center px-4 sm:inset-x-auto sm:right-4 sm:justify-end"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentPopup.id}
          initial={{ opacity: 0, y: -14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.2, ease: FL_EASE_STANDARD }}
          role="status"
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)]/95 p-3.5 shadow-[0_14px_34px_-12px_rgba(15,37,87,0.22)] backdrop-blur-md dark:shadow-[0_16px_38px_-12px_rgba(0,0,0,0.6)]"
        >
          <button
            type="button"
            onClick={handleOpen}
            className="flex min-w-0 flex-1 items-start gap-3 text-left"
          >
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.accentClass}`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-[var(--fl-text)]">
                  {title}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-[var(--fl-muted)]">
                  {timeLabel}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--fl-muted)]">
                {body}
              </p>
              {queue.length > 1 && (
                <span className="mt-1 inline-block text-[10px] font-medium text-[var(--fl-primary)]">
                  +{queue.length - 1}{' '}
                  {language === 'id' ? 'notifikasi lainnya' : 'more notifications'}
                </span>
              )}
            </div>
          </button>
          <button
            type="button"
            onClick={dismissCurrent}
            aria-label={language === 'id' ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-soft-blue)] hover:text-[var(--fl-text)]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
