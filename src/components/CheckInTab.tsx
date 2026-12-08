import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Award,
  Calendar,
  Check,
  Download,
  Flame,
  Lock,
  Printer,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CheckInColumnKey, RoutineState } from '../types';
import { computeCheckInAnalytics } from '../utils/analytics';
import { addDaysToDateKey } from '../utils/routineData';

interface CheckInTabProps {
  state: RoutineState;
  onToggleCell: (dateKey: string, column: CheckInColumnKey) => void;
  onChangeStartDate: (newStartDate: string) => void;
  onStartNewCycle: () => void;
}

const COLUMNS: Array<{
  key: CheckInColumnKey;
  label: string;
  shortLabel: string;
  emoji: string;
}> = [
  { key: 'work', label: 'Work / Tasks', shortLabel: 'Work', emoji: '💼' },
  { key: 'study', label: 'Study', shortLabel: 'Study', emoji: '📚' },
  { key: 'reading', label: 'Reading', shortLabel: 'Reading', emoji: '📖' },
  { key: 'planning', label: 'Planning / Review', shortLabel: 'Plan', emoji: '🗓️' },
];

// Pink & black badge tiers with white outlines (no green, yellow, or red)
function getScoreBadgeClasses(score: number): string {
  if (score >= 75) {
    return 'bg-[var(--grenadine)] text-white border border-white/85 shadow-[0_0_12px_rgba(233,75,106,0.45)]';
  }
  if (score >= 50) {
    return 'bg-[rgba(233,75,106,0.22)] text-[var(--grenadine-light)] border border-[var(--grenadine-light)]/75';
  }
  return 'bg-[var(--bg-black)] text-[var(--text-secondary)] border border-white/35';
}

export const CheckInTab: React.FC<CheckInTabProps> = ({
  state,
  onToggleCell,
  onChangeStartDate,
  onStartNewCycle,
}) => {
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const todayRowRef = useRef<HTMLTableRowElement | null>(null);

  const metrics = useMemo(() => computeCheckInAnalytics(state), [state]);
  const endDate = useMemo(
    () => addDaysToDateKey(state.checkIn.startDate, 29),
    [state.checkIn.startDate]
  );

  const hasTodayInCycle = metrics.rows.some((r) => r.isToday);

  const scrollToToday = () => {
    todayRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleDownloadCsv = () => {
    const header = ['Day', 'Date', 'Work / Tasks', 'Study', 'Reading', 'Planning / Review', 'Score (%)'];
    const lines = [header.join(',')];
    metrics.rows.forEach((row) => {
      lines.push(
        [
          `Day ${row.dayNumber}`,
          row.dateKey,
          row.isFuture ? 'Locked' : row.ticks.work ? 'Yes' : 'No',
          row.isFuture ? 'Locked' : row.ticks.study ? 'Yes' : 'No',
          row.isFuture ? 'Locked' : row.ticks.reading ? 'Yes' : 'No',
          row.isFuture ? 'Locked' : row.ticks.planning ? 'Yes' : 'No',
          row.isFuture ? '' : `${row.score}%`,
        ].join(',')
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-routine-30-day-checkin-${state.checkIn.startDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner with Consistency Message & Start Date Picker */}
      <div className="no-print hero-grenadine rounded-3xl p-6 text-white space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-white/90">30-Day Consistency Tracker</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              30-Day Check-In ✅
            </h1>
            <p className="text-sm sm:text-base text-white/95 font-medium leading-relaxed">
              “Your goal is consistency, not perfection. A missed day is a reset point, not the end.”
            </p>
          </div>

          {/* Start Date Picker */}
          <div className="bg-black/30 border border-white/25 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
            <div>
              <label
                htmlFor="checkin-start-date"
                className="text-[11px] font-bold text-white/90 flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Day 1 Start Date</span>
              </label>
              <input
                id="checkin-start-date"
                type="date"
                value={state.checkIn.startDate}
                onChange={(e) => {
                  if (e.target.value) onChangeStartDate(e.target.value);
                }}
                className="mt-1 h-10 px-3 rounded-xl bg-[var(--bg-black)] border border-white/40 text-white font-mono text-xs font-bold focus:outline-none focus:border-white cursor-pointer"
              />
            </div>
            <div className="text-xs text-white/90 sm:border-l sm:border-white/25 sm:pl-3">
              <p className="opacity-85">Day 30 ends</p>
              <p className="font-mono font-bold tabular-nums mt-0.5">{endDate}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top Summary KPI Cards */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card-surface rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">30-Day Progress</span>
            <Sparkles className="w-4 h-4 text-[var(--grenadine-light)]" />
          </div>
          <p className="text-3xl font-extrabold font-mono tabular-nums text-white">
            {metrics.overallPct}%
          </p>
          <div className="h-2 rounded-full bg-[var(--bg-black)] border border-[var(--border-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full progress-grenadine transition-all duration-500"
              style={{ width: `${Math.max(2, metrics.overallPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            {metrics.completedDaysCount} / 30 days checked in
          </p>
        </div>

        <div className="card-surface rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Current Streak</span>
            <Flame className="w-4 h-4 text-[var(--grenadine)] fill-[var(--grenadine)]" />
          </div>
          <p className="text-3xl font-extrabold font-mono tabular-nums text-white">
            {metrics.currentStreak}
            <span className="text-base font-bold text-[var(--grenadine-light)]">d</span>
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {metrics.currentStreak >= 7
              ? '🔥 7-day badge unlocked!'
              : `${Math.max(0, 7 - metrics.currentStreak)} more days to 7-day badge`}
          </p>
        </div>

        <div className="card-surface rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Best Streak</span>
            <Award className="w-4 h-4 text-[var(--grenadine-light)]" />
          </div>
          <p className="text-3xl font-extrabold font-mono tabular-nums text-white">
            {metrics.bestStreak}
            <span className="text-base font-bold text-[var(--grenadine-light)]">d</span>
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Longest run this cycle
          </p>
        </div>

        <div className="card-surface rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">100% Days</span>
            <Trophy className="w-4 h-4 text-[var(--grenadine)]" />
          </div>
          <p className="text-3xl font-extrabold font-mono tabular-nums text-white">
            {metrics.perfectDays}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            All 4 columns ticked
          </p>
        </div>
      </div>

      {/* Column Progress Bars + Milestone Badges */}
      <section className="no-print card-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Habit Column Breakdown
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Days ticked out of 30 — synced with your Weekly & Monthly charts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                state.checkIn.earnedSevenDayBadge
                  ? 'bg-[var(--grenadine)] border-white/80 text-white'
                  : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <span aria-hidden="true">🗓️</span>
              <span>7-Day Streak {state.checkIn.earnedSevenDayBadge ? 'Unlocked' : 'Locked'}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                state.checkIn.earnedThirtyDayBadge
                  ? 'bg-[var(--grenadine)] border-white/80 text-white'
                  : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <span aria-hidden="true">👑</span>
              <span>30-Day Finisher {state.checkIn.earnedThirtyDayBadge ? 'Unlocked' : 'Locked'}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {COLUMNS.map((col) => {
            const count = metrics.columnCounts[col.key];
            const pct = Math.round((count / 30) * 100);
            return (
              <div
                key={col.key}
                className="p-3.5 rounded-2xl inset-surface space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    <span aria-hidden="true">{col.emoji}</span> {col.label}
                  </span>
                  <span className="text-xs font-mono font-bold tabular-nums text-[var(--grenadine-light)] shrink-0">
                    {count}/30
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-black)] overflow-hidden">
                  <div
                    className="h-full rounded-full progress-grenadine transition-all duration-500"
                    style={{ width: `${Math.max(3, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Action Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {hasTodayInCycle && (
            <button
              type="button"
              onClick={scrollToToday}
              className="h-11 px-4 rounded-xl btn-grenadine font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>Jump to Today</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="h-11 px-4 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4 text-[var(--grenadine-light)]" />
            <span>Export / Print</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset((v) => !v)}
          className="h-11 px-4 rounded-xl bg-[var(--surface-black)] border border-[rgba(233,75,106,0.5)] hover:bg-[rgba(233,75,106,0.16)] text-[var(--grenadine-light)] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Start New 30-Day Cycle</span>
        </button>
      </div>

      {/* Inline Confirm New Cycle Banner */}
      {confirmReset && (
        <div className="no-print p-4 rounded-2xl bg-[rgba(233,75,106,0.15)] border border-[var(--grenadine)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-white">
            <p className="font-bold">Archive current 30-day cycle & start fresh today?</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Your current ticks ({metrics.overallPct}% complete, {metrics.bestStreak}d best streak) will be safely archived below and kept in Weekly/Monthly history.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-10 px-4 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] text-white font-semibold text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onStartNewCycle();
                setConfirmReset(false);
              }}
              className="h-10 px-4 rounded-xl btn-grenadine font-bold text-xs cursor-pointer"
            >
              Archive & Start Cycle
            </button>
          </div>
        </div>
      )}

      {/* Printable-Style 30-Day Check-In Table */}
      <section className="no-print card-surface rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="bg-[#111111] border-b border-[var(--border-subtle)]">
                <th className="sticky left-0 z-10 bg-[#111111] px-4 py-3.5 text-xs font-extrabold text-white whitespace-nowrap">
                  📅 Day
                </th>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    className="px-3 py-3.5 text-center text-xs font-extrabold text-white whitespace-nowrap"
                  >
                    <span aria-hidden="true" className="mr-1">{col.emoji}</span>
                    <span>{col.label}</span>
                  </th>
                ))}
                <th className="px-4 py-3.5 text-center text-xs font-extrabold text-white whitespace-nowrap">
                  ⭐ Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {metrics.rows.map((row) => (
                <tr
                  key={row.dayNumber}
                  ref={row.isToday ? todayRowRef : undefined}
                  className={`transition-colors ${
                    row.isToday
                      ? 'today-row-glow'
                      : row.isFuture
                        ? 'bg-[#0E0E0E] opacity-55'
                        : 'hover:bg-[rgba(233,75,106,0.06)]'
                  }`}
                >
                  {/* Sticky Day / Date Cell */}
                  <td
                    className={`sticky left-0 z-10 px-4 py-2.5 whitespace-nowrap ${
                      row.isToday
                        ? 'bg-[#261117]'
                        : row.isFuture
                          ? 'bg-[#0E0E0E]'
                          : 'bg-[var(--surface-black)]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-xl text-xs font-extrabold font-mono tabular-nums flex items-center justify-center shrink-0 ${
                          row.isToday
                            ? 'btn-grenadine border border-white/60'
                            : 'bg-[var(--bg-black)] border border-[var(--border-subtle)] text-[var(--grenadine-light)]'
                        }`}
                      >
                        {row.dayNumber}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{row.formattedDate}</span>
                          {row.isToday && (
                            <span className="text-[10px] font-extrabold text-[var(--grenadine-light)]">
                              · Today
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {row.weekdayShort}
                          {row.isFuture ? ' · Locked' : ''}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* 4 Big Tappable Checkboxes: black with pink border, filled pink with white tick when done */}
                  {COLUMNS.map((col) => {
                    const checked = row.ticks[col.key];
                    return (
                      <td key={col.key} className="px-3 py-2 text-center">
                        <button
                          type="button"
                          disabled={row.isFuture}
                          onClick={() => onToggleCell(row.dateKey, col.key)}
                          aria-label={`Day ${row.dayNumber} ${col.label} ${row.isFuture ? 'locked' : checked ? 'checked' : 'unchecked'}`}
                          aria-pressed={checked}
                          className={`mx-auto min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center transition-all ${
                            row.isFuture
                              ? 'bg-[var(--bg-black)] border border-[var(--border-subtle)] text-[#555555] cursor-not-allowed'
                              : checked
                                ? 'btn-grenadine border border-white/40 active:scale-95 cursor-pointer'
                                : 'bg-[var(--bg-black)] border-2 border-[var(--grenadine)] hover:border-[var(--grenadine-light)] hover:shadow-[0_0_14px_rgba(233,75,106,0.35)] text-transparent active:scale-95 cursor-pointer'
                          }`}
                        >
                          {row.isFuture ? (
                            <Lock className="w-4 h-4" />
                          ) : checked ? (
                            <Check className="w-5 h-5 stroke-[3] text-white" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-[var(--grenadine)]/35" />
                          )}
                        </button>
                      </td>
                    );
                  })}

                  {/* Auto-Calculated Score Badge (pink & black tones + white outlines) */}
                  <td className="px-4 py-2.5 text-center whitespace-nowrap">
                    {row.isFuture ? (
                      <span className="text-xs font-mono text-[#555555]">—</span>
                    ) : (
                      <span
                        className={`inline-flex items-center justify-center min-w-[54px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold font-mono tabular-nums ${getScoreBadgeClasses(row.score)}`}
                      >
                        {row.score}%
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Archived 30-Day Cycles */}
      {state.checkIn.archives.length > 0 && (
        <section className="no-print card-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Archive className="w-5 h-5 text-[var(--grenadine-light)]" />
            <h2 className="text-base font-bold text-white">
              Past Archived 30-Day Cycles ({state.checkIn.archives.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.checkIn.archives.map((arch, idx) => (
              <div
                key={arch.id}
                className="p-4 rounded-2xl inset-surface flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Cycle #{state.checkIn.archives.length - idx} · {arch.startDate} → {arch.endDate}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-mono tabular-nums">
                    🔥 {arch.bestStreak}d best streak · 🏆 {arch.perfectDays} perfect days
                  </p>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold font-mono tabular-nums ${getScoreBadgeClasses(arch.overallPct)}`}
                >
                  {arch.overallPct}%
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clean Printable Tracker Modal */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 overflow-y-auto print-only-sheet"
          onClick={() => setShowPrintModal(false)}
        >
          <div
            className="w-full max-w-3xl bg-white text-[#0A0A0A] rounded-3xl border-2 border-[var(--grenadine)] shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto space-y-5 print-only-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Controls (Hidden when printing) */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-neutral-200">
              <div>
                <h2 className="text-lg font-extrabold text-[#0A0A0A]">
                  Printable 30-Day Check-In Sheet
                </h2>
                <p className="text-xs text-neutral-600">
                  Clean ink-friendly layout ready to print or export as CSV
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="h-10 px-3.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#0A0A0A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-10 px-4 rounded-xl btn-grenadine text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 flex items-center justify-center cursor-pointer"
                  aria-label="Close printable view"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Clean Printable Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b-2 border-[#B0264A] pb-3">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0A0A0A]">
                  My Routine — 30-Day Check-In Tracker
                </h1>
                <p className="text-xs text-neutral-600 mt-0.5 italic">
                  “Your goal is consistency, not perfection. A missed day is a reset point, not the end.”
                </p>
              </div>
              <div className="text-xs text-neutral-800 font-mono tabular-nums text-left sm:text-right">
                <p><strong>Name:</strong> {state.profile.name}</p>
                <p><strong>Cycle:</strong> {state.checkIn.startDate} to {endDate}</p>
                <p><strong>Score:</strong> {metrics.overallPct}% · Best Streak: {metrics.bestStreak}d</p>
              </div>
            </div>

            {/* Clean Printable Table */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#FFF0F4]">
                  <th className="border border-neutral-300 px-2.5 py-2 text-left font-bold">Day</th>
                  <th className="border border-neutral-300 px-2.5 py-2 text-left font-bold">Date</th>
                  <th className="border border-neutral-300 px-2 py-2 text-center font-bold">💼 Work / Tasks</th>
                  <th className="border border-neutral-300 px-2 py-2 text-center font-bold">📚 Study</th>
                  <th className="border border-neutral-300 px-2 py-2 text-center font-bold">📖 Reading</th>
                  <th className="border border-neutral-300 px-2 py-2 text-center font-bold">🗓️ Planning</th>
                  <th className="border border-neutral-300 px-2 py-2 text-center font-bold">⭐ Score</th>
                </tr>
              </thead>
              <tbody>
                {metrics.rows.map((row) => (
                  <tr key={row.dayNumber} className={row.isToday ? 'bg-[#FFE4EC]' : ''}>
                    <td className="border border-neutral-300 px-2.5 py-1.5 font-mono font-bold">
                      Day {row.dayNumber}
                    </td>
                    <td className="border border-neutral-300 px-2.5 py-1.5 font-mono">
                      {row.formattedDate} ({row.weekdayShort})
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center font-bold text-[#B0264A]">
                      {row.isFuture ? '☐' : row.ticks.work ? '☑' : '☐'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center font-bold text-[#B0264A]">
                      {row.isFuture ? '☐' : row.ticks.study ? '☑' : '☐'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center font-bold text-[#B0264A]">
                      {row.isFuture ? '☐' : row.ticks.reading ? '☑' : '☐'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center font-bold text-[#B0264A]">
                      {row.isFuture ? '☐' : row.ticks.planning ? '☑' : '☐'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center font-mono font-bold">
                      {row.isFuture ? '—' : `${row.score}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
