import {
  BadgeInfo,
  BuiltInRoutine,
  CheckInDayTicks,
  CheckInState,
  DailyHealthLog,
  RoutineState,
  StudySubject,
  WeeklyGoal,
} from '../types';
import { computeGoodSleepStreak, createDefaultSleepBuddyState } from './sleepBuddy';

export const STORAGE_KEY = 'my_routine_app_state_v1';

export function getDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPastDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function formatShortDay(dateKey: string): { weekday: string; dayNum: string } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  return { weekday, dayNum: String(d) };
}

export const BUILT_IN_ROUTINES: BuiltInRoutine[] = [
  {
    id: 'pushups',
    name: 'Push-Ups Power',
    emoji: '💪',
    description: 'Classic upper-body strength builder for chest, shoulders, and core.',
    sets: 3,
    reps: 12,
    restSeconds: 45,
    estimatedMin: 6,
    difficulty: 'Medium',
  },
  {
    id: 'squats',
    name: 'Bodyweight Squats',
    emoji: '🦵',
    description: 'Lower-body burner targeting quads, glutes, and balance.',
    sets: 3,
    reps: 15,
    restSeconds: 45,
    estimatedMin: 6,
    difficulty: 'Medium',
  },
  {
    id: 'plank',
    name: 'Core Plank Hold',
    emoji: '🧱',
    description: 'Steady isometric hold to strengthen abs and lower back stability.',
    sets: 3,
    reps: 1,
    isTimedHold: true,
    holdSeconds: 45,
    restSeconds: 30,
    estimatedMin: 5,
    difficulty: 'Medium',
  },
  {
    id: 'jumping_jacks',
    name: 'Jumping Jacks Cardio',
    emoji: '⚡',
    description: 'Quick heart-pumping burst to wake up your body and boost energy.',
    sets: 3,
    reps: 30,
    restSeconds: 30,
    estimatedMin: 5,
    difficulty: 'Energizing',
  },
  {
    id: 'stretching',
    name: 'Full-Body Stretch',
    emoji: '🧘',
    description: 'Gentle neck, shoulder, hamstring, and hip mobility flow.',
    sets: 3,
    reps: 1,
    isTimedHold: true,
    holdSeconds: 60,
    restSeconds: 15,
    estimatedMin: 6,
    difficulty: 'Easy',
  },
];

export const DEFAULT_SUBJECTS: StudySubject[] = [
  { id: 'subj_math', name: 'Mathematics', emoji: '📐', color: '#E94B6A' },
  { id: 'subj_code', name: 'Coding', emoji: '💻', color: '#FF8FA8' },
  { id: 'subj_reading', name: 'Reading', emoji: '📚', color: '#B0264A' },
  { id: 'subj_lang', name: 'Languages', emoji: '🌍', color: '#FFC2D1' },
];

export const DEFAULT_REMINDERS = {
  weeklyEnabled: true,
  weeklyDay: 0, // Sunday
  weeklyHour: 18, // 6:00 PM
  monthlyEnabled: true,
  monthlyHour: 18, // 6:00 PM on last day of month
  browserNotificationsEnabled: false,
  dismissedWeeklyKeys: [] as string[],
  dismissedMonthlyKeys: [] as string[],
  notifiedKeys: [] as string[],
};

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return getDateKey(dt);
}

export function createDefaultCheckIn(includeSample: boolean = false): CheckInState {
  const today = getDateKey();
  // Start 6 days ago when sample history is on so Day 7 is Today!
  const startDate = includeSample ? addDaysToDateKey(today, -6) : today;
  const ticksByDate: Record<string, CheckInDayTicks> = {};

  if (includeSample) {
    for (let i = 0; i < 6; i++) {
      const key = addDaysToDateKey(startDate, i);
      ticksByDate[key] = {
        work: true,
        study: i !== 2,
        reading: i % 2 === 0 || i === 5,
        planning: i >= 1 && i !== 4,
      };
    }
  }

  return {
    startDate,
    ticksByDate,
    archives: [],
    earnedSevenDayBadge: false,
    earnedThirtyDayBadge: false,
  };
}

export function generateSampleHistory(
  waterTarget: number,
  sleepTarget: number,
  subjects: StudySubject[] = DEFAULT_SUBJECTS
) {
  const past45 = getPastDateKeys(45);
  const healthLogs: Record<string, DailyHealthLog> = {};
  const workouts: RoutineState['workouts'] = [];
  const studySessions: RoutineState['studySessions'] = [];
  const habit1Dates: string[] = [];
  const habit2Dates: string[] = [];
  const habit3Dates: string[] = [];

  const subjectIds = subjects.map((s) => s.id);

  // Deterministic pseudo-variation so charts look organic and Tuesdays shine for study!
  past45.slice(0, 44).forEach((dateKey, idx) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat
    const recentBoost = idx > 22 ? 1.12 : 1; // Slight upward trend this month vs last month

    const sleepBase = dow === 0 || dow === 6 ? 8.2 : dow === 3 ? 6.8 : 7.5;
    const sleepHours = Number(
      Math.min(9.5, Math.max(5.5, sleepBase + ((idx % 3) - 1) * 0.4)).toFixed(1)
    );
    const waterGlasses = Math.min(
      waterTarget + 2,
      Math.max(4, Math.round((waterTarget - 1 + ((idx + dow) % 3)) * (recentBoost > 1 ? 1.05 : 0.92)))
    );

    healthLogs[dateKey] = {
      date: dateKey,
      waterGlasses,
      sleepHours,
      sleepQuality: sleepHours >= sleepTarget - 0.5 ? 'great' : 'okay',
    };

    // Workouts ~4x/week (Mon, Tue, Thu, Sat pattern with realistic variation)
    const didWorkout = dow === 1 || dow === 4 || dow === 6 || (dow === 2 && idx % 2 === 0);
    if (didWorkout) {
      const routine = BUILT_IN_ROUTINES[(idx + dow) % BUILT_IN_ROUTINES.length];
      workouts.push({
        id: `w_seed_${idx}`,
        name: routine.name,
        emoji: routine.emoji,
        sets: routine.sets,
        reps: routine.isTimedHold ? (routine.holdSeconds ?? 45) : routine.reps,
        durationMin: routine.estimatedMin + 8 + (idx % 10),
        date: dateKey,
        timestamp: Date.now() - (44 - idx) * 86400000,
      });
    }

    // Study sessions: peak on Tuesdays (dow === 2) and Thursdays (dow === 4), lighter on Sundays
    const baseStudy =
      dow === 2 ? 95 : dow === 4 ? 75 : dow === 0 ? 25 : dow === 6 ? 45 : 60;
    const studyMin = Math.round(baseStudy * recentBoost + ((idx % 4) - 1) * 10);
    if (studyMin >= 20 && subjectIds.length > 0) {
      const primarySubj = subjectIds[(idx + dow) % subjectIds.length];
      studySessions.push({
        id: `s_seed_${idx}_a`,
        subjectId: primarySubj,
        minutes: Math.round(studyMin * 0.65),
        date: dateKey,
        timestamp: Date.now() - (44 - idx) * 86400000,
      });
      if (subjectIds.length > 1) {
        const secondSubj = subjectIds[(idx + dow + 1) % subjectIds.length];
        studySessions.push({
          id: `s_seed_${idx}_b`,
          subjectId: secondSubj,
          minutes: Math.round(studyMin * 0.35),
          date: dateKey,
          timestamp: Date.now() - (44 - idx) * 86400000 + 3600000,
        });
      }
    }

    if (idx % 5 !== 0) habit1Dates.push(dateKey);
    if (dow !== 0 && idx % 4 !== 1) habit2Dates.push(dateKey);
    if (idx % 3 !== 0) habit3Dates.push(dateKey);
  });

  return {
    healthLogs,
    workouts: workouts.reverse(),
    studySessions: studySessions.reverse(),
    habit1Dates,
    habit2Dates,
    habit3Dates,
  };
}

export function createInitialState(options?: {
  name?: string;
  avatar?: string;
  onboarded?: boolean;
  focusAreas?: string[];
  studyHoursGoal?: number;
  workoutsGoal?: number;
  waterTarget?: number;
  sleepTarget?: number;
  includeSampleHistory?: boolean;
}): RoutineState {
  const today = getDateKey();
  const waterTarget = options?.waterTarget ?? 8;
  const sleepTarget = options?.sleepTarget ?? 8;
  const studyHoursGoal = options?.studyHoursGoal ?? 10;
  const workoutsGoal = options?.workoutsGoal ?? 4;
  const includeSample = options?.includeSampleHistory ?? false;

  let healthLogs: Record<string, DailyHealthLog> = {};
  let workouts: RoutineState['workouts'] = [];
  let studySessions: RoutineState['studySessions'] = [];
  let habit1Dates: string[] = [];
  let habit2Dates: string[] = [];
  let habit3Dates: string[] = [];

  if (includeSample) {
    const sample = generateSampleHistory(waterTarget, sleepTarget, DEFAULT_SUBJECTS);
    healthLogs = sample.healthLogs;
    workouts = sample.workouts;
    studySessions = sample.studySessions;
    habit1Dates = sample.habit1Dates;
    habit2Dates = sample.habit2Dates;
    habit3Dates = sample.habit3Dates;
  }

  healthLogs[today] = {
    date: today,
    waterGlasses: includeSample ? 4 : 0,
    sleepHours: includeSample ? 7.5 : 0,
    sleepQuality: includeSample ? 'great' : undefined,
  };

  const goals: WeeklyGoal[] = [
    {
      id: 'goal_study',
      title: `Study ${studyHoursGoal} hrs/week`,
      emoji: '📚',
      metric: 'study_hours',
      target: studyHoursGoal,
      unit: 'hrs',
    },
    {
      id: 'goal_workout',
      title: `Workout ${workoutsGoal}x/week`,
      emoji: '💪',
      metric: 'workouts_count',
      target: workoutsGoal,
      unit: 'workouts',
    },
    {
      id: 'goal_sleep',
      title: `Average ${sleepTarget} hrs sleep`,
      emoji: '🌙',
      metric: 'sleep_avg',
      target: sleepTarget,
      unit: 'hrs',
    },
    {
      id: 'goal_water',
      title: `Drink ${waterTarget} glasses/day`,
      emoji: '💧',
      metric: 'water_avg',
      target: waterTarget,
      unit: 'glasses',
    },
  ];

  const userName = options?.name?.trim() || 'Alex';

  return {
    profile: {
      name: userName,
      avatar: options?.avatar || '🚀',
      onboarded: options?.onboarded ?? false,
      focusAreas: options?.focusAreas || ['Fitness', 'Study', 'Healthy Habits'],
      dailyWaterTarget: waterTarget,
      dailySleepTarget: sleepTarget,
      dailyStudyTargetMin: Math.round((studyHoursGoal * 60) / 7),
    },
    theme: 'light',
    dailyTasks: [
      {
        id: 'task_study_1',
        title: 'Complete one 25-min Pomodoro session',
        category: 'study',
        completed: false,
        date: today,
      },
      {
        id: 'task_workout_1',
        title: 'Finish a quick home workout',
        category: 'workout',
        completed: false,
        date: today,
      },
    ],
    workouts,
    subjects: DEFAULT_SUBJECTS,
    studySessions,
    customHabits: [
      {
        id: 'habit_read',
        title: 'Read 15 minutes',
        emoji: '📖',
        completedDates: habit1Dates,
      },
      {
        id: 'habit_walk',
        title: 'Take a 15-min walk outside',
        emoji: '🚶',
        completedDates: habit2Dates,
      },
      {
        id: 'habit_screens',
        title: 'No phone 30m before bed',
        emoji: '📵',
        completedDates: habit3Dates,
      },
    ],
    healthLogs,
    goals,
    coachMessages: [
      {
        id: 'coach_welcome',
        role: 'assistant',
        content: `Hey ${userName}! 👋 I'm your **My Routine AI Coach**. I can see your workouts, study time, sleep, water, and goals — ask me for a weekly summary, study tips, or a quick pep talk anytime!`,
        timestamp: Date.now(),
      },
    ],
    celebratedMilestones: {},
    weeklySummaries: {},
    monthlyReports: {},
    reminders: { ...DEFAULT_REMINDERS },
    checkIn: createDefaultCheckIn(includeSample),
    sleepBuddy: createDefaultSleepBuddyState(includeSample, sleepTarget),
  };
}

export function loadRoutineState(): RoutineState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<RoutineState>;
    const fallback = createInitialState();
    const defaultCheckIn = createDefaultCheckIn(false);
    return {
      ...fallback,
      ...parsed,
      profile: { ...fallback.profile, ...(parsed.profile || {}) },
      healthLogs: parsed.healthLogs || fallback.healthLogs,
      celebratedMilestones: parsed.celebratedMilestones || {},
      weeklySummaries: parsed.weeklySummaries || {},
      monthlyReports: parsed.monthlyReports || {},
      reminders: { ...DEFAULT_REMINDERS, ...(parsed.reminders || {}) },
      checkIn: {
        ...defaultCheckIn,
        ...(parsed.checkIn || {}),
        ticksByDate: parsed.checkIn?.ticksByDate || {},
        archives: Array.isArray(parsed.checkIn?.archives) ? parsed.checkIn.archives : [],
      },
      sleepBuddy: {
        ...createDefaultSleepBuddyState(false, parsed.profile?.dailySleepTarget ?? fallback.profile.dailySleepTarget),
        ...(parsed.sleepBuddy || {}),
        sessions: Array.isArray(parsed.sleepBuddy?.sessions) ? parsed.sleepBuddy.sessions : [],
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveRoutineState(state: RoutineState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export interface TodayChecklistItem {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  category: 'habit' | 'workout' | 'study';
  completed: boolean;
  source: 'custom_habit' | 'water' | 'sleep' | 'daily_task' | 'workout_auto' | 'study_auto';
  refId?: string;
}

export function getTodayChecklist(state: RoutineState, dateKey: string = getDateKey()): TodayChecklistItem[] {
  const health = state.healthLogs[dateKey] || { date: dateKey, waterGlasses: 0, sleepHours: 0 };
  const workoutsOnDate = state.workouts.filter((w) => w.date === dateKey);
  const studyMinsOnDate = state.studySessions
    .filter((s) => s.date === dateKey)
    .reduce((acc, s) => acc + s.minutes, 0);

  const items: TodayChecklistItem[] = [];

  // Water habit item
  items.push({
    id: `water_${dateKey}`,
    title: `Drink ${state.profile.dailyWaterTarget} glasses of water`,
    subtitle: `${health.waterGlasses} / ${state.profile.dailyWaterTarget} glasses`,
    emoji: '💧',
    category: 'habit',
    completed: health.waterGlasses >= state.profile.dailyWaterTarget,
    source: 'water',
  });

  // Sleep habit item
  items.push({
    id: `sleep_${dateKey}`,
    title: `Log sleep (${state.profile.dailySleepTarget}h target)`,
    subtitle: health.sleepHours > 0 ? `${health.sleepHours} hrs logged` : 'Not logged yet',
    emoji: '🌙',
    category: 'habit',
    completed: health.sleepHours >= state.profile.dailySleepTarget - 1 && health.sleepHours > 0,
    source: 'sleep',
  });

  // Custom habits
  state.customHabits.forEach((h) => {
    items.push({
      id: `chabit_${h.id}_${dateKey}`,
      title: h.title,
      subtitle: 'Daily habit',
      emoji: h.emoji,
      category: 'habit',
      completed: h.completedDates.includes(dateKey),
      source: 'custom_habit',
      refId: h.id,
    });
  });

  // Daily tasks for this date
  const tasksForDate = state.dailyTasks.filter((t) => t.date === dateKey);
  tasksForDate.forEach((t) => {
    const autoWorkoutDone = t.id === 'task_workout_1' && workoutsOnDate.length > 0;
    const autoStudyDone = t.id === 'task_study_1' && studyMinsOnDate >= 25;
    items.push({
      id: `task_${t.id}`,
      title: t.title,
      subtitle:
        t.category === 'workout'
          ? workoutsOnDate.length > 0
            ? `${workoutsOnDate.length} workout logged today`
            : 'Fitness task'
          : t.category === 'study'
            ? studyMinsOnDate > 0
              ? `${studyMinsOnDate} mins studied today`
              : 'Study task'
            : 'Daily task',
      emoji: t.category === 'workout' ? '💪' : t.category === 'study' ? '📚' : '✨',
      category: t.category,
      completed: t.completed || autoWorkoutDone || autoStudyDone,
      source: 'daily_task',
      refId: t.id,
    });
  });

  return items;
}

export function calculateStreakDays(state: RoutineState): number {
  let streak = 0;
  const now = new Date();

  for (let i = 0; i < 60; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = getDateKey(d);

    const hasWorkout = state.workouts.some((w) => w.date === key);
    const hasStudy = state.studySessions.some((s) => s.date === key);
    const hasHabit = state.customHabits.some((h) => h.completedDates.includes(key));
    const health = state.healthLogs[key];
    const hasHealth = Boolean(health && (health.waterGlasses >= 4 || health.sleepHours >= 5));
    const hasTask = state.dailyTasks.some((t) => t.date === key && t.completed);

    const activeDay = hasWorkout || hasStudy || hasHabit || hasHealth || hasTask;

    if (activeDay) {
      streak++;
    } else if (i === 0) {
      // Allow today to be in progress without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }

  return streak;
}

export function getWeeklySeries(state: RoutineState) {
  const keys = getPastDateKeys(7);
  return keys.map((dateKey) => {
    const { weekday } = formatShortDay(dateKey);
    const studyMin = state.studySessions
      .filter((s) => s.date === dateKey)
      .reduce((sum, s) => sum + s.minutes, 0);
    const workoutsOnDay = state.workouts.filter((w) => w.date === dateKey);
    const workoutMin = workoutsOnDay.reduce((sum, w) => sum + w.durationMin, 0);
    const health = state.healthLogs[dateKey];

    return {
      dateKey,
      day: weekday,
      studyMin,
      studyHrs: Number((studyMin / 60).toFixed(1)),
      workoutCount: workoutsOnDay.length,
      workoutMin,
      sleepHours: health?.sleepHours ?? 0,
      waterGlasses: health?.waterGlasses ?? 0,
    };
  });
}

export function getGoalProgress(state: RoutineState, goal: WeeklyGoal): { current: number; pct: number } {
  const past7 = new Set(getPastDateKeys(7));
  let current = 0;

  switch (goal.metric) {
    case 'study_hours': {
      const mins = state.studySessions
        .filter((s) => past7.has(s.date))
        .reduce((sum, s) => sum + s.minutes, 0);
      current = Number((mins / 60).toFixed(1));
      break;
    }
    case 'workouts_count': {
      current = state.workouts.filter((w) => past7.has(w.date)).length;
      break;
    }
    case 'sleep_avg': {
      const logged = Array.from(past7)
        .map((k) => state.healthLogs[k]?.sleepHours ?? 0)
        .filter((v) => v > 0);
      current = logged.length > 0 ? Number((logged.reduce((a, b) => a + b, 0) / logged.length).toFixed(1)) : 0;
      break;
    }
    case 'water_avg': {
      const logged = Array.from(past7)
        .map((k) => state.healthLogs[k]?.waterGlasses ?? 0)
        .filter((v) => v > 0);
      current = logged.length > 0 ? Number((logged.reduce((a, b) => a + b, 0) / logged.length).toFixed(1)) : 0;
      break;
    }
    case 'habits_count': {
      current = state.customHabits.reduce(
        (sum, h) => sum + h.completedDates.filter((d) => past7.has(d)).length,
        0
      );
      break;
    }
  }

  const pct = goal.target > 0 ? Math.min(100, Math.round((current / goal.target) * 100)) : 0;
  return { current, pct };
}

export function evaluateBadges(state: RoutineState): BadgeInfo[] {
  const streak = calculateStreakDays(state);
  const today = getDateKey();
  const checklist = getTodayChecklist(state, today);
  const completedToday = checklist.filter((i) => i.completed).length;
  const totalStudyMin = state.studySessions.reduce((s, x) => s + x.minutes, 0);
  const totalWorkouts = state.workouts.length;
  const maxWater = Math.max(
    0,
    ...Object.values(state.healthLogs).map((h) => h.waterGlasses)
  );
  const maxSleep = Math.max(
    0,
    ...Object.values(state.healthLogs).map((h) => h.sleepHours)
  );

  return [
    {
      id: 'first_step',
      title: 'First Step',
      emoji: '🌱',
      description: 'Complete your first daily task or habit',
      unlocked: completedToday >= 1 || totalWorkouts >= 1 || totalStudyMin >= 1,
    },
    {
      id: 'streak_3',
      title: '3-Day Flame',
      emoji: '🔥',
      description: 'Maintain an active routine for 3+ days',
      unlocked: streak >= 3,
    },
    {
      id: 'hydration_hero',
      title: 'Hydration Hero',
      emoji: '💧',
      description: `Hit ${state.profile.dailyWaterTarget}+ glasses of water in a day`,
      unlocked: maxWater >= state.profile.dailyWaterTarget,
    },
    {
      id: 'pomodoro_pro',
      title: 'Pomodoro Pro',
      emoji: '🍅',
      description: 'Log 60+ minutes of focused study time',
      unlocked: totalStudyMin >= 60,
    },
    {
      id: 'home_athlete',
      title: 'Home Athlete',
      emoji: '🏋️',
      description: 'Log 3 or more home workouts',
      unlocked: totalWorkouts >= 3,
    },
    {
      id: 'sleep_champion',
      title: 'Sleep Champion',
      emoji: '🌙',
      description: `Log ${state.profile.dailySleepTarget}+ hours of restful sleep`,
      unlocked: maxSleep >= state.profile.dailySleepTarget,
    },
    {
      id: 'scholar_10',
      title: 'Deep Scholar',
      emoji: '🎓',
      description: 'Reach 5+ total study hours across subjects',
      unlocked: totalStudyMin >= 300,
    },
    {
      id: 'perfect_day',
      title: 'Perfect Day',
      emoji: '🏆',
      description: 'Complete 100% of Today’s checklist',
      unlocked: checklist.length > 0 && completedToday === checklist.length,
    },
    {
      id: 'checkin_7',
      title: '7-Day Check-In',
      emoji: '🗓️',
      description: 'Reach a 7-day streak on the 30-Day Check-In',
      unlocked: Boolean(state.checkIn?.earnedSevenDayBadge),
    },
    {
      id: 'checkin_30',
      title: '30-Day Finisher',
      emoji: '👑',
      description: 'Complete a full 30-Day Check-In cycle',
      unlocked: Boolean(state.checkIn?.earnedThirtyDayBadge || (state.checkIn?.archives?.length ?? 0) > 0),
    },
    {
      id: 'sleep_buddy_streak',
      title: 'Nightcap Earner',
      emoji: '🧢',
      description: 'Reach a 3-day good sleep streak in Sleep Buddy',
      unlocked: computeGoodSleepStreak(state.sleepBuddy?.sessions || []).bestGoodStreak >= 3,
    },
  ];
}

export function buildCoachContext(state: RoutineState) {
  const today = getDateKey();
  const checklist = getTodayChecklist(state, today);
  const completedCount = checklist.filter((i) => i.completed).length;
  const pct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;
  const past7 = new Set(getPastDateKeys(7));
  const series = getWeeklySeries(state);

  const weeklyWorkouts = state.workouts.filter((w) => past7.has(w.date));
  const weeklyStudyMin = state.studySessions
    .filter((s) => past7.has(s.date))
    .reduce((sum, s) => sum + s.minutes, 0);

  const sleepDays = series.filter((d) => d.sleepHours > 0);
  const waterDays = series.filter((d) => d.waterGlasses > 0);

  const studyBySubject = state.subjects.map((subj) => ({
    name: subj.name,
    minutes: state.studySessions
      .filter((s) => s.subjectId === subj.id)
      .reduce((sum, s) => sum + s.minutes, 0),
  }));

  const badges = evaluateBadges(state)
    .filter((b) => b.unlocked)
    .map((b) => `${b.emoji} ${b.title}`);

  const healthToday = state.healthLogs[today] || { waterGlasses: 0, sleepHours: 0 };

  return {
    name: state.profile.name,
    streakDays: calculateStreakDays(state),
    todayCompletionPct: pct,
    todayCompletedCount: completedCount,
    todayTotalCount: checklist.length,
    waterToday: healthToday.waterGlasses,
    waterTarget: state.profile.dailyWaterTarget,
    sleepToday: healthToday.sleepHours,
    sleepTarget: state.profile.dailySleepTarget,
    weeklyWorkoutsCount: weeklyWorkouts.length,
    weeklyWorkoutMinutes: weeklyWorkouts.reduce((sum, w) => sum + w.durationMin, 0),
    weeklyStudyMinutes: weeklyStudyMin,
    studyBySubject,
    weeklySleepAvg:
      sleepDays.length > 0
        ? sleepDays.reduce((s, d) => s + d.sleepHours, 0) / sleepDays.length
        : 0,
    weeklyWaterAvg:
      waterDays.length > 0
        ? waterDays.reduce((s, d) => s + d.waterGlasses, 0) / waterDays.length
        : 0,
    goals: state.goals.map((g) => {
      const p = getGoalProgress(state, g);
      return { title: g.title, current: p.current, target: g.target, unit: g.unit };
    }),
    recentWorkouts: state.workouts.slice(0, 6).map((w) => ({
      name: w.name,
      sets: w.sets,
      reps: w.reps,
      durationMin: w.durationMin,
      date: w.date,
    })),
    customHabits: state.customHabits.map((h) => ({
      title: h.title,
      completedToday: h.completedDates.includes(today),
    })),
    earnedBadges: badges,
  };
}
