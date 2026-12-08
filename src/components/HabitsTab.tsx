import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Droplets, Flame, Minus, Moon, Plus, Trash2 } from 'lucide-react';
import { CustomHabit, DailyHealthLog, SleepBuddyState } from '../types';
import { getDateKey } from '../utils/routineData';
import { computeGoodSleepStreak, formatDurationHm, resolveActiveOutfit } from '../utils/sleepBuddy';
import { SleepBuddyCharacter } from './SleepBuddyCharacter';

interface HabitsTabProps {
  todayHealth: DailyHealthLog;
  waterTarget: number;
  sleepTarget: number;
  customHabits: CustomHabit[];
  sleepBuddy: SleepBuddyState;
  onUpdateWater: (glasses: number) => void;
  onOpenSleepBuddy: () => void;
  onToggleCustomHabit: (habitId: string) => void;
  onAddCustomHabit: (title: string, emoji: string) => void;
  onDeleteCustomHabit: (habitId: string) => void;
}

const HABIT_EMOJIS = ['📖', '🚶', '📵', '🧘', '🥗', '✍️', '💊', '🎸', '🧹', '🌞'];

function getHabitStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  const now = new Date();
  for (let i = 0; i < 60; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = getDateKey(d);
    if (set.has(key)) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export const HabitsTab: React.FC<HabitsTabProps> = ({
  todayHealth,
  waterTarget,
  sleepTarget,
  customHabits,
  sleepBuddy,
  onUpdateWater,
  onOpenSleepBuddy,
  onToggleCustomHabit,
  onAddCustomHabit,
  onDeleteCustomHabit,
}) => {
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitEmoji, setNewHabitEmoji] = useState('🥗');
  const today = getDateKey();

  const latestSleep = sleepBuddy.sessions[0] || null;
  const sleepStreak = useMemo(
    () => computeGoodSleepStreak(sleepBuddy.sessions),
    [sleepBuddy.sessions]
  );
  const activeOutfit = useMemo(
    () => resolveActiveOutfit(sleepBuddy.equippedOutfit, sleepStreak.unlockedOutfits),
    [sleepBuddy.equippedOutfit, sleepStreak.unlockedOutfits]
  );

  const waterPct = Math.min(100, Math.round((todayHealth.waterGlasses / Math.max(1, waterTarget)) * 100));
  const sleepPct = Math.min(100, Math.round((todayHealth.sleepHours / Math.max(1, sleepTarget)) * 100));

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHabitTitle.trim();
    if (!trimmed) return;
    onAddCustomHabit(trimmed, newHabitEmoji);
    setNewHabitTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-white/85">Daily Wellness & Habits</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Small Habits, Big Energy 💧
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Stay hydrated, track your sleep, and check off your personal daily rituals.
          </p>
        </div>
        <div className="bg-black/30 border border-white/25 rounded-2xl px-5 py-3 text-center shrink-0">
          <p className="text-2xl font-extrabold font-mono tabular-nums">
            {customHabits.filter((h) => h.completedDates.includes(today)).length}/{customHabits.length}
          </p>
          <p className="text-xs text-white/85">Habits today</p>
        </div>
      </div>

      {/* Water + Sleep Side-by-Side Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Water Tracker */}
        <section className="card-surface rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.38)] text-[var(--grenadine-light)] flex items-center justify-center">
                <Droplets className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-white">Water Intake</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Target: {waterTarget} glasses today
                </p>
              </div>
            </div>
            <span className="text-2xl font-extrabold font-mono tabular-nums text-[var(--grenadine-light)]">
              {todayHealth.waterGlasses}/{waterTarget}
            </span>
          </div>

          {/* Visual Glass Tap Row */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: Math.max(waterTarget, todayHealth.waterGlasses) }).map((_, idx) => {
              const filled = idx < todayHealth.waterGlasses;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onUpdateWater(filled && idx + 1 === todayHealth.waterGlasses ? idx : idx + 1)}
                  className={`h-12 rounded-xl flex items-center justify-center text-lg transition-all cursor-pointer border ${
                    filled
                      ? 'btn-grenadine border-white/40 scale-[1.02]'
                      : 'bg-[var(--bg-black)] border-[var(--border-subtle)] opacity-45 hover:opacity-100 hover:border-[var(--grenadine)]'
                  }`}
                  aria-label={`Set water to ${idx + 1} glasses`}
                >
                  💧
                </button>
              );
            })}
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2.5 rounded-full bg-[var(--bg-black)] border border-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full progress-grenadine transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <p className="text-xs text-[var(--text-secondary)] flex justify-between">
              <span>{waterPct >= 100 ? 'Daily hydration goal reached! 🎉' : `${waterTarget - todayHealth.waterGlasses} glasses to go`}</span>
              <span className="font-mono tabular-nums text-[var(--grenadine-light)]">{waterPct}%</span>
            </p>
          </div>

          {/* Big +/- Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onUpdateWater(Math.max(0, todayHealth.waterGlasses - 1))}
              className="h-12 w-14 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove one glass of water"
            >
              <Minus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateWater(Math.min(20, todayHealth.waterGlasses + 1))}
              className="flex-1 h-12 rounded-xl btn-grenadine font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>Add 1 Glass</span>
            </button>
          </div>
        </section>

        {/* Sleep Buddy Companion Card */}
        <section className="card-surface rounded-3xl p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.38)] text-[var(--grenadine-light)] flex items-center justify-center">
                <Moon className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-white">Sleep Buddy</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Target: {sleepTarget} hrs/night · {sleepStreak.currentGoodStreak}d streak
                </p>
              </div>
            </div>
            <span className="text-2xl font-extrabold font-mono tabular-nums text-[var(--grenadine-light)]">
              {latestSleep ? `${latestSleep.sleepScore}/100` : `${todayHealth.sleepHours}h`}
            </span>
          </div>

          <div className="inset-surface rounded-2xl p-4 flex items-center gap-4">
            <SleepBuddyCharacter
              mood={
                latestSleep
                  ? latestSleep.sleepScore >= 75
                    ? 'happy'
                    : latestSleep.sleepScore < 65
                      ? 'restless'
                      : 'sleepy'
                  : 'sleepy'
              }
              outfit={activeOutfit}
              size={84}
              className="shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold text-white">
                {latestSleep
                  ? `Last night: ${formatDurationHm(latestSleep.totalSleepMin)}`
                  : 'Ready for your evening check-in'}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {latestSleep
                  ? `${latestSleep.tossesAndTurns} tosses · ${latestSleep.noiseEvents} noise events · Synced to Weekly & Monthly.`
                  : 'Track caffeine, screens, overnight movement, loudness, and wake-up mood in Sleep Buddy.'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="h-2.5 rounded-full bg-[var(--bg-black)] border border-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full progress-grenadine transition-all duration-300"
                style={{ width: `${latestSleep ? latestSleep.sleepScore : sleepPct}%` }}
              />
            </div>

            <button
              type="button"
              onClick={onOpenSleepBuddy}
              className="w-full h-12 rounded-xl btn-grenadine font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Open Sleep Buddy</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Custom Habits Checklist & Manager */}
      <section className="card-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-white">Custom Daily Habits</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Add or remove any personal habit — they automatically sync with your Today tab
          </p>
        </div>

        {/* Habit items */}
        <div className="space-y-2.5">
          {customHabits.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
              No custom habits yet. Create your first one below!
            </p>
          ) : (
            customHabits.map((habit) => {
              const done = habit.completedDates.includes(today);
              const habitStreak = getHabitStreak(habit.completedDates);
              return (
                <div
                  key={habit.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                    done
                      ? 'bg-[rgba(233,75,106,0.14)] border-[rgba(233,75,106,0.5)]'
                      : 'bg-[var(--bg-black)] border-[var(--border-subtle)] hover:border-[rgba(233,75,106,0.4)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleCustomHabit(habit.id)}
                    className="flex-1 min-h-[44px] flex items-center gap-3.5 text-left cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                        done
                          ? 'btn-grenadine'
                          : 'bg-[var(--bg-black)] border-2 border-[var(--grenadine)]/75'
                      }`}
                    >
                      {done && <Check className="w-4 h-4 stroke-[3] text-white" />}
                    </span>
                    <span className="text-xl shrink-0" aria-hidden="true">
                      {habit.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm sm:text-base font-semibold truncate ${
                          done ? 'line-through text-[var(--text-secondary)] opacity-60' : 'text-white'
                        }`}
                      >
                        {habit.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[var(--grenadine)] fill-[var(--grenadine)]" />
                        <span className="tabular-nums">{habitStreak} day streak</span>
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteCustomHabit(habit.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--grenadine-light)] hover:bg-[rgba(233,75,106,0.14)] transition-colors cursor-pointer"
                    aria-label={`Delete habit ${habit.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Add Custom Habit Form */}
        <form
          onSubmit={handleAddHabit}
          className="pt-4 border-t border-[var(--border-subtle)] space-y-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {HABIT_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setNewHabitEmoji(em)}
                className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center cursor-pointer transition-all ${
                  newHabitEmoji === em
                    ? 'bg-[rgba(233,75,106,0.22)] ring-2 ring-[var(--grenadine)]'
                    : 'bg-[var(--bg-black)] border border-[var(--border-subtle)]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder="New habit (e.g. Meditate 10 mins, Journal, Vitamins)"
              maxLength={60}
              className="flex-1 h-12 px-4 rounded-xl input-grenadine text-sm"
            />
            <button
              type="submit"
              className="h-12 px-5 rounded-xl btn-grenadine font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Habit</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
