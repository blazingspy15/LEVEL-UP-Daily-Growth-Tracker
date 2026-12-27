import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ACHIEVEMENTS,
  ALL_CHALLENGES,
  CATEGORY_COLORS,
  XP_REWARDS,
  computeLevelInfo,
} from '../lib/constants';
import { getTodayKey } from '../lib/dates';
import {
  isNotificationSupported,
  playChime,
  showNativeNotification,
  vibrate,
} from '../lib/notifications';
import {
  isNativePlatform,
  persistToNativeStorage,
  readFromNativeStorage,
  syncNativeStatusBar,
  syncScheduledReminders,
  triggerNativeHaptic,
} from '../lib/native';
import {
  calculateOverallStreak,
  challengeStateKey,
  completionKey,
  getChallengeProgress,
  getDayHabitSummary,
  getTotalXp,
} from '../lib/stats';
import {
  buildStarterDataFromOnboarding,
  createInitialState,
  loadState,
  makeId,
  parseBackupJson,
  saveState,
} from '../lib/storage';
import type {
  AppState,
  ChallengeDefinition,
  Habit,
  LevelInfo,
  ReflectionMood,
  Skill,
  ToastMessage,
  UserProfile,
  XpSource,
  XpTransaction,
} from '../types';

export interface LevelUpCelebration {
  newLevel: LevelInfo;
}

export interface TimerCompletedSummary {
  minutes: number;
  phase: 'focus' | 'short_break' | 'long_break';
  linkedSkillName?: string;
  linkedHabitTitle?: string;
  xpEarned: number;
}

interface AppContextValue {
  state: AppState;
  todayKey: string;
  totalXp: number;
  levelInfo: LevelInfo;
  overallStreak: ReturnType<typeof calculateOverallStreak>;
  toasts: ToastMessage[];
  levelUp: LevelUpCelebration | null;
  dismissLevelUp: () => void;
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  timerOpen: boolean;
  setTimerOpen: (open: boolean) => void;
  timerSummary: TimerCompletedSummary | null;
  dismissTimerSummary: () => void;
  storageError: string | null;

  // Onboarding
  completeOnboarding: (payload: {
    name: string;
    goals: string[];
    selectedHabitTitles: string[];
    selectedSkillNames: string[];
    customHabits?: string[];
    customSkills?: string[];
    dailyAvailableMinutes: number;
    reminderTime: string;
  }) => void;
  skipOnboarding: () => void;
  reopenOnboarding: () => void;

  // Habits
  addHabit: (habit: Omit<Habit, 'id' | 'createdDate' | 'color'> & { color?: string }) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitCompletion: (habitId: string, dateKey?: string, minutesSpent?: number) => void;
  updateHabitMinutes: (habitId: string, dateKey: string, minutes: number) => void;
  toggleRestDay: (dateKey: string, reason?: string) => void;
  useStreakFreeze: (dateKey: string) => boolean;

  // Skills
  addSkill: (skill: Omit<Skill, 'id' | 'createdDate' | 'milestones'> & { milestoneTitles?: string[] }) => void;
  updateSkill: (id: string, patch: Partial<Omit<Skill, 'milestones'>>) => void;
  deleteSkill: (id: string) => void;
  addMilestone: (skillId: string, title: string) => void;
  toggleMilestone: (skillId: string, milestoneId: string) => void;
  deleteMilestone: (skillId: string, milestoneId: string) => void;
  logLearningSession: (payload: {
    skillId?: string;
    habitId?: string;
    minutes: number;
    note: string;
    date?: string;
    source?: 'manual' | 'timer';
  }) => void;
  deleteSession: (sessionId: string) => void;

  // Challenges
  acceptChallenge: (challenge: ChallengeDefinition) => void;
  claimChallenge: (challenge: ChallengeDefinition) => void;

  // Daily Reflection Journal
  saveReflection: (payload: {
    mood: ReflectionMood;
    wins: string;
    lesson: string;
    tomorrowFocus: string;
    date?: string;
  }) => void;
  reflectionOpen: boolean;
  setReflectionOpen: (open: boolean) => void;

  // Profile & Backup
  updateProfile: (patch: Partial<UserProfile>) => void;
  importBackup: (json: string) => void;
  resetAllData: () => void;

  // Focus Timer
  setTimerConfig: (patch: Partial<AppState['timer']>) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  skipTimerPhase: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function appendUniqueXp(
  ledger: XpTransaction[],
  dedupeKey: string,
  amount: number,
  source: XpSource,
  label: string,
  date: string
): { ledger: XpTransaction[]; added: boolean } {
  if (amount <= 0) return { ledger, added: false };
  if (ledger.some((tx) => tx.dedupeKey === dedupeKey)) {
    return { ledger, added: false };
  }
  const tx: XpTransaction = {
    id: makeId('xp'),
    dedupeKey,
    amount,
    source,
    label,
    date,
    createdAt: new Date().toISOString(),
  };
  return { ledger: [tx, ...ledger], added: true };
}

function evaluateAchievementsAndBonuses(
  prevState: AppState,
  todayKey: string
): {
  nextState: AppState;
  newAchievements: string[];
  bonusXpAdded: number;
  freezesEarned: number;
} {
  let ledger = [...prevState.xpLedger];
  let bonusXpAdded = 0;
  let freezesEarned = 0;
  const achievements = { ...prevState.achievements };
  const newAchievements: string[] = [];

  // 1) Daily all-missions bonus XP (once per day)
  const todaySummary = getDayHabitSummary({ ...prevState, xpLedger: ledger }, todayKey);
  if (todaySummary.scheduled > 0 && todaySummary.completed === todaySummary.scheduled) {
    const res = appendUniqueXp(
      ledger,
      `daily_bonus::${todayKey}`,
      XP_REWARDS.ALL_DAILY_MISSIONS,
      'daily_bonus',
      'All daily missions completed',
      todayKey
    );
    if (res.added) {
      ledger = res.ledger;
      bonusXpAdded += XP_REWARDS.ALL_DAILY_MISSIONS;
    }
  }

  // 2) Streak 7-day milestone bonus XP
  const streak = calculateOverallStreak({ ...prevState, xpLedger: ledger }, todayKey);
  if (streak.current >= 7) {
    const milestoneTier = Math.floor(streak.current / 7) * 7;
    const res = appendUniqueXp(
      ledger,
      `streak_bonus::${milestoneTier}`,
      XP_REWARDS.STREAK_7_DAYS,
      'streak_bonus',
      `${milestoneTier}-day streak milestone`,
      todayKey
    );
    if (res.added) {
      ledger = res.ledger;
      bonusXpAdded += XP_REWARDS.STREAK_7_DAYS;
    }
  }

  // 3) Achievements evaluation
  const completedHabitsCount = Object.values(prevState.completions).filter((c) => c.completed).length;
  const totalLearningHours =
    prevState.sessions.reduce((sum, s) => sum + s.minutes, 0) / 60;
  const timerSessionsCount = prevState.sessions.filter((s) => s.source === 'timer').length;
  const completedMilestonesCount = prevState.skills.reduce(
    (sum, s) => sum + s.milestones.filter((m) => m.completed).length,
    0
  );
  const levelNow = computeLevelInfo(ledger.reduce((s, t) => s + t.amount, 0)).level;

  const conditionMap: Record<string, boolean> = {
    ach_first_habit: completedHabitsCount >= 1,
    ach_streak_3: streak.longest >= 3,
    ach_streak_7: streak.longest >= 7,
    ach_streak_30: streak.longest >= 30,
    ach_habits_25: completedHabitsCount >= 25,
    ach_hours_10: totalLearningHours >= 10,
    ach_focus_5: timerSessionsCount >= 5,
    ach_milestone_1: completedMilestonesCount >= 1,
    ach_level_3: levelNow >= 3,
    ach_level_5: levelNow >= 5,
  };

  for (const def of ACHIEVEMENTS) {
    if (achievements[def.id]) continue;
    if (conditionMap[def.id]) {
      achievements[def.id] = { id: def.id, unlockedAt: new Date().toISOString() };
      newAchievements.push(def.title);
      const res = appendUniqueXp(
        ledger,
        `achievement::${def.id}`,
        def.xpBonus,
        'achievement',
        `Achievement: ${def.title}`,
        todayKey
      );
      if (res.added) {
        ledger = res.ledger;
        bonusXpAdded += def.xpBonus;
      }
      if (def.grantsFreeze) {
        freezesEarned += 1;
      }
    }
  }

  return {
    nextState: {
      ...prevState,
      xpLedger: ledger,
      achievements,
      profile: {
        ...prevState.profile,
        streakFreezes: Math.min(5, prevState.profile.streakFreezes + freezesEarned),
      },
    },
    newAchievements,
    bonusXpAdded,
    freezesEarned,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpCelebration | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [timerSummary, setTimerSummary] = useState<TimerCompletedSummary | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const nativeHydratedRef = useRef(false);

  const prevLevelRef = useRef<number>(computeLevelInfo(getTotalXp(state)).level);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Hydrate from native Android SharedPreferences if localStorage was wiped
  useEffect(() => {
    if (!isNativePlatform() || nativeHydratedRef.current) return;
    nativeHydratedRef.current = true;
    void readFromNativeStorage().then((raw) => {
      if (!raw) return;
      try {
        const localHasData = Boolean(window.localStorage.getItem('level_up_growth_tracker_v1'));
        if (!localHasData) {
          const restored = parseBackupJson(raw);
          prevLevelRef.current = computeLevelInfo(getTotalXp(restored)).level;
          setState(restored);
        }
      } catch {
        // Ignore malformed native backup
      }
    });
  }, []);

  // Persist to localStorage + mirror to native Android SharedPreferences
  useEffect(() => {
    const ok = saveState(state);
    setStorageError(ok ? null : 'Storage quota full. Please export a backup.');
    if (isNativePlatform()) {
      void persistToNativeStorage(JSON.stringify(state));
    }
  }, [state]);

  // Apply theme class, meta theme-color, & native Android Status Bar
  useEffect(() => {
    const root = document.documentElement;
    if (state.profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', state.profile.theme === 'dark' ? '#09090B' : '#F6F7F4');
    }
    void syncNativeStatusBar(state.profile.theme);
  }, [state.profile.theme]);

  // Keep local date fresh across midnight or tab wake-up
  useEffect(() => {
    const checkDate = () => {
      const nowKey = getTodayKey();
      setTodayKey((prev) => (prev === nowKey ? prev : nowKey));
    };
    const id = window.setInterval(checkDate, 30_000);
    window.addEventListener('visibilitychange', checkDate);
    window.addEventListener('focus', checkDate);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('visibilitychange', checkDate);
      window.removeEventListener('focus', checkDate);
    };
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('tst');
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const totalXp = useMemo(() => getTotalXp(state), [state]);
  const levelInfo = useMemo(() => computeLevelInfo(totalXp), [totalXp]);
  const overallStreak = useMemo(
    () => calculateOverallStreak(state, todayKey),
    [state, todayKey]
  );

  // Detect Level Up transition
  useEffect(() => {
    if (levelInfo.level > prevLevelRef.current && state.profile.onboardingCompleted) {
      setLevelUp({ newLevel: levelInfo });
      if (state.profile.soundEnabled) playChime('levelup');
      vibrate([30, 50, 30, 50, 60]);
    }
    prevLevelRef.current = levelInfo.level;
  }, [levelInfo, state.profile.onboardingCompleted, state.profile.soundEnabled]);

  // Sync recurring Android Local Notifications when settings/habits change
  useEffect(() => {
    if (!isNativePlatform() || !state.profile.onboardingCompleted) return;
    void syncScheduledReminders(state.profile, state.habits, overallStreak.current);
  }, [
    state.profile.notificationsEnabled,
    state.profile.reminderTime,
    state.profile.reminderDays,
    state.profile.onboardingCompleted,
    state.habits,
    overallStreak.current,
  ]);

  // Daily reminder checker (runs when app is open)
  useEffect(() => {
    if (!state.profile.notificationsEnabled || !state.profile.onboardingCompleted) return;
    const checkReminder = () => {
      const s = stateRef.current;
      const now = new Date();
      const dow = now.getDay();
      if (!s.profile.reminderDays.includes(dow)) return;
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const nowTime = `${hh}:${mm}`;
      const today = getTodayKey();
      const summary = getDayHabitSummary(s, today);
      if (
        nowTime === s.profile.reminderTime &&
        s.profile.lastReminderSentDate !== today &&
        summary.scheduled > summary.completed
      ) {
        const streak = calculateOverallStreak(s, today).current;
        const body =
          streak > 0
            ? `Keep your ${streak}-day streak alive! ${summary.scheduled - summary.completed} mission(s) left today.`
            : `Your daily missions are waiting. Aim to be 1% better today.`;
        void showNativeNotification('LEVEL UP Reminder', body);
        setState((prev) => ({
          ...prev,
          profile: { ...prev.profile, lastReminderSentDate: today },
        }));
      }
      // Check individual habit reminders
      for (const h of s.habits) {
        if (
          !h.archived &&
          h.reminderEnabled &&
          h.reminderTime === nowTime &&
          !s.completions[completionKey(h.id, today)]?.completed
        ) {
          void showNativeNotification('Time to LEVEL UP', `Time for "${h.title}" (${h.targetMinutes} min).`);
        }
      }
    };
    const id = window.setInterval(checkReminder, 45_000);
    return () => window.clearInterval(id);
  }, [state.profile.notificationsEnabled, state.profile.onboardingCompleted]);

  // Focus timer completion handler
  const handleTimerFinished = useCallback(
    (snapshot: AppState['timer']) => {
      const today = getTodayKey();
      const mins = Math.max(1, Math.round(snapshot.durationSeconds / 60));
      const isFocus = snapshot.phase === 'focus';

      if (stateRef.current.profile.soundEnabled) playChime('timer');
      vibrate([40, 60, 40]);

      if (
        isNotificationSupported() &&
        Notification.permission === 'granted' &&
        stateRef.current.profile.notificationsEnabled
      ) {
        void showNativeNotification(
          isFocus ? 'Focus session complete!' : 'Break finished!',
          isFocus
            ? `Great work! You focused for ${mins} minutes.`
            : 'Ready to dive back into your next focus session?'
        );
      }

      if (isFocus) {
        const skill = snapshot.linkedSkillId
          ? stateRef.current.skills.find((k) => k.id === snapshot.linkedSkillId)
          : undefined;
        const habit = snapshot.linkedHabitId
          ? stateRef.current.habits.find((h) => h.id === snapshot.linkedHabitId)
          : undefined;

        const sessionId = makeId('ses');
        setState((prev) => {
          const newSession = {
            id: sessionId,
            skillId: skill?.id,
            habitId: habit?.id,
            date: today,
            minutes: mins,
            note: skill
              ? `Focus timer: ${skill.name}`
              : habit
              ? `Focus timer: ${habit.title}`
              : 'Deep focus session',
            source: 'timer' as const,
            createdAt: new Date().toISOString(),
          };
          const completions = { ...prev.completions };
          let ledger = [...prev.xpLedger];

          // Award focus session XP (unique per session id)
          ledger = appendUniqueXp(
            ledger,
            `focus::${sessionId}`,
            XP_REWARDS.FOCUS_SESSION,
            'focus',
            `Focus session (${mins}m)`,
            today
          ).ledger;

          // If linked to habit, update minutes & auto-mark completed if not already
          if (habit) {
            const key = completionKey(habit.id, today);
            const existing = completions[key];
            completions[key] = {
              habitId: habit.id,
              date: today,
              completed: true,
              minutesSpent: (existing?.minutesSpent ?? 0) + mins,
              completedAt: new Date().toISOString(),
            };
            ledger = appendUniqueXp(
              ledger,
              `habit::${habit.id}::${today}`,
              habit.xpReward,
              'habit',
              habit.title,
              today
            ).ledger;
          }

          // Advance Pomodoro cycle
          const nextRound =
            snapshot.mode === 'pomodoro' ? snapshot.pomodoroRound + 1 : snapshot.pomodoroRound;
          const nextPhase =
            snapshot.mode === 'pomodoro'
              ? snapshot.pomodoroRound % 4 === 0
                ? 'long_break'
                : 'short_break'
              : 'focus';
          const nextDuration =
            snapshot.mode === 'pomodoro'
              ? nextPhase === 'long_break'
                ? 15 * 60
                : 5 * 60
              : snapshot.customMinutes * 60;

          const baseNext: AppState = {
            ...prev,
            sessions: [newSession, ...prev.sessions],
            completions,
            xpLedger: ledger,
            timer: {
              ...prev.timer,
              phase: nextPhase,
              pomodoroRound: nextRound,
              isRunning: false,
              endTimestamp: null,
              durationSeconds: nextDuration,
              remainingSeconds: nextDuration,
            },
          };
          return evaluateAchievementsAndBonuses(baseNext, today).nextState;
        });

        setTimerSummary({
          minutes: mins,
          phase: 'focus',
          linkedSkillName: skill?.name,
          linkedHabitTitle: habit?.title,
          xpEarned: XP_REWARDS.FOCUS_SESSION,
        });
      } else {
        setState((prev) => ({
          ...prev,
          timer: {
            ...prev.timer,
            phase: 'focus',
            isRunning: false,
            endTimestamp: null,
            durationSeconds: prev.timer.mode === 'pomodoro' ? 25 * 60 : prev.timer.customMinutes * 60,
            remainingSeconds: prev.timer.mode === 'pomodoro' ? 25 * 60 : prev.timer.customMinutes * 60,
          },
        }));
        pushToast({
          kind: 'info',
          title: 'Break complete',
          subtitle: 'Ready for your next focus session.',
        });
      }
    },
    [pushToast]
  );

  // Wall-clock accurate timer ticker (works across mobile backgrounding!)
  useEffect(() => {
    if (!state.timer.isRunning || !state.timer.endTimestamp) return;
    const tick = () => {
      const end = stateRef.current.timer.endTimestamp;
      if (!end || !stateRef.current.timer.isRunning) return;
      const rem = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (rem <= 0) {
        handleTimerFinished(stateRef.current.timer);
      } else if (rem !== stateRef.current.timer.remainingSeconds) {
        setState((prev) => ({
          ...prev,
          timer: { ...prev.timer, remainingSeconds: rem },
        }));
      }
    };
    const id = window.setInterval(tick, 500);
    window.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [state.timer.isRunning, state.timer.endTimestamp, handleTimerFinished]);

  // --- ACTIONS ---

  const completeOnboarding = useCallback(
    (payload: {
      name: string;
      goals: string[];
      selectedHabitTitles: string[];
      selectedSkillNames: string[];
      customHabits?: string[];
      customSkills?: string[];
      dailyAvailableMinutes: number;
      reminderTime: string;
    }) => {
      const { habits, skills } = buildStarterDataFromOnboarding({
        selectedHabitTitles: payload.selectedHabitTitles,
        selectedSkillNames: payload.selectedSkillNames,
        customHabits: payload.customHabits,
        customSkills: payload.customSkills,
      });
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          name: payload.name.trim() || 'Explorer',
          goals: payload.goals,
          dailyAvailableMinutes: payload.dailyAvailableMinutes,
          dailyHabitGoal: Math.max(1, habits.length || 4),
          reminderTime: payload.reminderTime || '09:00',
          onboardingCompleted: true,
        },
        habits: prev.habits.length > 0 ? prev.habits : habits,
        skills: prev.skills.length > 0 ? prev.skills : skills,
      }));
      pushToast({
        kind: 'success',
        title: `Welcome, ${payload.name.trim() || 'Explorer'}!`,
        subtitle: "Let's become 1% better today.",
      });
    },
    [pushToast]
  );

  const skipOnboarding = useCallback(() => {
    const { habits, skills } = buildStarterDataFromOnboarding({
      selectedHabitTitles: ['Learn coding', 'Practise chess', 'Read a book', 'Exercise'],
      selectedSkillNames: ['Web Development', 'Chess'],
    });
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        name: prev.profile.name || 'Student',
        onboardingCompleted: true,
      },
      habits: prev.habits.length > 0 ? prev.habits : habits,
      skills: prev.skills.length > 0 ? prev.skills : skills,
    }));
  }, []);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboardingCompleted: false },
    }));
  }, []);

  const addHabit = useCallback(
    (habit: Omit<Habit, 'id' | 'createdDate' | 'color'> & { color?: string }) => {
      const newHabit: Habit = {
        ...habit,
        id: makeId('hab'),
        createdDate: getTodayKey(),
        color: habit.color ?? CATEGORY_COLORS[habit.category],
      };
      setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
      pushToast({ kind: 'success', title: 'Habit created', subtitle: newHabit.title });
    },
    [pushToast]
  );

  const updateHabit = useCallback((id: string, patch: Partial<Habit>) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const deleteHabit = useCallback(
    (id: string) => {
      setState((prev) => {
        const completions = { ...prev.completions };
        for (const k of Object.keys(completions)) {
          if (completions[k].habitId === id) delete completions[k];
        }
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== id),
          completions,
        };
      });
      pushToast({ kind: 'info', title: 'Habit deleted' });
    },
    [pushToast]
  );

  const toggleHabitCompletion = useCallback(
    (habitId: string, dateKey: string = getTodayKey(), minutesSpent?: number) => {
      let toastInfo: Omit<ToastMessage, 'id'> | null = null;
      setState((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;
        const key = completionKey(habitId, dateKey);
        const existing = prev.completions[key];
        const completions = { ...prev.completions };

        if (existing?.completed) {
          // Unchecking removes completion only; XP ledger stays protected against exploit cycling
          delete completions[key];
          return { ...prev, completions };
        }

        completions[key] = {
          habitId,
          date: dateKey,
          completed: true,
          minutesSpent: minutesSpent ?? habit.targetMinutes,
          completedAt: new Date().toISOString(),
        };

        const xpRes = appendUniqueXp(
          prev.xpLedger,
          `habit::${habitId}::${dateKey}`,
          habit.xpReward,
          'habit',
          habit.title,
          dateKey
        );

        const evaluated = evaluateAchievementsAndBonuses(
          { ...prev, completions, xpLedger: xpRes.ledger },
          dateKey
        );

        if (prev.profile.soundEnabled) playChime('complete');
        vibrate(18);
        void triggerNativeHaptic('success');

        if (evaluated.newAchievements.length > 0) {
          toastInfo = {
            kind: 'xp',
            title: `Achievement Unlocked!`,
            subtitle: `${evaluated.newAchievements[0]}${evaluated.freezesEarned > 0 ? ' (+1 Streak Freeze)' : ''}`,
          };
        } else if (xpRes.added) {
          const total = habit.xpReward + evaluated.bonusXpAdded;
          toastInfo = {
            kind: 'xp',
            title: `+${total} XP`,
            subtitle:
              evaluated.bonusXpAdded > 0
                ? `${habit.title} + Daily bonus!`
                : `Completed: ${habit.title}`,
          };
        } else {
          toastInfo = {
            kind: 'success',
            title: `Completed: ${habit.title}`,
            subtitle: 'XP already earned for this day.',
          };
        }

        return evaluated.nextState;
      });
      // Defer toast outside updater
      window.setTimeout(() => {
        if (toastInfo) pushToast(toastInfo);
      }, 0);
    },
    [pushToast]
  );

  const updateHabitMinutes = useCallback(
    (habitId: string, dateKey: string, minutes: number) => {
      setState((prev) => {
        const key = completionKey(habitId, dateKey);
        const existing = prev.completions[key];
        if (!existing) return prev;
        return {
          ...prev,
          completions: {
            ...prev.completions,
            [key]: { ...existing, minutesSpent: Math.max(0, Math.round(minutes)) },
          },
        };
      });
    },
    []
  );

  const toggleRestDay = useCallback(
    (dateKey: string, reason = 'Scheduled recovery') => {
      setState((prev) => {
        const restDays = { ...prev.restDays };
        if (restDays[dateKey]) {
          delete restDays[dateKey];
          pushToast({ kind: 'info', title: 'Rest day removed' });
        } else {
          restDays[dateKey] = reason;
          pushToast({
            kind: 'info',
            title: 'Rest day saved',
            subtitle: 'Your streak stays protected while you recharge.',
          });
        }
        return { ...prev, restDays };
      });
    },
    [pushToast]
  );

  const useStreakFreeze = useCallback(
    (dateKey: string): boolean => {
      let success = false;
      setState((prev) => {
        if (prev.profile.streakFreezes <= 0 || prev.freezeUsedDates[dateKey]) {
          return prev;
        }
        success = true;
        return {
          ...prev,
          freezeUsedDates: { ...prev.freezeUsedDates, [dateKey]: true },
          profile: {
            ...prev.profile,
            streakFreezes: prev.profile.streakFreezes - 1,
          },
        };
      });
      window.setTimeout(() => {
        if (success) {
          pushToast({
            kind: 'success',
            title: 'Streak Freeze applied',
            subtitle: 'Your consistency streak is safe!',
          });
        }
      }, 0);
      return success;
    },
    [pushToast]
  );

  const addSkill = useCallback(
    (skill: Omit<Skill, 'id' | 'createdDate' | 'milestones'> & { milestoneTitles?: string[] }) => {
      const { milestoneTitles, ...rest } = skill;
      const newSkill: Skill = {
        ...rest,
        id: makeId('skl'),
        createdDate: getTodayKey(),
        milestones: (milestoneTitles ?? [])
          .map((t) => t.trim())
          .filter(Boolean)
          .map((title) => ({ id: makeId('mls'), title, completed: false })),
      };
      setState((prev) => ({ ...prev, skills: [...prev.skills, newSkill] }));
      pushToast({ kind: 'success', title: 'Skill added', subtitle: newSkill.name });
    },
    [pushToast]
  );

  const updateSkill = useCallback((id: string, patch: Partial<Omit<Skill, 'milestones'>>) => {
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSkill = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        skills: prev.skills.filter((s) => s.id !== id),
      }));
      pushToast({ kind: 'info', title: 'Skill removed' });
    },
    [pushToast]
  );

  const addMilestone = useCallback((skillId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId
          ? {
              ...s,
              milestones: [
                ...s.milestones,
                { id: makeId('mls'), title: trimmed, completed: false },
              ],
            }
          : s
      ),
    }));
  }, []);

  const toggleMilestone = useCallback(
    (skillId: string, milestoneId: string) => {
      let toastInfo: Omit<ToastMessage, 'id'> | null = null;
      const today = getTodayKey();
      setState((prev) => {
        let justCompleted = false;
        let milestoneTitle = '';
        const skills = prev.skills.map((s) => {
          if (s.id !== skillId) return s;
          return {
            ...s,
            milestones: s.milestones.map((m) => {
              if (m.id !== milestoneId) return m;
              milestoneTitle = m.title;
              if (!m.completed) {
                justCompleted = true;
                return { ...m, completed: true, completedAt: new Date().toISOString() };
              }
              return { ...m, completed: false, completedAt: undefined };
            }),
          };
        });
        let ledger = prev.xpLedger;
        if (justCompleted) {
          const res = appendUniqueXp(
            ledger,
            `milestone::${skillId}::${milestoneId}`,
            XP_REWARDS.MILESTONE,
            'milestone',
            `Milestone: ${milestoneTitle}`,
            today
          );
          ledger = res.ledger;
          if (prev.profile.soundEnabled) playChime('complete');
          vibrate(25);
          toastInfo = {
            kind: 'xp',
            title: res.added ? `+${XP_REWARDS.MILESTONE} XP` : 'Milestone completed',
            subtitle: milestoneTitle,
          };
        }
        return evaluateAchievementsAndBonuses({ ...prev, skills, xpLedger: ledger }, today)
          .nextState;
      });
      window.setTimeout(() => {
        if (toastInfo) pushToast(toastInfo);
      }, 0);
    },
    [pushToast]
  );

  const deleteMilestone = useCallback((skillId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId
          ? { ...s, milestones: s.milestones.filter((m) => m.id !== milestoneId) }
          : s
      ),
    }));
  }, []);

  const logLearningSession = useCallback(
    (payload: {
      skillId?: string;
      habitId?: string;
      minutes: number;
      note: string;
      date?: string;
      source?: 'manual' | 'timer';
    }) => {
      const date = payload.date ?? getTodayKey();
      const mins = Math.max(1, Math.round(payload.minutes));
      const sessionId = makeId('ses');
      let toastInfo: Omit<ToastMessage, 'id'> | null = null;
      setState((prev) => {
        const skill = payload.skillId
          ? prev.skills.find((s) => s.id === payload.skillId)
          : undefined;
        const newSession = {
          id: sessionId,
          skillId: payload.skillId,
          habitId: payload.habitId,
          date,
          minutes: mins,
          note: payload.note.trim(),
          source: payload.source ?? 'manual',
          createdAt: new Date().toISOString(),
        };
        // Scale XP moderately for longer sessions while preventing abuse
        const xpAmount = XP_REWARDS.SKILL_SESSION + (mins >= 60 ? 10 : mins >= 30 ? 5 : 0);
        const xpRes = appendUniqueXp(
          prev.xpLedger,
          `session::${sessionId}`,
          xpAmount,
          'skill_session',
          skill ? `Practised ${skill.name} (${mins}m)` : `Learning session (${mins}m)`,
          date
        );
        if (prev.profile.soundEnabled) playChime('complete');
        vibrate(18);
        void triggerNativeHaptic('success');
        const evaluated = evaluateAchievementsAndBonuses(
          { ...prev, sessions: [newSession, ...prev.sessions], xpLedger: xpRes.ledger },
          date
        );
        toastInfo = {
          kind: 'xp',
          title: `+${xpAmount + evaluated.bonusXpAdded} XP`,
          subtitle: skill
            ? `Logged ${mins}m for ${skill.name}`
            : `Logged ${mins}m learning session`,
        };
        return evaluated.nextState;
      });
      window.setTimeout(() => {
        if (toastInfo) pushToast(toastInfo);
      }, 0);
    },
    [pushToast]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
      }));
      pushToast({ kind: 'info', title: 'Session removed' });
    },
    [pushToast]
  );

  const acceptChallenge = useCallback(
    (challenge: ChallengeDefinition) => {
      const progress = getChallengeProgress(stateRef.current, challenge, getTodayKey());
      const key = challengeStateKey(challenge.id, progress.periodKey);
      setState((prev) => ({
        ...prev,
        challengeStates: {
          ...prev.challengeStates,
          [key]: {
            challengeId: challenge.id,
            periodKey: progress.periodKey,
            accepted: true,
            claimed: prev.challengeStates[key]?.claimed ?? false,
          },
        },
      }));
      pushToast({ kind: 'info', title: 'Challenge accepted!', subtitle: challenge.title });
    },
    [pushToast]
  );

  const claimChallenge = useCallback(
    (challenge: ChallengeDefinition) => {
      const today = getTodayKey();
      let toastInfo: Omit<ToastMessage, 'id'> | null = null;
      setState((prev) => {
        const progress = getChallengeProgress(prev, challenge, today);
        if (!progress.complete) return prev;
        const key = challengeStateKey(challenge.id, progress.periodKey);
        if (prev.challengeStates[key]?.claimed) return prev;

        const xpRes = appendUniqueXp(
          prev.xpLedger,
          `challenge::${key}`,
          challenge.xpReward,
          'challenge',
          `Challenge: ${challenge.title}`,
          today
        );
        if (prev.profile.soundEnabled) playChime('levelup');
        vibrate([20, 40, 20]);
        toastInfo = {
          kind: 'xp',
          title: `+${challenge.xpReward} XP`,
          subtitle: `Challenge complete: ${challenge.title}`,
        };

        return evaluateAchievementsAndBonuses(
          {
            ...prev,
            xpLedger: xpRes.ledger,
            challengeStates: {
              ...prev.challengeStates,
              [key]: {
                challengeId: challenge.id,
                periodKey: progress.periodKey,
                accepted: true,
                claimed: true,
              },
            },
          },
          today
        ).nextState;
      });
      window.setTimeout(() => {
        if (toastInfo) pushToast(toastInfo);
      }, 0);
    },
    [pushToast]
  );

  const saveReflection = useCallback(
    (payload: {
      mood: ReflectionMood;
      wins: string;
      lesson: string;
      tomorrowFocus: string;
      date?: string;
    }) => {
      const date = payload.date ?? getTodayKey();
      let xpAdded = false;
      setState((prev) => {
        const reflections = {
          ...prev.reflections,
          [date]: {
            date,
            mood: payload.mood,
            wins: payload.wins,
            lesson: payload.lesson,
            tomorrowFocus: payload.tomorrowFocus,
            updatedAt: new Date().toISOString(),
          },
        };
        const xpRes = appendUniqueXp(
          prev.xpLedger,
          `reflection::${date}`,
          XP_REWARDS.REFLECTION,
          'reflection',
          'Daily reflection journal',
          date
        );
        xpAdded = xpRes.added;
        if (prev.profile.soundEnabled) playChime('complete');
        vibrate(18);
        void triggerNativeHaptic('success');
        return evaluateAchievementsAndBonuses(
          { ...prev, reflections, xpLedger: xpRes.ledger },
          date
        ).nextState;
      });
      window.setTimeout(() => {
        pushToast(
          xpAdded
            ? {
                kind: 'xp',
                title: `+${XP_REWARDS.REFLECTION} XP`,
                subtitle: 'Daily reflection saved!',
              }
            : {
                kind: 'success',
                title: 'Reflection updated',
                subtitle: 'Self-awareness compounds every day.',
              }
        );
      }, 0);
    },
    [pushToast]
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const importBackup = useCallback(
    (json: string) => {
      const next = parseBackupJson(json);
      prevLevelRef.current = computeLevelInfo(getTotalXp(next)).level;
      setState(next);
      pushToast({
        kind: 'success',
        title: 'Backup restored',
        subtitle: 'All your habits, skills, and streaks are loaded.',
      });
    },
    [pushToast]
  );

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    prevLevelRef.current = 1;
    setState(fresh);
    pushToast({ kind: 'info', title: 'All data cleared' });
  }, [pushToast]);

  // --- FOCUS TIMER ---

  const setTimerConfig = useCallback((patch: Partial<AppState['timer']>) => {
    setState((prev) => {
      const next = { ...prev.timer, ...patch };
      if (!prev.timer.isRunning && (patch.mode || patch.phase || patch.customMinutes !== undefined)) {
        const secs =
          next.mode === 'pomodoro'
            ? next.phase === 'focus'
              ? 25 * 60
              : next.phase === 'short_break'
              ? 5 * 60
              : 15 * 60
            : Math.max(1, next.customMinutes) * 60;
        next.durationSeconds = secs;
        next.remainingSeconds = secs;
        next.endTimestamp = null;
      }
      return { ...prev, timer: next };
    });
  }, []);

  const startTimer = useCallback(() => {
    setState((prev) => {
      const rem = prev.timer.remainingSeconds > 0 ? prev.timer.remainingSeconds : prev.timer.durationSeconds;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          isRunning: true,
          remainingSeconds: rem,
          endTimestamp: Date.now() + rem * 1000,
        },
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    setState((prev) => {
      const rem = prev.timer.endTimestamp
        ? Math.max(0, Math.round((prev.timer.endTimestamp - Date.now()) / 1000))
        : prev.timer.remainingSeconds;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          isRunning: false,
          remainingSeconds: rem,
          endTimestamp: null,
        },
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        isRunning: false,
        endTimestamp: null,
        remainingSeconds: prev.timer.durationSeconds,
      },
    }));
  }, []);

  const skipTimerPhase = useCallback(() => {
    setState((prev) => {
      const nextPhase = prev.timer.phase === 'focus' ? 'short_break' : 'focus';
      const secs =
        prev.timer.mode === 'pomodoro'
          ? nextPhase === 'focus'
            ? 25 * 60
            : 5 * 60
          : Math.max(1, prev.timer.customMinutes) * 60;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          phase: nextPhase,
          isRunning: false,
          endTimestamp: null,
          durationSeconds: secs,
          remainingSeconds: secs,
        },
      };
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      todayKey,
      totalXp,
      levelInfo,
      overallStreak,
      toasts,
      levelUp,
      dismissLevelUp: () => setLevelUp(null),
      dismissToast,
      pushToast,
      timerOpen,
      setTimerOpen,
      timerSummary,
      dismissTimerSummary: () => setTimerSummary(null),
      storageError,
      completeOnboarding,
      skipOnboarding,
      reopenOnboarding,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitCompletion,
      updateHabitMinutes,
      toggleRestDay,
      useStreakFreeze,
      addSkill,
      updateSkill,
      deleteSkill,
      addMilestone,
      toggleMilestone,
      deleteMilestone,
      logLearningSession,
      deleteSession,
      acceptChallenge,
      claimChallenge,
      saveReflection,
      reflectionOpen,
      setReflectionOpen,
      updateProfile,
      importBackup,
      resetAllData,
      setTimerConfig,
      startTimer,
      pauseTimer,
      resetTimer,
      skipTimerPhase,
    }),
    [
      state,
      todayKey,
      totalXp,
      levelInfo,
      overallStreak,
      toasts,
      levelUp,
      dismissToast,
      pushToast,
      timerOpen,
      reflectionOpen,
      timerSummary,
      storageError,
      completeOnboarding,
      skipOnboarding,
      reopenOnboarding,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitCompletion,
      updateHabitMinutes,
      toggleRestDay,
      useStreakFreeze,
      addSkill,
      updateSkill,
      deleteSkill,
      addMilestone,
      toggleMilestone,
      deleteMilestone,
      logLearningSession,
      deleteSession,
      acceptChallenge,
      claimChallenge,
      saveReflection,
      updateProfile,
      importBackup,
      resetAllData,
      setTimerConfig,
      startTimer,
      pauseTimer,
      resetTimer,
      skipTimerPhase,
    ]
  );

  // Keep reference clean for unused export check
  void ALL_CHALLENGES;

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
