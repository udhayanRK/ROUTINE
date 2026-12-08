import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { fireConfetti } from '../utils/celebration';

interface OnboardingResult {
  name: string;
  avatar: string;
  focusAreas: string[];
  studyHoursGoal: number;
  workoutsGoal: number;
  waterTarget: number;
  sleepTarget: number;
  includeSampleHistory: boolean;
}

interface OnboardingScreenProps {
  initialName?: string;
  initialAvatar?: string;
  onComplete: (result: OnboardingResult) => void;
}

const AVATARS = ['🚀', '🦊', '🌟', '⚡', '🦋', '🏋️', '🎯', '🌻'];
const FOCUS_OPTIONS = [
  { id: 'Fitness', emoji: '💪', label: 'Home Fitness' },
  { id: 'Study', emoji: '📚', label: 'Deep Study' },
  { id: 'Hydration', emoji: '💧', label: 'Hydration' },
  { id: 'Sleep', emoji: '🌙', label: 'Better Sleep' },
  { id: 'Mindfulness', emoji: '🧘', label: 'Daily Habits' },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  initialName = '',
  initialAvatar = '🚀',
  onComplete,
}) => {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [focusAreas, setFocusAreas] = useState<string[]>(['Fitness', 'Study', 'Hydration']);
  const [studyHoursGoal, setStudyHoursGoal] = useState(10);
  const [workoutsGoal, setWorkoutsGoal] = useState(4);
  const [waterTarget, setWaterTarget] = useState(8);
  const [sleepTarget, setSleepTarget] = useState(8);
  const [includeSampleHistory, setIncludeSampleHistory] = useState(true);

  const toggleFocus = (id: string) => {
    setFocusAreas((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((item) => item !== id) : prev) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fireConfetti();
    onComplete({
      name: name.trim() || 'Friend',
      avatar,
      focusAreas,
      studyHoursGoal,
      workoutsGoal,
      waterTarget,
      sleepTarget,
      includeSampleHistory,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-black)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl card-surface rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(233,75,106,0.16)]">
        {/* Grenadine gradient banner */}
        <div className="hero-grenadine border-0 p-6 sm:p-8 text-white">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl" aria-hidden="true">
              {avatar}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
              Welcome to My Routine
            </h1>
          </div>
          <p className="text-white/90 text-sm sm:text-base max-w-lg leading-relaxed">
            Build joyful daily momentum with workouts, Pomodoro study sessions, healthy habits, and your personal AI Coach.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {/* Name & Avatar */}
          <div className="space-y-3">
            <label htmlFor="onboarding-name" className="block text-sm font-semibold text-white">
              What should we call you?
            </label>
            <input
              id="onboarding-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name (e.g. Maya)"
              maxLength={32}
              className="w-full h-12 px-4 rounded-xl input-grenadine text-base"
            />

            <div className="pt-1">
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Pick your vibe icon</p>
              <div className="flex flex-wrap gap-2">
                {AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatar(emoji)}
                    className={`min-h-[44px] min-w-[44px] rounded-xl text-xl flex items-center justify-center transition-all cursor-pointer ${
                      avatar === emoji
                        ? 'bg-[rgba(233,75,106,0.22)] ring-2 ring-[var(--grenadine)] scale-105'
                        : 'bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)]'
                    }`}
                    aria-label={`Select avatar ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Focus areas */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-white">
              What are your main focus areas?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {FOCUS_OPTIONS.map((opt) => {
                const active = focusAreas.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleFocus(opt.id)}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-[rgba(233,75,106,0.18)] border-[var(--grenadine)] text-white font-semibold'
                        : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine-light)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm truncate">
                      <span aria-hidden="true">{opt.emoji}</span>
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {active && <Check className="w-4 h-4 text-[var(--grenadine-light)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly & Daily Goal Targets */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-white">
              Set your starting targets
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl inset-surface flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">📚 Study / week</p>
                  <p className="text-xs text-[var(--text-secondary)]">Hours per week</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStudyHoursGoal((v) => Math.max(1, v - 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono font-bold tabular-nums text-[var(--grenadine-light)]">
                    {studyHoursGoal}h
                  </span>
                  <button
                    type="button"
                    onClick={() => setStudyHoursGoal((v) => Math.min(50, v + 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl inset-surface flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">💪 Workouts / week</p>
                  <p className="text-xs text-[var(--text-secondary)]">Sessions per week</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWorkoutsGoal((v) => Math.max(1, v - 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono font-bold tabular-nums text-[var(--grenadine-light)]">
                    {workoutsGoal}x
                  </span>
                  <button
                    type="button"
                    onClick={() => setWorkoutsGoal((v) => Math.min(14, v + 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl inset-surface flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">💧 Water / day</p>
                  <p className="text-xs text-[var(--text-secondary)]">Glasses daily</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWaterTarget((v) => Math.max(4, v - 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono font-bold tabular-nums text-[var(--grenadine-light)]">
                    {waterTarget}
                  </span>
                  <button
                    type="button"
                    onClick={() => setWaterTarget((v) => Math.min(16, v + 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl inset-surface flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">🌙 Sleep / night</p>
                  <p className="text-xs text-[var(--text-secondary)]">Hours target</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSleepTarget((v) => Math.max(5, Number((v - 0.5).toFixed(1))))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono font-bold tabular-nums text-[var(--grenadine-light)]">
                    {sleepTarget}h
                  </span>
                  <button
                    type="button"
                    onClick={() => setSleepTarget((v) => Math.min(11, Number((v + 0.5).toFixed(1))))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Sample history toggle */}
          <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-[rgba(233,75,106,0.12)] border border-[rgba(233,75,106,0.38)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeSampleHistory}
              onChange={(e) => setIncludeSampleHistory(e.target.checked)}
              className="w-5 h-5 rounded accent-[#E94B6A] cursor-pointer"
            />
            <div className="text-sm">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--grenadine-light)] shrink-0" />
                Pre-fill past 45 days of sample history
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Lets you explore weekly & monthly charts, streaks, and personalized AI Coach tips right away.
              </span>
            </div>
          </label>

          <button
            type="submit"
            className="w-full h-13 rounded-2xl btn-grenadine font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Start My Routine</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};
