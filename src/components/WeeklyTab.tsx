import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  Lightbulb,
  Target,
} from 'lucide-react';
import { RoutineState, WeeklySummaryResult } from '../types';
import { computeWeeklyAnalytics } from '../utils/analytics';
import { fireConfetti } from '../utils/celebration';

interface WeeklyTabProps {
  state: RoutineState;
  onSaveWeeklySummary: (summary: WeeklySummaryResult) => void;
  onOpenReminders: () => void;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SUBJECT_PINK_SHADES = ['#E94B6A', '#FF8FA8', '#B0264A', '#FFC2D1', '#F47292', '#8F1D3B'];

function formatHour(hour: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${period}`;
}

export const WeeklyTab: React.FC<WeeklyTabProps> = ({
  state,
  onSaveWeeklySummary,
  onOpenReminders,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const weekly = useMemo(() => computeWeeklyAnalytics(state, weekOffset), [state, weekOffset]);
  const savedSummary = state.weeklySummaries[weekly.range.weekKey];

  const gridColor = '#2A2A2A';
  const axisColor = '#FFFFFF';
  const tooltipStyle = {
    backgroundColor: '#0A0A0A',
    borderColor: '#E94B6A',
    borderRadius: '12px',
    color: '#FFFFFF',
    fontSize: '12px',
  };

  // Map every subject id to a consistent grenadine/light-pink shade even for legacy saved subjects
  const subjectShadeMap = useMemo(() => {
    const map = new Map<string, string>();
    state.subjects.forEach((subj, idx) => {
      map.set(subj.id, SUBJECT_PINK_SHADES[idx % SUBJECT_PINK_SHADES.length]);
    });
    return map;
  }, [state.subjects]);

  // Habit progress ring math
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (weekly.habitCompletionPct / 100) * ringCircumference;

  const handleGenerateAiSummary = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    setAiError(null);

    try {
      const res = await fetch('/api/coach/weekly-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: state.profile.name,
          weekLabel: weekly.range.label,
          totalWorkouts: weekly.totalWorkouts,
          totalWorkoutMin: weekly.totalWorkoutMin,
          totalStudyHours: weekly.totalStudyHours,
          studyBySubject: weekly.studyBySubject.map((s) => ({ name: s.name, hours: s.hours })),
          avgSleep: weekly.avgSleep,
          sleepTarget: state.profile.dailySleepTarget,
          avgWater: weekly.avgWater,
          waterTarget: state.profile.dailyWaterTarget,
          habitCompletionPct: weekly.habitCompletionPct,
          checkInAvgScore: weekly.checkInAvgScore,
          checkInDaysTracked: weekly.checkInDaysTracked,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<WeeklySummaryResult> & {
        error?: string;
      };

      if (!res.ok || !data.recap) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const result: WeeklySummaryResult = {
        weekKey: weekly.range.weekKey,
        headline: data.headline || 'Your Weekly Routine Recap 🌟',
        recap: data.recap,
        wins: Array.isArray(data.wins) ? data.wins : [],
        improvements: Array.isArray(data.improvements) ? data.improvements : [],
        nextWeekTips: Array.isArray(data.nextWeekTips) ? data.nextWeekTips : [],
        generatedAt: Date.now(),
      };
      onSaveWeeklySummary(result);
      fireConfetti();
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI Weekly Summary.');
    } finally {
      setLoadingAi(false);
    }
  };

  const topSubject = [...weekly.studyBySubject].sort((a, b) => b.minutes - a.minutes)[0];

  return (
    <div className="space-y-6">
      {/* Grenadine Hero Banner with Week Switcher */}
      <div className="hero-grenadine rounded-3xl p-6 text-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-white/85">Mon – Sun Weekly Review</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              Weekly Snapshot ☀️
            </h1>
            <p className="text-sm text-white/90 mt-1">{weekly.range.label}</p>
          </div>

          {/* Previous / Next Week Arrows */}
          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() => {
                setAiError(null);
                setWeekOffset((o) => o - 1);
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAiError(null);
                setWeekOffset(0);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
            >
              {weekly.range.relativeLabel}
            </button>

            <button
              type="button"
              disabled={weekOffset >= 0}
              onClick={() => {
                setAiError(null);
                setWeekOffset((o) => Math.min(0, o + 1));
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Next week"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Subtle reminder bar */}
        <div className="pt-2 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
          <span className="flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            <span>
              {state.reminders.weeklyEnabled
                ? `Weekly review reminder: ${WEEKDAY_NAMES[state.reminders.weeklyDay]}s at ${formatHour(state.reminders.weeklyHour)}`
                : 'Weekly review reminder is paused'}
            </span>
          </span>
          <button
            type="button"
            onClick={onOpenReminders}
            className="font-bold underline underline-offset-2 hover:text-white cursor-pointer"
          >
            Edit Reminder
          </button>
        </div>
      </div>

      {/* Top Summary Cards (4-column grid including Habit Progress Ring) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Workouts Card */}
        <div className="card-surface rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-2xl" aria-hidden="true">💪</span>
            <span className="text-xs font-semibold text-[var(--grenadine-light)]">
              Fitness
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
              {weekly.totalWorkouts}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
              Workouts · {weekly.totalWorkoutMin} active mins
            </p>
          </div>
        </div>

        {/* Study Hours Card */}
        <div className="card-surface rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-2xl" aria-hidden="true">📚</span>
            <span className="text-xs font-semibold text-[var(--grenadine-light)]">
              Study
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
              {weekly.totalStudyHours}
              <span className="text-base font-bold text-[var(--text-secondary)]"> hrs</span>
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              {topSubject && topSubject.minutes > 0
                ? `Top: ${topSubject.emoji} ${topSubject.name} (${topSubject.hours}h)`
                : 'No study logged yet'}
            </p>
          </div>
        </div>

        {/* Sleep & Water Card */}
        <div className="card-surface rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-2xl" aria-hidden="true">🌙💧</span>
            <span className="text-xs font-semibold text-[var(--grenadine-light)]">
              Recovery
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-4">
            <div>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--grenadine)]">
                {weekly.avgSleep || '—'}h
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {weekly.avgSleepScore !== null ? `Score ${weekly.avgSleepScore}/100` : 'Avg sleep'}
              </p>
            </div>
            <div className="border-l border-[var(--border-subtle)] pl-4">
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--grenadine-light)]">
                {weekly.avgWater || '—'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Glasses/day</p>
            </div>
          </div>
        </div>

        {/* Habit Completion % with Grenadine Progress Ring */}
        <div className="card-surface rounded-3xl p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--grenadine-light)]">Habits</p>
            <p className="text-base font-bold text-[var(--text-primary)] mt-1">
              Completion
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
              {weekly.habitsCompletedCount} / {weekly.habitsPossibleCount} checks
            </p>
          </div>

          <div className="relative w-22 h-22 shrink-0">
            <svg className="w-22 h-22 -rotate-90" viewBox="0 0 92 92">
              <defs>
                <linearGradient id="weeklyHabitRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FF8FA8" />
                  <stop offset="55%" stopColor="#E94B6A" />
                  <stop offset="100%" stopColor="#B0264A" />
                </linearGradient>
              </defs>
              <circle
                cx="46"
                cy="46"
                r={ringRadius}
                fill="none"
                stroke="#2A2A2A"
                strokeWidth="9"
              />
              <circle
                cx="46"
                cy="46"
                r={ringRadius}
                fill="none"
                stroke="url(#weeklyHabitRingGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-lg font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
                {weekly.habitCompletionPct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* AI Weekly Summary Card */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl btn-grenadine text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                AI Weekly Summary
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Get personalized wins, areas to improve, and 3 tips for next week
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingAi}
            onClick={() => void handleGenerateAiSummary()}
            className="btn-grenadine h-12 px-5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {loadingAi ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing Week...</span>
              </>
            ) : savedSummary ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Refresh AI Summary</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>AI Weekly Summary</span>
              </>
            )}
          </button>
        </div>

        {aiError && (
          <div className="p-3.5 rounded-2xl bg-[var(--bg-black)] border border-white/45 flex items-start gap-2.5 text-sm text-[var(--grenadine-light)]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--grenadine)]" />
            <p>{aiError}</p>
          </div>
        )}

        {savedSummary && (
          <div className="pt-2 space-y-4">
            <div className="p-4 rounded-2xl bg-[rgba(233,75,106,0.14)] border border-[var(--grenadine)]/45">
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                {savedSummary.headline}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                {savedSummary.recap}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Wins — Highest pink prominence with white outline accent */}
              <div className="p-4 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-white/35 space-y-2">
                <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[var(--grenadine-light)]" />
                  <span>Top Wins</span>
                </p>
                <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
                  {savedSummary.wins.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[var(--grenadine-light)] font-bold" aria-hidden="true">•</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Areas to Improve — Black surface with grenadine outline */}
              <div className="p-4 rounded-2xl bg-[var(--bg-black)] border border-[var(--grenadine)]/55 space-y-2">
                <p className="text-xs font-extrabold text-[var(--grenadine-light)] flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-[var(--grenadine)]" />
                  <span>Areas to Improve</span>
                </p>
                <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {savedSummary.improvements.map((imp, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[var(--grenadine)] font-bold" aria-hidden="true">•</span>
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 3 Tips for Next Week — Deep grenadine tint with crisp white/pink accent */}
              <div className="p-4 rounded-2xl bg-[rgba(176,38,74,0.18)] border border-[var(--grenadine-light)]/45 space-y-2">
                <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-[var(--grenadine-light)]" />
                  <span>3 Tips for Next Week</span>
                </p>
                <ol className="space-y-1.5 text-sm text-[var(--text-primary)]">
                  {savedSummary.nextWeekTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[var(--grenadine-light)] shrink-0">{i + 1}.</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Mon–Sun Bar Charts (2x2 Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Study Hours Split by Subject */}
        <section className="card-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                📚 Study Hours by Subject
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Mon – Sun stacked breakdown
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weekly.totalStudyHours} hrs
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val, name) => [`${val ?? 0}h`, String(name)]} />
                {state.subjects.map((subj, idx) => (
                  <Bar
                    key={subj.id}
                    dataKey={`subj_${subj.id}`}
                    name={`${subj.emoji} ${subj.name}`}
                    stackId="study"
                    fill={subjectShadeMap.get(subj.id) ?? '#E94B6A'}
                    radius={idx === state.subjects.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={36}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Subject totals legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs">
            {weekly.studyBySubject.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: subjectShadeMap.get(s.id) ?? '#E94B6A' }}
                />
                <span>{s.name}</span>
                <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                  {s.hours}h
                </span>
              </span>
            ))}
          </div>
        </section>

        {/* Workouts Completed Bar Chart */}
        <section className="card-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                💪 Workouts Completed
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Daily active workout minutes (Mon – Sun)
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weekly.totalWorkouts} workouts
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} min`, 'Workout']} />
                <Bar dataKey="workoutMin" fill="#E94B6A" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Sleep Hours Per Day */}
        <section className="card-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                🌙 Sleep Hours Per Day
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Target: {state.profile.dailySleepTarget} hrs/night
                {weekly.avgSleepScore !== null && ` · Sleep Buddy avg ${weekly.avgSleepScore}/100`}
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weekly.avgSleep}h avg
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 11]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} hrs`, 'Sleep']} />
                <ReferenceLine y={state.profile.dailySleepTarget} stroke="#FFFFFF" strokeOpacity={0.5} strokeDasharray="4 4" />
                <Bar dataKey="sleepHours" fill="#FF8FA8" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Water Glasses Per Day */}
        <section className="card-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                💧 Water Glasses Per Day
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Target: {state.profile.dailyWaterTarget} glasses/day
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weekly.avgWater} avg
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} glasses`, 'Water']} />
                <ReferenceLine y={state.profile.dailyWaterTarget} stroke="#FF8FA8" strokeOpacity={0.7} strokeDasharray="4 4" />
                <Bar dataKey="waterGlasses" fill="#E94B6A" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
