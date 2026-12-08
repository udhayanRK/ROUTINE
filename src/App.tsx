import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  Dumbbell,
  Flame,
  Moon,
  Settings2,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  CheckInArchive,
  CheckInColumnKey,
  CoachMessage,
  MonthlyReportResult,
  ReminderSettings,
  RoutineState,
  SleepSessionRecord,
  TabId,
  WeeklyGoal,
  WeeklySummaryResult,
  WorkoutLog,
} from './types';
import {
  addDaysToDateKey,
  calculateStreakDays,
  createDefaultCheckIn,
  createInitialState,
  generateSampleHistory,
  getDateKey,
  getTodayChecklist,
  loadRoutineState,
  saveRoutineState,
  TodayChecklistItem,
} from './utils/routineData';
import { computeCheckInAnalytics, getMonthRange, getWeekRange } from './utils/analytics';
import { computeGoodSleepStreak, generateSampleSleepSessions } from './utils/sleepBuddy';
import { fireConfetti, playChime } from './utils/celebration';
import { OnboardingScreen } from './components/OnboardingScreen';
import { TodayTab } from './components/TodayTab';
import { FitnessTab } from './components/FitnessTab';
import { StudyTab } from './components/StudyTab';
import { HabitsTab } from './components/HabitsTab';
import { SleepBuddyTab } from './components/SleepBuddyTab';
import { CheckInTab } from './components/CheckInTab';
import { WeeklyTab } from './components/WeeklyTab';
import { MonthlyTab } from './components/MonthlyTab';
import { GoalsTab } from './components/GoalsTab';
import { CoachTab } from './components/CoachTab';
import { RemindersModal } from './components/RemindersModal';

interface TabConfig {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabConfig[] = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'fitness', label: 'Fitness', icon: Dumbbell },
  { id: 'study', label: 'Study', icon: BookOpen },
  { id: 'habits', label: 'Habits', icon: Droplets },
  { id: 'sleep', label: 'Sleep Buddy', icon: Moon },
  { id: 'checkin', label: '30-Day', icon: ClipboardCheck },
  { id: 'weekly', label: 'Weekly', icon: CalendarRange },
  { id: 'monthly', label: 'Monthly', icon: CalendarDays },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'coach', label: 'Coach', icon: Sparkles },
];

export default function App() {
  const [state, setState] = useState<RoutineState>(() => loadRoutineState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [toast, setToast] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showRemindersModal, setShowRemindersModal] = useState(false);
  const [previewBanner, setPreviewBanner] = useState<'weekly' | 'monthly' | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const tabButtonRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  // Persist to localStorage on every state update
  useEffect(() => {
    saveRoutineState(state);
  }, [state]);

  // Enforce dark mode class permanently for the Grenadine Pink & Black theme
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Auto-dismiss celebration toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keep active tab centered in scrollable mobile bottom bar
  useEffect(() => {
    const el = tabButtonRefs.current[activeTab];
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeTab]);

  // Periodic minute clock for reminder evaluation
  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  const today = getDateKey();
  const currentWeek = useMemo(() => getWeekRange(0), [nowTick]);
  const currentMonth = useMemo(() => getMonthRange(0), [nowTick]);

  // Determine whether Weekly or Monthly review reminder is currently due
  const dueReminder = useMemo<'weekly' | 'monthly' | null>(() => {
    if (previewBanner) return previewBanner;
    if (!state.profile.onboarded) return null;

    const now = new Date(nowTick);
    const hour = now.getHours();
    const dow = now.getDay();

    const monthlyDue =
      state.reminders.monthlyEnabled &&
      currentMonth.isLastDayOfMonth &&
      hour >= state.reminders.monthlyHour &&
      !state.reminders.dismissedMonthlyKeys.includes(currentMonth.monthKey);

    if (monthlyDue) return 'monthly';

    const weeklyDue =
      state.reminders.weeklyEnabled &&
      dow === state.reminders.weeklyDay &&
      hour >= state.reminders.weeklyHour &&
      !state.reminders.dismissedWeeklyKeys.includes(currentWeek.weekKey);

    if (weeklyDue) return 'weekly';

    return null;
  }, [previewBanner, state.profile.onboarded, state.reminders, nowTick, currentMonth, currentWeek]);

  // Fire browser Notification once per due cycle when enabled & allowed
  useEffect(() => {
    if (!dueReminder || previewBanner) return;
    if (!state.reminders.browserNotificationsEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (window.Notification.permission !== 'granted') return;

    const notifKey =
      dueReminder === 'weekly'
        ? `weekly_${currentWeek.weekKey}`
        : `monthly_${currentMonth.monthKey}`;

    if (state.reminders.notifiedKeys.includes(notifKey)) return;

    try {
      new window.Notification(
        dueReminder === 'weekly'
          ? 'Time for your Weekly Review! ☀️'
          : 'Your Month-End Report Card is ready! 🎓',
        {
          body:
            dueReminder === 'weekly'
              ? 'Look back at your Mon–Sun stats and generate your AI Weekly Summary.'
              : 'Open My Routine to see your monthly grades, trends, and AI coach note.',
        }
      );
    } catch {
      // Ignore Notification errors
    }

    setState((prev) => ({
      ...prev,
      reminders: {
        ...prev.reminders,
        notifiedKeys: [...prev.reminders.notifiedKeys, notifKey],
      },
    }));
  }, [dueReminder, previewBanner, state.reminders, currentWeek.weekKey, currentMonth.monthKey]);

  const streak = useMemo(() => calculateStreakDays(state), [state]);
  const todayChecklist = useMemo(() => getTodayChecklist(state, today), [state, today]);
  const allTodayDone =
    todayChecklist.length > 0 && todayChecklist.every((item) => item.completed);

  // Trigger confetti celebration once per day when 100% of Today is completed
  useEffect(() => {
    const milestoneKey = `perfect_day_${today}`;
    if (state.profile.onboarded && allTodayDone && !state.celebratedMilestones[milestoneKey]) {
      fireConfetti();
      setToast('🎉 100% of Today’s routine completed! You crushed it!');
      setState((prev) => ({
        ...prev,
        celebratedMilestones: { ...prev.celebratedMilestones, [milestoneKey]: true },
      }));
    }
  }, [allTodayDone, today, state.profile.onboarded, state.celebratedMilestones]);

  const showCelebration = (message: string) => {
    fireConfetti();
    setToast(message);
  };

  if (!state.profile.onboarded) {
    return (
      <OnboardingScreen
        initialName={state.profile.name === 'Alex' ? '' : state.profile.name}
        initialAvatar={state.profile.avatar}
        onComplete={(result) => {
          const fresh = createInitialState({
            ...result,
            onboarded: true,
          });
          setState({ ...fresh, theme: 'dark' });
          setActiveTab('today');
          setToast(`Welcome aboard, ${result.name}! Let’s build your streak 🔥`);
        }}
      />
    );
  }

  // --- State Mutation Handlers ---

  const handleDismissReminder = () => {
    if (previewBanner) {
      setPreviewBanner(null);
      return;
    }
    if (dueReminder === 'weekly') {
      setState((prev) => ({
        ...prev,
        reminders: {
          ...prev.reminders,
          dismissedWeeklyKeys: [...prev.reminders.dismissedWeeklyKeys, currentWeek.weekKey],
        },
      }));
    } else if (dueReminder === 'monthly') {
      setState((prev) => ({
        ...prev,
        reminders: {
          ...prev.reminders,
          dismissedMonthlyKeys: [...prev.reminders.dismissedMonthlyKeys, currentMonth.monthKey],
        },
      }));
    }
  };

  const handleOpenDueReview = () => {
    if (dueReminder === 'weekly') {
      setActiveTab('weekly');
    } else if (dueReminder === 'monthly') {
      setActiveTab('monthly');
    }
    handleDismissReminder();
  };

  const handleUpdateWater = (glasses: number, dateKey: string = today) => {
    setState((prev) => {
      const prevHealth = prev.healthLogs[dateKey] || {
        date: dateKey,
        waterGlasses: 0,
        sleepHours: 0,
      };
      const hitGoalNow =
        prevHealth.waterGlasses < prev.profile.dailyWaterTarget &&
        glasses >= prev.profile.dailyWaterTarget;

      if (hitGoalNow) {
        showCelebration('💧 Hydration goal reached! Great job!');
      }

      return {
        ...prev,
        healthLogs: {
          ...prev.healthLogs,
          [dateKey]: { ...prevHealth, waterGlasses: glasses },
        },
      };
    });
  };

  const handleUpdateSleep = (
    hours: number,
    quality?: 'great' | 'okay' | 'tired',
    dateKey: string = today
  ) => {
    setState((prev) => {
      const prevHealth = prev.healthLogs[dateKey] || {
        date: dateKey,
        waterGlasses: 0,
        sleepHours: 0,
      };
      return {
        ...prev,
        healthLogs: {
          ...prev.healthLogs,
          [dateKey]: { ...prevHealth, sleepHours: hours, sleepQuality: quality ?? prevHealth.sleepQuality },
        },
      };
    });
  };

  const handleToggleCustomHabit = (habitId: string, dateKey: string = today) => {
    setState((prev) => ({
      ...prev,
      customHabits: prev.customHabits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
    }));
  };

  const handleToggleChecklistItem = (item: TodayChecklistItem, dateKey: string) => {
    if (item.source === 'custom_habit' && item.refId) {
      handleToggleCustomHabit(item.refId, dateKey);
    } else if (item.source === 'water') {
      const current = state.healthLogs[dateKey]?.waterGlasses ?? 0;
      const next = current >= state.profile.dailyWaterTarget ? Math.max(0, current - 1) : state.profile.dailyWaterTarget;
      handleUpdateWater(next, dateKey);
    } else if (item.source === 'sleep') {
      const current = state.healthLogs[dateKey]?.sleepHours ?? 0;
      const next = current >= state.profile.dailySleepTarget - 1 ? 0 : state.profile.dailySleepTarget;
      handleUpdateSleep(next, next > 0 ? 'great' : undefined, dateKey);
    } else if (item.source === 'daily_task' && item.refId) {
      setState((prev) => ({
        ...prev,
        dailyTasks: prev.dailyTasks.map((t) =>
          t.id === item.refId ? { ...t, completed: !t.completed } : t
        ),
      }));
    }
  };

  const handleAddDailyTask = (
    title: string,
    category: 'habit' | 'workout' | 'study',
    dateKey: string
  ) => {
    setState((prev) => ({
      ...prev,
      dailyTasks: [
        ...prev.dailyTasks,
        { id: `task_${Date.now()}`, title, category, completed: false, date: dateKey },
      ],
    }));
  };

  const handleDeleteDailyTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      dailyTasks: prev.dailyTasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleLogWorkout = (workout: Omit<WorkoutLog, 'id' | 'timestamp'>) => {
    setState((prev) => ({
      ...prev,
      workouts: [
        { ...workout, id: `w_${Date.now()}`, timestamp: Date.now() },
        ...prev.workouts,
      ],
    }));
    setToast(`💪 Logged ${workout.name} (${workout.durationMin} min)!`);
  };

  const handleDeleteWorkout = (id: string) => {
    setState((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== id),
    }));
  };

  const handleLogStudySession = (subjectId: string, minutes: number) => {
    const subj = state.subjects.find((s) => s.id === subjectId);
    setState((prev) => ({
      ...prev,
      studySessions: [
        {
          id: `study_${Date.now()}`,
          subjectId,
          minutes,
          date: today,
          timestamp: Date.now(),
        },
        ...prev.studySessions,
      ],
    }));
    setToast(`📚 Logged ${minutes}m of ${subj?.name || 'Study'}!`);
  };

  const handleAddSubject = (name: string, emoji: string, color: string) => {
    setState((prev) => ({
      ...prev,
      subjects: [...prev.subjects, { id: `subj_${Date.now()}`, name, emoji, color }],
    }));
  };

  const handleDeleteSubject = (id: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
    }));
  };

  const handleAddCustomHabit = (title: string, emoji: string) => {
    setState((prev) => ({
      ...prev,
      customHabits: [
        ...prev.customHabits,
        { id: `habit_${Date.now()}`, title, emoji, completedDates: [] },
      ],
    }));
  };

  const handleDeleteCustomHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      customHabits: prev.customHabits.filter((h) => h.id !== habitId),
    }));
  };

  const handleAddGoal = (goal: Omit<WeeklyGoal, 'id'>) => {
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...goal, id: `goal_${Date.now()}` }],
    }));
    setToast(`🎯 New goal added: ${goal.title}`);
  };

  const handleDeleteGoal = (id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  };

  const handleUpdateCoachMessages = (messages: CoachMessage[]) => {
    setState((prev) => ({ ...prev, coachMessages: messages }));
  };

  const handleSaveWeeklySummary = (summary: WeeklySummaryResult) => {
    setState((prev) => ({
      ...prev,
      weeklySummaries: { ...prev.weeklySummaries, [summary.weekKey]: summary },
    }));
  };

  const handleSaveMonthlyReport = (report: MonthlyReportResult) => {
    setState((prev) => ({
      ...prev,
      monthlyReports: { ...prev.monthlyReports, [report.monthKey]: report },
    }));
  };

  const handleUpdateReminders = (reminders: ReminderSettings) => {
    setState((prev) => ({ ...prev, reminders }));
  };

  const handleToggleCheckInCell = (dateKey: string, column: CheckInColumnKey) => {
    if (dateKey > today) return;
    setState((prev) => {
      const currentTicks = prev.checkIn.ticksByDate[dateKey] || {
        work: false,
        study: false,
        reading: false,
        planning: false,
      };
      const updatedTicks = { ...currentTicks, [column]: !currentTicks[column] };
      const nextState: RoutineState = {
        ...prev,
        checkIn: {
          ...prev.checkIn,
          ticksByDate: {
            ...prev.checkIn.ticksByDate,
            [dateKey]: updatedTicks,
          },
        },
      };

      const analytics = computeCheckInAnalytics(nextState);
      let earnedSeven = prev.checkIn.earnedSevenDayBadge;
      let earnedThirty = prev.checkIn.earnedThirtyDayBadge;

      if (!earnedSeven && (analytics.currentStreak >= 7 || analytics.bestStreak >= 7)) {
        earnedSeven = true;
        playChime('complete');
        fireConfetti();
        setToast('🗓️ 7-Day Check-In Streak Badge Unlocked! Consistency wins!');
      }

      if (!earnedThirty && analytics.all30Completed) {
        earnedThirty = true;
        playChime('complete');
        fireConfetti();
        setToast('👑 30-Day Check-In Complete! You earned the 30-Day Finisher Badge!');
      }

      return {
        ...nextState,
        checkIn: {
          ...nextState.checkIn,
          earnedSevenDayBadge: earnedSeven,
          earnedThirtyDayBadge: earnedThirty,
        },
      };
    });
  };

  const handleChangeCheckInStartDate = (newStartDate: string) => {
    setState((prev) => ({
      ...prev,
      checkIn: {
        ...prev.checkIn,
        startDate: newStartDate,
      },
    }));
  };

  const handleStartNewCheckInCycle = () => {
    setState((prev) => {
      const analytics = computeCheckInAnalytics(prev);
      const archive: CheckInArchive = {
        id: `arch_${Date.now()}`,
        startDate: prev.checkIn.startDate,
        endDate: addDaysToDateKey(prev.checkIn.startDate, 29),
        archivedAt: Date.now(),
        overallPct: analytics.overallPct,
        bestStreak: analytics.bestStreak,
        perfectDays: analytics.perfectDays,
        ticksByDate: { ...prev.checkIn.ticksByDate },
      };

      return {
        ...prev,
        checkIn: {
          ...prev.checkIn,
          startDate: today,
          ticksByDate: {},
          archives: [archive, ...prev.checkIn.archives],
        },
      };
    });
    fireConfetti();
    setToast('✨ Previous 30-day cycle archived! Fresh Day 1 starts today.');
  };

  const handleSaveSleepSession = (session: SleepSessionRecord) => {
    const hours = Number((session.totalSleepMin / 60).toFixed(1));
    const quality: 'great' | 'okay' | 'tired' =
      session.sleepScore >= 75 ? 'great' : session.sleepScore >= 58 ? 'okay' : 'tired';

    setState((prev) => {
      const prevUnlockedCount = computeGoodSleepStreak(prev.sleepBuddy.sessions).unlockedOutfits.length;
      const nextSessions = [
        session,
        ...prev.sleepBuddy.sessions.filter((s) => s.id !== session.id),
      ];
      const nextStreak = computeGoodSleepStreak(nextSessions);
      const newestOutfit =
        nextStreak.unlockedOutfits.length > prevUnlockedCount
          ? nextStreak.unlockedOutfits[nextStreak.unlockedOutfits.length - 1]
          : null;

      if (newestOutfit) {
        playChime('complete');
        fireConfetti();
        setToast(`${newestOutfit.emoji} Sleep Buddy unlocked ${newestOutfit.name}!`);
      } else {
        setToast(`🌙 Sleep Buddy saved your night (Score ${session.sleepScore}/100)!`);
      }

      const prevHealth = prev.healthLogs[session.date] || {
        date: session.date,
        waterGlasses: 0,
        sleepHours: 0,
      };

      return {
        ...prev,
        healthLogs: {
          ...prev.healthLogs,
          [session.date]: {
            ...prevHealth,
            sleepHours: hours,
            sleepQuality: quality,
          },
        },
        sleepBuddy: {
          ...prev.sleepBuddy,
          sessions: nextSessions,
        },
      };
    });
  };

  const handleUpdateSleepSession = (session: SleepSessionRecord) => {
    const hours = Number((session.totalSleepMin / 60).toFixed(1));
    const quality: 'great' | 'okay' | 'tired' =
      session.sleepScore >= 75 ? 'great' : session.sleepScore >= 58 ? 'okay' : 'tired';

    setState((prev) => {
      const prevUnlockedCount = computeGoodSleepStreak(prev.sleepBuddy.sessions).unlockedOutfits.length;
      const nextSessions = prev.sleepBuddy.sessions.map((s) =>
        s.id === session.id ? session : s
      );
      const nextStreak = computeGoodSleepStreak(nextSessions);
      const newestOutfit =
        nextStreak.unlockedOutfits.length > prevUnlockedCount
          ? nextStreak.unlockedOutfits[nextStreak.unlockedOutfits.length - 1]
          : null;

      if (newestOutfit) {
        playChime('complete');
        fireConfetti();
        setToast(`${newestOutfit.emoji} Sleep Buddy unlocked ${newestOutfit.name}!`);
      }

      const prevHealth = prev.healthLogs[session.date] || {
        date: session.date,
        waterGlasses: 0,
        sleepHours: 0,
      };

      return {
        ...prev,
        healthLogs: {
          ...prev.healthLogs,
          [session.date]: {
            ...prevHealth,
            sleepHours: hours,
            sleepQuality: quality,
          },
        },
        sleepBuddy: {
          ...prev.sleepBuddy,
          sessions: nextSessions,
        },
      };
    });
  };

  const handleUpdateSleepSettings = (patch: Partial<RoutineState['sleepBuddy']>) => {
    setState((prev) => ({
      ...prev,
      sleepBuddy: {
        ...prev.sleepBuddy,
        ...patch,
      },
    }));
  };

  const handleLoadSampleSleepHistory = () => {
    const sampleNights = generateSampleSleepSessions(30, state.profile.dailySleepTarget);
    setState((prev) => {
      const existingDates = new Set(prev.sleepBuddy.sessions.map((s) => s.date));
      const newNights = sampleNights.filter((n) => !existingDates.has(n.date));
      const mergedHealth = { ...prev.healthLogs };
      newNights.forEach((n) => {
        const prevH = mergedHealth[n.date] || { date: n.date, waterGlasses: 0, sleepHours: 0 };
        mergedHealth[n.date] = {
          ...prevH,
          sleepHours: Number((n.totalSleepMin / 60).toFixed(1)),
          sleepQuality: n.sleepScore >= 75 ? 'great' : n.sleepScore >= 58 ? 'okay' : 'tired',
        };
      });
      return {
        ...prev,
        healthLogs: mergedHealth,
        sleepBuddy: {
          ...prev.sleepBuddy,
          sessions: [...prev.sleepBuddy.sessions, ...newNights].sort((a, b) => b.wakeTs - a.wakeTs),
        },
      };
    });
    setToast('🌙 30 days of sample Sleep Buddy nights loaded & synced to Weekly/Monthly!');
  };

  const handleSeed45Days = () => {
    const sample = generateSampleHistory(
      state.profile.dailyWaterTarget,
      state.profile.dailySleepTarget,
      state.subjects
    );
    const sampleCheckIn = createDefaultCheckIn(true);
    const sampleSleep = generateSampleSleepSessions(30, state.profile.dailySleepTarget);
    setState((prev) => {
      const mergedHealth = { ...sample.healthLogs, ...prev.healthLogs };
      const existingWIds = new Set(prev.workouts.map((w) => w.id));
      const existingSIds = new Set(prev.studySessions.map((s) => s.id));
      const hasAnyCheckIn = Object.keys(prev.checkIn.ticksByDate).length > 0;
      const hasAnySleep = prev.sleepBuddy.sessions.length > 0;
      return {
        ...prev,
        healthLogs: mergedHealth,
        workouts: [
          ...prev.workouts,
          ...sample.workouts.filter((w) => !existingWIds.has(w.id)),
        ],
        studySessions: [
          ...prev.studySessions,
          ...sample.studySessions.filter((s) => !existingSIds.has(s.id)),
        ],
        customHabits: prev.customHabits.map((h, idx) => {
          const extra =
            idx === 0
              ? sample.habit1Dates
              : idx === 1
                ? sample.habit2Dates
                : sample.habit3Dates;
          return {
            ...h,
            completedDates: Array.from(new Set([...h.completedDates, ...extra])),
          };
        }),
        checkIn: hasAnyCheckIn
          ? prev.checkIn
          : { ...sampleCheckIn, archives: prev.checkIn.archives },
        sleepBuddy: hasAnySleep
          ? prev.sleepBuddy
          : { ...prev.sleepBuddy, sessions: sampleSleep },
      };
    });
    setShowProfileModal(false);
    setToast('✨ 45 days of sample history loaded for Weekly, Monthly, 30-Day & Sleep Buddy!');
  };

  const todayHealth = state.healthLogs[today] || {
    date: today,
    waterGlasses: 0,
    sleepHours: 0,
  };

  return (
    <div className="min-h-screen bg-[var(--bg-black)] text-[var(--text-primary)] pb-28 md:pb-32">
      {/* Compact Top App Bar */}
      <header className="no-print max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className="text-xl font-extrabold tracking-tight text-white flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-9 h-9 rounded-2xl btn-grenadine flex items-center justify-center text-base">
            {state.profile.avatar}
          </span>
          <span>My Routine</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[var(--grenadine-light)] mr-1 tabular-nums">
            <Flame className="w-4 h-4 text-[var(--grenadine)] fill-[var(--grenadine)]" />
            <span>{streak}d streak</span>
          </span>

          <button
            type="button"
            onClick={() => setShowRemindersModal(true)}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-[var(--grenadine-light)] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Review reminders"
          >
            <Bell className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Profile and preferences"
          >
            <Settings2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* In-App Weekly / Monthly Review Reminder Banner */}
      {dueReminder && (
        <div className="no-print max-w-6xl mx-auto px-4 sm:px-6 pt-2">
          <div className="hero-grenadine rounded-2xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl shrink-0" aria-hidden="true">
                {dueReminder === 'weekly' ? '☀️' : '🎓'}
              </span>
              <div>
                <p className="text-sm font-extrabold">
                  {dueReminder === 'weekly'
                    ? 'Time for your Weekly Routine Review!'
                    : `Your ${currentMonth.label} Report Card is ready!`}
                </p>
                <p className="text-xs text-white/90">
                  {dueReminder === 'weekly'
                    ? 'Look back at your Mon–Sun progress and grab your AI Weekly Summary.'
                    : 'Check your monthly grades, Best & Worst Days, and AI Coach note.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenDueReview}
                className="h-10 px-4 rounded-xl bg-[var(--bg-black)] border border-white/70 text-white hover:bg-[#1E1E1E] font-bold text-xs whitespace-nowrap cursor-pointer"
              >
                {dueReminder === 'weekly' ? 'Review Week' : 'Open Report Card'}
              </button>
              <button
                type="button"
                onClick={handleDismissReminder}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-black/25 hover:bg-black/40 text-white flex items-center justify-center cursor-pointer"
                aria-label="Dismiss reminder"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebration Toast */}
      {toast && (
        <div
          role="status"
          className="no-print fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[var(--surface-black)] border border-[var(--grenadine)] text-white text-sm font-bold shadow-[0_0_28px_rgba(233,75,106,0.45)] flex items-center gap-2 max-w-[92vw]"
        >
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3">
        {activeTab === 'today' && (
          <TodayTab
            state={state}
            onToggleChecklistItem={handleToggleChecklistItem}
            onAddDailyTask={handleAddDailyTask}
            onDeleteDailyTask={handleDeleteDailyTask}
            onQuickAddWater={(dateKey) =>
              handleUpdateWater(
                Math.min(20, (state.healthLogs[dateKey]?.waterGlasses ?? 0) + 1),
                dateKey
              )
            }
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'fitness' && (
          <FitnessTab
            workouts={state.workouts}
            onLogWorkout={handleLogWorkout}
            onDeleteWorkout={handleDeleteWorkout}
          />
        )}

        {activeTab === 'study' && (
          <StudyTab
            subjects={state.subjects}
            sessions={state.studySessions}
            onLogSession={handleLogStudySession}
            onAddSubject={handleAddSubject}
            onDeleteSubject={handleDeleteSubject}
          />
        )}

        {activeTab === 'habits' && (
          <HabitsTab
            todayHealth={todayHealth}
            waterTarget={state.profile.dailyWaterTarget}
            sleepTarget={state.profile.dailySleepTarget}
            customHabits={state.customHabits}
            sleepBuddy={state.sleepBuddy}
            onUpdateWater={(g) => handleUpdateWater(g, today)}
            onOpenSleepBuddy={() => setActiveTab('sleep')}
            onToggleCustomHabit={(id) => handleToggleCustomHabit(id, today)}
            onAddCustomHabit={handleAddCustomHabit}
            onDeleteCustomHabit={handleDeleteCustomHabit}
          />
        )}

        {activeTab === 'sleep' && (
          <SleepBuddyTab
            state={state}
            onSaveSleepSession={handleSaveSleepSession}
            onUpdateSleepSession={handleUpdateSleepSession}
            onUpdateSleepSettings={handleUpdateSleepSettings}
            onLoadSampleSleepHistory={handleLoadSampleSleepHistory}
          />
        )}

        {activeTab === 'checkin' && (
          <CheckInTab
            state={state}
            onToggleCell={handleToggleCheckInCell}
            onChangeStartDate={handleChangeCheckInStartDate}
            onStartNewCycle={handleStartNewCheckInCycle}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyTab
            state={state}
            onSaveWeeklySummary={handleSaveWeeklySummary}
            onOpenReminders={() => setShowRemindersModal(true)}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyTab
            state={state}
            onSaveMonthlyReport={handleSaveMonthlyReport}
            onOpenReminders={() => setShowRemindersModal(true)}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsTab
            state={state}
            onAddGoal={handleAddGoal}
            onDeleteGoal={handleDeleteGoal}
          />
        )}

        {activeTab === 'coach' && (
          <CoachTab state={state} onUpdateMessages={handleUpdateCoachMessages} />
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="no-print fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-5xl z-40 bg-[#121212]/95 backdrop-blur-md border-t md:border border-[var(--border-subtle)] md:rounded-2xl md:shadow-[0_12px_36px_rgba(0,0,0,0.75)] pb-safe md:pb-0"
      >
        <div className="flex md:grid md:grid-cols-10 items-center gap-1 overflow-x-auto no-scrollbar px-2 py-1.5 sm:py-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-w-[68px] md:min-w-0 min-h-[54px] px-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.55)] text-[var(--grenadine-light)] font-bold shadow-[0_0_16px_rgba(233,75,106,0.28)]'
                    : 'text-[var(--text-secondary)] hover:text-white border border-transparent'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    active ? 'text-[var(--grenadine)] scale-105' : ''
                  }`}
                />
                <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Reminders Settings Modal */}
      {showRemindersModal && (
        <RemindersModal
          reminders={state.reminders}
          onUpdateReminders={handleUpdateReminders}
          onPreviewBanner={(type) => setPreviewBanner(type)}
          onClose={() => setShowRemindersModal(false)}
        />
      )}

      {/* Profile & Preferences Modal */}
      {showProfileModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="w-full sm:max-w-md bg-[var(--surface-black)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-subtle)] p-6 space-y-5 shadow-[0_0_40px_rgba(233,75,106,0.2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">
                Profile & Preferences
              </h2>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] flex items-center justify-center text-[var(--text-secondary)] hover:text-white cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="pref-name" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Display name
                </label>
                <input
                  id="pref-name"
                  type="text"
                  value={state.profile.name}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, name: e.target.value },
                    }))
                  }
                  className="mt-1 w-full h-11 px-3.5 rounded-xl input-grenadine text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pref-water" className="text-xs font-semibold text-[var(--text-secondary)]">
                    Daily water target
                  </label>
                  <input
                    id="pref-water"
                    type="number"
                    min={1}
                    max={20}
                    value={state.profile.dailyWaterTarget}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        profile: {
                          ...prev.profile,
                          dailyWaterTarget: Math.max(1, Number(e.target.value) || 8),
                        },
                      }))
                    }
                    className="mt-1 w-full h-11 px-3 rounded-xl input-grenadine font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pref-sleep" className="text-xs font-semibold text-[var(--text-secondary)]">
                    Daily sleep target (h)
                  </label>
                  <input
                    id="pref-sleep"
                    type="number"
                    min={4}
                    max={12}
                    step={0.5}
                    value={state.profile.dailySleepTarget}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        profile: {
                          ...prev.profile,
                          dailySleepTarget: Math.max(4, Number(e.target.value) || 8),
                        },
                      }))
                    }
                    className="mt-1 w-full h-11 px-3 rounded-xl input-grenadine font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleSeed45Days}
                className="w-full h-11 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.45)] hover:bg-[rgba(233,75,106,0.26)] text-[var(--grenadine-light)] font-semibold text-sm cursor-pointer"
              >
                Load 45-Day Sample History (Weekly & Monthly)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(false);
                  setShowRemindersModal(true);
                }}
                className="w-full h-11 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white font-semibold text-sm cursor-pointer"
              >
                Manage Weekly & Monthly Reminders
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(false);
                  setState((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, onboarded: false },
                  }));
                }}
                className="w-full h-11 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-[var(--text-secondary)] hover:text-white font-semibold text-sm cursor-pointer"
              >
                Re-run Onboarding Setup
              </button>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="w-full h-11 rounded-xl btn-grenadine font-bold text-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
