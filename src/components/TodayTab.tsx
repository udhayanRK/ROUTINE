import React, { useMemo, useState } from 'react';
import {
  Check,
  Flame,
  Plus,
  Trash2,
  Award,
  Droplets,
  Moon,
  Dumbbell,
  BookOpen,
} from 'lucide-react';
import { RoutineState, TabId } from '../types';
import {
  calculateStreakDays,
  evaluateBadges,
  formatShortDay,
  getDateKey,
  getPastDateKeys,
  getTodayChecklist,
  TodayChecklistItem,
} from '../utils/routineData';

interface TodayTabProps {
  state: RoutineState;
  onToggleChecklistItem: (item: TodayChecklistItem, dateKey: string) => void;
  onAddDailyTask: (title: string, category: 'habit' | 'workout' | 'study', dateKey: string) => void;
  onDeleteDailyTask: (taskId: string) => void;
  onQuickAddWater: (dateKey: string) => void;
  onNavigateTab: (tab: TabId) => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  state,
  onToggleChecklistItem,
  onAddDailyTask,
  onDeleteDailyTask,
  onQuickAddWater,
  onNavigateTab,
}) => {
  const todayKey = getDateKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [filter, setFilter] = useState<'all' | 'habit' | 'workout' | 'study'>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<'habit' | 'workout' | 'study'>('study');

  const past7 = useMemo(() => getPastDateKeys(7), []);
  const checklist = useMemo(() => getTodayChecklist(state, selectedDate), [state, selectedDate]);
  const streak = useMemo(() => calculateStreakDays(state), [state]);
  const badges = useMemo(() => evaluateBadges(state), [state]);
  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;

  const completedCount = checklist.filter((item) => item.completed).length;
  const totalCount = checklist.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredItems = useMemo(
    () => (filter === 'all' ? checklist : checklist.filter((i) => i.category === filter)),
    [checklist, filter]
  );

  const healthOnDate = state.healthLogs[selectedDate] || {
    date: selectedDate,
    waterGlasses: 0,
    sleepHours: 0,
  };
  const studyMinOnDate = state.studySessions
    .filter((s) => s.date === selectedDate)
    .reduce((sum, s) => sum + s.minutes, 0);
  const workoutsCountOnDate = state.workouts.filter((w) => w.date === selectedDate).length;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // SVG Ring geometry
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddDailyTask(trimmed, newTaskCategory, selectedDate);
    setNewTaskTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Date Scroller */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--grenadine-light)]">
            {selectedDate === todayKey ? 'Today’s Focus' : `Viewing ${selectedDate}`}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white text-balance">
            {greeting}, {state.profile.name} {state.profile.avatar}
          </h1>
        </div>

        {/* 7-day horizontal scroller */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {past7.map((dateKey) => {
            const { weekday, dayNum } = formatShortDay(dateKey);
            const active = dateKey === selectedDate;
            const isToday = dateKey === todayKey;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => setSelectedDate(dateKey)}
                className={`min-w-[48px] min-h-[56px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center transition-all shrink-0 cursor-pointer ${
                  active
                    ? 'btn-grenadine border border-white/30'
                    : 'bg-[var(--surface-black)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine)] hover:text-white'
                }`}
              >
                <span className={`text-[11px] font-medium ${active ? 'text-white/90' : 'text-[var(--text-secondary)]'}`}>
                  {weekday}
                </span>
                <span className="text-sm font-bold tabular-nums mt-0.5 text-white">{dayNum}</span>
                {isToday && !active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--grenadine)] mt-0.5" aria-label="Today" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Responsive Grid: Hero Progress + Quick Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Focal Anchor: Progress Ring & Streak Card */}
        <div className="lg:col-span-7 hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-label={`${pct}% completed`}>
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="rgba(10,10,10,0.35)"
                  strokeWidth="10"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold font-mono tabular-nums">{pct}%</span>
                <span className="text-[11px] font-medium text-white/90">done</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">
                {pct === 100
                  ? 'All goals crushed! 🎉'
                  : pct >= 60
                    ? 'Awesome momentum! 🚀'
                    : 'Let’s build today’s win ✨'}
              </h2>
              <p className="text-sm text-white/90 tabular-nums">
                {completedCount} of {totalCount} routine items completed
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-2.5 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 bg-black/30 border border-white/25 px-3 py-1 rounded-xl">
                  <Flame className="w-4 h-4 text-[var(--grenadine-light)] fill-[var(--grenadine-light)]" />
                  <span className="tabular-nums">{streak} day streak</span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('goals')}
                  className="inline-flex items-center gap-1.5 bg-black/30 hover:bg-black/45 border border-white/25 px-3 py-1 rounded-xl transition-colors cursor-pointer"
                >
                  <Award className="w-4 h-4 text-[var(--grenadine-light)]" />
                  <span className="tabular-nums">{unlockedBadgesCount}/{badges.length} badges</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2x2 Quick Stat Tiles */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onQuickAddWater(selectedDate)}
            className="text-left p-4 rounded-2xl card-surface active:scale-[0.98] cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="w-9 h-9 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.35)] text-[var(--grenadine-light)] flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[var(--grenadine-light)]">+1 glass</span>
            </div>
            <div className="mt-3">
              <p className="text-xl font-extrabold font-mono tabular-nums text-white">
                {healthOnDate.waterGlasses}
                <span className="text-sm font-normal text-[var(--text-secondary)]">/{state.profile.dailyWaterTarget}</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Water glasses</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('sleep')}
            className="text-left p-4 rounded-2xl card-surface active:scale-[0.98] cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="w-9 h-9 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.35)] text-[var(--grenadine-light)] flex items-center justify-center">
                <Moon className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[var(--grenadine-light)]">Sleep Buddy</span>
            </div>
            <div className="mt-3">
              <p className="text-xl font-extrabold font-mono tabular-nums text-white">
                {healthOnDate.sleepHours || '—'}
                <span className="text-sm font-normal text-[var(--text-secondary)]"> hrs</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {(() => {
                  const sb = state.sleepBuddy?.sessions?.find((s) => s.date === selectedDate);
                  return sb ? `Score ${sb.sleepScore}/100` : 'Sleep logged';
                })()}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('fitness')}
            className="text-left p-4 rounded-2xl card-surface active:scale-[0.98] cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="w-9 h-9 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.35)] text-[var(--grenadine-light)] flex items-center justify-center">
                <Dumbbell className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[var(--text-secondary)]">Fitness</span>
            </div>
            <div className="mt-3">
              <p className="text-xl font-extrabold font-mono tabular-nums text-white">
                {workoutsCountOnDate}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Workouts done</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('study')}
            className="text-left p-4 rounded-2xl card-surface active:scale-[0.98] cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="w-9 h-9 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.35)] text-[var(--grenadine-light)] flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[var(--text-secondary)]">Study</span>
            </div>
            <div className="mt-3">
              <p className="text-xl font-extrabold font-mono tabular-nums text-white">
                {studyMinOnDate}
                <span className="text-sm font-normal text-[var(--text-secondary)]"> min</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">Focus time</p>
            </div>
          </button>
        </div>
      </div>

      {/* Combined Daily Checklist */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Daily Routine Checklist</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Combines your habits, fitness, and study goals in one tap
            </p>
          </div>

          {/* Interactive Filter Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-black)] border border-[var(--border-subtle)] rounded-xl self-start sm:self-auto">
            {(['all', 'habit', 'workout', 'study'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filter === cat
                    ? 'btn-grenadine'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All' : cat === 'habit' ? 'Habits' : cat === 'workout' ? 'Fitness' : 'Study'}
              </button>
            ))}
          </div>
        </div>

        {/* Checklist rows */}
        <div className="divide-y divide-[var(--border-subtle)]">
          {filteredItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
              No items in this category yet. Add one below!
            </p>
          ) : (
            filteredItems.map((item) => {
              const isCustomTask = item.source === 'daily_task' && item.refId;
              return (
                <div
                  key={item.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onToggleChecklistItem(item, selectedDate)}
                    className="flex-1 min-h-[48px] flex items-center gap-3.5 text-left group cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                        item.completed
                          ? 'btn-grenadine'
                          : 'bg-[var(--bg-black)] border-2 border-[var(--grenadine)]/70 group-hover:border-[var(--grenadine-light)]'
                      }`}
                    >
                      {item.completed && <Check className="w-4 h-4 stroke-[3] text-white" />}
                    </span>

                    <span className="text-xl shrink-0" aria-hidden="true">
                      {item.emoji}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm sm:text-base font-semibold truncate transition-colors ${
                          item.completed
                            ? 'line-through text-[var(--text-secondary)] opacity-60'
                            : 'text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                        <span>{item.subtitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{item.category}</span>
                      </p>
                    </div>
                  </button>

                  {isCustomTask && item.refId && (
                    <button
                      type="button"
                      onClick={() => onDeleteDailyTask(item.refId!)}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--grenadine-light)] hover:bg-[rgba(233,75,106,0.14)] transition-colors cursor-pointer"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add Task Inline Form */}
        <form
          onSubmit={handleAddTask}
          className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Add a study, workout, or daily task..."
            maxLength={80}
            className="flex-1 h-12 px-4 rounded-xl input-grenadine text-sm"
          />
          <div className="flex gap-2">
            <select
              value={newTaskCategory}
              onChange={(e) => setNewTaskCategory(e.target.value as 'habit' | 'workout' | 'study')}
              aria-label="Task category"
              className="h-12 px-3 rounded-xl input-grenadine text-sm font-medium cursor-pointer"
            >
              <option value="study">📚 Study</option>
              <option value="workout">💪 Workout</option>
              <option value="habit">✨ Habit</option>
            </select>
            <button
              type="submit"
              className="h-12 px-5 rounded-xl btn-grenadine font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
