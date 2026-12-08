import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Dumbbell,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { BuiltInRoutine, WorkoutLog } from '../types';
import { BUILT_IN_ROUTINES, getDateKey } from '../utils/routineData';
import { fireConfetti, playChime } from '../utils/celebration';

interface FitnessTabProps {
  workouts: WorkoutLog[];
  onLogWorkout: (workout: Omit<WorkoutLog, 'id' | 'timestamp'>) => void;
  onDeleteWorkout: (id: string) => void;
}

const WORKOUT_EMOJIS = ['💪', '🦵', '🏃', '🧘', '⚡', '🏋️', '🚴', '🥊'];

export const FitnessTab: React.FC<FitnessTabProps> = ({
  workouts,
  onLogWorkout,
  onDeleteWorkout,
}) => {
  const [activeRoutine, setActiveRoutine] = useState<BuiltInRoutine | null>(null);
  const [currentSet, setCurrentSet] = useState(1);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(Date.now());

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('💪');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(12);
  const [durationMin, setDurationMin] = useState(15);

  const today = getDateKey();
  const todayWorkouts = workouts.filter((w) => w.date === today);
  const todayMinutes = todayWorkouts.reduce((sum, w) => sum + w.durationMin, 0);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playChime('complete');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (activeRoutine && phase === 'rest' && timerSec === 0 && !timerRunning) {
      setPhase('work');
      if (activeRoutine.isTimedHold && activeRoutine.holdSeconds) {
        setTimerSec(activeRoutine.holdSeconds);
      }
    }
  }, [activeRoutine, phase, timerSec, timerRunning]);

  const startRoutine = (routine: BuiltInRoutine) => {
    setActiveRoutine(routine);
    setCurrentSet(1);
    setPhase('work');
    setStartedAt(Date.now());
    if (routine.isTimedHold && routine.holdSeconds) {
      setTimerSec(routine.holdSeconds);
      setTimerRunning(true);
    } else {
      setTimerSec(0);
      setTimerRunning(false);
    }
  };

  const completeSet = () => {
    if (!activeRoutine) return;
    setTimerRunning(false);

    if (currentSet >= activeRoutine.sets) {
      const elapsedMin = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
      const loggedMin = Math.max(elapsedMin, activeRoutine.estimatedMin);
      onLogWorkout({
        name: activeRoutine.name,
        emoji: activeRoutine.emoji,
        sets: activeRoutine.sets,
        reps: activeRoutine.isTimedHold ? (activeRoutine.holdSeconds ?? 45) : activeRoutine.reps,
        durationMin: loggedMin,
        date: today,
      });
      setPhase('done');
      playChime('complete');
      fireConfetti();
    } else {
      setCurrentSet((s) => s + 1);
      setPhase('rest');
      setTimerSec(activeRoutine.restSeconds);
      setTimerRunning(true);
    }
  };

  const skipRest = () => {
    if (!activeRoutine) return;
    setTimerRunning(false);
    setPhase('work');
    if (activeRoutine.isTimedHold && activeRoutine.holdSeconds) {
      setTimerSec(activeRoutine.holdSeconds);
    } else {
      setTimerSec(0);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onLogWorkout({
      name: trimmed,
      emoji,
      sets,
      reps,
      durationMin,
      date: today,
    });
    setName('');
    fireConfetti();
  };

  const formatSec = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-white/85">Home Fitness Studio</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Move Your Body 💪
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Tap any built-in routine for a guided workout with an automatic rest timer.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-black/30 border border-white/25 rounded-2xl px-4 py-3 text-center min-w-[92px]">
            <p className="text-2xl font-extrabold font-mono tabular-nums">{todayWorkouts.length}</p>
            <p className="text-xs text-white/85">Today</p>
          </div>
          <div className="bg-black/30 border border-white/25 rounded-2xl px-4 py-3 text-center min-w-[92px]">
            <p className="text-2xl font-extrabold font-mono tabular-nums">{todayMinutes}m</p>
            <p className="text-xs text-white/85">Active</p>
          </div>
        </div>
      </div>

      {/* Active Routine Player & Rest Timer */}
      {activeRoutine && (
        <section className="card-surface rounded-3xl border-[var(--grenadine)] p-6 shadow-[0_0_32px_rgba(233,75,106,0.25)] space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden="true">
                {activeRoutine.emoji}
              </span>
              <div>
                <p className="text-xs font-semibold text-[var(--grenadine-light)]">
                  {phase === 'rest'
                    ? 'Rest Timer Active'
                    : phase === 'done'
                      ? 'Workout Logged!'
                      : `Active Routine · Set ${currentSet} of ${activeRoutine.sets}`}
                </p>
                <h2 className="text-xl font-extrabold text-white">
                  {activeRoutine.name}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setActiveRoutine(null);
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-[var(--text-secondary)] hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Close active workout"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {phase === 'done' ? (
            <div className="py-4 text-center space-y-3">
              <p className="text-4xl" aria-hidden="true">🎉</p>
              <h3 className="text-xl font-extrabold text-[var(--grenadine-light)]">
                Awesome job! Workout saved to your log.
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                You completed all {activeRoutine.sets} sets of {activeRoutine.name}.
              </p>
              <button
                type="button"
                onClick={() => setActiveRoutine(null)}
                className="h-12 px-6 rounded-xl btn-grenadine font-semibold text-sm cursor-pointer"
              >
                Back to Routines
              </button>
            </div>
          ) : phase === 'rest' ? (
            <div className="bg-[rgba(233,75,106,0.12)] border border-[rgba(233,75,106,0.4)] rounded-2xl p-6 text-center space-y-4">
              <div className="inline-flex items-center gap-2 text-[var(--grenadine-light)] text-sm font-semibold">
                <Timer className="w-4 h-4" />
                <span>Catch your breath — Set {currentSet} coming up</span>
              </div>
              <p className="text-5xl font-extrabold font-mono tabular-nums text-white">
                {formatSec(timerSec)}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTimerSec((s) => Math.max(5, s - 15))}
                  className="h-11 px-4 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-sm font-semibold text-white cursor-pointer"
                >
                  −15s
                </button>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="h-11 px-5 rounded-xl btn-grenadine font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{timerRunning ? 'Pause' : 'Resume'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimerSec((s) => s + 15)}
                  className="h-11 px-4 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-sm font-semibold text-white cursor-pointer"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={skipRest}
                  className="h-11 px-4 rounded-xl bg-white text-[#0A0A0A] hover:bg-[var(--grenadine-light)] font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Skip Rest</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="inset-surface rounded-2xl p-6 text-center space-y-4">
              {activeRoutine.isTimedHold ? (
                <>
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">
                    Hold steady for {activeRoutine.holdSeconds} seconds
                  </p>
                  <p className="text-5xl font-extrabold font-mono tabular-nums text-white">
                    {formatSec(timerSec)}
                  </p>
                  <div className="flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="h-11 px-5 rounded-xl bg-[rgba(233,75,106,0.2)] border border-[var(--grenadine)] text-white font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>{timerRunning ? 'Pause Hold' : 'Start Hold'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerSec(activeRoutine.holdSeconds ?? 45);
                      }}
                      className="h-11 px-4 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">
                    Target for Set {currentSet} of {activeRoutine.sets}
                  </p>
                  <p className="text-5xl font-extrabold font-mono tabular-nums text-white">
                    {activeRoutine.reps} <span className="text-xl font-bold text-[var(--grenadine-light)]">reps</span>
                  </p>
                </>
              )}

              {/* Set Progress Indicators */}
              <div className="flex items-center justify-center gap-2 pt-1">
                {Array.from({ length: activeRoutine.sets }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 rounded-full transition-all ${
                      idx + 1 < currentSet
                        ? 'w-10 bg-[var(--grenadine)]'
                        : idx + 1 === currentSet
                          ? 'w-12 bg-[var(--grenadine-light)]'
                          : 'w-8 bg-[var(--border-subtle)]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={completeSet}
                className="w-full sm:w-auto h-13 px-8 rounded-2xl btn-grenadine font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {currentSet >= activeRoutine.sets
                    ? 'Finish Workout & Log'
                    : `Complete Set ${currentSet} (${activeRoutine.restSeconds}s Rest)`}
                </span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Built-in One-Tap Routines */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            One-Tap Home Routines
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Includes guided rest timer
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BUILT_IN_ROUTINES.map((routine) => (
            <div
              key={routine.id}
              className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-3xl" aria-hidden="true">
                    {routine.emoji}
                  </span>
                  <span className="text-xs font-semibold text-[var(--grenadine-light)]">
                    {routine.difficulty} · ~{routine.estimatedMin} min
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">
                  {routine.name}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {routine.description}
                </p>
                <p className="text-xs font-mono font-semibold text-white/90 pt-1 tabular-nums">
                  {routine.sets} sets ×{' '}
                  {routine.isTimedHold ? `${routine.holdSeconds}s hold` : `${routine.reps} reps`} ·{' '}
                  {routine.restSeconds}s rest
                </p>
              </div>

              <button
                type="button"
                onClick={() => startRoutine(routine)}
                className="w-full h-11 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.45)] hover:bg-[var(--grenadine)] hover:text-white text-[var(--grenadine-light)] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Routine</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom 2-Column Split: Custom Workout Logger + Recent Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual Workout Form */}
        <section className="lg:col-span-5 card-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-5 h-5 text-[var(--grenadine)]" />
            <h2 className="text-lg font-bold text-white">Log Custom Workout</h2>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="workout-name" className="text-xs font-semibold text-[var(--text-secondary)]">
                Exercise name
              </label>
              <input
                id="workout-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lunges, Dumbbell Curls, Yoga Flow"
                required
                className="w-full h-12 px-4 rounded-xl input-grenadine text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Icon</span>
              <div className="flex flex-wrap gap-1.5">
                {WORKOUT_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center transition-all cursor-pointer ${
                      emoji === em
                        ? 'bg-[rgba(233,75,106,0.22)] ring-2 ring-[var(--grenadine)]'
                        : 'bg-[var(--bg-black)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="w-sets" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Sets
                </label>
                <input
                  id="w-sets"
                  type="number"
                  min={1}
                  max={30}
                  value={sets}
                  onChange={(e) => setSets(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full h-11 px-3 rounded-xl input-grenadine text-center font-mono font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="w-reps" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Reps
                </label>
                <input
                  id="w-reps"
                  type="number"
                  min={1}
                  max={200}
                  value={reps}
                  onChange={(e) => setReps(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full h-11 px-3 rounded-xl input-grenadine text-center font-mono font-bold tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="w-dur" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Minutes
                </label>
                <input
                  id="w-dur"
                  type="number"
                  min={1}
                  max={180}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full h-11 px-3 rounded-xl input-grenadine text-center font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl btn-grenadine font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Workout</span>
            </button>
          </form>
        </section>

        {/* Recent Workouts List */}
        <section className="lg:col-span-7 card-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent Workouts</h2>
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {workouts.length} logged
            </span>
          </div>

          {workouts.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
              No workouts logged yet. Pick a one-tap routine above or log a custom session!
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] max-h-[380px] overflow-y-auto pr-1">
              {workouts.slice(0, 15).map((w) => (
                <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.35)] flex items-center justify-center text-xl shrink-0">
                      {w.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {w.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                        {w.sets}×{w.reps} · {w.durationMin} min · {w.date === today ? 'Today' : w.date}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteWorkout(w.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--grenadine-light)] hover:bg-[rgba(233,75,106,0.14)] transition-colors cursor-pointer"
                    aria-label={`Delete ${w.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
