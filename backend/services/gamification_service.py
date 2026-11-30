from datetime import date, datetime, timedelta
import math
from typing import Sequence
from zoneinfo import ZoneInfo
from schemas.models import (
    AchievementStatusSchema,
    FocusSessionRecord,
    GamificationSummaryResponse,
    LevelInfoSchema,
    SessionStatus,
    StreakInfoSchema,
)

LEVEL_THRESHOLDS = [
    (1, 0),
    (2, 100),
    (3, 250),
    (4, 450),
    (5, 700),
    (6, 1000),
]

MAX_MONTHLY_RECOVERIES = 3
MIN_STREAK_MINUTES_PER_DAY = 5


def calculate_session_xp(actual_focus_seconds: int, status: SessionStatus | str) -> int:
    """XP = floor(actual focus minutes) + 5 XP completion bonus for Completed sessions."""
    actual_minutes = math.floor(max(0, actual_focus_seconds) / 60)
    if actual_minutes < 1:
        return 0
    status_val = status.value if isinstance(status, SessionStatus) else status
    bonus = 5 if status_val == SessionStatus.COMPLETED.value else 0
    return actual_minutes + bonus


def resolve_level(total_xp: int) -> int:
    safe_xp = max(0, total_xp)
    level = 1
    for lvl, threshold in LEVEL_THRESHOLDS:
        if safe_xp >= threshold:
            level = lvl
    return level


def get_level_info(total_xp: int) -> LevelInfoSchema:
    safe_xp = max(0, int(total_xp))
    current_lvl, current_min = LEVEL_THRESHOLDS[0]
    next_pair: tuple[int, int] | None = LEVEL_THRESHOLDS[1]

    for idx, (lvl, min_xp) in enumerate(LEVEL_THRESHOLDS):
        if safe_xp >= min_xp:
            current_lvl, current_min = lvl, min_xp
            next_pair = LEVEL_THRESHOLDS[idx + 1] if idx + 1 < len(LEVEL_THRESHOLDS) else None

    if next_pair is None:
        return LevelInfoSchema(
            level=current_lvl,
            current_xp=safe_xp,
            current_level_threshold=current_min,
            next_level_threshold=None,
            progress_percent=100,
            xp_to_next_level=0,
        )

    _, next_min = next_pair
    span = max(1, next_min - current_min)
    gained = safe_xp - current_min
    progress = min(100, max(0, round((gained / span) * 100)))
    return LevelInfoSchema(
        level=current_lvl,
        current_xp=safe_xp,
        current_level_threshold=current_min,
        next_level_threshold=next_min,
        progress_percent=progress,
        xp_to_next_level=max(0, next_min - safe_xp),
    )


def resolve_local_date(tz_name: str = "UTC") -> str:
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo("UTC")
    return datetime.now(tz).strftime("%Y-%m-%d")


def calculate_streak_info(
    sessions: Sequence[FocusSessionRecord],
    reference_date_str: str | None = None,
) -> StreakInfoSchema:
    if reference_date_str is None:
        reference_date_str = date.today().isoformat()

    minutes_by_date: dict[str, float] = {}
    for s in sessions:
        minutes_by_date[s.local_date] = minutes_by_date.get(s.local_date, 0.0) + (s.actual_focus_seconds / 60.0)

    today_minutes = math.floor(minutes_by_date.get(reference_date_str, 0.0))
    today_qualified = minutes_by_date.get(reference_date_str, 0.0) >= MIN_STREAK_MINUTES_PER_DAY
    qualified_dates = {d for d, m in minutes_by_date.items() if m >= MIN_STREAK_MINUTES_PER_DAY}

    if not qualified_dates:
        return StreakInfoSchema(
            current_streak=0,
            longest_streak=0,
            today_focus_minutes=today_minutes,
            today_qualified=False,
            recoveries_used_this_month=0,
            recoveries_remaining=MAX_MONTHLY_RECOVERIES,
            recovered_dates=[],
        )

    ref_date = date.fromisoformat(reference_date_str)
    current_month_prefix = reference_date_str[:7]
    recoveries_used = 0
    recovered_dates: list[str] = []
    cursor = ref_date if today_qualified else (ref_date - timedelta(days=1))

    current_streak = 0
    consecutive_missed = 0
    for _ in range(365):
        cursor_str = cursor.isoformat()
        if cursor_str in qualified_dates:
            current_streak += 1
            consecutive_missed = 0
            cursor -= timedelta(days=1)
        else:
            consecutive_missed += 1
            prev_str = (cursor - timedelta(days=1)).isoformat()
            if (
                consecutive_missed == 1
                and cursor_str.startswith(current_month_prefix)
                and recoveries_used < MAX_MONTHLY_RECOVERIES
                and prev_str in qualified_dates
            ):
                recoveries_used += 1
                recovered_dates.append(cursor_str)
                current_streak += 1
                cursor -= timedelta(days=1)
            else:
                break

    sorted_dates = sorted(qualified_dates)
    longest = 0
    running = 0
    prev_d: date | None = None
    monthly_rec: dict[str, int] = {}

    for d_str in sorted_dates:
        d_obj = date.fromisoformat(d_str)
        if prev_d is None:
            running = 1
        elif d_obj == prev_d + timedelta(days=1):
            running += 1
        elif d_obj == prev_d + timedelta(days=2):
            missed_month = (prev_d + timedelta(days=1)).isoformat()[:7]
            used = monthly_rec.get(missed_month, 0)
            if used < MAX_MONTHLY_RECOVERIES:
                monthly_rec[missed_month] = used + 1
                running += 2
            else:
                running = 1
        else:
            running = 1
        longest = max(longest, running)
        prev_d = d_obj

    return StreakInfoSchema(
        current_streak=current_streak,
        longest_streak=max(longest, current_streak),
        today_focus_minutes=today_minutes,
        today_qualified=today_qualified,
        recoveries_used_this_month=recoveries_used,
        recoveries_remaining=max(0, MAX_MONTHLY_RECOVERIES - recoveries_used),
        recovered_dates=recovered_dates,
    )


ACHIEVEMENT_CATALOG = [
    ("fm_first_spark", "Focus Milestones", "First Spark", "Percikan Pertama", "Complete your very first focus session.", "Selesaikan sesi fokus pertama Anda.", 1, "completed_sessions"),
    ("fm_getting_started", "Focus Milestones", "Getting Started", "Langkah Awal", "Accumulate 60 actual focus minutes.", "Kumpulkan 60 menit fokus aktual.", 60, "total_focus_minutes"),
    ("fm_focus_builder", "Focus Milestones", "Focus Builder", "Pembangun Fokus", "Accumulate 150 actual focus minutes.", "Kumpulkan 150 menit fokus aktual.", 150, "total_focus_minutes"),
    ("fm_deep_focus", "Focus Milestones", "Deep Focus", "Fokus Mendalam", "Accumulate 300 actual focus minutes.", "Kumpulkan 300 menit fokus aktual.", 300, "total_focus_minutes"),
    ("fm_one_hour_club", "Focus Milestones", "One Hour Club", "Klub Satu Jam", "Reach 60 actual focus minutes in a single day.", "Capai 60 menit fokus aktual dalam satu hari.", 60, "best_daily_minutes"),
    ("fm_long_journey", "Focus Milestones", "Long Journey", "Perjalanan Panjang", "Accumulate 600 actual focus minutes.", "Kumpulkan 600 menit fokus aktual.", 600, "total_focus_minutes"),
    ("con_three_day_rhythm", "Consistency", "Three-Day Rhythm", "Ritme Tiga Hari", "Study at least 5 minutes across 3 distinct days.", "Belajar minimal 5 menit pada 3 hari berbeda.", 3, "active_days"),
    ("con_week_of_focus", "Consistency", "Week of Focus", "Sepekan Fokus", "Maintain a 7-day focus streak.", "Pertahankan streak fokus 7 hari.", 7, "current_streak"),
    ("con_two_week_discipline", "Consistency", "Two-Week Discipline", "Disiplin Dua Minggu", "Maintain a 14-day focus streak.", "Pertahankan streak fokus 14 hari.", 14, "current_streak"),
    ("con_monthly_momentum", "Consistency", "Monthly Momentum", "Momentum Bulanan", "Log qualifying study days on 20 calendar days.", "Catat hari belajar memenuhi syarat pada 20 hari.", 20, "active_days"),
    ("con_back_on_track", "Consistency", "Back on Track", "Kembali ke Jalur", "Resume a qualifying study streak after a missed day.", "Lanjutkan streak setelah hari terlewat.", 1, "comeback_events"),
    ("con_consistency_champion", "Consistency", "Consistency Champion", "Juara Konsistensi", "Reach a 5-day streak without monthly recoveries.", "Capai streak 5 hari tanpa pemulihan.", 5, "recoveries_unused_streak"),
    ("sm_session_starter", "Session Mastery", "Session Starter", "Perintis Sesi", "Complete 5 focus sessions.", "Selesaikan 5 sesi fokus.", 5, "completed_sessions"),
    ("sm_routine_maker", "Session Mastery", "Routine Maker", "Pembentuk Rutinitas", "Complete 15 focus sessions.", "Selesaikan 15 sesi fokus.", 15, "completed_sessions"),
    ("sm_focus_enthusiast", "Session Mastery", "Focus Enthusiast", "Pegiat Fokus", "Complete 5 sessions with zero phone-lift events.", "Selesaikan 5 sesi tanpa mengangkat ponsel.", 5, "zero_lift_sessions"),
    ("sm_session_expert", "Session Mastery", "Session Expert", "Ahli Sesi", "Complete 5 sessions without leaving your desk.", "Selesaikan 5 sesi tanpa meninggalkan meja.", 5, "zero_away_sessions"),
    ("sm_hundred_sessions", "Session Mastery", "Hundred Sessions", "Seratus Sesi", "Complete 100 focus sessions.", "Selesaikan 100 sesi fokus.", 100, "completed_sessions"),
    ("le_curious_mind", "Learning Explorer", "Curious Mind", "Pikiran Ingin Tahu", "Ask FocusMate AI your first study question.", "Ajukan pertanyaan pertama ke FocusMate AI.", 1, "ai_chats"),
    ("le_knowledge_seeker", "Learning Explorer", "Knowledge Seeker", "Pencari Pengetahuan", "Explore your first science fact.", "Jelajahi fakta sains belajar pertama Anda.", 1, "facts_explored"),
    ("le_learning_explorer", "Learning Explorer", "Learning Explorer", "Penjelajah Belajar", "Explore 3 focus and memory science facts.", "Jelajahi 3 fakta sains fokus dan memori.", 3, "facts_explored"),
    ("le_knowledge_collector", "Learning Explorer", "Knowledge Collector", "Kolektor Pengetahuan", "Explore 6 verified science facts.", "Jelajahi 6 fakta sains terverifikasi.", 6, "facts_explored"),
    ("pg_small_improvement", "Personal Growth", "Small Improvement", "Perbaikan Kecil", "Save a post-session reflection note.", "Simpan catatan refleksi setelah sesi.", 1, "reflections_written"),
    ("pg_better_completion", "Personal Growth", "Better Completion", "Penyelesaian Lebih Baik", "Complete 10 sessions with zero phone-lift events.", "Selesaikan 10 sesi tanpa mengangkat ponsel.", 10, "zero_lift_sessions"),
    ("pg_weekly_comeback", "Personal Growth", "Weekly Comeback", "Kebangkitan Mingguan", "Complete a session after a connection drop.", "Selesaikan sesi setelah pulih dari gangguan koneksi.", 1, "reconnect_resilience"),
    ("pg_personal_best", "Personal Growth", "Personal Best", "Rekor Pribadi", "Complete a focus block of at least 45 actual minutes.", "Selesaikan blok fokus minimal 45 menit aktual.", 45, "longest_session_minutes"),
    ("pg_balanced_learner", "Personal Growth", "Balanced Learner", "Pembelajar Seimbang", "Log sessions across 3 distinct subjects.", "Catat sesi fokus di 3 topik berbeda.", 3, "distinct_subjects"),
]


def evaluate_gamification(
    sessions: Sequence[FocusSessionRecord],
    ai_message_count: int = 0,
    facts_explored_count: int = 0,
    reference_date_str: str | None = None,
) -> GamificationSummaryResponse:
    total_xp = sum(calculate_session_xp(s.actual_focus_seconds, s.status) for s in sessions)
    level_info = get_level_info(total_xp)
    streak_info = calculate_streak_info(sessions, reference_date_str=reference_date_str)

    completed = [s for s in sessions if s.status == SessionStatus.COMPLETED]
    total_focus_minutes = math.floor(sum(s.actual_focus_seconds for s in sessions) / 60)
    longest_session_minutes = max((math.floor(s.actual_focus_seconds / 60) for s in sessions), default=0)

    day_totals: dict[str, float] = {}
    for s in sessions:
        day_totals[s.local_date] = day_totals.get(s.local_date, 0.0) + (s.actual_focus_seconds / 60.0)
    active_days = sum(1 for m in day_totals.values() if m >= MIN_STREAK_MINUTES_PER_DAY)
    best_daily_minutes = max((math.floor(m) for m in day_totals.values()), default=0)

    qualifying_dates = sorted(d for d, m in day_totals.items() if m >= MIN_STREAK_MINUTES_PER_DAY)
    gap_restarts = 0
    for i in range(1, len(qualifying_dates)):
        if date.fromisoformat(qualifying_dates[i - 1]) + timedelta(days=1) != date.fromisoformat(qualifying_dates[i]):
            gap_restarts += 1
    comeback_events = max(streak_info.recoveries_used_this_month, gap_restarts)

    metrics = {
        "completed_sessions": len(completed),
        "total_focus_minutes": total_focus_minutes,
        "best_daily_minutes": best_daily_minutes,
        "longest_session_minutes": longest_session_minutes,
        "current_streak": streak_info.current_streak,
        "active_days": active_days,
        "zero_lift_sessions": sum(1 for s in completed if s.phone_lift_events == 0),
        "zero_away_sessions": sum(1 for s in completed if s.away_events == 0),
        "reflections_written": sum(1 for s in sessions if (s.reflection or "").strip()),
        "ai_chats": ai_message_count,
        "facts_explored": facts_explored_count,
        "recoveries_unused_streak": streak_info.current_streak if streak_info.recoveries_used_this_month == 0 else 0,
        "comeback_events": comeback_events,
        "reconnect_resilience": sum(1 for s in completed if s.disconnect_events > 0),
        "distinct_subjects": len({(s.subject_tag or "").strip().lower() for s in sessions if (s.subject_tag or "").strip()}),
    }

    achievements = [
        AchievementStatusSchema(
            id=ach_id,
            category=cat,
            title_en=t_en,
            title_id=t_id,
            description_en=d_en,
            description_id=d_id,
            target=target,
            progress=min(target, max(0, metrics.get(metric_key, 0))),
            unlocked=metrics.get(metric_key, 0) >= target,
        )
        for ach_id, cat, t_en, t_id, d_en, d_id, target, metric_key in ACHIEVEMENT_CATALOG
    ]

    return GamificationSummaryResponse(
        total_xp=total_xp,
        level_info=level_info,
        streak_info=streak_info,
        achievements=achievements,
    )
