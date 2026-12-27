import {
  APP_STORAGE_KEY,
  CATEGORY_COLORS,
  CURRENT_SCHEMA_VERSION,
  STARTER_HABITS,
  STARTER_SKILLS,
} from './constants';
import { getTodayKey } from './dates';
import type { AppState, Habit, Skill } from '../types';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialState(): AppState {
  const today = getTodayKey();
  return {
    version: CURRENT_SCHEMA_VERSION,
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
        customDays: tpl.customDays,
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

export function loadState(): AppState {
  const fallback = createInitialState();
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const mergedTimer = {
      ...fallback.timer,
      ...(parsed.timer ?? {}),
    };
    // Recalculate remaining time if timer was running when app closed
    if (mergedTimer.isRunning && mergedTimer.endTimestamp) {
      const rem = Math.max(0, Math.round((mergedTimer.endTimestamp - Date.now()) / 1000));
      mergedTimer.remainingSeconds = rem;
    }

    return {
      ...fallback,
      ...parsed,
      version: CURRENT_SCHEMA_VERSION,
      profile: {
        ...fallback.profile,
        ...(parsed.profile ?? {}),
      },
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      completions: parsed.completions && typeof parsed.completions === 'object' ? parsed.completions : {},
      restDays: parsed.restDays && typeof parsed.restDays === 'object' ? parsed.restDays : {},
      freezeUsedDates:
        parsed.freezeUsedDates && typeof parsed.freezeUsedDates === 'object'
          ? parsed.freezeUsedDates
          : {},
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      xpLedger: Array.isArray(parsed.xpLedger) ? parsed.xpLedger : [],
      challengeStates:
        parsed.challengeStates && typeof parsed.challengeStates === 'object'
          ? parsed.challengeStates
          : {},
      achievements:
        parsed.achievements && typeof parsed.achievements === 'object' ? parsed.achievements : {},
      reflections:
        parsed.reflections && typeof parsed.reflections === 'object' ? parsed.reflections : {},
      timer: mergedTimer,
    };
  } catch {
    return fallback;
  }
}

export function saveState(state: AppState): boolean {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'LEVEL UP – Daily Growth Tracker',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseBackupJson(raw: string): AppState {
  const parsed = JSON.parse(raw);
  const candidate = parsed?.data ?? parsed;
  if (!candidate || typeof candidate !== 'object' || !candidate.profile) {
    throw new Error('Invalid backup file format.');
  }
  const fallback = createInitialState();
  return {
    ...fallback,
    ...candidate,
    version: CURRENT_SCHEMA_VERSION,
    profile: { ...fallback.profile, ...candidate.profile },
    habits: Array.isArray(candidate.habits) ? candidate.habits : [],
    skills: Array.isArray(candidate.skills) ? candidate.skills : [],
    sessions: Array.isArray(candidate.sessions) ? candidate.sessions : [],
    xpLedger: Array.isArray(candidate.xpLedger) ? candidate.xpLedger : [],
    completions: candidate.completions ?? {},
    restDays: candidate.restDays ?? {},
    freezeUsedDates: candidate.freezeUsedDates ?? {},
    challengeStates: candidate.challengeStates ?? {},
    achievements: candidate.achievements ?? {},
    reflections: candidate.reflections ?? {},
    timer: fallback.timer,
  };
}
