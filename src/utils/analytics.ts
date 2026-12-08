import { CheckInColumnKey, CheckInDayTicks, RoutineState } from '../types';
import { addDaysToDateKey, getDateKey } from './routineData';

export interface WeekRange {
  weekKey: string; // Monday YYYY-MM-DD
  startDate: Date;
  endDate: Date;
  dateKeys: string[]; // 7 dates Mon..Sun
  label: string;
  relativeLabel: string;
}

/**
 * Returns Mon..Sun range offset by `weekOffset` (0 = current week, -1 = last week, etc.)
 */
export function getWeekRange(weekOffset: number = 0): WeekRange {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + weekOffset * 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const dateKeys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    dateKeys.push(getDateKey(d));
  }

  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const label = `${fmt(monday)} – ${fmt(sunday)}, ${sunday.getFullYear()}`;
  const relativeLabel =
    weekOffset === 0
      ? 'This Week'
      : weekOffset === -1
        ? 'Last Week'
        : `${Math.abs(weekOffset)} Weeks Ago`;

  return {
    weekKey: dateKeys[0],
    startDate: monday,
    endDate: sunday,
    dateKeys,
    label,
    relativeLabel,
  };
}

export interface WeeklyDayPoint {
  dateKey: string;
  day: string;
  workouts: number;
  workoutMin: number;
  studyHours: number;
  studyMin: number;
  sleepHours: number;
  sleepScore: number | null;
  tosses: number;
  waterGlasses: number;
  habitPct: number;
  checkInScore: number;
  bySubjectHours: Record<string, number>;
  [subjectKey: string]: string | number | null | Record<string, number>;
}

export interface WeeklyAnalytics {
  range: WeekRange;
  days: WeeklyDayPoint[];
  totalWorkouts: number;
  totalWorkoutMin: number;
  totalStudyMin: number;
  totalStudyHours: number;
  studyBySubject: Array<{ id: string; name: string; emoji: string; color: string; minutes: number; hours: number }>;
  avgSleep: number;
  avgSleepScore: number | null;
  sleepBuddyNights: number;
  avgWater: number;
  habitCompletionPct: number;
  habitsCompletedCount: number;
  habitsPossibleCount: number;
  checkInAvgScore: number;
  checkInDaysTracked: number;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function getCheckInTicksForDate(state: RoutineState, dateKey: string): CheckInDayTicks | null {
  const active = state.checkIn?.ticksByDate?.[dateKey];
  if (active) return active;
  for (const arch of state.checkIn?.archives || []) {
    if (arch.ticksByDate?.[dateKey]) return arch.ticksByDate[dateKey];
  }
  return null;
}

export function countCheckInTicks(ticks: CheckInDayTicks | null | undefined): number {
  if (!ticks) return 0;
  return (
    (ticks.work ? 1 : 0) +
    (ticks.study ? 1 : 0) +
    (ticks.reading ? 1 : 0) +
    (ticks.planning ? 1 : 0)
  );
}

export function getCheckInScore(ticks: CheckInDayTicks | null | undefined): number {
  return Math.round((countCheckInTicks(ticks) / 4) * 100);
}

export interface CheckInRow {
  dayNumber: number; // 1..30
  dateKey: string;
  formattedDate: string;
  weekdayShort: string;
  isToday: boolean;
  isFuture: boolean;
  ticks: CheckInDayTicks;
  tickCount: number;
  score: number;
}

export interface CheckInAnalytics {
  rows: CheckInRow[];
  overallPct: number;
  elapsedDays: number;
  currentStreak: number;
  bestStreak: number;
  perfectDays: number;
  completedDaysCount: number;
  all30Completed: boolean;
  columnCounts: Record<CheckInColumnKey, number>;
}

export function computeCheckInAnalytics(state: RoutineState): CheckInAnalytics {
  const todayKey = getDateKey();
  const startDate = state.checkIn?.startDate || todayKey;
  const ticksMap = state.checkIn?.ticksByDate || {};

  const columnCounts: Record<CheckInColumnKey, number> = {
    work: 0,
    study: 0,
    reading: 0,
    planning: 0,
  };

  let totalBoxesTicked = 0;
  let elapsedDays = 0;
  let perfectDays = 0;
  let completedDaysCount = 0;
  let bestStreak = 0;
  let runningStreak = 0;

  const rows: CheckInRow[] = [];

  for (let i = 0; i < 30; i++) {
    const dateKey = addDaysToDateKey(startDate, i);
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const isToday = dateKey === todayKey;
    const isFuture = dateKey > todayKey;

    const raw = ticksMap[dateKey];
    const ticks: CheckInDayTicks = raw
      ? {
          work: Boolean(raw.work),
          study: Boolean(raw.study),
          reading: Boolean(raw.reading),
          planning: Boolean(raw.planning),
        }
      : { work: false, study: false, reading: false, planning: false };

    const tickCount = isFuture ? 0 : countCheckInTicks(ticks);
    const score = isFuture ? 0 : Math.round((tickCount / 4) * 100);

    if (!isFuture) {
      elapsedDays++;
      totalBoxesTicked += tickCount;
      if (ticks.work) columnCounts.work++;
      if (ticks.study) columnCounts.study++;
      if (ticks.reading) columnCounts.reading++;
      if (ticks.planning) columnCounts.planning++;
      if (tickCount === 4) perfectDays++;
      if (tickCount > 0) {
        completedDaysCount++;
        runningStreak++;
        if (runningStreak > bestStreak) bestStreak = runningStreak;
      } else if (!isToday) {
        runningStreak = 0;
      }
    }

    rows.push({
      dayNumber: i + 1,
      dateKey,
      formattedDate: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      isToday,
      isFuture,
      ticks,
      tickCount,
      score,
    });
  }

  // Current streak: count backwards from latest elapsed day (allowing today to be in progress)
  let currentStreak = 0;
  const elapsedRows = rows.filter((r) => !r.isFuture);
  for (let idx = elapsedRows.length - 1; idx >= 0; idx--) {
    const r = elapsedRows[idx];
    if (r.tickCount > 0) {
      currentStreak++;
    } else if (r.isToday && idx === elapsedRows.length - 1) {
      continue;
    } else {
      break;
    }
  }

  const overallPct = Math.round((totalBoxesTicked / (30 * 4)) * 100);
  const all30Completed = completedDaysCount === 30;

  return {
    rows,
    overallPct,
    elapsedDays,
    currentStreak,
    bestStreak,
    perfectDays,
    completedDaysCount,
    all30Completed,
    columnCounts,
  };
}

export function computeDayHabitStats(state: RoutineState, dateKey: string) {
  const health = state.healthLogs[dateKey];
  const waterDone = (health?.waterGlasses ?? 0) >= state.profile.dailyWaterTarget;
  const sleepDone = (health?.sleepHours ?? 0) >= Math.max(1, state.profile.dailySleepTarget - 1);
  const customDone = state.customHabits.filter((h) => h.completedDates.includes(dateKey)).length;

  const checkInTicks = getCheckInTicksForDate(state, dateKey);
  const hasCheckInData = Boolean(checkInTicks);
  const checkInDone = countCheckInTicks(checkInTicks);

  // Feed 30-Day Check-In boxes into daily habit completion when tracked for that day
  const totalPossible = 2 + state.customHabits.length + (hasCheckInData ? 4 : 0);
  const completed = (waterDone ? 1 : 0) + (sleepDone ? 1 : 0) + customDone + (hasCheckInData ? checkInDone : 0);
  const pct = totalPossible > 0 ? Math.round((completed / totalPossible) * 100) : 0;

  return { completed, totalPossible, pct, checkInDone, checkInScore: getCheckInScore(checkInTicks), hasCheckInData };
}

export function computeWeeklyAnalytics(state: RoutineState, weekOffset: number = 0): WeeklyAnalytics {
  const range = getWeekRange(weekOffset);
  const todayKey = getDateKey();

  const subjectTotals: Record<string, number> = {};
  state.subjects.forEach((s) => {
    subjectTotals[s.id] = 0;
  });

  let totalWorkouts = 0;
  let totalWorkoutMin = 0;
  let totalStudyMin = 0;
  let sleepSum = 0;
  let sleepDays = 0;
  let sleepScoreSum = 0;
  let sleepBuddyNights = 0;
  let waterSum = 0;
  let waterDays = 0;
  let habitsCompletedCount = 0;
  let habitsPossibleCount = 0;
  let checkInScoreSum = 0;
  let checkInDaysTracked = 0;

  const sleepByDate = new Map<string, { hours: number; score: number; tosses: number }>();
  (state.sleepBuddy?.sessions || []).forEach((s) => {
    if (!sleepByDate.has(s.date)) {
      sleepByDate.set(s.date, {
        hours: Number((s.totalSleepMin / 60).toFixed(1)),
        score: s.sleepScore,
        tosses: s.tossesAndTurns,
      });
    }
  });

  const days: WeeklyDayPoint[] = range.dateKeys.map((dateKey, idx) => {
    const workoutsOnDay = state.workouts.filter((w) => w.date === dateKey);
    const workoutMin = workoutsOnDay.reduce((s, w) => s + w.durationMin, 0);
    totalWorkouts += workoutsOnDay.length;
    totalWorkoutMin += workoutMin;

    const sessionsOnDay = state.studySessions.filter((s) => s.date === dateKey);
    const studyMin = sessionsOnDay.reduce((s, x) => s + x.minutes, 0);
    totalStudyMin += studyMin;

    const bySubjectHours: Record<string, number> = {};
    const flatSubjectFields: Record<string, number> = {};
    state.subjects.forEach((subj) => {
      const mins = sessionsOnDay
        .filter((s) => s.subjectId === subj.id)
        .reduce((acc, s) => acc + s.minutes, 0);
      subjectTotals[subj.id] = (subjectTotals[subj.id] || 0) + mins;
      const hrs = Number((mins / 60).toFixed(2));
      bySubjectHours[subj.id] = hrs;
      flatSubjectFields[`subj_${subj.id}`] = hrs;
    });

    const health = state.healthLogs[dateKey];
    const sbSleep = sleepByDate.get(dateKey);
    const sleepHours = sbSleep ? sbSleep.hours : (health?.sleepHours ?? 0);
    const sleepScore = sbSleep ? sbSleep.score : null;
    const tosses = sbSleep ? sbSleep.tosses : 0;
    const waterGlasses = health?.waterGlasses ?? 0;

    if (sleepHours > 0) {
      sleepSum += sleepHours;
      sleepDays++;
    }
    if (sleepScore !== null) {
      sleepScoreSum += sleepScore;
      sleepBuddyNights++;
    }
    if (waterGlasses > 0) {
      waterSum += waterGlasses;
      waterDays++;
    }

    const habitStats = computeDayHabitStats(state, dateKey);
    // Only count elapsed days (up to today) toward weekly habit denominator
    if (dateKey <= todayKey) {
      habitsCompletedCount += habitStats.completed;
      habitsPossibleCount += habitStats.totalPossible;
      if (habitStats.hasCheckInData) {
        checkInScoreSum += habitStats.checkInScore;
        checkInDaysTracked++;
      }
    }

    return {
      dateKey,
      day: WEEKDAY_LABELS[idx],
      workouts: workoutsOnDay.length,
      workoutMin,
      studyMin,
      studyHours: Number((studyMin / 60).toFixed(2)),
      sleepHours,
      sleepScore,
      tosses,
      waterGlasses,
      habitPct: habitStats.pct,
      checkInScore: habitStats.checkInScore,
      bySubjectHours,
      ...flatSubjectFields,
    };
  });

  const studyBySubject = state.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    emoji: s.emoji,
    color: s.color,
    minutes: subjectTotals[s.id] || 0,
    hours: Number(((subjectTotals[s.id] || 0) / 60).toFixed(1)),
  }));

  return {
    range,
    days,
    totalWorkouts,
    totalWorkoutMin,
    totalStudyMin,
    totalStudyHours: Number((totalStudyMin / 60).toFixed(1)),
    studyBySubject,
    avgSleep: sleepDays > 0 ? Number((sleepSum / sleepDays).toFixed(1)) : 0,
    avgSleepScore: sleepBuddyNights > 0 ? Math.round(sleepScoreSum / sleepBuddyNights) : null,
    sleepBuddyNights,
    avgWater: waterDays > 0 ? Number((waterSum / waterDays).toFixed(1)) : 0,
    habitCompletionPct:
      habitsPossibleCount > 0 ? Math.round((habitsCompletedCount / habitsPossibleCount) * 100) : 0,
    habitsCompletedCount,
    habitsPossibleCount,
    checkInAvgScore: checkInDaysTracked > 0 ? Math.round(checkInScoreSum / checkInDaysTracked) : 0,
    checkInDaysTracked,
  };
}

// --- Monthly Analytics ---

export interface MonthRange {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0-11
  label: string; // e.g. "December 2026"
  shortLabel: string; // e.g. "Dec"
  daysInMonth: number;
  dateKeys: string[];
  isLastDayOfMonth: boolean;
  isCurrentMonth: boolean;
}

export function getMonthRange(monthOffset: number = 0): MonthRange {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = target.getFullYear();
  const monthIndex = target.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const dateKeys: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    dateKeys.push(getDateKey(new Date(year, monthIndex, day)));
  }

  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const label = target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const shortLabel = target.toLocaleDateString('en-US', { month: 'short' });
  const isCurrentMonth = year === now.getFullYear() && monthIndex === now.getMonth();
  const isLastDayOfMonth = isCurrentMonth && now.getDate() === daysInMonth;

  return {
    monthKey,
    year,
    monthIndex,
    label,
    shortLabel,
    daysInMonth,
    dateKeys,
    isLastDayOfMonth,
    isCurrentMonth,
  };
}

export interface MonthlyDayPoint {
  dateKey: string;
  dayNum: number;
  label: string;
  weekdayName: string;
  workouts: number;
  workoutMin: number;
  studyHours: number;
  studyMin: number;
  sleepHours: number;
  sleepScore: number | null;
  waterGlasses: number;
  habitPct: number;
  score: number;
}

export interface LetterGrade {
  letter: string;
  score: number;
  label: string;
}

export function scoreToGrade(score: number): LetterGrade {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 95) return { letter: 'A+', score: clamped, label: 'Outstanding' };
  if (clamped >= 88) return { letter: 'A', score: clamped, label: 'Excellent' };
  if (clamped >= 80) return { letter: 'B+', score: clamped, label: 'Strong' };
  if (clamped >= 72) return { letter: 'B', score: clamped, label: 'Good' };
  if (clamped >= 62) return { letter: 'C', score: clamped, label: 'Steady' };
  if (clamped >= 50) return { letter: 'D', score: clamped, label: 'Needs Love' };
  return { letter: 'F', score: clamped, label: 'Fresh Start' };
}

export interface MetricDelta {
  current: number;
  previous: number;
  pctChange: number | null;
  direction: 'up' | 'down' | 'flat';
}

function calcDelta(current: number, previous: number): MetricDelta {
  if (previous === 0) {
    if (current === 0) return { current, previous, pctChange: 0, direction: 'flat' };
    return { current, previous, pctChange: 100, direction: 'up' };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  return {
    current,
    previous,
    pctChange: pct,
    direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
  };
}

export interface MonthlyAnalytics {
  range: MonthRange;
  prevRange: MonthRange;
  days: MonthlyDayPoint[];
  totalWorkouts: number;
  totalWorkoutMin: number;
  totalStudyHours: number;
  totalStudyMin: number;
  avgSleep: number;
  avgSleepScore: number | null;
  sleepBuddyNights: number;
  avgWater: number;
  habitCompletionPct: number;
  checkInAvgScore: number;
  elapsedDays: number;
  comparison: {
    workouts: MetricDelta;
    studyHours: MetricDelta;
    avgSleep: MetricDelta;
    avgWater: MetricDelta;
    habitPct: MetricDelta;
  };
  bestDay: MonthlyDayPoint | null;
  worstDay: MonthlyDayPoint | null;
  patternInsight: string;
  reportCard: {
    fitness: LetterGrade;
    study: LetterGrade;
    sleep: LetterGrade;
    habits: LetterGrade;
    overall: LetterGrade;
  };
}

function computeRawMonthSummary(state: RoutineState, range: MonthRange) {
  const todayKey = getDateKey();
  let totalWorkouts = 0;
  let totalWorkoutMin = 0;
  let totalStudyMin = 0;
  let sleepSum = 0;
  let sleepDays = 0;
  let sleepScoreSum = 0;
  let sleepBuddyNights = 0;
  let waterSum = 0;
  let waterDays = 0;
  let habitsDone = 0;
  let habitsPossible = 0;
  let checkInScoreSum = 0;
  let checkInDays = 0;
  let elapsedDays = 0;

  const sleepByDate = new Map<string, { hours: number; score: number }>();
  (state.sleepBuddy?.sessions || []).forEach((s) => {
    if (!sleepByDate.has(s.date)) {
      sleepByDate.set(s.date, {
        hours: Number((s.totalSleepMin / 60).toFixed(1)),
        score: s.sleepScore,
      });
    }
  });

  const days: MonthlyDayPoint[] = range.dateKeys.map((dateKey, idx) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const weekdayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });

    const workoutsOnDay = state.workouts.filter((w) => w.date === dateKey);
    const workoutMin = workoutsOnDay.reduce((s, w) => s + w.durationMin, 0);
    const studyMin = state.studySessions
      .filter((s) => s.date === dateKey)
      .reduce((s, x) => s + x.minutes, 0);
    const health = state.healthLogs[dateKey];
    const sbSleep = sleepByDate.get(dateKey);
    const sleepHours = sbSleep ? sbSleep.hours : (health?.sleepHours ?? 0);
    const sleepScore = sbSleep ? sbSleep.score : null;
    const waterGlasses = health?.waterGlasses ?? 0;
    const habitStats = computeDayHabitStats(state, dateKey);

    const isElapsed = dateKey <= todayKey;
    if (isElapsed) {
      elapsedDays++;
      totalWorkouts += workoutsOnDay.length;
      totalWorkoutMin += workoutMin;
      totalStudyMin += studyMin;
      if (sleepHours > 0) {
        sleepSum += sleepHours;
        sleepDays++;
      }
      if (sleepScore !== null) {
        sleepScoreSum += sleepScore;
        sleepBuddyNights++;
      }
      if (waterGlasses > 0) {
        waterSum += waterGlasses;
        waterDays++;
      }
      habitsDone += habitStats.completed;
      habitsPossible += habitStats.totalPossible;
      if (habitStats.hasCheckInData) {
        checkInScoreSum += habitStats.checkInScore;
        checkInDays++;
      }
    }

    // Productivity score 0-100 for Best/Worst day detection
    const workoutPts = workoutsOnDay.length > 0 ? 25 : 0;
    const studyPts = Math.min(30, Math.round((studyMin / Math.max(25, state.profile.dailyStudyTargetMin || 60)) * 30));
    const habitPts = Math.round((habitStats.pct / 100) * 30);
    const sleepPts =
      sleepScore !== null
        ? Math.round((sleepScore / 100) * 15)
        : sleepHours > 0
          ? Math.min(15, Math.round((sleepHours / Math.max(1, state.profile.dailySleepTarget)) * 15))
          : 0;
    const score = isElapsed ? workoutPts + studyPts + habitPts + sleepPts : 0;

    return {
      dateKey,
      dayNum: idx + 1,
      label: `${range.shortLabel} ${idx + 1}`,
      weekdayName,
      workouts: workoutsOnDay.length,
      workoutMin,
      studyMin,
      studyHours: Number((studyMin / 60).toFixed(2)),
      sleepHours,
      sleepScore,
      waterGlasses,
      habitPct: habitStats.pct,
      score,
    };
  });

  return {
    days,
    totalWorkouts,
    totalWorkoutMin,
    totalStudyMin,
    totalStudyHours: Number((totalStudyMin / 60).toFixed(1)),
    avgSleep: sleepDays > 0 ? Number((sleepSum / sleepDays).toFixed(1)) : 0,
    avgSleepScore: sleepBuddyNights > 0 ? Math.round(sleepScoreSum / sleepBuddyNights) : null,
    sleepBuddyNights,
    avgWater: waterDays > 0 ? Number((waterSum / waterDays).toFixed(1)) : 0,
    habitCompletionPct: habitsPossible > 0 ? Math.round((habitsDone / habitsPossible) * 100) : 0,
    checkInAvgScore: checkInDays > 0 ? Math.round(checkInScoreSum / checkInDays) : 0,
    elapsedDays: Math.max(1, elapsedDays),
  };
}

export function computeMonthlyAnalytics(state: RoutineState, monthOffset: number = 0): MonthlyAnalytics {
  const range = getMonthRange(monthOffset);
  const prevRange = getMonthRange(monthOffset - 1);
  const todayKey = getDateKey();

  const curr = computeRawMonthSummary(state, range);
  const prev = computeRawMonthSummary(state, prevRange);

  const elapsedPoints = curr.days.filter((d) => d.dateKey <= todayKey);
  const activePoints = elapsedPoints.filter(
    (d) => d.workouts > 0 || d.studyMin > 0 || d.sleepHours > 0 || d.waterGlasses > 0 || d.habitPct > 0
  );

  let bestDay: MonthlyDayPoint | null = null;
  let worstDay: MonthlyDayPoint | null = null;

  if (activePoints.length > 0) {
    bestDay = activePoints.reduce((best, d) => (d.score > best.score ? d : best), activePoints[0]);
    worstDay = elapsedPoints.reduce((worst, d) => (d.score < worst.score ? d : worst), elapsedPoints[0]);
  }

  // Compute weekday pattern insight
  const weekdayStudy: Record<string, { sum: number; count: number }> = {};
  const weekdayWorkouts: Record<string, number> = {};
  elapsedPoints.forEach((d) => {
    if (!weekdayStudy[d.weekdayName]) weekdayStudy[d.weekdayName] = { sum: 0, count: 0 };
    weekdayStudy[d.weekdayName].sum += d.studyMin;
    weekdayStudy[d.weekdayName].count += 1;
    weekdayWorkouts[d.weekdayName] = (weekdayWorkouts[d.weekdayName] || 0) + d.workouts;
  });

  let patternInsight = 'Log a few more days this month to uncover your peak weekday patterns!';
  const bestStudyWeekday = Object.entries(weekdayStudy)
    .map(([day, v]) => ({ day, avgMin: v.count > 0 ? v.sum / v.count : 0 }))
    .sort((a, b) => b.avgMin - a.avgMin)[0];
  const bestWorkoutWeekday = Object.entries(weekdayWorkouts).sort((a, b) => b[1] - a[1])[0];

  if (bestStudyWeekday && bestStudyWeekday.avgMin >= 15) {
    patternInsight = `You study most on ${bestStudyWeekday.day}s (averaging ${Math.round(bestStudyWeekday.avgMin)} mins).`;
    if (bestWorkoutWeekday && bestWorkoutWeekday[1] >= 2) {
      patternInsight += ` ${bestWorkoutWeekday[0]}s are your strongest workout day!`;
    }
  } else if (bestWorkoutWeekday && bestWorkoutWeekday[1] >= 1) {
    patternInsight = `You complete the most workouts on ${bestWorkoutWeekday[0]}s (${bestWorkoutWeekday[1]} sessions).`;
  }

  // Report Card Grades (normalized to elapsed days in the month so mid-month grades stay fair!)
  const studyGoalObj = state.goals.find((g) => g.metric === 'study_hours');
  const workoutGoalObj = state.goals.find((g) => g.metric === 'workouts_count');
  const weeklyStudyTargetHrs = studyGoalObj?.target ?? 10;
  const weeklyWorkoutsTarget = workoutGoalObj?.target ?? 4;
  const weeksElapsed = Math.max(1, curr.elapsedDays / 7);

  const fitnessScore = Math.min(100, (curr.totalWorkouts / (weeklyWorkoutsTarget * weeksElapsed)) * 100);
  const studyScore = Math.min(100, (curr.totalStudyHours / (weeklyStudyTargetHrs * weeksElapsed)) * 100);
  const sleepScore =
    curr.avgSleepScore !== null
      ? curr.avgSleepScore
      : curr.avgSleep > 0
        ? Math.min(100, (curr.avgSleep / Math.max(1, state.profile.dailySleepTarget)) * 100)
        : 0;
  const habitsScore = curr.habitCompletionPct;

  const overallScore = Math.round(
    fitnessScore * 0.25 + studyScore * 0.3 + sleepScore * 0.2 + habitsScore * 0.25
  );

  return {
    range,
    prevRange,
    days: curr.days,
    totalWorkouts: curr.totalWorkouts,
    totalWorkoutMin: curr.totalWorkoutMin,
    totalStudyHours: curr.totalStudyHours,
    totalStudyMin: curr.totalStudyMin,
    avgSleep: curr.avgSleep,
    avgSleepScore: curr.avgSleepScore,
    sleepBuddyNights: curr.sleepBuddyNights,
    avgWater: curr.avgWater,
    habitCompletionPct: curr.habitCompletionPct,
    checkInAvgScore: curr.checkInAvgScore,
    elapsedDays: curr.elapsedDays,
    comparison: {
      workouts: calcDelta(curr.totalWorkouts, prev.totalWorkouts),
      studyHours: calcDelta(curr.totalStudyHours, prev.totalStudyHours),
      avgSleep: calcDelta(curr.avgSleep, prev.avgSleep),
      avgWater: calcDelta(curr.avgWater, prev.avgWater),
      habitPct: calcDelta(curr.habitCompletionPct, prev.habitCompletionPct),
    },
    bestDay,
    worstDay,
    patternInsight,
    reportCard: {
      fitness: scoreToGrade(fitnessScore),
      study: scoreToGrade(studyScore),
      sleep: scoreToGrade(sleepScore),
      habits: scoreToGrade(habitsScore),
      overall: scoreToGrade(overallScore),
    },
  };
}
