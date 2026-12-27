export type HabitCategory =
  | 'Education'
  | 'Coding & Technology'
  | 'Physical Fitness'
  | 'Mental Health'
  | 'Reading'
  | 'Communication'
  | 'Creativity'
  | 'Personal Development'
  | 'Other';

export type ScheduleType = 'daily' | 'weekly' | 'custom';
export type ThemeMode = 'dark' | 'light';
export type WeekStart = 'mon' | 'sun';
export type TimeFormat = '12h' | '24h';
export type TabId = 'home' | 'habits' | 'skills' | 'progress' | 'profile';
export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export interface UserProfile {
  name: string;
  avatarEmoji: string;
  avatarColor: string;
  avatarDataUrl?: string;
  joinedDate: string; // YYYY-MM-DD local
  goals: string[];
  dailyAvailableMinutes: number;
  dailyXpGoal: number;
  dailyHabitGoal: number;
  weeklyLearningHoursGoal: number;
  theme: ThemeMode;
  weekStart: WeekStart;
  timeFormat: TimeFormat;
  notificationsEnabled: boolean;
  reminderTime: string; // HH:mm
  reminderDays: number[]; // 0=Sun..6=Sat
  soundEnabled: boolean;
  streakFreezes: number;
  lastReminderSentDate?: string;
  onboardingCompleted: boolean;
}

export interface Habit {
  id: string;
  title: string;
  category: HabitCategory;
  scheduleType: ScheduleType;
  customDays: number[]; // 0=Sun..6=Sat
  weeklyTarget: number; // for weekly schedule (1..7)
  targetMinutes: number;
  xpReward: number;
  reminderEnabled: boolean;
  reminderTime?: string; // HH:mm
  notes?: string;
  color: string;
  createdDate: string; // YYYY-MM-DD local
  archived?: boolean;
}

export interface HabitCompletion {
  habitId: string;
  date: string; // YYYY-MM-DD local
  completed: boolean;
  minutesSpent: number;
  completedAt: string; // ISO timestamp
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface Skill {
  id: string;
  name: string;
  category: HabitCategory;
  goal: string;
  targetHours: number;
  color: string;
  createdDate: string; // YYYY-MM-DD local
  milestones: Milestone[];
}

export interface LearningSession {
  id: string;
  skillId?: string;
  habitId?: string;
  date: string; // YYYY-MM-DD local
  minutes: number;
  note: string;
  source: 'manual' | 'timer';
  createdAt: string;
}

export type XpSource =
  | 'habit'
  | 'skill_session'
  | 'daily_bonus'
  | 'streak_bonus'
  | 'challenge'
  | 'milestone'
  | 'focus'
  | 'achievement'
  | 'reflection';

export type ReflectionMood = 'great' | 'good' | 'okay' | 'tough';

export interface ReflectionEntry {
  date: string; // YYYY-MM-DD local
  mood: ReflectionMood;
  wins: string;
  lesson: string;
  tomorrowFocus: string;
  updatedAt: string;
}

export interface XpTransaction {
  id: string;
  dedupeKey: string; // guarantees zero duplicate XP rewards
  amount: number;
  source: XpSource;
  label: string;
  date: string; // YYYY-MM-DD local
  createdAt: string;
}

export interface ChallengeDefinition {
  id: string;
  scope: 'daily' | 'weekly';
  title: string;
  description: string;
  xpReward: number;
  target: number;
  unit: string;
  metric:
    | 'learn_minutes'
    | 'reading_minutes'
    | 'fitness_minutes'
    | 'skill_minutes'
    | 'all_habits_today'
    | 'weekly_learn_minutes'
    | 'weekly_habit_count'
    | 'weekly_reading_streak'
    | 'weekly_milestone';
  icon: string;
}

export interface ChallengeState {
  challengeId: string;
  periodKey: string; // YYYY-MM-DD for daily, YYYY-Www for weekly
  accepted: boolean;
  claimed: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  grantsFreeze?: boolean;
  badgeColor: string;
  icon: string;
  requirementLabel: string;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

export interface FocusTimerState {
  mode: 'pomodoro' | 'custom';
  phase: 'focus' | 'short_break' | 'long_break';
  customMinutes: number;
  pomodoroRound: number;
  isRunning: boolean;
  durationSeconds: number;
  remainingSeconds: number;
  endTimestamp: number | null; // epoch ms when running (accurate across backgrounding!)
  linkedSkillId: string;
  linkedHabitId: string;
}

export interface AppState {
  version: number;
  lastModified?: string; // ISO timestamp for safe local/native hydration comparison
  profile: UserProfile;
  habits: Habit[];
  completions: Record<string, HabitCompletion>; // key: `${habitId}::${date}`
  restDays: Record<string, string>; // key: date, value: optional reason
  freezeUsedDates: Record<string, boolean>; // key: date
  skills: Skill[];
  sessions: LearningSession[];
  xpLedger: XpTransaction[];
  challengeStates: Record<string, ChallengeState>; // key: `${challengeId}::${periodKey}`
  achievements: Record<string, UnlockedAchievement>;
  reflections: Record<string, ReflectionEntry>; // key: date YYYY-MM-DD local
  timer: FocusTimerState;
}

export interface LevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number;
  progressPercent: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  isMax: boolean;
}

export interface ToastMessage {
  id: string;
  kind: 'xp' | 'success' | 'info' | 'warning';
  title: string;
  subtitle?: string;
}
