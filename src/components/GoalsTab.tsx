import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import { GoalMetric, RoutineState, WeeklyGoal } from '../types';
import { evaluateBadges, getGoalProgress, getWeeklySeries } from '../utils/routineData';

interface GoalsTabProps {
  state: RoutineState;
  onAddGoal: (goal: Omit<WeeklyGoal, 'id'>) => void;
  onDeleteGoal: (id: string) => void;
}

const METRIC_META: Record<GoalMetric, { label: string; unit: string; emoji: string; defaultTarget: number }> = {
  study_hours: { label: 'Weekly Study Hours', unit: 'hrs', emoji: '📚', defaultTarget: 10 },
  workouts_count: { label: 'Weekly Workouts', unit: 'workouts', emoji: '💪', defaultTarget: 4 },
  sleep_avg: { label: 'Average Sleep / Night', unit: 'hrs', emoji: '🌙', defaultTarget: 8 },
  water_avg: { label: 'Average Water / Day', unit: 'glasses', emoji: '💧', defaultTarget: 8 },
  habits_count: { label: 'Weekly Habits Checked', unit: 'checks', emoji: '✨', defaultTarget: 15 },
};

export const GoalsTab: React.FC<GoalsTabProps> = ({ state, onAddGoal, onDeleteGoal }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [metric, setMetric] = useState<GoalMetric>('study_hours');
  const [target, setTarget] = useState(10);
  const [customTitle, setCustomTitle] = useState('');

  const series = useMemo(() => getWeeklySeries(state), [state]);
  const badges = useMemo(() => evaluateBadges(state), [state]);

  const weeklyStudyHrs = useMemo(
    () => (series.reduce((s, d) => s + d.studyMin, 0) / 60).toFixed(1),
    [series]
  );
  const weeklyWorkouts = useMemo(
    () => series.reduce((s, d) => s + d.workoutCount, 0),
    [series]
  );

  const gridColor = '#2A2A2A';
  const axisColor = '#FFFFFF';
  const tooltipStyle = {
    backgroundColor: '#0A0A0A',
    borderColor: '#E94B6A',
    borderRadius: '12px',
    color: '#FFFFFF',
    fontSize: '12px',
  };

  const handleMetricChange = (next: GoalMetric) => {
    setMetric(next);
    setTarget(METRIC_META[next].defaultTarget);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = METRIC_META[metric];
    const title = customTitle.trim() || `${meta.label}: ${target} ${meta.unit}`;
    onAddGoal({
      title,
      emoji: meta.emoji,
      metric,
      target: Math.max(1, target),
      unit: meta.unit,
    });
    setCustomTitle('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Grenadine Hero Header */}
      <div className="hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-white/85">Weekly Insights & Milestones</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Goals & Progress 🎯
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Track your 7-day trends across fitness, study, sleep, and hydration.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-black/30 border border-white/25 rounded-2xl px-4 py-3 text-center min-w-[88px]">
            <p className="text-2xl font-extrabold font-mono tabular-nums">{weeklyStudyHrs}h</p>
            <p className="text-xs text-white/85">7d Study</p>
          </div>
          <div className="bg-black/30 border border-white/25 rounded-2xl px-4 py-3 text-center min-w-[88px]">
            <p className="text-2xl font-extrabold font-mono tabular-nums">{weeklyWorkouts}</p>
            <p className="text-xs text-white/85">Workouts</p>
          </div>
        </div>
      </div>

      {/* Weekly Goals Section */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Target className="w-5 h-5 text-[var(--grenadine)]" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Weekly Goals</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="h-10 px-3.5 rounded-xl bg-[rgba(233,75,106,0.18)] hover:bg-[rgba(233,75,106,0.28)] border border-[var(--grenadine)]/60 text-[var(--grenadine-light)] font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Goal</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateGoal}
            className="inset-surface p-4 rounded-2xl space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="goal-metric" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Track metric
                </label>
                <select
                  id="goal-metric"
                  value={metric}
                  onChange={(e) => handleMetricChange(e.target.value as GoalMetric)}
                  className="input-grenadine mt-1 w-full h-11 px-3 rounded-xl text-sm cursor-pointer"
                >
                  {(Object.keys(METRIC_META) as GoalMetric[]).map((k) => (
                    <option key={k} value={k}>
                      {METRIC_META[k].emoji} {METRIC_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="goal-target" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Target ({METRIC_META[metric].unit})
                </label>
                <input
                  id="goal-target"
                  type="number"
                  min={1}
                  max={200}
                  step={metric === 'sleep_avg' ? 0.5 : 1}
                  value={target}
                  onChange={(e) => setTarget(Number(e.target.value) || 1)}
                  className="input-grenadine mt-1 w-full h-11 px-3 rounded-xl font-mono font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="goal-title" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Custom label (optional)
                </label>
                <input
                  id="goal-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`e.g. ${METRIC_META[metric].label}`}
                  maxLength={48}
                  className="input-grenadine mt-1 w-full h-11 px-3 rounded-xl text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="h-10 px-4 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-grenadine h-10 px-5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Save Goal
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.goals.map((goal) => {
            const { current, pct } = getGoalProgress(state, goal);
            const reached = pct >= 100;
            return (
              <div
                key={goal.id}
                className={`inset-surface p-4 rounded-2xl space-y-3 transition-colors ${
                  reached ? 'border-white/45 bg-[rgba(233,75,106,0.14)]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl shrink-0" aria-hidden="true">
                      {goal.emoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {goal.title}
                      </h3>
                      <p className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                        {current} / {goal.target} {goal.unit}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {reached ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--grenadine)] text-white border border-white/85 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Done
                      </span>
                    ) : (
                      <span className="text-sm font-extrabold font-mono tabular-nums text-[var(--grenadine-light)]">
                        {pct}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--grenadine-light)] cursor-pointer"
                      aria-label={`Delete goal ${goal.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="h-2.5 rounded-full bg-[#2A2A2A] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 progress-grenadine"
                    style={{ width: `${Math.max(3, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weekly Charts (2x2 Grid with Recharts) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Study Time Chart */}
        <div className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">📚 Study Time</h3>
              <p className="text-xs text-[var(--text-secondary)]">Minutes focused per day (last 7 days)</p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weeklyStudyHrs} hrs total
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} min`, 'Study']} />
                <Bar dataKey="studyMin" fill="#E94B6A" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workouts Chart */}
        <div className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">💪 Workouts</h3>
              <p className="text-xs text-[var(--text-secondary)]">Active workout minutes per day</p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
              {weeklyWorkouts} sessions
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} min`, 'Workout']} />
                <Bar dataKey="workoutMin" fill="#FF8FA8" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sleep Chart */}
        <div className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">🌙 Sleep Hours</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Nightly hours vs {state.profile.dailySleepTarget}h target
              </p>
            </div>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="sleepGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E94B6A" stopOpacity={0.48} />
                    <stop offset="95%" stopColor="#E94B6A" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 11]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} hrs`, 'Sleep']} />
                <ReferenceLine y={state.profile.dailySleepTarget} stroke="#FFFFFF" strokeOpacity={0.5} strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="sleepHours"
                  stroke="#E94B6A"
                  strokeWidth={2.5}
                  fill="url(#sleepGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Water Chart */}
        <div className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">💧 Water Intake</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Glasses per day vs {state.profile.dailyWaterTarget} glass target
              </p>
            </div>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} glasses`, 'Water']} />
                <ReferenceLine y={state.profile.dailyWaterTarget} stroke="#FF8FA8" strokeOpacity={0.7} strokeDasharray="4 4" />
                <Bar dataKey="waterGlasses" fill="#FF8FA8" radius={[8, 8, 2, 2]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Achievement Badges */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[var(--grenadine)]" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Achievement Badges</h2>
          </div>
          <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
            {badges.filter((b) => b.unlocked).length} / {badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`p-4 rounded-2xl border text-center space-y-1.5 transition-all ${
                badge.unlocked
                  ? 'bg-[rgba(233,75,106,0.16)] border-[var(--grenadine)] shadow-[0_0_20px_rgba(233,75,106,0.16)]'
                  : 'bg-[var(--bg-black)] border-[var(--border-subtle)] opacity-55 grayscale'
              }`}
            >
              <span className="text-3xl block" aria-hidden="true">
                {badge.emoji}
              </span>
              <p className="text-sm font-bold text-[var(--text-primary)]">{badge.title}</p>
              <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                {badge.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
