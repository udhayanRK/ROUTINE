import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Award,
  Bell,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Minus,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { MonthlyReportResult, RoutineState } from '../types';
import { computeMonthlyAnalytics, MetricDelta } from '../utils/analytics';
import { evaluateBadges } from '../utils/routineData';
import { fireConfetti } from '../utils/celebration';

interface MonthlyTabProps {
  state: RoutineState;
  onSaveMonthlyReport: (report: MonthlyReportResult) => void;
  onOpenReminders: () => void;
}

function DeltaIndicator({ delta, prevLabel }: { delta: MetricDelta; prevLabel: string }) {
  if (delta.direction === 'up') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[rgba(233,75,106,0.2)] border border-[var(--grenadine-light)]/70 text-[11px] font-bold text-[var(--grenadine-light)] tabular-nums">
        <TrendingUp className="w-3 h-3" />
        <span>+{delta.pctChange}% vs {prevLabel}</span>
      </span>
    );
  }
  if (delta.direction === 'down') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-black)] border border-white/35 text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
        <TrendingDown className="w-3 h-3 text-[var(--grenadine)]" />
        <span>{delta.pctChange}% vs {prevLabel}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-black)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
      <Minus className="w-3 h-3" />
      <span>0% vs {prevLabel}</span>
    </span>
  );
}

// Pink & black tiered grade badges with white outlines (no green, yellow, or red)
function gradeBadgeClass(letter: string): string {
  if (letter.startsWith('A')) {
    return 'bg-gradient-to-br from-[#E94B6A] to-[#B0264A] text-white border-2 border-white shadow-md shadow-[#E94B6A]/30';
  }
  if (letter.startsWith('B')) {
    return 'bg-[rgba(233,75,106,0.28)] text-white border-2 border-[#FF8FA8]';
  }
  if (letter.startsWith('C')) {
    return 'bg-[rgba(176,38,74,0.25)] text-[#FF8FA8] border border-white/60';
  }
  return 'bg-[#0A0A0A] text-[#B5B5B5] border border-white/40';
}

export const MonthlyTab: React.FC<MonthlyTabProps> = ({
  state,
  onSaveMonthlyReport,
  onOpenReminders,
}) => {
  const [monthOffset, setMonthOffset] = useState(0);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const monthly = useMemo(() => computeMonthlyAnalytics(state, monthOffset), [state, monthOffset]);
  const unlockedBadges = useMemo(
    () => evaluateBadges(state).filter((b) => b.unlocked),
    [state]
  );
  const savedReport = state.monthlyReports[monthly.range.monthKey];

  const gridColor = '#2A2A2A';
  const axisColor = '#FFFFFF';
  const tooltipStyle = {
    backgroundColor: '#0A0A0A',
    borderColor: '#E94B6A',
    borderRadius: '12px',
    color: '#FFFFFF',
    fontSize: '12px',
  };

  const handleGenerateReportMessage = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    setAiError(null);

    try {
      const res = await fetch('/api/coach/monthly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: state.profile.name,
          monthLabel: monthly.range.label,
          overallGrade: monthly.reportCard.overall.letter,
          overallScore: monthly.reportCard.overall.score,
          grades: {
            fitness: monthly.reportCard.fitness.letter,
            study: monthly.reportCard.study.letter,
            sleep: monthly.reportCard.sleep.letter,
            habits: monthly.reportCard.habits.letter,
          },
          totalWorkouts: monthly.totalWorkouts,
          totalStudyHours: monthly.totalStudyHours,
          avgSleep: monthly.avgSleep,
          avgWater: monthly.avgWater,
          habitCompletionPct: monthly.habitCompletionPct,
          checkInAvgScore: monthly.checkInAvgScore,
          patternInsight: monthly.patternInsight,
          badges: unlockedBadges.map((b) => `${b.emoji} ${b.title}`),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        aiMessage?: string;
        error?: string;
      };

      if (!res.ok || !data.aiMessage) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      onSaveMonthlyReport({
        monthKey: monthly.range.monthKey,
        aiMessage: data.aiMessage,
        generatedAt: Date.now(),
      });
      fireConfetti();
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI Report Card message.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Grenadine Hero Banner with Month Switcher */}
      <div className="hero-grenadine rounded-3xl p-6 text-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-white/85">Monthly Trends & Report Card</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              {monthly.range.label} 📈
            </h1>
            <p className="text-sm text-white/90 mt-1">
              Comparing {monthly.range.shortLabel} against {monthly.prevRange.shortLabel} across all habits & goals
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() => {
                setAiError(null);
                setMonthOffset((o) => o - 1);
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAiError(null);
                setMonthOffset(0);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
            >
              {monthOffset === 0 ? 'This Month' : monthly.range.shortLabel}
            </button>

            <button
              type="button"
              disabled={monthOffset >= 0}
              onClick={() => {
                setAiError(null);
                setMonthOffset((o) => Math.min(0, o + 1));
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-black/30 hover:bg-black/45 border border-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
          <span className="flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            <span>
              {state.reminders.monthlyEnabled
                ? 'Month-end review reminder active for the last day of each month'
                : 'Month-end review reminder is paused'}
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

      {/* Month-over-Month Comparison Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="card-surface rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">💪 Workouts</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
            {monthly.totalWorkouts}
          </p>
          <DeltaIndicator delta={monthly.comparison.workouts} prevLabel={monthly.prevRange.shortLabel} />
        </div>

        <div className="card-surface rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">📚 Study Hours</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
            {monthly.totalStudyHours}h
          </p>
          <DeltaIndicator delta={monthly.comparison.studyHours} prevLabel={monthly.prevRange.shortLabel} />
        </div>

        <div className="card-surface rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">🌙 Avg Sleep</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
            {monthly.avgSleep || '—'}h
            {monthly.avgSleepScore !== null && (
              <span className="ml-1.5 text-xs font-bold text-[var(--grenadine-light)]">
                ({monthly.avgSleepScore})
              </span>
            )}
          </p>
          <DeltaIndicator delta={monthly.comparison.avgSleep} prevLabel={monthly.prevRange.shortLabel} />
        </div>

        <div className="card-surface rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">💧 Avg Water</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
            {monthly.avgWater || '—'}
          </p>
          <DeltaIndicator delta={monthly.comparison.avgWater} prevLabel={monthly.prevRange.shortLabel} />
        </div>

        <div className="col-span-2 lg:col-span-1 card-surface rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">✨ Habits</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
            {monthly.habitCompletionPct}%
          </p>
          <DeltaIndicator delta={monthly.comparison.habitPct} prevLabel={monthly.prevRange.shortLabel} />
        </div>
      </div>

      {/* Best & Worst Days Card */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Best & Worst Days
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Your peak performance day and quietest day in {monthly.range.label}
            </p>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[var(--grenadine-light)] bg-[rgba(233,75,106,0.16)] border border-[var(--grenadine)]/45 px-3.5 py-2 rounded-xl">
            💡 {monthly.patternInsight}
          </p>
        </div>

        {monthly.bestDay && monthly.worstDay ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Most Productive Day */}
            <div className="p-5 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-white/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-white">
                  🌟 Most Productive Day
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[var(--grenadine)] text-white border border-white/80 text-xs font-extrabold font-mono tabular-nums">
                  {monthly.bestDay.score}/100
                </span>
              </div>
              <p className="text-lg font-extrabold text-[var(--text-primary)]">
                {monthly.bestDay.weekdayName}, {monthly.bestDay.label}
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                💪 {monthly.bestDay.workouts} workout · 📚 {monthly.bestDay.studyMin}m study · ✨ {monthly.bestDay.habitPct}% habits · 🌙 {monthly.bestDay.sleepHours}h sleep
              </p>
            </div>

            {/* Least Productive Day */}
            <div className="p-5 rounded-2xl bg-[var(--bg-black)] border border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[var(--grenadine-light)]">
                  🌤️ Slowest Day
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[var(--surface-black)] text-[var(--text-secondary)] border border-white/35 text-xs font-extrabold font-mono tabular-nums">
                  {monthly.worstDay.score}/100
                </span>
              </div>
              <p className="text-lg font-extrabold text-[var(--text-primary)]">
                {monthly.worstDay.weekdayName}, {monthly.worstDay.label}
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                💪 {monthly.worstDay.workouts} workout · 📚 {monthly.worstDay.studyMin}m study · ✨ {monthly.worstDay.habitPct}% habits · 🌙 {monthly.worstDay.sleepHours}h sleep
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-secondary)] py-4 text-center">
            No activity logged for {monthly.range.label} yet.
          </p>
        )}
      </section>

      {/* Monthly Trend Charts (Line & Area Charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Study Hours Trend (AreaChart) */}
        <section className="card-surface rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              📚 Study Hours Trend
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily study hours across {monthly.range.label}
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="monthStudyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E94B6A" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#E94B6A" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="dayNum" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `${monthly.range.shortLabel} ${d}`} formatter={(val) => [`${val ?? 0} hrs`, 'Study']} />
                <Area type="monotone" dataKey="studyHours" stroke="#E94B6A" strokeWidth={2.5} fill="url(#monthStudyGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Workouts Trend (LineChart) */}
        <section className="card-surface rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              💪 Workout Minutes Trend
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Active workout minutes per day
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="dayNum" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `${monthly.range.shortLabel} ${d}`} formatter={(val) => [`${val ?? 0} min`, 'Workout']} />
                <Line type="monotone" dataKey="workoutMin" stroke="#FF8FA8" strokeWidth={2.5} dot={{ r: 2.5, fill: '#E94B6A' }} activeDot={{ r: 5, fill: '#FFFFFF', stroke: '#E94B6A' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Sleep & Water Trends (Dual LineChart) */}
        <section className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                🌙 Sleep & 💧 Water Trends
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Nightly hours (grenadine) & daily glasses (light pink)
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="dayNum" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `${monthly.range.shortLabel} ${d}`} />
                <ReferenceLine y={state.profile.dailySleepTarget} stroke="#FFFFFF" strokeOpacity={0.45} strokeDasharray="3 3" />
                <Line type="monotone" dataKey="sleepHours" name="Sleep (hrs)" stroke="#E94B6A" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="waterGlasses" name="Water (glasses)" stroke="#FF8FA8" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Habit Completion % Trend (AreaChart) */}
        <section className="card-surface rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              ✨ Habit Completion %
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Daily habit completion rate across the month
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly.days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="monthHabitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF8FA8" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#E94B6A" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="dayNum" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={4} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => `${monthly.range.shortLabel} ${d}`} formatter={(val) => [`${val ?? 0}%`, 'Habits']} />
                <Area type="monotone" dataKey="habitPct" stroke="#FF8FA8" strokeWidth={2.5} fill="url(#monthHabitGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Month-End Report Card */}
      <section className="card-surface rounded-3xl border-2 border-[var(--grenadine)]/60 p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl btn-grenadine text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" />
            </span>
            <div>
              <p className="text-xs font-bold text-[var(--grenadine-light)]">
                {monthly.range.isLastDayOfMonth
                  ? 'Month-End Report Card Ready! 🎉'
                  : monthly.range.isCurrentMonth
                    ? 'Live Month-End Report Card Preview'
                    : `${monthly.range.label} Final Report Card`}
              </p>
              <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                {monthly.range.label} Report Card
              </h2>
            </div>
          </div>

          {/* Overall Score & Letter Grade */}
          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="text-right">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Overall Score</p>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
                {monthly.reportCard.overall.score}/100
              </p>
            </div>
            <div
              className={`w-16 h-16 rounded-2xl ${gradeBadgeClass(monthly.reportCard.overall.letter)} flex flex-col items-center justify-center`}
            >
              <span className="text-2xl font-extrabold leading-none">
                {monthly.reportCard.overall.letter}
              </span>
              <span className="text-[10px] font-semibold opacity-90 mt-0.5">Overall</span>
            </div>
          </div>
        </div>

        {/* 4 Subject Category Grade Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {(
            [
              { key: 'fitness', title: 'Fitness', emoji: '💪', grade: monthly.reportCard.fitness, detail: `${monthly.totalWorkouts} workouts` },
              { key: 'study', title: 'Study', emoji: '📚', grade: monthly.reportCard.study, detail: `${monthly.totalStudyHours} hrs` },
              {
                key: 'sleep',
                title: 'Sleep',
                emoji: '🌙',
                grade: monthly.reportCard.sleep,
                detail:
                  monthly.avgSleepScore !== null
                    ? `${monthly.avgSleep || 0}h · Score ${monthly.avgSleepScore}`
                    : `${monthly.avgSleep || 0}h avg`,
              },
              { key: 'habits', title: 'Habits', emoji: '✨', grade: monthly.reportCard.habits, detail: `${monthly.habitCompletionPct}% done` },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="inset-surface p-4 rounded-2xl flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  <span aria-hidden="true">{item.emoji}</span> {item.title}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                  {item.detail}
                </p>
                <p className="text-[11px] font-semibold text-[var(--grenadine-light)] mt-1">
                  {item.grade.label}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl ${gradeBadgeClass(item.grade.letter)} flex items-center justify-center text-xl font-extrabold shrink-0`}
              >
                {item.grade.letter}
              </div>
            </div>
          ))}
        </div>

        {/* Badges Earned Strip */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[var(--grenadine)]" />
            <span>Badges Earned ({unlockedBadges.length})</span>
          </p>
          {unlockedBadges.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {unlockedBadges.map((b) => (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[var(--grenadine)]/60 text-xs font-bold text-[var(--text-primary)]"
                >
                  <span aria-hidden="true">{b.emoji}</span>
                  <span>{b.title}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Complete daily tasks, workouts, and habits to unlock badges!
            </p>
          )}
        </div>

        {/* AI-Written Report Card Message */}
        <div className="p-5 rounded-2xl bg-[var(--bg-black)] border border-[var(--grenadine)]/50 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--grenadine-light)]" />
              <span>AI Coach’s Report Card Note</span>
            </p>
            <button
              type="button"
              disabled={loadingAi}
              onClick={() => void handleGenerateReportMessage()}
              className="btn-grenadine h-10 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {loadingAi ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Writing Note...</span>
                </>
              ) : savedReport ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate Note</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate AI Note</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <div className="p-3 rounded-xl bg-[var(--surface-black)] border border-white/45 flex items-start gap-2 text-xs text-[var(--grenadine-light)]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--grenadine)]" />
              <span>{aiError}</span>
            </div>
          )}

          {savedReport ? (
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {savedReport.aiMessage}
            </p>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              Tap <strong className="text-[var(--text-primary)]">Generate AI Note</strong> to get a personalized coach note celebrating your {monthly.range.label} report card!
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
