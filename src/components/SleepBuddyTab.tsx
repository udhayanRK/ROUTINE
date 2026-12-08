import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
  Activity,
  AlarmClock,
  Check,
  Coffee,
  Flame,
  Info,
  Lock,
  Mic,
  Minus,
  Moon,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import {
  CaffeineTiming,
  RoutineState,
  ScreenTimeBeforeBed,
  SleepBuddyOutfit,
  SleepSessionRecord,
  SleepTimelinePoint,
} from '../types';
import { getDateKey } from '../utils/routineData';
import {
  buildSampleTimeline,
  buildSleepTrendSeries,
  CAFFEINE_OPTIONS,
  calculateSleepScore,
  computeCorrelationInsights,
  computeGoodSleepStreak,
  formatClockTime,
  formatDurationHm,
  playGentleWakeChime,
  resolveActiveOutfit,
  SCREEN_TIME_OPTIONS,
  SLEEP_BUDDY_OUTFITS,
  WAKE_MOOD_OPTIONS,
} from '../utils/sleepBuddy';
import { SleepBuddyCharacter, SleepBuddyMood } from './SleepBuddyCharacter';

interface SleepBuddyTabProps {
  state: RoutineState;
  onSaveSleepSession: (session: SleepSessionRecord) => void;
  onUpdateSleepSession: (session: SleepSessionRecord) => void;
  onUpdateSleepSettings: (patch: Partial<RoutineState['sleepBuddy']>) => void;
  onLoadSampleSleepHistory: () => void;
}

interface ActiveSleepRuntime {
  bedtimeTs: number;
  caffeineTiming: CaffeineTiming;
  caffeineCups: number;
  screenTime: ScreenTimeBeforeBed;
  gentleAlarmEnabled: boolean;
  gentleAlarmTime: string;
  usedMotion: boolean;
  usedMic: boolean;
}

interface RawBucket {
  ts: number;
  motionMax: number;
  motionSum: number;
  motionCount: number;
  soundMax: number;
  soundSum: number;
  soundCount: number;
  noiseEvent: boolean;
  snoreEvent: boolean;
}

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getNextAlarmTimestamp(hhmm: string, fromTs: number): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr) || 7;
  const m = Number(mStr) || 0;
  const target = new Date(fromTs);
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= fromTs + 60000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

export const SleepBuddyTab: React.FC<SleepBuddyTabProps> = ({
  state,
  onSaveSleepSession,
  onUpdateSleepSession,
  onUpdateSleepSettings,
  onLoadSampleSleepHistory,
}) => {
  const sleepState = state.sleepBuddy;
  const sleepTarget = state.profile.dailySleepTarget;

  // Before-bed evening check-in form state
  const [caffeineTiming, setCaffeineTiming] = useState<CaffeineTiming>('morning');
  const [caffeineCups, setCaffeineCups] = useState<number>(1);
  const [screenTime, setScreenTime] = useState<ScreenTimeBeforeBed>('under_30');
  const [gentleAlarmEnabled, setGentleAlarmEnabled] = useState<boolean>(
    sleepState.defaultGentleAlarmEnabled
  );
  const [gentleAlarmTime, setGentleAlarmTime] = useState<string>(
    sleepState.defaultGentleAlarmTime || '07:00'
  );

  // Sub-view & overlays
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [activeSleep, setActiveSleep] = useState<ActiveSleepRuntime | null>(null);
  const [pendingMorningId, setPendingMorningId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [trendDays, setTrendDays] = useState<7 | 30>(7);

  // Live overnight HUD state (numbers only)
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [liveTosses, setLiveTosses] = useState(0);
  const [liveNoiseEvents, setLiveNoiseEvents] = useState(0);
  const [liveSnoreEvents, setLiveSnoreEvents] = useState(0);
  const [liveSoundDb, setLiveSoundDb] = useState(0);
  const [liveMoveLevel, setLiveMoveLevel] = useState(0);
  const [gentleAlarmTriggered, setGentleAlarmTriggered] = useState(false);

  // Refs for sensors & cleanup (never stores audio, only numeric counters/buckets)
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const soundIntervalRef = useRef<number | null>(null);
  const clockIntervalRef = useRef<number | null>(null);
  const alarmChimeIntervalRef = useRef<number | null>(null);
  const motionHandlerRef = useRef<((e: DeviceMotionEvent) => void) | null>(null);

  const bucketsRef = useRef<RawBucket[]>([]);
  const currentBucketRef = useRef<RawBucket | null>(null);
  const lastTossTsRef = useRef<number>(0);
  const lastNoiseTsRef = useRef<number>(0);
  const lastSnoreTsRef = useRef<number>(0);
  const snorePulseWindowRef = useRef<number[]>([]);
  const prevMagRef = useRef<number | null>(null);
  const tossCountRef = useRef<number>(0);
  const noiseCountRef = useRef<number>(0);
  const snoreCountRef = useRef<number>(0);
  const alarmTargetTsRef = useRef<number | null>(null);
  const alarmTriggeredRef = useRef<boolean>(false);

  const sessions = sleepState.sessions;
  const streakStats = useMemo(() => computeGoodSleepStreak(sessions), [sessions]);
  const activeOutfit = useMemo(
    () => resolveActiveOutfit(sleepState.equippedOutfit, streakStats.unlockedOutfits),
    [sleepState.equippedOutfit, streakStats.unlockedOutfits]
  );

  // Determine which session is shown in the Night Summary / Morning Check-In card
  const focusedSession = useMemo<SleepSessionRecord | null>(() => {
    if (pendingMorningId) {
      const found = sessions.find((s) => s.id === pendingMorningId);
      if (found) return found;
    }
    if (selectedSessionId) {
      const found = sessions.find((s) => s.id === selectedSessionId);
      if (found) return found;
    }
    return sessions[0] || null;
  }, [sessions, pendingMorningId, selectedSessionId]);

  const insights = useMemo(
    () => computeCorrelationInsights(sessions, focusedSession),
    [sessions, focusedSession]
  );

  const trendSeries = useMemo(
    () => buildSleepTrendSeries(sessions, trendDays),
    [sessions, trendDays]
  );

  // Character mood logic
  const heroBuddyMood: SleepBuddyMood = useMemo(() => {
    if (activeSleep) return 'sleeping';
    if (pendingMorningId && focusedSession) {
      return focusedSession.sleepScore >= 75 ? 'happy' : focusedSession.sleepScore < 65 ? 'restless' : 'sleepy';
    }
    const hour = new Date().getHours();
    if (hour >= 20 || hour < 5) return 'sleepy';
    if (focusedSession) {
      if (focusedSession.sleepScore >= 75) return 'happy';
      if (focusedSession.sleepScore < 65) return 'restless';
    }
    return 'sleepy';
  }, [activeSleep, pendingMorningId, focusedSession]);

  const gridColor = '#2A2A2A';
  const axisColor = '#FFFFFF';
  const tooltipStyle = {
    backgroundColor: '#0A0A0A',
    borderColor: '#E94B6A',
    borderRadius: '12px',
    color: '#FFFFFF',
    fontSize: '12px',
  };

  // --- Sensor & Wake Lock Lifecycle Helpers ---

  const releaseAllSensors = () => {
    if (motionHandlerRef.current && typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', motionHandlerRef.current);
      motionHandlerRef.current = null;
    }
    if (soundIntervalRef.current !== null) {
      window.clearInterval(soundIntervalRef.current);
      soundIntervalRef.current = null;
    }
    if (clockIntervalRef.current !== null) {
      window.clearInterval(clockIntervalRef.current);
      clockIntervalRef.current = null;
    }
    if (alarmChimeIntervalRef.current !== null) {
      window.clearInterval(alarmChimeIntervalRef.current);
      alarmChimeIntervalRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => undefined);
      wakeLockRef.current = null;
    }
    setWakeLockActive(false);
  };

  // Clean up on component unmount
  useEffect(() => {
    return () => {
      releaseAllSensors();
    };
  }, []);

  // Re-acquire Screen Wake Lock if visibility returns during Sleep Mode
  useEffect(() => {
    if (!activeSleep) return;
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && !wakeLockRef.current) {
        try {
          const nav = navigator as Navigator & {
            wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
          };
          if (nav.wakeLock) {
            wakeLockRef.current = await nav.wakeLock.request('screen');
            setWakeLockActive(true);
          }
        } catch {
          setWakeLockActive(false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeSleep]);

  const ensureCurrentBucket = (ts: number): RawBucket => {
    const bucket = currentBucketRef.current;
    // Rotate bucket every 60 seconds (or capture initial bucket immediately)
    if (!bucket || ts - bucket.ts >= 60000) {
      if (bucket) {
        bucketsRef.current.push(bucket);
      }
      const next: RawBucket = {
        ts,
        motionMax: 0,
        motionSum: 0,
        motionCount: 0,
        soundMax: 0,
        soundSum: 0,
        soundCount: 0,
        noiseEvent: false,
        snoreEvent: false,
      };
      currentBucketRef.current = next;
      return next;
    }
    return bucket;
  };

  const triggerGentleAlarm = () => {
    if (alarmTriggeredRef.current) return;
    alarmTriggeredRef.current = true;
    setGentleAlarmTriggered(true);
    playGentleWakeChime();
    alarmChimeIntervalRef.current = window.setInterval(() => {
      playGentleWakeChime();
    }, 6500);
  };

  const beginSleepTracking = async (requestSensors: boolean) => {
    setPermissionLoading(true);
    setPermissionNotice(null);

    let usedMotion = false;
    let usedMic = false;
    const notes: string[] = [];

    // 1. Request Screen Wake Lock
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
        setWakeLockActive(true);
      }
    } catch {
      setWakeLockActive(false);
    }

    // 2. Request Motion permission (iOS 13+ requires user-gesture requestPermission)
    if (requestSensors && typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
      try {
        const DME = window.DeviceMotionEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        };
        if (typeof DME.requestPermission === 'function') {
          const perm = await DME.requestPermission();
          usedMotion = perm === 'granted';
          if (!usedMotion) notes.push('Motion permission was declined.');
        } else {
          usedMotion = true;
        }
      } catch {
        notes.push('Motion sensor unavailable in this browser.');
      }
    }

    // 3. Request Microphone permission for Web Audio loudness levels ONLY (zero recording!)
    if (
      requestSensors &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.7;
          source.connect(analyser);

          micStreamRef.current = stream;
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
          usedMic = true;
        } else {
          stream.getTracks().forEach((t) => t.stop());
        }
      } catch {
        notes.push('Microphone permission unavailable or declined (running without sound sensing).');
      }
    }

    // Reset live tracking refs
    const bedtimeTs = Date.now();
    bucketsRef.current = [];
    currentBucketRef.current = {
      ts: bedtimeTs,
      motionMax: 0,
      motionSum: 0,
      motionCount: 0,
      soundMax: 0,
      soundSum: 0,
      soundCount: 0,
      noiseEvent: false,
      snoreEvent: false,
    };
    lastTossTsRef.current = 0;
    lastNoiseTsRef.current = 0;
    lastSnoreTsRef.current = 0;
    snorePulseWindowRef.current = [];
    prevMagRef.current = null;
    tossCountRef.current = 0;
    noiseCountRef.current = 0;
    snoreCountRef.current = 0;
    alarmTriggeredRef.current = false;
    alarmTargetTsRef.current = gentleAlarmEnabled
      ? getNextAlarmTimestamp(gentleAlarmTime, bedtimeTs)
      : null;

    setLiveTosses(0);
    setLiveNoiseEvents(0);
    setLiveSnoreEvents(0);
    setLiveSoundDb(0);
    setLiveMoveLevel(0);
    setGentleAlarmTriggered(false);
    setNowTs(bedtimeTs);

    // Attach devicemotion listener
    if (usedMotion && typeof window !== 'undefined') {
      const handleMotion = (event: DeviceMotionEvent) => {
        const acc = event.accelerationIncludingGravity || event.acceleration;
        if (!acc) return;
        const x = acc.x ?? 0;
        const y = acc.y ?? 0;
        const z = acc.z ?? 0;
        const mag = Math.sqrt(x * x + y * y + z * z);
        const prev = prevMagRef.current;
        prevMagRef.current = mag;
        if (prev === null) return;

        const delta = Math.abs(mag - prev);
        const normalized = Math.min(100, Math.round(delta * 26));
        const ts = Date.now();
        const bucket = ensureCurrentBucket(ts);
        bucket.motionSum += normalized;
        bucket.motionCount += 1;
        if (normalized > bucket.motionMax) bucket.motionMax = normalized;
        setLiveMoveLevel(normalized);

        // Count toss & turn when spike exceeds threshold with 8s cooldown
        if (delta > 1.35 && ts - lastTossTsRef.current > 8000) {
          lastTossTsRef.current = ts;
          tossCountRef.current += 1;
          setLiveTosses(tossCountRef.current);

          // Check gentle wake window (within 30 min of target time + elevated movement)
          if (
            gentleAlarmEnabled &&
            alarmTargetTsRef.current &&
            !alarmTriggeredRef.current &&
            ts >= alarmTargetTsRef.current - 30 * 60000 &&
            ts <= alarmTargetTsRef.current + 5 * 60000
          ) {
            triggerGentleAlarm();
          }
        }
      };
      motionHandlerRef.current = handleMotion;
      window.addEventListener('devicemotion', handleMotion);
    }

    // Attach Web Audio loudness polling (numbers only — zero audio recorded or buffered!)
    if (usedMic && analyserRef.current) {
      const timeData = new Uint8Array(analyserRef.current.fftSize);
      const freqData = new Uint8Array(analyserRef.current.frequencyBinCount);

      soundIntervalRef.current = window.setInterval(() => {
        const analyser = analyserRef.current;
        if (!analyser) return;
        analyser.getByteTimeDomainData(timeData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const centered = (timeData[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        // Convert RMS into approximate room loudness score (0-100)
        const level = Math.min(100, Math.max(0, Math.round(rms * 280)));
        const ts = Date.now();
        const bucket = ensureCurrentBucket(ts);
        bucket.soundSum += level;
        bucket.soundCount += 1;
        if (level > bucket.soundMax) bucket.soundMax = level;
        setLiveSoundDb(level);

        // Detect noisy moment (>48 loudness level with 12s cooldown)
        if (level >= 48 && ts - lastNoiseTsRef.current > 12000) {
          lastNoiseTsRef.current = ts;
          noiseCountRef.current += 1;
          bucket.noiseEvent = true;
          setLiveNoiseEvents(noiseCountRef.current);
        }

        // Detect possible snoring: rhythmic low-frequency pulses (80–450 Hz dominant)
        analyser.getByteFrequencyData(freqData);
        const lowBand = freqData.slice(2, 16).reduce((a, b) => a + b, 0) / 14;
        const highBand = freqData.slice(30, 80).reduce((a, b) => a + b, 0) / 50;
        if (level >= 28 && lowBand > highBand * 1.45) {
          snorePulseWindowRef.current = [
            ...snorePulseWindowRef.current.filter((t) => ts - t < 18000),
            ts,
          ];
          if (snorePulseWindowRef.current.length >= 4 && ts - lastSnoreTsRef.current > 25000) {
            lastSnoreTsRef.current = ts;
            snoreCountRef.current += 1;
            bucket.snoreEvent = true;
            setLiveSnoreEvents(snoreCountRef.current);
          }
        }
      }, 600);
    }

    // 1-second dim clock + alarm check
    clockIntervalRef.current = window.setInterval(() => {
      const t = Date.now();
      setNowTs(t);
      if (
        gentleAlarmEnabled &&
        alarmTargetTsRef.current &&
        !alarmTriggeredRef.current &&
        t >= alarmTargetTsRef.current
      ) {
        triggerGentleAlarm();
      }
    }, 1000);

    // Save preferred gentle alarm settings
    onUpdateSleepSettings({
      defaultGentleAlarmEnabled: gentleAlarmEnabled,
      defaultGentleAlarmTime: gentleAlarmTime,
    });

    if (notes.length > 0) {
      setPermissionNotice(notes.join(' '));
    }
    setShowPermissionModal(false);
    setPermissionLoading(false);
    setActiveSleep({
      bedtimeTs,
      caffeineTiming,
      caffeineCups: caffeineTiming === 'none' ? 0 : caffeineCups,
      screenTime,
      gentleAlarmEnabled,
      gentleAlarmTime,
      usedMotion,
      usedMic,
    });
  };

  const handleStopSleepMode = () => {
    if (!activeSleep) return;
    const wakeTs = Date.now();

    // Flush active bucket
    if (currentBucketRef.current) {
      bucketsRef.current.push(currentBucketRef.current);
      currentBucketRef.current = null;
    }

    const rawBuckets = bucketsRef.current;
    const elapsedMin = Math.max(1, Math.round((wakeTs - activeSleep.bedtimeTs) / 60000));
    const tosses = tossCountRef.current;
    const noiseEvents = noiseCountRef.current;
    const snoreEvents = snoreCountRef.current;

    // Build timeline points (downsample if > 24 buckets for clean chart rendering)
    let timeline: SleepTimelinePoint[] = [];
    if (rawBuckets.length >= 3) {
      const step = Math.max(1, Math.ceil(rawBuckets.length / 20));
      for (let i = 0; i < rawBuckets.length; i += step) {
        const slice = rawBuckets.slice(i, i + step);
        const avgMove = Math.round(
          slice.reduce((s, b) => s + (b.motionCount > 0 ? b.motionSum / b.motionCount : b.motionMax), 0) /
            slice.length
        );
        const peakMove = Math.max(...slice.map((b) => b.motionMax));
        const movement = Math.min(100, Math.max(4, Math.round(avgMove * 0.5 + peakMove * 0.5)));
        const sound = Math.min(
          100,
          Math.max(
            6,
            Math.round(
              slice.reduce((s, b) => s + (b.soundCount > 0 ? b.soundSum / b.soundCount : b.soundMax), 0) /
                slice.length
            )
          )
        );
        const stateLabel: 'calm' | 'restless' | 'awake' =
          movement >= 62 ? 'awake' : movement >= 34 ? 'restless' : 'calm';

        timeline.push({
          label: formatClockTime(slice[0].ts),
          minuteOffset: Math.round((slice[0].ts - activeSleep.bedtimeTs) / 60000),
          movement,
          sound,
          state: stateLabel,
          isNoiseEvent: slice.some((b) => b.noiseEvent),
          isSnoreEvent: slice.some((b) => b.snoreEvent),
        });
      }
    } else {
      // Short test session (< 3 min): still render a clean timeline using captured live sensor peaks
      const peakMove = Math.max(10, ...rawBuckets.map((b) => b.motionMax), liveMoveLevel);
      const peakSound = Math.max(12, ...rawBuckets.map((b) => b.soundMax), liveSoundDb);
      const points = 8;
      for (let i = 0; i < points; i++) {
        const ts = activeSleep.bedtimeTs + Math.round(((wakeTs - activeSleep.bedtimeTs) * i) / (points - 1));
        const mVal = Math.min(
          100,
          Math.max(6, Math.round(peakMove * (i === 0 || i === points - 1 ? 0.9 : 0.35 + ((i % 3) * 0.18))))
        );
        const sVal = Math.min(100, Math.max(8, Math.round(peakSound * (0.45 + ((i % 2) * 0.3)))));
        timeline.push({
          label: formatClockTime(ts),
          minuteOffset: Math.round((ts - activeSleep.bedtimeTs) / 60000),
          movement: mVal,
          sound: sVal,
          state: mVal >= 62 ? 'awake' : mVal >= 34 ? 'restless' : 'calm',
          isNoiseEvent: noiseEvents > 0 && i === Math.floor(points / 2),
          isSnoreEvent: snoreEvents > 0 && i === Math.floor(points / 2) + 1,
        });
      }
    }

    // Estimate onset latency, awake time, restless vs calm minutes
    const onsetMin = elapsedMin >= 30 ? Math.min(24, 8 + Math.round((timeline[0]?.movement ?? 20) / 5)) : 0;
    const awakeShare = timeline.filter((p) => p.state === 'awake').length / Math.max(1, timeline.length);
    const restlessShare = timeline.filter((p) => p.state === 'restless').length / Math.max(1, timeline.length);

    const timeAwakeMin = Math.round(elapsedMin * awakeShare * 0.65);
    const totalSleepMin = Math.max(1, elapsedMin - onsetMin - timeAwakeMin);
    const restlessMin = Math.min(totalSleepMin, Math.round(totalSleepMin * Math.max(0.08, restlessShare)));
    const calmMin = Math.max(0, totalSleepMin - restlessMin);

    const sleepScore = calculateSleepScore({
      totalSleepMin,
      sleepTargetHours: sleepTarget,
      calmMin,
      restlessMin,
      timeAwakeMin,
      tossesAndTurns: tosses,
      noiseEvents,
    });

    const record: SleepSessionRecord = {
      id: `sleep_${wakeTs}`,
      date: getDateKey(new Date(wakeTs)),
      bedtimeTs: activeSleep.bedtimeTs,
      sleepStartTs: activeSleep.bedtimeTs + onsetMin * 60000,
      wakeTs,
      totalSleepMin,
      timeAwakeMin,
      calmMin,
      restlessMin,
      tossesAndTurns: tosses,
      noiseEvents,
      snoreEvents,
      caffeineTiming: activeSleep.caffeineTiming,
      caffeineCups: activeSleep.caffeineCups,
      screenTime: activeSleep.screenTime,
      sleepScore,
      timeline,
      usedMotionSensor: activeSleep.usedMotion,
      usedMicSensor: activeSleep.usedMic,
      gentleAlarmUsed: activeSleep.gentleAlarmEnabled,
      gentleAlarmTarget: activeSleep.gentleAlarmEnabled ? activeSleep.gentleAlarmTime : undefined,
    };

    releaseAllSensors();
    setActiveSleep(null);
    setGentleAlarmTriggered(false);
    onSaveSleepSession(record);
    setPendingMorningId(record.id);
    setSelectedSessionId(record.id);
  };

  // Helpful 1-tap overnight demo simulator using the user's selected before-bed caffeine & screen choices
  const handleSimulateNight = () => {
    const wakeTs = Date.now();
    const lateCaff = caffeineTiming === 'evening' ? 2 : caffeineTiming === 'afternoon' ? 1 : 0;
    const highScreen = screenTime === 'over_60' ? 2 : screenTime === '30_60' ? 1 : 0;
    const impact = lateCaff + highScreen;

    const totalSleepMin = Math.round(Math.max(330, Math.min(515, (sleepTarget * 60) - impact * 22 + 12)));
    const timeAwakeMin = 10 + impact * 9;
    const restlessMin = Math.round(totalSleepMin * (0.11 + impact * 0.055));
    const calmMin = Math.max(60, totalSleepMin - restlessMin);
    const tossesAndTurns = 4 + impact * 3;
    const noiseEvents = 1 + Math.max(0, impact - 1);
    const snoreEvents = impact >= 2 ? 2 : 1;
    const bedtimeTs = wakeTs - (totalSleepMin + timeAwakeMin + 14) * 60000;
    const sleepStartTs = bedtimeTs + (11 + impact * 5) * 60000;

    const sleepScore = calculateSleepScore({
      totalSleepMin,
      sleepTargetHours: sleepTarget,
      calmMin,
      restlessMin,
      timeAwakeMin,
      tossesAndTurns,
      noiseEvents,
    });

    const record: SleepSessionRecord = {
      id: `sleep_sim_${wakeTs}`,
      date: getDateKey(new Date(wakeTs)),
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
      caffeineCups: caffeineTiming === 'none' ? 0 : caffeineCups,
      screenTime,
      sleepScore,
      timeline: buildSampleTimeline(
        bedtimeTs,
        totalSleepMin + timeAwakeMin,
        tossesAndTurns,
        noiseEvents,
        snoreEvents,
        Math.floor(wakeTs / 1000) % 17
      ),
      usedMotionSensor: true,
      usedMicSensor: true,
      gentleAlarmUsed: gentleAlarmEnabled,
      gentleAlarmTarget: gentleAlarmEnabled ? gentleAlarmTime : undefined,
    };

    onSaveSleepSession(record);
    setPendingMorningId(record.id);
    setSelectedSessionId(record.id);
  };

  const handleUpdateMorningCheckIn = (
    session: SleepSessionRecord,
    mood?: number,
    energy?: number
  ) => {
    const nextMood = mood ?? session.morningMood;
    const nextEnergy = energy ?? session.morningEnergy;
    const updatedScore = calculateSleepScore({
      totalSleepMin: session.totalSleepMin,
      sleepTargetHours: sleepTarget,
      calmMin: session.calmMin,
      restlessMin: session.restlessMin,
      timeAwakeMin: session.timeAwakeMin,
      tossesAndTurns: session.tossesAndTurns,
      noiseEvents: session.noiseEvents,
      morningMood: nextMood,
      morningEnergy: nextEnergy,
    });

    onUpdateSleepSession({
      ...session,
      morningMood: nextMood,
      morningEnergy: nextEnergy,
      sleepScore: updatedScore,
    });
  };

  // Ring geometry for Sleep Score
  const scoreRingR = 44;
  const scoreRingC = 2 * Math.PI * scoreRingR;
  const focusedScore = focusedSession?.sleepScore ?? 0;
  const scoreRingOffset = scoreRingC - (focusedScore / 100) * scoreRingC;

  return (
    <div className="space-y-6">
      {/* Hero Banner with Cute Sleep Buddy Character & Streak Wardrobe Status */}
      <section className="hero-grenadine rounded-3xl p-5 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="bg-black/30 border border-white/25 rounded-3xl p-2 shrink-0">
              <SleepBuddyCharacter mood={heroBuddyMood} outfit={activeOutfit} size={126} />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-white/85 flex items-center justify-center sm:justify-start gap-1.5">
                <Moon className="w-3.5 h-3.5" />
                <span>Sleep Buddy · Overnight Wellness Companion</span>
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {heroBuddyMood === 'happy'
                  ? 'Bright & Rested Morning! ✨'
                  : heroBuddyMood === 'restless'
                    ? 'Take It Gentle Today 🌙'
                    : 'Ready to Wind Down? 🌙'}
              </h1>
              <p className="text-sm text-white/90 max-w-md">
                {heroBuddyMood === 'happy'
                  ? 'Your Sleep Buddy is beaming after a restful night. Keep that streak going!'
                  : heroBuddyMood === 'restless'
                    ? 'A slightly restless night — check your movement timeline & pre-bed habits below.'
                    : 'Log your caffeine and screens before bed, then curl up with Sleep Mode.'}
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/35 border border-white/25 tabular-nums">
                  <Flame className="w-3.5 h-3.5 text-[var(--grenadine-light)] fill-[var(--grenadine-light)]" />
                  <span>{streakStats.currentGoodStreak}-day good sleep streak</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/35 border border-white/25 tabular-nums">
                  <span>🧢 {streakStats.unlockedOutfits.length}/{SLEEP_BUDDY_OUTFITS.length} outfits</span>
                </span>
              </div>
            </div>
          </div>

          {focusedSession && (
            <div className="bg-black/35 border border-white/25 rounded-2xl px-5 py-3.5 text-center shrink-0 min-w-[120px]">
              <p className="text-[11px] font-semibold text-white/80">Last Sleep Score</p>
              <p className="text-3xl font-extrabold font-mono tabular-nums mt-0.5">
                {focusedSession.sleepScore}
                <span className="text-sm font-semibold text-white/75">/100</span>
              </p>
              <p className="text-xs text-white/85 tabular-nums mt-0.5">
                {formatDurationHm(focusedSession.totalSleepMin)}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* MORNING CHECK-IN & NIGHT SUMMARY (highlighted immediately after waking up or for latest night) */}
      {focusedSession && (
        <section
          className={`card-surface rounded-3xl p-5 sm:p-6 space-y-6 ${
            pendingMorningId === focusedSession.id ? 'border-[var(--grenadine)] shadow-[0_0_28px_rgba(233,75,106,0.28)]' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl btn-grenadine flex items-center justify-center shrink-0">
                <Sun className="w-5 h-5 text-white" />
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold text-white">
                    {pendingMorningId === focusedSession.id ? 'Morning Check-In ☀️' : 'Latest Night Summary'}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[var(--bg-black)] border border-white/40 text-[11px] font-bold text-[var(--grenadine-light)]">
                    Estimated, not medical
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] tabular-nums mt-0.5">
                  {focusedSession.date} · Est. sleep {formatClockTime(focusedSession.sleepStartTs)} → {formatClockTime(focusedSession.wakeTs)}
                </p>
              </div>
            </div>

            {sessions.length > 1 && (
              <select
                aria-label="Choose a logged night"
                value={focusedSession.id}
                onChange={(e) => {
                  setPendingMorningId(null);
                  setSelectedSessionId(e.target.value);
                }}
                className="input-grenadine h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer self-start sm:self-auto"
              >
                {sessions.slice(0, 14).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} · Score {s.sleepScore} ({formatDurationHm(s.totalSleepMin)})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Interactive Morning Check-In: Mood (5 emoji options) & Energy (1-5) */}
          <div className="inset-surface rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-white">How do you feel waking up?</p>
              {focusedSession.morningMood && focusedSession.morningEnergy && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--grenadine)] text-white border border-white/80 text-[11px] font-bold">
                  <Check className="w-3 h-3" />
                  <span>Checked in</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Wake-up Mood */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">Wake-up mood</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {WAKE_MOOD_OPTIONS.map((opt) => {
                    const active = focusedSession.morningMood === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleUpdateMorningCheckIn(focusedSession, opt.value, undefined)}
                        className={`min-h-[58px] px-1 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                          active
                            ? 'btn-grenadine border-white/80 scale-[1.02]'
                            : 'bg-[var(--surface-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine)] hover:text-white'
                        }`}
                      >
                        <span className="text-xl leading-none" aria-hidden="true">
                          {opt.emoji}
                        </span>
                        <span className="text-[10px] font-bold leading-none">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Energy Level 1-5 */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">Energy level (1–5)</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const active = focusedSession.morningEnergy === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => handleUpdateMorningCheckIn(focusedSession, undefined, lvl)}
                        className={`min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                          active
                            ? 'btn-grenadine border-white/80 scale-[1.02]'
                            : 'bg-[var(--surface-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine)] hover:text-white'
                        }`}
                      >
                        <span className="text-lg font-extrabold font-mono tabular-nums text-white">{lvl}</span>
                        <span className="text-[10px] font-semibold">
                          {lvl === 1 ? 'Low' : lvl === 3 ? 'Mid' : lvl === 5 ? 'High' : '·'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Sleep Score Ring + Night Summary Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-4 inset-surface rounded-2xl p-5 flex items-center gap-4">
              <div className="relative w-26 h-26 shrink-0">
                <svg className="w-26 h-26 -rotate-90" viewBox="0 0 104 104">
                  <defs>
                    <linearGradient id="sleepScoreRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FF8FA8" />
                      <stop offset="55%" stopColor="#E94B6A" />
                      <stop offset="100%" stopColor="#B0264A" />
                    </linearGradient>
                  </defs>
                  <circle cx="52" cy="52" r={scoreRingR} fill="none" stroke="#2A2A2A" strokeWidth="9" />
                  <circle
                    cx="52"
                    cy="52"
                    r={scoreRingR}
                    fill="none"
                    stroke="url(#sleepScoreRingGrad)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={scoreRingC}
                    strokeDashoffset={scoreRingOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
                    {focusedSession.sleepScore}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-secondary)]">out of 100</span>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-[var(--grenadine-light)]">Sleep Score</p>
                <p className="text-base font-extrabold text-white">
                  {focusedSession.sleepScore >= 85
                    ? 'Restorative Night ✨'
                    : focusedSession.sleepScore >= 75
                      ? 'Good Sleep 🌙'
                      : focusedSession.sleepScore >= 60
                        ? 'Fair Rest ☁️'
                        : 'Restless Night 🌀'}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Target: {sleepTarget}h/night
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="inset-surface rounded-2xl p-3.5">
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">🌙 Total Sleep</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-white mt-1">
                  {formatDurationHm(focusedSession.totalSleepMin)}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
                  Awake: {formatDurationHm(focusedSession.timeAwakeMin)}
                </p>
              </div>

              <div className="inset-surface rounded-2xl p-3.5">
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">✨ Calm vs Restless</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-[var(--grenadine-light)] mt-1">
                  {Math.round(
                    (focusedSession.calmMin /
                      Math.max(1, focusedSession.calmMin + focusedSession.restlessMin)) *
                      100
                  )}
                  % calm
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
                  {formatDurationHm(focusedSession.calmMin)} / {formatDurationHm(focusedSession.restlessMin)}
                </p>
              </div>

              <div className="inset-surface rounded-2xl p-3.5">
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">🌀 Restless Moments</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-white mt-1">
                  {focusedSession.tossesAndTurns}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Tosses & turns
                </p>
              </div>

              <div className="inset-surface rounded-2xl p-3.5">
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">🔊 Noise Events</p>
                <p className="text-xl font-extrabold font-mono tabular-nums text-white mt-1">
                  {focusedSession.noiseEvents}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
                  {focusedSession.snoreEvents} possible snore{focusedSession.snoreEvents === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          </div>

          {/* Estimated Stage-Style Distribution Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">Night Composition (Estimated, not medical)</span>
              <span className="text-[var(--text-secondary)] font-mono tabular-nums">
                Calm {formatDurationHm(focusedSession.calmMin)} · Restless {formatDurationHm(focusedSession.restlessMin)} · Awake {formatDurationHm(focusedSession.timeAwakeMin)}
              </span>
            </div>
            <div className="h-3.5 rounded-full bg-[var(--bg-black)] border border-[var(--border-subtle)] overflow-hidden flex">
              {(() => {
                const denom = Math.max(
                  1,
                  focusedSession.calmMin + focusedSession.restlessMin + focusedSession.timeAwakeMin
                );
                const calmPct = (focusedSession.calmMin / denom) * 100;
                const restPct = (focusedSession.restlessMin / denom) * 100;
                const awakePct = (focusedSession.timeAwakeMin / denom) * 100;
                return (
                  <>
                    <div style={{ width: `${calmPct}%` }} className="bg-[var(--grenadine)] h-full" title="Calm rest" />
                    <div style={{ width: `${restPct}%` }} className="bg-[var(--grenadine-light)] h-full" title="Restless" />
                    <div style={{ width: `${awakePct}%` }} className="bg-white/60 h-full" title="Awake" />
                  </>
                );
              })()}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--grenadine)]" />
                Calm
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--grenadine-light)]" />
                Restless
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-white/60" />
                Awake
              </span>
            </div>
          </div>

          {/* Movement & Sound Timeline Chart */}
          <div className="inset-surface rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Movement & Room Loudness Timeline</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Movement intensity (grenadine) & numeric loudness level (light pink) · Estimated, not medical
                </p>
              </div>
              <span className="text-[11px] font-mono text-[var(--grenadine-light)]">
                No audio recorded
              </span>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={focusedSession.timeline} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sleepMoveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E94B6A" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#E94B6A" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val, name) => [`${val ?? 0}%`, String(name)]}
                  />
                  <Area
                    type="monotone"
                    dataKey="movement"
                    name="Movement"
                    stroke="#E94B6A"
                    strokeWidth={2.5}
                    fill="url(#sleepMoveGrad)"
                  />
                  <Line
                    type="monotone"
                    dataKey="sound"
                    name="Loudness"
                    stroke="#FF8FA8"
                    strokeWidth={1.8}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Caffeine & Screen Time Correlation Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[rgba(233,75,106,0.14)] border border-[var(--grenadine)]/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--grenadine-light)]" />
                <span>Evening Habits & Sleep Impact</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-black)] border border-white/35 text-white">
                  ☕ Caffeine: {focusedSession.caffeineTiming === 'none' ? 'None' : `${focusedSession.caffeineTiming} (${focusedSession.caffeineCups} cup${focusedSession.caffeineCups === 1 ? '' : 's'})`}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-black)] border border-white/35 text-white">
                  📱 Screens: {SCREEN_TIME_OPTIONS.find((o) => o.id === focusedSession.screenTime)?.label}
                </span>
              </div>
            </div>

            <p className="text-sm text-white leading-relaxed">{insights.nightFactorSummary}</p>

            <div className="p-3 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] text-xs text-[var(--grenadine-light)] font-semibold flex items-start gap-2">
              <span aria-hidden="true">💡</span>
              <span>{insights.patternInsight}</span>
            </div>
          </div>
        </section>
      )}

      {/* BEFORE BED (EVENING CHECK-IN) + STREAK WARDROBE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Before Bed Check-In Card */}
        <section className="lg:col-span-7 card-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--grenadine-light)]">Evening Check-In</p>
              <h2 className="text-xl font-extrabold text-white mt-0.5">Before Bed 🌙</h2>
            </div>
            <button
              type="button"
              onClick={handleSimulateNight}
              className="h-9 px-3 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-[11px] font-bold text-[var(--grenadine-light)] cursor-pointer transition-colors"
            >
              Simulate Night
            </button>
          </div>

          {/* Question 1: Caffeine Today */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-white flex items-center gap-2">
                <Coffee className="w-4 h-4 text-[var(--grenadine)]" />
                <span>Caffeine today?</span>
              </label>
              <span className="text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
                {caffeineTiming === 'none' ? '0 cups' : `${caffeineCups} cup${caffeineCups === 1 ? '' : 's'}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CAFFEINE_OPTIONS.map((opt) => {
                const active = caffeineTiming === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCaffeineTiming(opt.id);
                      if (opt.id === 'none') {
                        setCaffeineCups(0);
                      } else if (caffeineCups === 0) {
                        setCaffeineCups(1);
                      }
                    }}
                    className={`min-h-[46px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'btn-grenadine border-white/75'
                        : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine)] hover:text-white'
                    }`}
                  >
                    <span aria-hidden="true">{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {caffeineTiming !== 'none' && (
              <div className="inset-surface rounded-xl px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Number of caffeinated cups
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCaffeineCups((c) => Math.max(1, c - 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white flex items-center justify-center cursor-pointer"
                    aria-label="Decrease caffeine cups"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-6 text-center font-mono font-extrabold text-white tabular-nums">
                    {caffeineCups}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCaffeineCups((c) => Math.min(8, c + 1))}
                    className="w-9 h-9 rounded-lg bg-[var(--surface-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-white flex items-center justify-center cursor-pointer"
                    aria-label="Increase caffeine cups"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Question 2: Screen Time in the Last Hour Before Bed */}
          <div className="space-y-2.5">
            <label className="text-sm font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[var(--grenadine)]" />
              <span>Screen time in the last hour before bed?</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SCREEN_TIME_OPTIONS.map((opt) => {
                const active = screenTime === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScreenTime(opt.id)}
                    className={`min-h-[46px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center text-center transition-all cursor-pointer ${
                      active
                        ? 'btn-grenadine border-white/75'
                        : 'bg-[var(--bg-black)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--grenadine)] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Gentle Alarm Window */}
          <div className="inset-surface rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlarmClock className="w-5 h-5 text-[var(--grenadine-light)] shrink-0" />
                <div>
                  <p className="text-sm font-bold text-white">Gentle Wake Window</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Wake me within 30 min of target when movement is high
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={gentleAlarmEnabled}
                onClick={() => {
                  const next = !gentleAlarmEnabled;
                  setGentleAlarmEnabled(next);
                  onUpdateSleepSettings({ defaultGentleAlarmEnabled: next });
                }}
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer border ${
                  gentleAlarmEnabled
                    ? 'bg-[var(--grenadine)] border-white/60'
                    : 'bg-[var(--surface-black)] border-[var(--border-subtle)]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    gentleAlarmEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {gentleAlarmEnabled && (
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <label htmlFor="gentle-alarm-time" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Target wake time
                </label>
                <input
                  id="gentle-alarm-time"
                  type="time"
                  value={gentleAlarmTime}
                  onChange={(e) => {
                    setGentleAlarmTime(e.target.value);
                    onUpdateSleepSettings({ defaultGentleAlarmTime: e.target.value });
                  }}
                  className="input-grenadine h-10 px-3 rounded-xl font-mono font-bold text-sm"
                />
              </div>
            )}
          </div>

          {/* Big Start Sleep Mode CTA */}
          <button
            type="button"
            onClick={() => {
              setPermissionNotice(null);
              setShowPermissionModal(true);
            }}
            className="w-full h-14 rounded-2xl btn-grenadine font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Moon className="w-5 h-5" />
            <span>Start Sleep Mode</span>
          </button>
        </section>

        {/* Sleep Buddy Streak Wardrobe Card */}
        <section className="lg:col-span-5 card-surface rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--grenadine-light)]">3-Day Good Sleep Rewards</p>
                <h2 className="text-lg font-extrabold text-white">Sleep Buddy Wardrobe 🧢</h2>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-[rgba(233,75,106,0.18)] border border-[var(--grenadine)]/60 text-xs font-mono font-bold text-[var(--grenadine-light)] tabular-nums">
                Best: {streakStats.bestGoodStreak}d
              </span>
            </div>

            {streakStats.nextOutfit ? (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>Next: {streakStats.nextOutfit.emoji} {streakStats.nextOutfit.name}</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {streakStats.currentGoodStreak % 3} / 3 good nights
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--bg-black)] border border-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full progress-grenadine transition-all duration-500"
                    style={{ width: `${Math.max(8, (streakStats.progressToNext / 3) * 100)}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs font-semibold text-[var(--grenadine-light)]">
                🎉 All Sleep Buddy pajamas & nightcaps unlocked!
              </p>
            )}
          </div>

          {/* Live Character Preview */}
          <div className="inset-surface rounded-2xl py-3 flex flex-col items-center justify-center">
            <SleepBuddyCharacter
              mood={heroBuddyMood}
              outfit={activeOutfit}
              size={140}
            />
            <p className="text-xs font-semibold text-[var(--text-secondary)] mt-1">
              {activeOutfit === 'none'
                ? 'Hit a 3-day good sleep streak (score 75+) for your first nightcap!'
                : `Wearing: ${SLEEP_BUDDY_OUTFITS.find((o) => o.id === activeOutfit)?.name}`}
            </p>
          </div>

          {/* Outfit Selector Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {SLEEP_BUDDY_OUTFITS.map((item) => {
              const unlocked = streakStats.unlockedOutfits.some((u) => u.id === item.id);
              const equipped = activeOutfit === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() =>
                    onUpdateSleepSettings({
                      equippedOutfit: (equipped ? 'none' : item.id) as SleepBuddyOutfit,
                    })
                  }
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    unlocked
                      ? equipped
                        ? 'bg-[rgba(233,75,106,0.22)] border-white/80 cursor-pointer'
                        : 'bg-[var(--bg-black)] border-[var(--grenadine)]/45 hover:border-[var(--grenadine)] cursor-pointer'
                      : 'bg-[var(--bg-black)] border-[var(--border-subtle)] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl" aria-hidden="true">{item.emoji}</span>
                    {unlocked ? (
                      <span className="text-[10px] font-bold text-[var(--grenadine-light)]">
                        {equipped ? 'Equipped' : 'Wear'}
                      </span>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    )}
                  </div>
                  <p className="text-xs font-bold text-white mt-1.5 truncate">{item.name}</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">{item.requiredStreak}-day streak</p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 7-DAY & 30-DAY SLEEP TRENDS */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">Sleep Trends 📈</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Track your Sleep Score, duration, restlessness, morning mood, and energy
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {sessions.length < 3 && (
              <button
                type="button"
                onClick={onLoadSampleSleepHistory}
                className="h-10 px-3.5 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[var(--grenadine)]/50 hover:bg-[rgba(233,75,106,0.26)] text-xs font-bold text-[var(--grenadine-light)] cursor-pointer"
              >
                Load 30-Day Sample
              </button>
            )}
            <div className="flex items-center gap-1 p-1 bg-[var(--surface-black)] border border-[var(--border-subtle)] rounded-xl">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTrendDays(days)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    trendDays === days
                      ? 'btn-grenadine'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Sleep Score Chart */}
          <div className="card-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">🌙 Sleep Score</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Score out of 100 (75+ counts toward streak)
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[var(--grenadine-light)]">
                {trendDays}d
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="trendScoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E94B6A" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#E94B6A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={trendDays === 30 ? 4 : 0} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0}/100`, 'Sleep Score']} />
                  <ReferenceLine y={75} stroke="#FFFFFF" strokeOpacity={0.45} strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="score" connectNulls stroke="#E94B6A" strokeWidth={2.5} fill="url(#trendScoreGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Sleep Duration Chart */}
          <div className="card-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">⏱️ Sleep Duration</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Hours slept vs {sleepTarget}h target
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[var(--grenadine-light)]">
                Target {sleepTarget}h
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={trendDays === 30 ? 4 : 0} />
                  <YAxis domain={[0, 11]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} hrs`, 'Sleep']} />
                  <ReferenceLine y={sleepTarget} stroke="#FF8FA8" strokeDasharray="4 4" />
                  <Bar dataKey="hours" fill="#FF8FA8" radius={[6, 6, 2, 2]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Restlessness Chart */}
          <div className="card-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">🌀 Restlessness</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tosses & turns detected each night
                </p>
              </div>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={trendDays === 30 ? 4 : 0} />
                  <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0} tosses`, 'Restlessness']} />
                  <Bar dataKey="tosses" fill="#E94B6A" radius={[6, 6, 2, 2]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Morning Mood & Energy Chart */}
          <div className="card-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">😊 Morning Mood & ⚡ Energy</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Wake-up mood (grenadine) & energy (light pink), 1–5 scale
                </p>
              </div>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} interval={trendDays === 30 ? 4 : 0} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="mood" name="Mood (1–5)" connectNulls stroke="#E94B6A" strokeWidth={2.5} dot={{ r: 3, fill: '#E94B6A' }} />
                  <Line type="monotone" dataKey="energy" name="Energy (1–5)" connectNulls stroke="#FF8FA8" strokeWidth={2.5} dot={{ r: 3, fill: '#FF8FA8' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Required Wellness Disclaimer Note */}
      <p className="text-center text-xs text-[var(--text-secondary)] py-2 flex items-center justify-center gap-1.5">
        <Info className="w-3.5 h-3.5 text-[var(--grenadine-light)] shrink-0" />
        <span>Sleep estimates are for wellness only and are not a medical device.</span>
      </p>

      {/* PERMISSION & BEDSIDE SETUP MODAL (shown only when user taps Start Sleep Mode) */}
      {showPermissionModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !permissionLoading && setShowPermissionModal(false)}
        >
          <div
            className="w-full sm:max-w-md bg-[var(--surface-black)] rounded-t-3xl sm:rounded-3xl border border-[var(--grenadine)]/60 p-6 space-y-5 shadow-[0_0_40px_rgba(233,75,106,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">Bedside Sensor Setup 🌙</h2>
              <button
                type="button"
                disabled={permissionLoading}
                onClick={() => setShowPermissionModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Cancel sleep setup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="inset-surface rounded-2xl p-3.5 flex items-start gap-3">
                <Activity className="w-5 h-5 text-[var(--grenadine)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">Motion Sensor</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Measures subtle mattress movement to count tosses & turns and estimate calm vs. restless periods.
                  </p>
                </div>
              </div>

              <div className="inset-surface rounded-2xl p-3.5 flex items-start gap-3">
                <Mic className="w-5 h-5 text-[var(--grenadine-light)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">Microphone (Loudness Numbers Only)</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Checks room loudness levels to detect noisy moments and possible snoring.{' '}
                    <strong className="text-white">Audio is never recorded or stored</strong> — only numbers.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[rgba(233,75,106,0.16)] border border-[var(--grenadine)]/55 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[var(--grenadine-light)] shrink-0 mt-0.5" />
                <p className="text-xs text-white leading-relaxed">
                  <strong>Placement tip:</strong> Place your phone face-up on the mattress near your pillow, plugged in. Sleep Mode uses Screen Wake Lock on a dim black display.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={permissionLoading}
                onClick={() => void beginSleepTracking(true)}
                className="w-full h-12 rounded-xl btn-grenadine font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                {permissionLoading ? 'Requesting Permissions...' : 'Allow Sensors & Start Sleep Mode'}
              </button>
              <button
                type="button"
                disabled={permissionLoading}
                onClick={() => void beginSleepTracking(false)}
                className="w-full h-11 rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] text-xs font-bold text-[var(--text-secondary)] hover:text-white cursor-pointer"
              >
                Start Without Sensors (Dim Timer Only)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIM OVERNIGHT SLEEP MODE FULLSCREEN OVERLAY */}
      {activeSleep && (
        <div
          className={`fixed inset-0 z-50 bg-[#030303] text-white flex flex-col items-center justify-between px-6 py-10 transition-all ${
            gentleAlarmTriggered ? 'ring-4 ring-inset ring-[var(--grenadine)]' : ''
          }`}
        >
          {/* Dim Top Clock & Status */}
          <div className="text-center space-y-2">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[#7A3548]">
              {gentleAlarmTriggered
                ? 'Gentle Wake Window · Light Movement Detected'
                : 'Sleep Mode Active · Place Phone Near Pillow, Plugged In'}
            </p>
            <p className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-[#E88EA4]/85">
              {formatClockTime(nowTs)}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#8A5A67]">
              Elapsed: {formatElapsed(nowTs - activeSleep.bedtimeTs)}
              {activeSleep.gentleAlarmEnabled && ` · Gentle alarm by ${activeSleep.gentleAlarmTime}`}
            </p>
          </div>

          {/* Center Curled-Up Dim Sleeping Character */}
          <div className="flex flex-col items-center space-y-5">
            <SleepBuddyCharacter
              mood="sleeping"
              outfit={activeOutfit}
              dim={!gentleAlarmTriggered}
              size={220}
            />

            {/* Subtle numeric sensor telemetry (numbers only) */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-mono tabular-nums text-[#9B6A78]">
              <span className="px-3 py-1 rounded-xl bg-[#0D0D0D] border border-[#221419] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#B0264A]" />
                <span>
                  {activeSleep.usedMotion ? `Move ${liveMoveLevel}% · ${liveTosses} tosses` : 'Motion off'}
                </span>
              </span>
              <span className="px-3 py-1 rounded-xl bg-[#0D0D0D] border border-[#221419] flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#B0264A]" />
                <span>
                  {activeSleep.usedMic
                    ? `Level ${liveSoundDb} · ${liveNoiseEvents} noise · ${liveSnoreEvents} snore`
                    : 'Mic off'}
                </span>
              </span>
              {wakeLockActive && (
                <span className="px-2.5 py-1 rounded-xl bg-[#0D0D0D] border border-[#221419] text-[#B0264A]">
                  Wake Lock On
                </span>
              )}
            </div>

            {permissionNotice && (
              <p className="text-[11px] text-[#9E5B6D] max-w-xs text-center">{permissionNotice}</p>
            )}
          </div>

          {/* Bottom "I'm awake" Button */}
          <div className="w-full max-w-sm space-y-3 text-center">
            <button
              type="button"
              onClick={handleStopSleepMode}
              className={`w-full h-14 rounded-2xl font-extrabold text-base cursor-pointer transition-all ${
                gentleAlarmTriggered
                  ? 'btn-grenadine border-2 border-white'
                  : 'bg-[#161616] border border-[#E94B6A]/55 text-[#FF8FA8] hover:bg-[#221218] hover:text-white'
              }`}
            >
              {gentleAlarmTriggered ? "Good Morning — I'm awake! ☀️" : "I'm awake"}
            </button>
            <p className="text-[10px] text-[#66454E]">
              Audio is never recorded · Sleep estimates are for wellness only and are not a medical device.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
