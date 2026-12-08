import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { StudySession, StudySubject } from '../types';
import { getDateKey } from '../utils/routineData';
import { fireConfetti, playChime } from '../utils/celebration';

interface StudyTabProps {
  subjects: StudySubject[];
  sessions: StudySession[];
  onLogSession: (subjectId: string, minutes: number) => void;
  onAddSubject: (name: string, emoji: string, color: string) => void;
  onDeleteSubject: (id: string) => void;
}

const SUBJECT_EMOJIS = ['📐', '💻', '📚', '🌍', '🧪', '🎨', '🎵', '⚖️', '🧠'];
const SUBJECT_COLORS = ['#E94B6A', '#FF8FA8', '#B0264A', '#FFC2D1', '#F47292', '#8F1D3B'];

const PRESETS = [
  { label: 'Classic 25/5', focus: 25, rest: 5 },
  { label: 'Deep 50/10', focus: 50, rest: 10 },
  { label: 'Sprint 15/3', focus: 15, rest: 3 },
];

export const StudyTab: React.FC<StudyTabProps> = ({
  subjects,
  sessions,
  onLogSession,
  onAddSubject,
  onDeleteSubject,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');
  const [presetIdx, setPresetIdx] = useState(0);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].focus * 60);
  const [running, setRunning] = useState(false);

  const [newSubName, setNewSubName] = useState('');
  const [newSubEmoji, setNewSubEmoji] = useState('🧪');
  const [newSubColor, setNewSubColor] = useState('#E94B6A');
  const [showAddSubject, setShowAddSubject] = useState(false);

  useEffect(() => {
    if (!subjects.some((s) => s.id === selectedSubjectId) && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const activePreset = PRESETS[presetIdx];
  const totalSeconds = (mode === 'focus' ? activePreset.focus : activePreset.rest) * 60;
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);
  const progressPct = totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playChime('complete');
          if (mode === 'focus' && selectedSubjectId) {
            onLogSession(selectedSubjectId, activePreset.focus);
            fireConfetti();
            setMode('break');
            return activePreset.rest * 60;
          } else {
            setMode('focus');
            return activePreset.focus * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, selectedSubjectId, activePreset, onLogSession]);

  const switchMode = (nextMode: 'focus' | 'break') => {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft((nextMode === 'focus' ? activePreset.focus : activePreset.rest) * 60);
  };

  const selectPreset = (idx: number) => {
    setPresetIdx(idx);
    setRunning(false);
    setMode('focus');
    setSecondsLeft(PRESETS[idx].focus * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(totalSeconds);
  };

  const handleLogElapsedNow = () => {
    if (!selectedSubjectId) return;
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    onLogSession(selectedSubjectId, mins);
    fireConfetti();
    setRunning(false);
    setSecondsLeft(totalSeconds);
  };

  const handleQuickLog = (mins: number) => {
    if (!selectedSubjectId) return;
    onLogSession(selectedSubjectId, mins);
    fireConfetti();
  };

  const handleCreateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    onAddSubject(trimmed, newSubEmoji, newSubColor);
    setNewSubName('');
    setShowAddSubject(false);
  };

  const today = getDateKey();
  const todayMinutes = sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.minutes, 0);

  const subjectTotals = useMemo(() => {
    const map: Record<string, number> = {};
    sessions.forEach((s) => {
      map[s.subjectId] = (map[s.subjectId] || 0) + s.minutes;
    });
    return map;
  }, [sessions]);

  const maxSubjectMinutes = Math.max(30, ...Object.values(subjectTotals));
  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');

  const ringRadius = 86;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="hero-grenadine rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-white/85">Pomodoro Focus Zone</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Deep Study Timer 📚
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Pick a subject, run a 25/5 Pomodoro cycle, and build your study hours.
          </p>
        </div>
        <div className="bg-black/30 border border-white/25 rounded-2xl px-5 py-3 text-center shrink-0">
          <p className="text-2xl font-extrabold font-mono tabular-nums">{todayMinutes}m</p>
          <p className="text-xs text-white/85">Studied today</p>
        </div>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pomodoro Timer Card */}
        <section className="lg:col-span-6 card-surface rounded-3xl p-6 flex flex-col items-center space-y-5">
          {/* Focus / Break Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-black)] border border-[var(--border-subtle)] rounded-xl w-full max-w-xs">
            <button
              type="button"
              onClick={() => switchMode('focus')}
              className={`flex-1 h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'focus'
                  ? 'btn-grenadine'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Focus ({activePreset.focus}m)</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('break')}
              className={`flex-1 h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'break'
                  ? 'bg-[rgba(255,143,168,0.22)] border border-[var(--grenadine-light)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <Coffee className="w-4 h-4" />
              <span>Break ({activePreset.rest}m)</span>
            </button>
          </div>

          {/* Preset selector */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {PRESETS.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                onClick={() => selectPreset(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                  presetIdx === idx
                    ? 'bg-[rgba(233,75,106,0.18)] border-[var(--grenadine)] text-[var(--grenadine-light)]'
                    : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Active Subject Indicator */}
          {selectedSubject && (
            <p className="text-sm font-semibold text-[var(--grenadine-light)]">
              Studying: <span aria-hidden="true">{selectedSubject.emoji}</span> {selectedSubject.name}
            </p>
          )}

          {/* SVG Circular Countdown */}
          <div className="relative w-56 h-56 flex items-center justify-center">
            <svg className="w-56 h-56 -rotate-90" viewBox="0 0 200 200">
              <defs>
                <linearGradient id="studyRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FF8FA8" />
                  <stop offset="55%" stopColor="#E94B6A" />
                  <stop offset="100%" stopColor="#B0264A" />
                </linearGradient>
              </defs>
              <circle
                cx="100"
                cy="100"
                r={ringRadius}
                fill="none"
                stroke="#2A2A2A"
                strokeWidth="12"
              />
              <circle
                cx="100"
                cy="100"
                r={ringRadius}
                fill="none"
                stroke={mode === 'focus' ? 'url(#studyRingGrad)' : '#FF8FA8'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-extrabold font-mono tabular-nums text-white tracking-tight">
                {minsDisplay}:{secsDisplay}
              </span>
              <span className="text-xs font-medium text-[var(--text-secondary)] mt-1">
                {running ? (mode === 'focus' ? 'Stay focused' : 'Recharge time') : 'Ready to start'}
              </span>
            </div>
          </div>

          {/* Timer Controls */}
          <div className="flex items-center gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 h-13 rounded-2xl btn-grenadine font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {running ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
              <span>{running ? 'Pause' : 'Start Timer'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-13 w-13 rounded-2xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-[var(--text-secondary)] hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          {/* Finish early / Quick manual log */}
          <div className="w-full pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            {mode === 'focus' && elapsedSeconds >= 60 ? (
              <button
                type="button"
                onClick={handleLogElapsedNow}
                className="h-10 px-4 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[var(--grenadine)] text-[var(--grenadine-light)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Log {Math.max(1, Math.round(elapsedSeconds / 60))}m now</span>
              </button>
            ) : (
              <span className="text-xs text-[var(--text-secondary)]">Quick log study:</span>
            )}
            <div className="flex items-center gap-1.5">
              {[15, 25, 45].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleQuickLog(mins)}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] hover:text-[var(--grenadine-light)] text-xs font-bold font-mono tabular-nums text-white cursor-pointer"
                >
                  +{mins}m
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Subjects & Total Time Per Subject */}
        <section className="lg:col-span-6 card-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">Your Subjects</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Tap a subject to select it for the timer
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSubject((s) => !s)}
              className="h-10 px-3.5 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.45)] hover:bg-[var(--grenadine)] hover:text-white text-[var(--grenadine-light)] font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Subject</span>
            </button>
          </div>

          {/* Add Subject Inline Form */}
          {showAddSubject && (
            <form
              onSubmit={handleCreateSubject}
              className="p-4 rounded-2xl inset-surface space-y-3"
            >
              <input
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="Subject name (e.g. Biology, History)"
                maxLength={32}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] text-sm text-white placeholder:text-[#777777] focus:outline-none focus:border-[var(--grenadine)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setNewSubEmoji(em)}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center text-base cursor-pointer ${
                        newSubEmoji === em
                          ? 'bg-[rgba(233,75,106,0.25)] ring-2 ring-[var(--grenadine)]'
                          : 'bg-[var(--surface-black)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {SUBJECT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewSubColor(col)}
                      className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                        newSubColor === col ? 'scale-115 ring-2 ring-offset-2 ring-white ring-offset-[#0A0A0A]' : ''
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Select color ${col}`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSubject(false)}
                  className="h-10 px-4 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl btn-grenadine text-xs font-semibold cursor-pointer"
                >
                  Save Subject
                </button>
              </div>
            </form>
          )}

          {/* Subject List with Progress Bars */}
          <div className="space-y-3">
            {subjects.map((subj, idx) => {
              const totalMins = subjectTotals[subj.id] || 0;
              const hours = Math.floor(totalMins / 60);
              const remMins = totalMins % 60;
              const formatted = hours > 0 ? `${hours}h ${remMins}m` : `${remMins}m`;
              const barPct = Math.min(100, Math.round((totalMins / maxSubjectMinutes) * 100));
              const isSelected = subj.id === selectedSubjectId;
              const pinkShade = SUBJECT_COLORS[idx % SUBJECT_COLORS.length];

              return (
                <div
                  key={subj.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-[rgba(233,75,106,0.14)] border-[var(--grenadine)] shadow-[0_0_20px_rgba(233,75,106,0.2)]'
                      : 'bg-[var(--bg-black)] border-[var(--border-subtle)] hover:border-[rgba(233,75,106,0.45)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(subj.id)}
                      className="flex-1 flex items-center gap-3 text-left min-h-[40px] cursor-pointer"
                    >
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border border-[rgba(233,75,106,0.35)]"
                        style={{ backgroundColor: `${pinkShade}26` }}
                      >
                        {subj.emoji}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">
                            {subj.name}
                          </span>
                          <span className="text-xs font-mono font-bold tabular-nums text-[var(--grenadine-light)] shrink-0">
                            {formatted}
                          </span>
                        </div>
                        <div className="mt-2 h-2 rounded-full bg-[var(--surface-black)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(4, barPct)}%`, backgroundColor: pinkShade }}
                          />
                        </div>
                      </div>
                    </button>

                    {subjects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSubject(subj.id)}
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--grenadine-light)] hover:bg-[rgba(233,75,106,0.14)] transition-colors cursor-pointer"
                        aria-label={`Remove ${subj.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
