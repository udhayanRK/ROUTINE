export type TabId =
  | 'today'
  | 'fitness'
  | 'study'
  | 'habits'
  | 'sleep'
  | 'checkin'
  | 'weekly'
  | 'monthly'
  | 'goals'
  | 'coach';

export interface UserProfile {
  name: string;
  avatar: string;
  onboarded: boolean;
  focusAreas: string[];
  dailyWaterTarget: number;
  dailySleepTarget: number;
  dailyStudyTargetMin: number;
}

export interface DailyTask {
  id: string;
  title: string;
  category: 'habit' | 'workout' | 'study';
  completed: boolean;
  date: string; // YYYY-MM-DD
}

export interface WorkoutLog {
  id: string;
  name: string;
  emoji: string;
  sets: number;
  reps: number;
  durationMin: number;
  date: string; // YYYY-MM-DD
  timestamp: number;
}

export interface BuiltInRoutine {
  id: string;
  name: string;
  emoji: string;
  description: string;
  sets: number;
  reps: number;
  isTimedHold?: boolean;
  holdSeconds?: number;
  restSeconds: number;
  estimatedMin: number;
  difficulty: 'Easy' | 'Medium' | 'Energizing';
}

export interface StudySubject {
  id: string;
  name: string;
  emoji: string;
  color: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  minutes: number;
  date: string; // YYYY-MM-DD
  timestamp: number;
}

export interface CustomHabit {
  id: string;
  title: string;
  emoji: string;
  completedDates: string[]; // YYYY-MM-DD[]
}

export interface DailyHealthLog {
  date: string; // YYYY-MM-DD
  waterGlasses: number;
  sleepHours: number;
  sleepQuality?: 'great' | 'okay' | 'tired';
}

export type GoalMetric = 'study_hours' | 'workouts_count' | 'water_avg' | 'sleep_avg' | 'habits_count';

export interface WeeklyGoal {
  id: string;
  title: string;
  emoji: string;
  metric: GoalMetric;
  target: number;
  unit: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface WeeklySummaryResult {
  weekKey: string; // Monday YYYY-MM-DD
  headline: string;
  recap: string;
  wins: string[];
  improvements: string[];
  nextWeekTips: string[];
  generatedAt: number;
}

export interface MonthlyReportResult {
  monthKey: string; // YYYY-MM
  aiMessage: string;
  generatedAt: number;
}

export interface ReminderSettings {
  weeklyEnabled: boolean;
  weeklyDay: number; // 0 = Sunday .. 6 = Saturday
  weeklyHour: number; // 0-23 (e.g. 18 = 6:00 PM)
  monthlyEnabled: boolean;
  monthlyHour: number; // 0-23 (triggers on last day of month)
  browserNotificationsEnabled: boolean;
  dismissedWeeklyKeys: string[];
  dismissedMonthlyKeys: string[];
  notifiedKeys: string[];
}

export type CheckInColumnKey = 'work' | 'study' | 'reading' | 'planning';

export interface CheckInDayTicks {
  work: boolean;
  study: boolean;
  reading: boolean;
  planning: boolean;
}

export interface CheckInArchive {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  archivedAt: number;
  overallPct: number;
  bestStreak: number;
  perfectDays: number;
  ticksByDate: Record<string, CheckInDayTicks>;
}

export interface CheckInState {
  startDate: string; // YYYY-MM-DD for Day 1
  ticksByDate: Record<string, CheckInDayTicks>;
  archives: CheckInArchive[];
  earnedSevenDayBadge: boolean;
  earnedThirtyDayBadge: boolean;
}

export type CaffeineTiming = 'none' | 'morning' | 'afternoon' | 'evening';
export type ScreenTimeBeforeBed = 'none' | 'under_30' | '30_60' | 'over_60';
export type SleepBuddyOutfit = 'auto' | 'none' | 'nightcap' | 'pajamas' | 'sleepmask' | 'crown';

export interface SleepTimelinePoint {
  label: string;
  minuteOffset: number;
  movement: number; // 0-100 normalized movement intensity
  sound: number; // 0-100 normalized loudness level (numbers only, no audio)
  state: 'calm' | 'restless' | 'awake';
  isNoiseEvent?: boolean;
  isSnoreEvent?: boolean;
}

export interface SleepSessionRecord {
  id: string;
  date: string; // Wake-up date YYYY-MM-DD
  bedtimeTs: number;
  sleepStartTs: number;
  wakeTs: number;
  totalSleepMin: number;
  timeAwakeMin: number;
  calmMin: number;
  restlessMin: number;
  tossesAndTurns: number;
  noiseEvents: number;
  snoreEvents: number;
  caffeineTiming: CaffeineTiming;
  caffeineCups: number;
  screenTime: ScreenTimeBeforeBed;
  morningMood?: number; // 1-5
  morningEnergy?: number; // 1-5
  sleepScore: number; // 0-100
  timeline: SleepTimelinePoint[];
  usedMotionSensor: boolean;
  usedMicSensor: boolean;
  gentleAlarmUsed?: boolean;
  gentleAlarmTarget?: string;
}

export interface SleepBuddyState {
  sessions: SleepSessionRecord[];
  defaultGentleAlarmEnabled: boolean;
  defaultGentleAlarmTime: string; // HH:MM
  equippedOutfit: SleepBuddyOutfit;
}

export interface RoutineState {
  profile: UserProfile;
  theme: 'light' | 'dark';
  dailyTasks: DailyTask[];
  workouts: WorkoutLog[];
  subjects: StudySubject[];
  studySessions: StudySession[];
  customHabits: CustomHabit[];
  healthLogs: Record<string, DailyHealthLog>;
  goals: WeeklyGoal[];
  coachMessages: CoachMessage[];
  celebratedMilestones: Record<string, boolean>;
  weeklySummaries: Record<string, WeeklySummaryResult>;
  monthlyReports: Record<string, MonthlyReportResult>;
  reminders: ReminderSettings;
  checkIn: CheckInState;
  sleepBuddy: SleepBuddyState;
}

export interface BadgeInfo {
  id: string;
  title: string;
  emoji: string;
  description: string;
  unlocked: boolean;
}
