import {
  CaffeineTiming,
  ScreenTimeBeforeBed,
  SleepBuddyOutfit,
  SleepBuddyState,
  SleepSessionRecord,
  SleepTimelinePoint,
} from '../types';
import { addDaysToDateKey, formatShortDay, getDateKey, getPastDateKeys } from './routineData';

export const CAFFEINE_OPTIONS: Array<{ id: CaffeineTiming; label: string; emoji: string }> = [
  { id: 'none', label: 'None', emoji: '🌿' },
  { id: 'morning', label: 'Morning', emoji: '🌅' },
  { id: 'afternoon', label: 'Afternoon', emoji: '☕' },
  { id: 'evening', label: 'Evening', emoji: '🌙' },
];

export const SCREEN_TIME_OPTIONS: Array<{ id: ScreenTimeBeforeBed; label: string; shortLabel: string }> = [
  { id: 'none', label: 'None', shortLabel: 'No screens' },
  { id: 'under_30', label: 'Under 30 min', shortLabel: '<30m' },
  { id: '30_60', label: '30–60 min', shortLabel: '30–60m' },
  { id: 'over_60', label: 'Over 1 hour', shortLabel: '1h+' },
];

export const WAKE_MOOD_OPTIONS = [
  { value: 1, emoji: '😫', label: 'Groggy' },
  { value: 2, emoji: '😕', label: 'Sluggish' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Refreshed' },
  { value: 5, emoji: '🤩', label: 'Energized' },
] as const;

export interface OutfitUnlockInfo {
  id: Exclude<SleepBuddyOutfit, 'auto' | 'none'>;
  name: string;
  emoji: string;
  requiredStreak: number;
  description: string;
}

export const SLEEP_BUDDY_OUTFITS: OutfitUnlockInfo[] = [
  {
    id: 'nightcap',
    name: 'Grenadine Nightcap',
    emoji: '🧢',
    requiredStreak: 3,
    description: '3-day good sleep streak (score 75+)',
  },
  {
    id: 'pajamas',
    name: 'Starry Pink Pajamas',
    emoji: '👚',
    requiredStreak: 6,
    description: '6-day good sleep streak (score 75+)',
  },
  {
    id: 'sleepmask',
    name: 'Plush Sleep Mask',
    emoji: '🕶️',
    requiredStreak: 9,
    description: '9-day good sleep streak (score 75+)',
  },
  {
    id: 'crown',
    name: 'Moonbeam Crown',
    emoji: '👑',
    requiredStreak: 12,
    description: '12-day good sleep streak (score 75+)',
  },
];

export function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDurationHm(totalMin: number): string {
  const safe = Math.max(0, Math.round(totalMin));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function calculateSleepScore(params: {
  totalSleepMin: number;
  sleepTargetHours: number;
  calmMin: number;
  restlessMin: number;
  timeAwakeMin: number;
  tossesAndTurns: number;
  noiseEvents: number;
  morningMood?: number;
  morningEnergy?: number;
}): number {
  const targetMin = Math.max(240, params.sleepTargetHours * 60);
  const totalTracked = Math.max(1, params.calmMin + params.restlessMin + params.timeAwakeMin);

  // For short demo/test recordings (< 30 min), score based on sensor calmness + morning check-in
  // so the user gets meaningful feedback when testing during the day.
  const isShortSession = params.totalSleepMin < 30;
  const durationRatio = isShortSession
    ? 0.88
    : Math.min(1.05, params.totalSleepMin / targetMin);
  // Penalize overly short or overly long sleep slightly
  const durationPts =
    params.totalSleepMin > targetMin * 1.35
      ? 36
      : Math.round(Math.min(1, durationRatio) * 42);

  // Calmness share (up to 30 pts)
  const calmRatio = params.calmMin / totalTracked;
  const calmPts = Math.round(Math.min(1, calmRatio * 1.15) * 30);

  // Low interruption bonus (up to 14 pts)
  const tossPenalty = Math.min(8, Math.floor(params.tossesAndTurns / 3));
  const noisePenalty = Math.min(6, Math.floor(params.noiseEvents / 2));
  const stabilityPts = Math.max(0, 14 - tossPenalty - noisePenalty);

  // Morning subjective mood + energy (up to 14 pts; defaults to neutral 10 if not yet filled)
  const moodVal = params.morningMood ?? 3.5;
  const energyVal = params.morningEnergy ?? 3.5;
  const subjectivePts = Math.round(((moodVal + energyVal) / 10) * 14);

  return Math.max(20, Math.min(100, durationPts + calmPts + stabilityPts + subjectivePts));
}

export interface SleepStreakStats {
  currentGoodStreak: number;
  bestGoodStreak: number;
  unlockedOutfits: OutfitUnlockInfo[];
  nextOutfit: OutfitUnlockInfo | null;
  progressToNext: number; // 0..3
}

export function computeGoodSleepStreak(sessions: SleepSessionRecord[]): SleepStreakStats {
  const byDate = new Map<string, SleepSessionRecord>();
  sessions.forEach((s) => {
    const existing = byDate.get(s.date);
    if (!existing || s.wakeTs > existing.wakeTs) {
      byDate.set(s.date, s);
    }
  });

  // Sort unique dates ascending to compute best streak
  const datesAsc = Array.from(byDate.keys()).sort();
  let bestGoodStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const d of datesAsc) {
    const rec = byDate.get(d)!;
    const isGood = rec.sleepScore >= 75;
    if (isGood) {
      if (prevDate && addDaysToDateKey(prevDate, 1) === d) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > bestGoodStreak) bestGoodStreak = running;
      prevDate = d;
    } else {
      running = 0;
      prevDate = null;
    }
  }

  // Current streak counting backwards from today (allow today to not be logged yet if yesterday was good)
  let currentGoodStreak = 0;
  const today = getDateKey();
  for (let i = 0; i < 60; i++) {
    const key = addDaysToDateKey(today, -i);
    const rec = byDate.get(key);
    if (rec && rec.sleepScore >= 75) {
      currentGoodStreak++;
    } else if (i === 0 && !rec) {
      continue;
    } else {
      break;
    }
  }

  const milestoneBasis = Math.max(currentGoodStreak, bestGoodStreak);
  const unlockedOutfits = SLEEP_BUDDY_OUTFITS.filter((o) => milestoneBasis >= o.requiredStreak);
  const nextOutfit = SLEEP_BUDDY_OUTFITS.find((o) => milestoneBasis < o.requiredStreak) || null;
  const progressToNext = nextOutfit ? currentGoodStreak % 3 : 3;

  return {
    currentGoodStreak,
    bestGoodStreak,
    unlockedOutfits,
    nextOutfit,
    progressToNext,
  };
}

export function resolveActiveOutfit(
  equipped: SleepBuddyOutfit,
  unlockedOutfits: OutfitUnlockInfo[]
): Exclude<SleepBuddyOutfit, 'auto'> {
  if (equipped === 'none') return 'none';
  if (equipped !== 'auto') {
    const stillUnlocked = unlockedOutfits.some((o) => o.id === equipped);
    if (stillUnlocked) return equipped;
  }
  if (unlockedOutfits.length === 0) return 'none';
  return unlockedOutfits[unlockedOutfits.length - 1].id;
}

export interface SleepCorrelationInsights {
  nightFactorSummary: string;
  patternInsight: string;
  screenInsight: string | null;
  caffeineInsight: string | null;
}

export function computeCorrelationInsights(
  sessions: SleepSessionRecord[],
  focusSession: SleepSessionRecord | null
): SleepCorrelationInsights {
  // Specific night summary
  let nightFactorSummary = 'Log your evening habits before bed to see how caffeine and screens affect your rest.';
  if (focusSession) {
    const lateCaff = focusSession.caffeineTiming === 'afternoon' || focusSession.caffeineTiming === 'evening';
    const highScreen = focusSession.screenTime === '30_60' || focusSession.screenTime === 'over_60';

    if (!lateCaff && !highScreen && focusSession.sleepScore >= 78) {
      nightFactorSummary =
        'Low late caffeine and minimal pre-bed screens helped keep your night calm and lifted your sleep score.';
    } else if (lateCaff && highScreen) {
      nightFactorSummary =
        'Late-day caffeine combined with pre-bed screen time likely added extra tosses and delayed deep calm rest.';
    } else if (highScreen) {
      nightFactorSummary =
        'Screen time in the final hour before bed tends to increase early-night restlessness and lower sleep scores.';
    } else if (lateCaff) {
      nightFactorSummary = `${focusSession.caffeineTiming === 'evening' ? 'Evening' : 'Afternoon'} caffeine (${focusSession.caffeineCups} cup${focusSession.caffeineCups === 1 ? '' : 's'}) may have lightened your rest and bumped up restless periods.`;
    } else {
      nightFactorSummary =
        'Your pre-bed habits looked balanced — keeping a consistent wind-down helps stabilize your score.';
    }
  }

  // Multi-night comparisons
  const highScreenNights = sessions.filter((s) => s.screenTime === 'over_60' || s.screenTime === '30_60');
  const lowScreenNights = sessions.filter((s) => s.screenTime === 'none' || s.screenTime === 'under_30');

  let screenInsight: string | null = null;
  if (highScreenNights.length >= 1 && lowScreenNights.length >= 1) {
    const avgHighRestless =
      highScreenNights.reduce((sum, s) => sum + s.tossesAndTurns, 0) / highScreenNights.length;
    const avgLowRestless =
      lowScreenNights.reduce((sum, s) => sum + s.tossesAndTurns, 0) / lowScreenNights.length;
    const avgHighScore =
      highScreenNights.reduce((sum, s) => sum + s.sleepScore, 0) / highScreenNights.length;
    const avgLowScore =
      lowScreenNights.reduce((sum, s) => sum + s.sleepScore, 0) / lowScreenNights.length;

    if (avgHighRestless > avgLowRestless + 0.8) {
      const pct = Math.round(((avgHighRestless - avgLowRestless) / Math.max(1, avgLowRestless)) * 100);
      screenInsight = `On nights with screens over 30–60 min, your restlessness was ${pct}% higher.`;
    } else if (avgLowScore > avgHighScore + 2) {
      screenInsight = `On low-screen nights, your Sleep Score averaged ${Math.round(avgLowScore - avgHighScore)} pts higher.`;
    }
  }

  const lateCaffNights = sessions.filter((s) => s.caffeineTiming === 'afternoon' || s.caffeineTiming === 'evening');
  const earlyCaffNights = sessions.filter((s) => s.caffeineTiming === 'none' || s.caffeineTiming === 'morning');

  let caffeineInsight: string | null = null;
  if (lateCaffNights.length >= 1 && earlyCaffNights.length >= 1) {
    const lateAvg = lateCaffNights.reduce((sum, s) => sum + s.sleepScore, 0) / lateCaffNights.length;
    const earlyAvg = earlyCaffNights.reduce((sum, s) => sum + s.sleepScore, 0) / earlyCaffNights.length;
    if (earlyAvg > lateAvg + 2) {
      caffeineInsight = `Skipping afternoon/evening caffeine boosted your average Sleep Score by +${Math.round(earlyAvg - lateAvg)} pts.`;
    } else {
      caffeineInsight = `Your Sleep Score averages ${Math.round(earlyAvg)} with morning/no caffeine vs ${Math.round(lateAvg)} with late caffeine.`;
    }
  }

  const patternInsight =
    screenInsight ||
    caffeineInsight ||
    'Track 2+ nights with different caffeine and screen habits to unlock personal restlessness comparisons.';

  return {
    nightFactorSummary,
    patternInsight,
    screenInsight,
    caffeineInsight,
  };
}

/**
 * Generates a realistic movement/sound timeline for simulated or sample nights.
 */
export function buildSampleTimeline(
  bedtimeTs: number,
  totalMin: number,
  tossesTarget: number,
  noiseTarget: number,
  snoreTarget: number,
  seed: number
): SleepTimelinePoint[] {
  const bucketCount = 16;
  const stepMin = Math.max(1, Math.round(totalMin / bucketCount));
  const points: SleepTimelinePoint[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const offset = i * stepMin;
    const ts = bedtimeTs + offset * 60000;
    const wave = Math.sin((i + seed) * 1.15) * 0.5 + 0.5;
    const isStartOrEnd = i === 0 || i === bucketCount - 1;
    const restlessnessBias = Math.min(1, tossesTarget / 14);
    const movement = Math.round(
      isStartOrEnd
        ? 38 + ((seed + i * 7) % 28)
        : 8 + wave * 34 + restlessnessBias * ((i % 3 === 0 ? 32 : 12))
    );
    const clampedMove = Math.min(96, Math.max(4, movement));
    const sound = Math.min(
      92,
      Math.max(8, Math.round(14 + ((seed * 3 + i * 11) % 24) + (noiseTarget > 3 && i % 4 === 1 ? 36 : 0)))
    );
    const state: 'calm' | 'restless' | 'awake' =
      clampedMove >= 62 ? 'awake' : clampedMove >= 36 ? 'restless' : 'calm';

    points.push({
      label: formatClockTime(ts),
      minuteOffset: offset,
      movement: clampedMove,
      sound,
      state,
      isNoiseEvent: noiseTarget > 0 && i % Math.max(2, Math.floor(bucketCount / Math.max(1, noiseTarget))) === 1,
      isSnoreEvent: snoreTarget > 0 && i >= 3 && i <= 11 && i % Math.max(3, Math.floor(9 / Math.max(1, snoreTarget))) === 0,
    });
  }

  return points;
}

/**
 * Builds 14 or 30 realistic historical Sleep Buddy sessions for sample history & charts.
 */
export function generateSampleSleepSessions(
  days: number = 30,
  sleepTarget: number = 8
): SleepSessionRecord[] {
  const keys = getPastDateKeys(days);
  const sessions: SleepSessionRecord[] = [];

  // Create realistic correlations: nights with over_60 screens or evening caffeine are more restless!
  // Also make the last 4 nights strong (score 80+) so users can immediately see the 3-day Nightcap unlock in sample mode.
  keys.forEach((dateKey, idx) => {
    const isRecentGoodStretch = idx >= keys.length - 4 && idx < keys.length - 1;
    const isToday = idx === keys.length - 1;
    if (isToday) return; // Keep today open for fresh evening/morning logging unless user already logged

    const [y, m, d] = dateKey.split('-').map(Number);
    const wakeDate = new Date(y, m - 1, d, 7, 15, 0);
    const dow = wakeDate.getDay();

    const caffeineTiming: CaffeineTiming = isRecentGoodStretch
      ? idx % 2 === 0
        ? 'none'
        : 'morning'
      : idx % 5 === 0
        ? 'evening'
        : idx % 3 === 0
          ? 'afternoon'
          : idx % 2 === 0
            ? 'morning'
            : 'none';
    const caffeineCups =
      caffeineTiming === 'none' ? 0 : caffeineTiming === 'evening' ? 3 : caffeineTiming === 'afternoon' ? 2 : 1;

    const screenTime: ScreenTimeBeforeBed = isRecentGoodStretch
      ? idx % 2 === 0
        ? 'none'
        : 'under_30'
      : idx % 4 === 0
        ? 'over_60'
        : idx % 3 === 1
          ? '30_60'
          : idx % 2 === 0
            ? 'under_30'
            : 'none';

    const latePenalty = (caffeineTiming === 'evening' ? 1 : 0) + (screenTime === 'over_60' ? 1 : 0);
    const baseHours =
      isRecentGoodStretch
        ? 7.8 + (idx % 2) * 0.4
        : dow === 0 || dow === 6
          ? 8.2 - latePenalty * 0.5
          : 7.4 - latePenalty * 0.7 + ((idx % 3) - 1) * 0.3;

    const totalSleepMin = Math.round(Math.max(310, Math.min(560, baseHours * 60)));
    const timeAwakeMin = Math.round(12 + latePenalty * 14 + (idx % 4) * 4);
    const restlessMin = Math.round(totalSleepMin * (0.12 + latePenalty * 0.08 + (idx % 3) * 0.02));
    const calmMin = Math.max(60, totalSleepMin - restlessMin);
    const tossesAndTurns = Math.round(4 + latePenalty * 5 + (idx % 4));
    const noiseEvents = Math.round(1 + latePenalty * 2 + (idx % 3));
    const snoreEvents = idx % 3 === 0 ? 2 : idx % 2 === 0 ? 1 : 0;

    const wakeTs = wakeDate.getTime();
    const bedtimeTs = wakeTs - (totalSleepMin + timeAwakeMin + 14) * 60000;
    const sleepStartTs = bedtimeTs + (12 + latePenalty * 8) * 60000;

    const morningMood = isRecentGoodStretch ? 5 : Math.max(2, Math.min(5, 4 - latePenalty + (idx % 2)));
    const morningEnergy = isRecentGoodStretch ? 4 + (idx % 2) : Math.max(2, Math.min(5, 4 - latePenalty));

    const sleepScore = calculateSleepScore({
      totalSleepMin,
      sleepTargetHours: sleepTarget,
      calmMin,
      restlessMin,
      timeAwakeMin,
      tossesAndTurns,
      noiseEvents,
      morningMood,
      morningEnergy,
    });

    sessions.push({
      id: `sleep_seed_${dateKey}`,
      date: dateKey,
      bedtimeTs,
      sleepStartTs,
      wakeTs,
      totalSleepMin,
      timeAwakeMin,
      calmMin,
      restlessMin,
      tossesAndTurns,
      noiseEvents,
      snoreEvents,
      caffeineTiming,
      caffeineCups,
      screenTime,
      morningMood,
      morningEnergy,
      sleepScore,
      timeline: buildSampleTimeline(
        bedtimeTs,
        totalSleepMin + timeAwakeMin,
        tossesAndTurns,
        noiseEvents,
        snoreEvents,
        idx + 3
      ),
      usedMotionSensor: true,
      usedMicSensor: true,
    });
  });

  return sessions.reverse();
}

export function createDefaultSleepBuddyState(
  includeSample: boolean = false,
  sleepTarget: number = 8
): SleepBuddyState {
  return {
    sessions: includeSample ? generateSampleSleepSessions(30, sleepTarget) : [],
    defaultGentleAlarmEnabled: true,
    defaultGentleAlarmTime: '07:00',
    equippedOutfit: 'auto',
  };
}

export interface SleepTrendPoint {
  dateKey: string;
  label: string;
  score: number | null;
  hours: number;
  tosses: number;
  restlessMin: number;
  mood: number | null;
  energy: number | null;
}

export function buildSleepTrendSeries(
  sessions: SleepSessionRecord[],
  days: 7 | 30
): SleepTrendPoint[] {
  const keys = getPastDateKeys(days);
  const byDate = new Map<string, SleepSessionRecord>();
  sessions.forEach((s) => {
    if (!byDate.has(s.date)) byDate.set(s.date, s);
  });

  return keys.map((dateKey) => {
    const rec = byDate.get(dateKey);
    const { weekday, dayNum } = formatShortDay(dateKey);
    return {
      dateKey,
      label: days === 7 ? weekday : dayNum,
      score: rec ? rec.sleepScore : null,
      hours: rec ? Number((rec.totalSleepMin / 60).toFixed(1)) : 0,
      tosses: rec ? rec.tossesAndTurns : 0,
      restlessMin: rec ? rec.restlessMin : 0,
      mood: rec?.morningMood ?? null,
      energy: rec?.morningEnergy ?? null,
    };
  });
}

/**
 * Plays a gentle ascending pink-noise/harmonic alarm chime via Web Audio API.
 */
export function playGentleWakeChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.28;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  } catch {
    // Ignore audio context errors
  }
}
