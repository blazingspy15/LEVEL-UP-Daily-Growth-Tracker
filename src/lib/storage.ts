import {
  APP_STORAGE_KEY,
  CATEGORY_COLORS,
  CURRENT_SCHEMA_VERSION,
  HABIT_CATEGORIES,
  STARTER_HABITS,
  STARTER_SKILLS,
} from './constants';
import { getTodayKey, isValidDateKey } from './dates';
import type {
  AppState,
  Habit,
  HabitCategory,
  HabitCompletion,
  LearningSession,
  ReflectionEntry,
  ReflectionMood,
  ScheduleType,
  Skill,
  XpTransaction,
} from '../types';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

export function createInitialState(today: string = getTodayKey()): AppState {
  return {
    version: CURRENT_SCHEMA_VERSION,
    lastModified: undefined,
    profile: {
      name: '',
      avatarEmoji: '🚀',
      avatarColor: '#A3E635',
      joinedDate: today,
      goals: [],
      dailyAvailableMinutes: 90,
      dailyXpGoal: 60,
      dailyHabitGoal: 4,
      weeklyLearningHoursGoal: 7,
      theme: 'dark',
      weekStart: 'mon',
      timeFormat: '12h',
      notificationsEnabled: false,
      reminderTime: '09:00',
      reminderDays: [1, 2, 3, 4, 5, 6, 0],
      soundEnabled: true,
      streakFreezes: 1,
      onboardingCompleted: false,
    },
    habits: [],
    completions: {},
    restDays: {},
    freezeUsedDates: {},
    skills: [],
    sessions: [],
    xpLedger: [],
    challengeStates: {},
    achievements: {},
    reflections: {},
    timer: {
      mode: 'pomodoro',
      phase: 'focus',
      customMinutes: 25,
      pomodoroRound: 1,
      isRunning: false,
      durationSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      endTimestamp: null,
      linkedSkillId: '',
      linkedHabitId: '',
    },
  };
}

function sanitizeCategory(value: unknown): HabitCategory {
  if (typeof value === 'string' && HABIT_CATEGORIES.includes(value as HabitCategory)) {
    return value as HabitCategory;
  }
  return 'Personal Development';
}

function sanitizeScheduleType(value: unknown): ScheduleType {
  if (value === 'daily' || value === 'weekly' || value === 'custom') return value;
  return 'daily';
}

function sanitizeDays(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = Array.from(
    new Set(value.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6))
  );
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeTimeHHMM(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^\d{2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(':').map(Number);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return value;
  }
  return fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeMood(value: unknown): ReflectionMood {
  if (value === 'great' || value === 'good' || value === 'okay' || value === 'tough') {
    return value;
  }
  return 'good';
}

/**
 * Migrate persisted state from any older schema version up to CURRENT_SCHEMA_VERSION.
 * Preserves all existing user progress cleanly.
 */
export function migrateState(raw: Record<string, unknown>, today: string = getTodayKey()): Record<string, unknown> {
  const version = typeof raw.version === 'number' ? raw.version : 0;
  const next: Record<string, unknown> = { ...raw };

  // v0 / v1 -> v2: ensure reflections map, habit weeklyTarget/customDays defaults, and metadata
  if (version < 2) {
    if (!next.reflections || typeof next.reflections !== 'object' || Array.isArray(next.reflections)) {
      next.reflections = {};
    }
    if (!next.restDays || typeof next.restDays !== 'object' || Array.isArray(next.restDays)) {
      next.restDays = {};
    }
    if (!next.freezeUsedDates || typeof next.freezeUsedDates !== 'object' || Array.isArray(next.freezeUsedDates)) {
      next.freezeUsedDates = {};
    }
    if (!next.challengeStates || typeof next.challengeStates !== 'object' || Array.isArray(next.challengeStates)) {
      next.challengeStates = {};
    }
    if (!next.achievements || typeof next.achievements !== 'object' || Array.isArray(next.achievements)) {
      next.achievements = {};
    }
    if (Array.isArray(next.habits)) {
      next.habits = next.habits.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const h = item as Record<string, unknown>;
        const scheduleType = sanitizeScheduleType(h.scheduleType);
        const customDays = sanitizeDays(h.customDays, [0, 1, 2, 3, 4, 5, 6]);
        return {
          ...h,
          scheduleType,
          customDays,
          weeklyTarget: clampNumber(
            h.weeklyTarget,
            1,
            7,
            scheduleType === 'daily' ? 7 : customDays.length
          ),
          createdDate: isValidDateKey(h.createdDate) ? h.createdDate : today,
        };
      });
    }
    next.version = CURRENT_SCHEMA_VERSION;
  }

  return next;
}

/**
 * Strictly validate and normalize an untrusted state object (from storage or backup import).
 */
export function normalizeState(
  raw: Record<string, unknown>,
  today: string = getTodayKey(),
  options: { preserveTimer?: boolean } = {}
): AppState {
  const migrated = migrateState(raw, today);
  const fallback = createInitialState(today);
  const rawProfile =
    migrated.profile && typeof migrated.profile === 'object' && !Array.isArray(migrated.profile)
      ? (migrated.profile as Record<string, unknown>)
      : {};

  const habits: Habit[] = Array.isArray(migrated.habits)
    ? migrated.habits
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object' && typeof (h as Record<string, unknown>).id === 'string' && typeof (h as Record<string, unknown>).title === 'string'))
        .map((h) => {
          const category = sanitizeCategory(h.category);
          const scheduleType = sanitizeScheduleType(h.scheduleType);
          const customDays = sanitizeDays(h.customDays, [0, 1, 2, 3, 4, 5, 6]);
          return {
            id: String(h.id),
            title: String(h.title).trim() || 'Habit',
            category,
            scheduleType,
            customDays,
            weeklyTarget: Math.round(
              clampNumber(h.weeklyTarget, 1, 7, scheduleType === 'daily' ? 7 : customDays.length)
            ),
            targetMinutes: Math.round(clampNumber(h.targetMinutes, 1, 480, 20)),
            xpReward: Math.round(clampNumber(h.xpReward, 1, 200, 10)),
            reminderEnabled: Boolean(h.reminderEnabled),
            reminderTime:
              typeof h.reminderTime === 'string' ? sanitizeTimeHHMM(h.reminderTime, '08:30') : undefined,
            notes: typeof h.notes === 'string' ? h.notes : undefined,
            color: typeof h.color === 'string' && h.color ? h.color : CATEGORY_COLORS[category],
            createdDate: isValidDateKey(h.createdDate) ? h.createdDate : today,
            archived: Boolean(h.archived),
          };
        })
    : [];

  const completions: Record<string, HabitCompletion> = {};
  if (migrated.completions && typeof migrated.completions === 'object' && !Array.isArray(migrated.completions)) {
    for (const [key, val] of Object.entries(migrated.completions as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      if (typeof rec.habitId !== 'string' || !isValidDateKey(rec.date)) continue;
      completions[key] = {
        habitId: rec.habitId,
        date: rec.date,
        completed: Boolean(rec.completed),
        minutesSpent: Math.max(0, Math.round(clampNumber(rec.minutesSpent, 0, 1440, 0))),
        completedAt: typeof rec.completedAt === 'string' ? rec.completedAt : new Date().toISOString(),
      };
    }
  }

  const restDays: Record<string, string> = {};
  if (migrated.restDays && typeof migrated.restDays === 'object' && !Array.isArray(migrated.restDays)) {
    for (const [dateKey, reason] of Object.entries(migrated.restDays as Record<string, unknown>)) {
      if (isValidDateKey(dateKey) && reason) {
        restDays[dateKey] = typeof reason === 'string' ? reason : 'Rest day';
      }
    }
  }

  const freezeUsedDates: Record<string, boolean> = {};
  if (
    migrated.freezeUsedDates &&
    typeof migrated.freezeUsedDates === 'object' &&
    !Array.isArray(migrated.freezeUsedDates)
  ) {
    for (const [dateKey, active] of Object.entries(migrated.freezeUsedDates as Record<string, unknown>)) {
      if (isValidDateKey(dateKey) && active) {
        freezeUsedDates[dateKey] = true;
      }
    }
  }

  const skills: Skill[] = Array.isArray(migrated.skills)
    ? migrated.skills
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof (s as Record<string, unknown>).id === 'string' && typeof (s as Record<string, unknown>).name === 'string'))
        .map((s) => {
          const category = sanitizeCategory(s.category);
          return {
            id: String(s.id),
            name: String(s.name).trim() || 'Skill',
            category,
            goal: typeof s.goal === 'string' ? s.goal : '',
            targetHours: clampNumber(s.targetHours, 1, 10000, 50),
            color: typeof s.color === 'string' && s.color ? s.color : CATEGORY_COLORS[category],
            createdDate: isValidDateKey(s.createdDate) ? s.createdDate : today,
            milestones: Array.isArray(s.milestones)
              ? s.milestones
                  .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object' && typeof (m as Record<string, unknown>).id === 'string' && typeof (m as Record<string, unknown>).title === 'string'))
                  .map((m) => ({
                    id: String(m.id),
                    title: String(m.title),
                    completed: Boolean(m.completed),
                    completedAt: typeof m.completedAt === 'string' ? m.completedAt : undefined,
                  }))
              : [],
          };
        })
    : [];

  const sessions: LearningSession[] = Array.isArray(migrated.sessions)
    ? migrated.sessions
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof (s as Record<string, unknown>).id === 'string' && isValidDateKey((s as Record<string, unknown>).date)))
        .map((s) => ({
          id: String(s.id),
          skillId: typeof s.skillId === 'string' && s.skillId ? s.skillId : undefined,
          habitId: typeof s.habitId === 'string' && s.habitId ? s.habitId : undefined,
          date: String(s.date),
          minutes: Math.max(1, Math.round(clampNumber(s.minutes, 1, 1440, 15))),
          note: typeof s.note === 'string' ? s.note : '',
          source: s.source === 'timer' ? 'timer' : 'manual',
          createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
        }))
    : [];

  // Deduplicate XP transactions by dedupeKey on load/import to guarantee ledger integrity
  const seenDedupe = new Set<string>();
  const xpLedger: XpTransaction[] = [];
  if (Array.isArray(migrated.xpLedger)) {
    for (const item of migrated.xpLedger) {
      if (!item || typeof item !== 'object') continue;
      const tx = item as Record<string, unknown>;
      if (typeof tx.id !== 'string' || typeof tx.dedupeKey !== 'string') continue;
      if (seenDedupe.has(tx.dedupeKey)) continue;
      seenDedupe.add(tx.dedupeKey);
      xpLedger.push({
        id: tx.id,
        dedupeKey: tx.dedupeKey,
        amount: Math.max(0, Math.round(clampNumber(tx.amount, 0, 5000, 0))),
        source: (typeof tx.source === 'string' ? tx.source : 'habit') as XpTransaction['source'],
        label: typeof tx.label === 'string' ? tx.label : 'XP earned',
        date: isValidDateKey(tx.date) ? tx.date : today,
        createdAt: typeof tx.createdAt === 'string' ? tx.createdAt : new Date().toISOString(),
      });
    }
  }

  const reflections: Record<string, ReflectionEntry> = {};
  if (migrated.reflections && typeof migrated.reflections === 'object' && !Array.isArray(migrated.reflections)) {
    for (const [key, val] of Object.entries(migrated.reflections as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const r = val as Record<string, unknown>;
      const date = isValidDateKey(r.date) ? r.date : isValidDateKey(key) ? key : null;
      if (!date) continue;
      reflections[date] = {
        date,
        mood: sanitizeMood(r.mood),
        wins: typeof r.wins === 'string' ? r.wins : '',
        lesson: typeof r.lesson === 'string' ? r.lesson : '',
        tomorrowFocus: typeof r.tomorrowFocus === 'string' ? r.tomorrowFocus : '',
        updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
      };
    }
  }

  const challengeStates =
    migrated.challengeStates && typeof migrated.challengeStates === 'object' && !Array.isArray(migrated.challengeStates)
      ? (migrated.challengeStates as AppState['challengeStates'])
      : {};

  const achievements =
    migrated.achievements && typeof migrated.achievements === 'object' && !Array.isArray(migrated.achievements)
      ? (migrated.achievements as AppState['achievements'])
      : {};

  let mergedTimer = fallback.timer;
  if (options.preserveTimer && migrated.timer && typeof migrated.timer === 'object') {
    const t = migrated.timer as Record<string, unknown>;
    const mode = t.mode === 'custom' ? 'custom' : 'pomodoro';
    const phase =
      t.phase === 'short_break' || t.phase === 'long_break' ? t.phase : 'focus';
    const durationSeconds = Math.round(clampNumber(t.durationSeconds, 60, 10800, 25 * 60));
    const endTimestamp =
      typeof t.endTimestamp === 'number' && Number.isFinite(t.endTimestamp)
        ? t.endTimestamp
        : null;
    const isRunning = Boolean(t.isRunning && endTimestamp !== null);
    const remainingSeconds = isRunning && endTimestamp !== null
      ? Math.max(0, Math.round((endTimestamp - Date.now()) / 1000))
      : Math.round(clampNumber(t.remainingSeconds, 0, durationSeconds, durationSeconds));

    mergedTimer = {
      mode,
      phase,
      customMinutes: Math.round(clampNumber(t.customMinutes, 1, 180, 25)),
      pomodoroRound: Math.round(clampNumber(t.pomodoroRound, 1, 999, 1)),
      isRunning,
      durationSeconds,
      remainingSeconds,
      endTimestamp,
      linkedSkillId: typeof t.linkedSkillId === 'string' ? t.linkedSkillId : '',
      linkedHabitId: typeof t.linkedHabitId === 'string' ? t.linkedHabitId : '',
    };
  }

  return {
    version: CURRENT_SCHEMA_VERSION,
    lastModified: typeof migrated.lastModified === 'string' ? migrated.lastModified : undefined,
    profile: {
      name: typeof rawProfile.name === 'string' ? rawProfile.name.slice(0, 60) : fallback.profile.name,
      avatarEmoji: typeof rawProfile.avatarEmoji === 'string' ? rawProfile.avatarEmoji : fallback.profile.avatarEmoji,
      avatarColor: typeof rawProfile.avatarColor === 'string' ? rawProfile.avatarColor : fallback.profile.avatarColor,
      avatarDataUrl: typeof rawProfile.avatarDataUrl === 'string' ? rawProfile.avatarDataUrl : undefined,
      joinedDate: isValidDateKey(rawProfile.joinedDate) ? rawProfile.joinedDate : fallback.profile.joinedDate,
      goals: Array.isArray(rawProfile.goals)
        ? rawProfile.goals.filter((g): g is string => typeof g === 'string')
        : [],
      dailyAvailableMinutes: Math.round(clampNumber(rawProfile.dailyAvailableMinutes, 10, 720, 90)),
      dailyXpGoal: Math.round(clampNumber(rawProfile.dailyXpGoal, 10, 2000, 60)),
      dailyHabitGoal: Math.round(clampNumber(rawProfile.dailyHabitGoal, 1, 50, 4)),
      weeklyLearningHoursGoal: clampNumber(rawProfile.weeklyLearningHoursGoal, 1, 120, 7),
      theme: rawProfile.theme === 'light' ? 'light' : 'dark',
      weekStart: rawProfile.weekStart === 'sun' ? 'sun' : 'mon',
      timeFormat: rawProfile.timeFormat === '24h' ? '24h' : '12h',
      notificationsEnabled: Boolean(rawProfile.notificationsEnabled),
      reminderTime: sanitizeTimeHHMM(rawProfile.reminderTime, '09:00'),
      reminderDays: sanitizeDays(rawProfile.reminderDays, [1, 2, 3, 4, 5, 6, 0]),
      soundEnabled: typeof rawProfile.soundEnabled === 'boolean' ? rawProfile.soundEnabled : true,
      streakFreezes: Math.round(clampNumber(rawProfile.streakFreezes, 0, 10, 1)),
      lastReminderSentDate: isValidDateKey(rawProfile.lastReminderSentDate)
        ? rawProfile.lastReminderSentDate
        : undefined,
      onboardingCompleted: Boolean(rawProfile.onboardingCompleted),
    },
    habits,
    completions,
    restDays,
    freezeUsedDates,
    skills,
    sessions,
    xpLedger,
    challengeStates,
    achievements,
    reflections,
    timer: mergedTimer,
  };
}

export function buildStarterDataFromOnboarding(params: {
  selectedHabitTitles: string[];
  selectedSkillNames: string[];
  customHabits?: string[];
  customSkills?: string[];
}): { habits: Habit[]; skills: Skill[] } {
  const today = getTodayKey();

  const habits: Habit[] = [];
  for (const title of params.selectedHabitTitles) {
    const tpl = STARTER_HABITS.find((h) => h.title === title);
    if (tpl) {
      habits.push({
        id: makeId('hab'),
        title: tpl.title,
        category: tpl.category,
        scheduleType: tpl.scheduleType,
        customDays: [...tpl.customDays],
        weeklyTarget: tpl.scheduleType === 'daily' ? 7 : tpl.customDays.length,
        targetMinutes: tpl.targetMinutes,
        xpReward: tpl.xpReward,
        reminderEnabled: false,
        color: CATEGORY_COLORS[tpl.category],
        createdDate: today,
      });
    }
  }
  for (const custom of params.customHabits ?? []) {
    const trimmed = custom.trim();
    if (!trimmed) continue;
    habits.push({
      id: makeId('hab'),
      title: trimmed,
      category: 'Personal Development',
      scheduleType: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      targetMinutes: 20,
      xpReward: 10,
      reminderEnabled: false,
      color: CATEGORY_COLORS['Personal Development'],
      createdDate: today,
    });
  }

  const skills: Skill[] = [];
  for (const name of params.selectedSkillNames) {
    const tpl = STARTER_SKILLS.find((s) => s.name === name);
    if (tpl) {
      skills.push({
        id: makeId('skl'),
        name: tpl.name,
        category: tpl.category,
        goal: tpl.goal,
        targetHours: tpl.targetHours,
        color: tpl.color,
        createdDate: today,
        milestones: tpl.milestones.map((m) => ({
          id: makeId('mls'),
          title: m,
          completed: false,
        })),
      });
    }
  }
  for (const custom of params.customSkills ?? []) {
    const trimmed = custom.trim();
    if (!trimmed) continue;
    skills.push({
      id: makeId('skl'),
      name: trimmed,
      category: 'Personal Development',
      goal: `Build strong foundations in ${trimmed}`,
      targetHours: 40,
      color: '#38BDF8',
      createdDate: today,
      milestones: [
        { id: makeId('mls'), title: 'Complete core fundamentals', completed: false },
        { id: makeId('mls'), title: 'Finish first practical project', completed: false },
      ],
    });
  }

  return { habits, skills };
}

export function loadStateFromRaw(raw: string | null | undefined, today: string = getTodayKey()): AppState {
  if (!raw) return createInitialState(today);
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Stored data is not a valid JSON object.');
  }
  return normalizeState(parsed as Record<string, unknown>, today, { preserveTimer: true });
}

export function loadState(): AppState {
  const fallback = createInitialState();
  if (!hasLocalStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return fallback;
    return loadStateFromRaw(raw);
  } catch {
    return fallback;
  }
}

export function saveState(state: AppState): boolean {
  if (!hasLocalStorage()) return false;
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function stateRichnessScore(s: AppState): number {
  return (
    s.xpLedger.length * 10 +
    Object.keys(s.completions).length * 5 +
    s.sessions.length * 5 +
    s.habits.length * 3 +
    s.skills.length * 3 +
    Object.keys(s.reflections).length * 4 +
    (s.profile.onboardingCompleted ? 2 : 0)
  );
}

/**
 * Safely resolve which state to hydrate when both localStorage and native
 * Android SharedPreferences may contain data. Never overwrites existing progress
 * with an empty default state.
 */
export function resolveHydratedState(
  localRaw: string | null,
  nativeRaw: string | null,
  today: string = getTodayKey()
): { state: AppState; source: 'local' | 'native' | 'fresh' } {
  let localState: AppState | null = null;
  let nativeState: AppState | null = null;

  if (localRaw) {
    try {
      localState = loadStateFromRaw(localRaw, today);
    } catch {
      localState = null;
    }
  }
  if (nativeRaw) {
    try {
      nativeState = loadStateFromRaw(nativeRaw, today);
    } catch {
      nativeState = null;
    }
  }

  if (localState && nativeState) {
    // Prefer newer lastModified if both carry valid timestamps
    if (localState.lastModified && nativeState.lastModified) {
      if (nativeState.lastModified > localState.lastModified) {
        return { state: nativeState, source: 'native' };
      }
      if (localState.lastModified > nativeState.lastModified) {
        return { state: localState, source: 'local' };
      }
    }
    // Otherwise keep whichever contains more user data
    return stateRichnessScore(nativeState) > stateRichnessScore(localState)
      ? { state: nativeState, source: 'native' }
      : { state: localState, source: 'local' };
  }

  if (nativeState) return { state: nativeState, source: 'native' };
  if (localState) return { state: localState, source: 'local' };
  return { state: createInitialState(today), source: 'fresh' };
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'LEVEL UP – Daily Growth Tracker',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

/**
 * Strictly validate and parse an imported JSON backup file.
 * Throws user-friendly Error messages when validation fails.
 */
export function parseBackupJson(raw: string, today: string = getTodayKey()): AppState {
  if (!raw || !raw.trim()) {
    throw new Error('The selected backup file is empty.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Could not parse JSON. Make sure you selected an unmodified LEVEL UP backup file.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup structure: expected a JSON object.');
  }

  const envelope = parsed as Record<string, unknown>;
  const candidate =
    envelope.data && typeof envelope.data === 'object' && !Array.isArray(envelope.data)
      ? (envelope.data as Record<string, unknown>)
      : envelope;

  if (
    !candidate.profile ||
    typeof candidate.profile !== 'object' ||
    Array.isArray(candidate.profile)
  ) {
    throw new Error('Invalid backup file: missing profile data.');
  }

  const hasRecognizedCollection =
    Array.isArray(candidate.habits) ||
    Array.isArray(candidate.skills) ||
    Array.isArray(candidate.xpLedger) ||
    (candidate.completions && typeof candidate.completions === 'object');

  if (!hasRecognizedCollection) {
    throw new Error('This JSON file does not appear to be a LEVEL UP backup.');
  }

  return normalizeState(candidate, today, { preserveTimer: false });
}
