import type {
  AnalyticsRange,
  AppState,
  ChallengeDefinition,
  Habit,
  Skill,
} from '../types';
import {
  addDays,
  formatDuration,
  getDateRangeKeys,
  getLastNDaysKeys,
  getTodayKey,
  getWeekEndKey,
  getWeekPeriodKey,
  getWeekStartKey,
  isHabitScheduledOnDate,
  timestampToLocalDateKey,
} from './dates';

export function completionKey(habitId: string, dateKey: string): string {
  return `${habitId}::${dateKey}`;
}

export function challengeStateKey(challengeId: string, periodKey: string): string {
  return `${challengeId}::${periodKey}`;
}

export function getTotalXp(state: AppState): number {
  return state.xpLedger.reduce((sum, tx) => sum + tx.amount, 0);
}

export function getXpOnDate(state: AppState, dateKey: string): number {
  return state.xpLedger
    .filter((tx) => tx.date === dateKey)
    .reduce((sum, tx) => sum + tx.amount, 0);
}

export function isHabitCompletedOnDate(
  state: AppState,
  habitId: string,
  dateKey: string
): boolean {
  return Boolean(state.completions[completionKey(habitId, dateKey)]?.completed);
}

export function getWeeklyHabitCount(
  state: AppState,
  habitId: string,
  refDateKey: string
): number {
  const start = getWeekStartKey(refDateKey, state.profile.weekStart);
  const end = addDays(start, 6);
  let count = 0;
  for (const rec of Object.values(state.completions)) {
    if (rec.habitId === habitId && rec.completed && rec.date >= start && rec.date <= end) {
      count++;
    }
  }
  return count;
}

export function getWeeklyHabitCountBeforeDate(
  state: AppState,
  habitId: string,
  dateKey: string
): number {
  const start = getWeekStartKey(dateKey, state.profile.weekStart);
  let count = 0;
  for (const rec of Object.values(state.completions)) {
    if (rec.habitId === habitId && rec.completed && rec.date >= start && rec.date < dateKey) {
      count++;
    }
  }
  return count;
}

/**
 * Determine whether a habit should be shown/counted in Today's Missions on `dateKey`.
 * - Archived habits are ALWAYS excluded.
 * - Daily & custom habits use `isHabitScheduledOnDate`.
 * - Weekly habits are shown until their weeklyTarget is satisfied (OR if already completed on `dateKey`).
 */
export function getScheduledHabitsForDate(state: AppState, dateKey: string): Habit[] {
  return state.habits.filter((h) => {
    if (!isHabitScheduledOnDate(h, dateKey)) return false;
    if (h.scheduleType === 'weekly') {
      const doneOnDate = isHabitCompletedOnDate(state, h.id, dateKey);
      if (doneOnDate) return true;
      const doneBefore = getWeeklyHabitCountBeforeDate(state, h.id, dateKey);
      return doneBefore < h.weeklyTarget;
    }
    return true;
  });
}

export function getDayHabitSummary(
  state: AppState,
  dateKey: string
): {
  scheduled: number;
  completed: number;
  percent: number;
  isRestDay: boolean;
  isFrozen: boolean;
  minutesLogged: number;
} {
  const isRestDay = Boolean(state.restDays[dateKey]);
  const isFrozen = Boolean(state.freezeUsedDates[dateKey]);
  const activeHabits = getScheduledHabitsForDate(state, dateKey);

  // For daily completion percentage, evaluate daily & custom habits + weekly habits
  // that are still due or were completed on this day.
  let completed = 0;
  let scheduled = 0;
  let habitMinutes = 0;

  for (const h of activeHabits) {
    const rec = state.completions[completionKey(h.id, dateKey)];
    const done = Boolean(rec?.completed);
    if (h.scheduleType === 'weekly') {
      // Weekly habits count toward today's ring if completed today OR if the user still
      // has remaining quota this week and is not on a rest day.
      if (done) {
        scheduled++;
        completed++;
        habitMinutes += rec?.minutesSpent || h.targetMinutes;
      } else if (!isRestDay) {
        scheduled++;
      }
    } else {
      scheduled++;
      if (done) {
        completed++;
        habitMinutes += rec?.minutesSpent || h.targetMinutes;
      }
    }
  }

  const sessionMinutes = state.sessions
    .filter((s) => s.date === dateKey)
    .reduce((sum, s) => sum + s.minutes, 0);

  const percent =
    scheduled === 0 ? 0 : Math.min(100, Math.round((completed / scheduled) * 100));

  return {
    scheduled,
    completed,
    percent,
    isRestDay,
    isFrozen,
    minutesLogged: Math.max(habitMinutes, 0) + sessionMinutes,
  };
}

/**
 * Determine whether a habit counts toward today's "all daily missions completed" bonus.
 * Requires every daily/custom habit scheduled today to be done (weekly habits optional
 * unless user also completes them; avoids blocking daily bonus with a 1x/week habit).
 */
export function areAllDailyMissionsDone(state: AppState, dateKey: string): boolean {
  const dailyOrCustom = state.habits.filter(
    (h) => !h.archived && h.scheduleType !== 'weekly' && isHabitScheduledOnDate(h, dateKey)
  );
  if (dailyOrCustom.length === 0) {
    const summary = getDayHabitSummary(state, dateKey);
    return summary.scheduled > 0 && summary.completed === summary.scheduled;
  }
  return dailyOrCustom.every((h) => isHabitCompletedOnDate(state, h.id, dateKey));
}

export function hasActivityOnDate(state: AppState, dateKey: string): boolean {
  const hasHabit = Object.values(state.completions).some(
    (c) => c.date === dateKey && c.completed
  );
  if (hasHabit) return true;
  return state.sessions.some((s) => s.date === dateKey && s.minutes > 0);
}

/**
 * Overall daily consistency streak calculated strictly in local timezone.
 * Rest days & Streak Freeze days preserve the streak without inflating active days.
 */
export function calculateOverallStreak(
  state: AppState,
  todayKey: string = getTodayKey()
): { current: number; longest: number; activeDaysLast7: number; protectedToday: boolean } {
  const allDates = new Set<string>();
  for (const c of Object.values(state.completions)) {
    if (c.completed) allDates.add(c.date);
  }
  for (const s of state.sessions) {
    if (s.minutes > 0) allDates.add(s.date);
  }
  const restDates = state.restDays;
  const freezeDates = state.freezeUsedDates;

  // Current streak: start from today if active/rest/frozen, else yesterday (grace until day ends)
  let cursor = todayKey;
  const todayActive = allDates.has(todayKey);
  const todayProtected = Boolean(restDates[todayKey] || freezeDates[todayKey]);
  if (!todayActive && !todayProtected) {
    cursor = addDays(todayKey, -1);
  }

  let current = 0;
  let guard = 0;
  while (guard < 1800) {
    if (allDates.has(cursor)) {
      current++;
      cursor = addDays(cursor, -1);
    } else if (restDates[cursor] || freezeDates[cursor]) {
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
    guard++;
  }

  // Longest streak across history
  const candidateKeys = Array.from(
    new Set([
      ...allDates,
      ...Object.keys(restDates),
      ...Object.keys(freezeDates),
    ])
  ).sort();

  let longest = 0;
  if (candidateKeys.length > 0) {
    let run = 0;
    let prev: string | null = null;
    for (const d of candidateKeys) {
      if (prev && addDays(prev, 1) !== d) {
        run = 0;
      }
      if (allDates.has(d)) {
        run++;
        if (run > longest) longest = run;
      } else if (restDates[d] || freezeDates[d]) {
        // preserves run without adding active count
      } else {
        run = 0;
      }
      prev = d;
    }
  }

  // Weekly consistency (last 7 local days)
  const last7 = getLastNDaysKeys(7, todayKey);
  const activeDaysLast7 = last7.filter(
    (d) => allDates.has(d) || restDates[d] || freezeDates[d]
  ).length;

  return {
    current,
    longest: Math.max(longest, current),
    activeDaysLast7,
    protectedToday: todayProtected,
  };
}

function calculateWeeklyHabitStreak(
  state: AppState,
  habit: Habit,
  todayKey: string
): { current: number; longest: number; completionRate30d: number } {
  const weekStartOf = (d: string) => getWeekStartKey(d, state.profile.weekStart);
  const createdWeekStart = weekStartOf(habit.createdDate);
  const currentWeekStart = weekStartOf(todayKey);

  const countInWeek = (ws: string): { done: number; protectedDays: number; activeDays: number } => {
    let done = 0;
    let protectedDays = 0;
    let activeDays = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      if (d < habit.createdDate || d > todayKey) continue;
      if (state.restDays[d] || state.freezeUsedDates[d]) {
        protectedDays++;
      } else {
        activeDays++;
      }
      if (isHabitCompletedOnDate(state, habit.id, d)) done++;
    }
    return { done, protectedDays, activeDays };
  };

  const isWeekSuccessful = (ws: string): 'met' | 'protected' | 'missed' => {
    const info = countInWeek(ws);
    if (info.done >= habit.weeklyTarget) return 'met';
    // If every available day in the week was a rest/freeze day, preserve streak
    if (info.activeDays === 0 && info.protectedDays > 0) return 'protected';
    // If habit was created mid-week and target exceeded remaining days, pro-rate down
    if (ws === createdWeekStart && info.done >= Math.min(habit.weeklyTarget, Math.max(1, info.activeDays))) {
      return 'met';
    }
    return 'missed';
  };

  // Current streak (consecutive successful weeks; current week gets grace if still in progress)
  let current = 0;
  let cursorWeek = currentWeekStart;
  const curStatus = isWeekSuccessful(currentWeekStart);
  if (curStatus === 'met') {
    current = 1;
    cursorWeek = addDays(currentWeekStart, -7);
  } else {
    cursorWeek = addDays(currentWeekStart, -7);
  }

  let guard = 0;
  while (guard < 260 && cursorWeek >= createdWeekStart) {
    const st = isWeekSuccessful(cursorWeek);
    if (st === 'met') {
      current++;
      cursorWeek = addDays(cursorWeek, -7);
    } else if (st === 'protected') {
      cursorWeek = addDays(cursorWeek, -7);
    } else {
      break;
    }
    guard++;
  }

  // Longest streak across all weeks
  let longest = 0;
  let run = 0;
  let wk = createdWeekStart;
  guard = 0;
  while (guard < 260 && wk <= currentWeekStart) {
    const st = isWeekSuccessful(wk);
    if (st === 'met') {
      run++;
      if (run > longest) longest = run;
    } else if (st === 'protected') {
      // preserves run
    } else {
      run = 0;
    }
    wk = addDays(wk, 7);
    guard++;
  }

  // 30-day completion rate vs pro-rated weekly target
  const last30 = getLastNDaysKeys(30, todayKey);
  let activeDays = 0;
  let doneCount = 0;
  for (const d of last30) {
    if (d < habit.createdDate) continue;
    if (state.restDays[d] || state.freezeUsedDates[d]) continue;
    activeDays++;
    if (isHabitCompletedOnDate(state, habit.id, d)) doneCount++;
  }
  const expected =
    activeDays === 0 ? 0 : Math.max(1, Math.min(activeDays, Math.ceil((activeDays / 7) * habit.weeklyTarget)));

  return {
    current,
    longest: Math.max(longest, current),
    completionRate30d:
      expected === 0 ? 0 : Math.min(100, Math.round((doneCount / expected) * 100)),
  };
}

export function calculateHabitStreak(
  state: AppState,
  habit: Habit,
  todayKey: string = getTodayKey()
): { current: number; longest: number; completionRate30d: number; unit: 'd' | 'w' } {
  if (habit.scheduleType === 'weekly') {
    const res = calculateWeeklyHabitStreak(state, habit, todayKey);
    return { ...res, unit: 'w' };
  }

  const isDone = (d: string) => isHabitCompletedOnDate(state, habit.id, d);

  let current = 0;
  let cursor = todayKey;
  let guard = 0;

  // If scheduled today and not done yet, allow yesterday to carry streak
  if (
    isHabitScheduledOnDate(habit, todayKey) &&
    !isDone(todayKey) &&
    !state.restDays[todayKey] &&
    !state.freezeUsedDates[todayKey]
  ) {
    cursor = addDays(todayKey, -1);
  }

  while (guard < 730 && cursor >= habit.createdDate) {
    if (state.restDays[cursor] || state.freezeUsedDates[cursor]) {
      cursor = addDays(cursor, -1);
      guard++;
      continue;
    }
    if (isHabitScheduledOnDate(habit, cursor)) {
      if (isDone(cursor)) {
        current++;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    } else {
      cursor = addDays(cursor, -1);
    }
    guard++;
  }

  // Longest streak
  const keys = getDateRangeKeys(habit.createdDate, todayKey);
  let longest = 0;
  let run = 0;
  for (const d of keys) {
    if (state.restDays[d] || state.freezeUsedDates[d]) continue;
    if (isHabitScheduledOnDate(habit, d)) {
      if (isDone(d)) {
        run++;
        if (run > longest) longest = run;
      } else {
        run = 0;
      }
    }
  }

  // 30-day rate (excluding rest/freeze days)
  const last30 = getLastNDaysKeys(30, todayKey);
  let scheduledCount = 0;
  let doneCount = 0;
  for (const d of last30) {
    if (d < habit.createdDate) continue;
    if (state.restDays[d] || state.freezeUsedDates[d]) continue;
    if (isHabitScheduledOnDate(habit, d)) {
      scheduledCount++;
      if (isDone(d)) doneCount++;
    }
  }

  return {
    current,
    longest: Math.max(longest, current),
    completionRate30d:
      scheduledCount === 0 ? 0 : Math.min(100, Math.round((doneCount / scheduledCount) * 100)),
    unit: 'd',
  };
}

export function getSkillStats(
  state: AppState,
  skill: Skill,
  todayKey: string = getTodayKey()
): {
  totalMinutes: number;
  totalHours: number;
  weeklyMinutes: number;
  weeklyHours: number;
  progressPercent: number;
  streak: number;
  sessionCount: number;
  recentSessions: AppState['sessions'];
} {
  const skillSessions = state.sessions
    .filter((s) => s.skillId === skill.id)
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

  const totalMinutes = skillSessions.reduce((sum, s) => sum + s.minutes, 0);
  const totalHours = totalMinutes / 60;

  const weekStart = getWeekStartKey(todayKey, state.profile.weekStart);
  const weeklyMinutes = skillSessions
    .filter((s) => s.date >= weekStart && s.date <= todayKey)
    .reduce((sum, s) => sum + s.minutes, 0);

  const sessionDates = new Set(skillSessions.map((s) => s.date));
  let streak = 0;
  let cursor = sessionDates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let guard = 0;
  while (guard < 730) {
    if (sessionDates.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else if (state.restDays[cursor] || state.freezeUsedDates[cursor]) {
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
    guard++;
  }

  const progressPercent =
    skill.targetHours <= 0
      ? 0
      : Math.min(100, Math.round((totalHours / skill.targetHours) * 100));

  return {
    totalMinutes,
    totalHours,
    weeklyMinutes,
    weeklyHours: weeklyMinutes / 60,
    progressPercent,
    streak,
    sessionCount: skillSessions.length,
    recentSessions: skillSessions,
  };
}

export interface HeatmapDay {
  date: string;
  count: number;
  minutes: number;
  xp: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  isRestDay: boolean;
  isFrozen: boolean;
}

export function buildHeatmapData(
  state: AppState,
  days: number = 364,
  todayKey: string = getTodayKey()
): HeatmapDay[] {
  const keys = getLastNDaysKeys(days, todayKey);
  return keys.map((date) => {
    const habitDone = Object.values(state.completions).filter(
      (c) => c.date === date && c.completed
    ).length;
    const sessionMins = state.sessions
      .filter((s) => s.date === date)
      .reduce((sum, s) => sum + s.minutes, 0);
    const xp = getXpOnDate(state, date);
    const score = habitDone + Math.floor(sessionMins / 20);
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (score >= 5 || xp >= 80) intensity = 4;
    else if (score >= 3 || xp >= 45) intensity = 3;
    else if (score >= 2 || xp >= 20) intensity = 2;
    else if (score >= 1 || sessionMins > 0) intensity = 1;

    return {
      date,
      count: habitDone,
      minutes: sessionMins,
      xp,
      intensity,
      isRestDay: Boolean(state.restDays[date]),
      isFrozen: Boolean(state.freezeUsedDates[date]),
    };
  });
}

export function getChallengeProgress(
  state: AppState,
  challenge: ChallengeDefinition,
  todayKey: string = getTodayKey()
): { current: number; target: number; percent: number; complete: boolean; periodKey: string } {
  const periodKey =
    challenge.scope === 'daily'
      ? todayKey
      : getWeekPeriodKey(todayKey, state.profile.weekStart);

  const weekStart = getWeekStartKey(todayKey, state.profile.weekStart);
  const weekEnd = getWeekEndKey(todayKey, state.profile.weekStart);

  const habitMinutesForMatcher = (
    dateFilter: (d: string) => boolean,
    match: (cat: string, title: string) => boolean
  ) => {
    let mins = 0;
    for (const c of Object.values(state.completions)) {
      if (!c.completed || !dateFilter(c.date)) continue;
      const habit = state.habits.find((h) => h.id === c.habitId);
      if (habit && match(habit.category, habit.title)) {
        mins += c.minutesSpent || habit.targetMinutes;
      }
    }
    return mins;
  };

  const sessionMinutesForMatcher = (
    dateFilter: (d: string) => boolean,
    match: (cat: string, title: string) => boolean
  ) => {
    let mins = 0;
    for (const s of state.sessions) {
      if (!dateFilter(s.date)) continue;
      const skill = s.skillId ? state.skills.find((k) => k.id === s.skillId) : undefined;
      if (skill && match(skill.category, skill.name)) {
        mins += s.minutes;
      } else if (!skill && match('Personal Development', s.note)) {
        mins += s.minutes;
      }
    }
    return mins;
  };

  let current = 0;
  switch (challenge.metric) {
    case 'learn_minutes': {
      // Combine all learning sessions today + Education/Coding/learning habit completions
      // (avoid double-counting timer sessions that were already linked to a habit).
      const sessionMins = state.sessions
        .filter((s) => s.date === todayKey)
        .reduce((sum, s) => sum + s.minutes, 0);
      const timerLinkedHabitIds = new Set(
        state.sessions
          .filter((s) => s.date === todayKey && s.habitId)
          .map((s) => s.habitId as string)
      );
      const habitMins = Object.values(state.completions)
        .filter((c) => c.completed && c.date === todayKey && !timerLinkedHabitIds.has(c.habitId))
        .reduce((sum, c) => {
          const h = state.habits.find((x) => x.id === c.habitId);
          if (!h) return sum;
          if (
            h.category === 'Education' ||
            h.category === 'Coding & Technology' ||
            /learn|study|code|coding/i.test(h.title)
          ) {
            return sum + (c.minutesSpent || h.targetMinutes);
          }
          return sum;
        }, 0);
      current = sessionMins + habitMins;
      break;
    }
    case 'reading_minutes':
      current =
        habitMinutesForMatcher(
          (d) => d === todayKey,
          (cat, title) => cat === 'Reading' || /read|book/i.test(title)
        ) +
        sessionMinutesForMatcher(
          (d) => d === todayKey,
          (cat, title) => cat === 'Reading' || /read|book/i.test(title)
        );
      break;
    case 'fitness_minutes':
      current =
        habitMinutesForMatcher(
          (d) => d === todayKey,
          (cat, title) => cat === 'Physical Fitness' || /exercise|workout|run|gym|walk/i.test(title)
        ) +
        sessionMinutesForMatcher(
          (d) => d === todayKey,
          (cat, title) => cat === 'Physical Fitness' || /exercise|workout|run|gym|walk/i.test(title)
        );
      break;
    case 'skill_minutes':
      current = state.sessions
        .filter((s) => s.date === todayKey)
        .reduce((sum, s) => sum + s.minutes, 0);
      break;
    case 'all_habits_today':
      current = areAllDailyMissionsDone(state, todayKey) ? 1 : 0;
      break;
    case 'weekly_learn_minutes':
      current = state.sessions
        .filter((s) => s.date >= weekStart && s.date <= weekEnd)
        .reduce((sum, s) => sum + s.minutes, 0);
      break;
    case 'weekly_habit_count':
      current = Object.values(state.completions).filter(
        (c) => c.completed && c.date >= weekStart && c.date <= weekEnd
      ).length;
      break;
    case 'weekly_reading_streak': {
      const days = getDateRangeKeys(weekStart, weekEnd);
      current = days.filter((d) =>
        Object.values(state.completions).some((c) => {
          if (!c.completed || c.date !== d) return false;
          const h = state.habits.find((x) => x.id === c.habitId);
          return Boolean(h && (h.category === 'Reading' || /read|book/i.test(h.title)));
        })
      ).length;
      break;
    }
    case 'weekly_milestone':
      // Local-timezone safe comparison (never slice UTC ISO string!)
      current = state.skills.reduce((sum, skill) => {
        return (
          sum +
          skill.milestones.filter((m) => {
            if (!m.completed || !m.completedAt) return false;
            const localDay = timestampToLocalDateKey(m.completedAt);
            return localDay >= weekStart && localDay <= weekEnd;
          }).length
        );
      }, 0);
      break;
  }

  const percent = Math.min(100, Math.round((current / challenge.target) * 100));
  return {
    current,
    target: challenge.target,
    percent,
    complete: current >= challenge.target,
    periodKey,
  };
}

export function getAnalyticsData(
  state: AppState,
  range: AnalyticsRange,
  todayKey: string = getTodayKey()
) {
  let keys: string[];
  if (range === '7d') {
    keys = getLastNDaysKeys(7, todayKey);
  } else if (range === '30d') {
    keys = getLastNDaysKeys(30, todayKey);
  } else if (range === '90d') {
    keys = getLastNDaysKeys(90, todayKey);
  } else {
    const earliest =
      [
        state.profile.joinedDate,
        ...state.habits.map((h) => h.createdDate),
        ...state.sessions.map((s) => s.date),
        ...Object.values(state.completions).map((c) => c.date),
      ]
        .filter(Boolean)
        .sort()[0] || todayKey;
    keys = getDateRangeKeys(earliest, todayKey);
  }

  const dailySeries = keys.map((date) => {
    const summary = getDayHabitSummary(state, date);
    const xp = getXpOnDate(state, date);
    const learningMinutes = state.sessions
      .filter((s) => s.date === date)
      .reduce((sum, s) => sum + s.minutes, 0);
    return {
      date,
      label: `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`,
      completionRate: summary.isRestDay ? 0 : summary.percent,
      completedHabits: summary.completed,
      scheduledHabits: summary.isRestDay ? 0 : summary.scheduled,
      isRestDay: summary.isRestDay,
      xp,
      learningMinutes,
      learningHours: Number((learningMinutes / 60).toFixed(2)),
    };
  });

  const restDayCount = dailySeries.filter((d) => d.isRestDay).length;
  const totalScheduled = dailySeries.reduce((s, d) => s + d.scheduledHabits, 0);
  const totalCompleted = dailySeries.reduce((s, d) => s + d.completedHabits, 0);
  const overallCompletionRate =
    totalScheduled === 0 ? 0 : Math.min(100, Math.round((totalCompleted / totalScheduled) * 100));

  const totalLearningMinutes = dailySeries.reduce((s, d) => s + d.learningMinutes, 0);
  const totalXpInRange = dailySeries.reduce((s, d) => s + d.xp, 0);
  const activeDaysInRange = dailySeries.filter(
    (d) => d.completedHabits > 0 || d.learningMinutes > 0 || d.xp > 0
  ).length;

  // Weekly consistency (last 7 days, excluding rest days from denominator)
  const last7 = getLastNDaysKeys(7, todayKey);
  let w7Sched = 0;
  let w7Done = 0;
  for (const d of last7) {
    const s = getDayHabitSummary(state, d);
    if (!s.isRestDay) {
      w7Sched += s.scheduled;
      w7Done += s.completed;
    }
  }
  const weeklyConsistency =
    w7Sched === 0 ? 0 : Math.min(100, Math.round((w7Done / w7Sched) * 100));
  const weeklyLearningMinutes = state.sessions
    .filter((s) => last7.includes(s.date))
    .reduce((sum, s) => sum + s.minutes, 0);

  // Most consistent habit (excludes archived & respects weekly habits)
  const habitStats = state.habits
    .filter((h) => !h.archived)
    .map((h) => {
      let sched = 0;
      let done = 0;
      if (h.scheduleType === 'weekly') {
        let activeDays = 0;
        for (const d of keys) {
          if (d < h.createdDate || state.restDays[d] || state.freezeUsedDates[d]) continue;
          activeDays++;
          if (isHabitCompletedOnDate(state, h.id, d)) done++;
        }
        sched =
          activeDays === 0
            ? 0
            : Math.max(1, Math.min(activeDays, Math.ceil((activeDays / 7) * h.weeklyTarget)));
      } else {
        for (const d of keys) {
          if (d < h.createdDate || state.restDays[d] || state.freezeUsedDates[d]) continue;
          if (isHabitScheduledOnDate(h, d)) {
            sched++;
            if (isHabitCompletedOnDate(state, h.id, d)) done++;
          }
        }
      }
      return {
        habit: h,
        done,
        sched,
        rate: sched === 0 ? 0 : Math.min(100, Math.round((done / sched) * 100)),
      };
    })
    .filter((x) => x.done > 0)
    .sort((a, b) => b.rate - a.rate || b.done - a.done);

  // Skill hours breakdown in range
  const skillBreakdown = state.skills
    .map((sk) => {
      const mins = state.sessions
        .filter((s) => s.skillId === sk.id && keys.includes(s.date))
        .reduce((sum, s) => sum + s.minutes, 0);
      return {
        id: sk.id,
        name: sk.name,
        minutes: mins,
        hours: Number((mins / 60).toFixed(1)),
        color: sk.color,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);

  const mostPractisedSkill = skillBreakdown.find((s) => s.minutes > 0) ?? null;
  const mostConsistentHabit = habitStats[0] ?? null;
  const hasAnyActivity = totalCompleted > 0 || totalLearningMinutes > 0 || totalXpInRange > 0;

  // Dynamic data-driven insights
  const insights: string[] = [];
  if (!hasAnyActivity) {
    insights.push(
      'No activity logged in this period yet. Complete a habit or log a skill session to unlock insights.'
    );
  } else {
    if (activeDaysInRange === 1) {
      insights.push(
        `Day 1 logged! You earned ${totalXpInRange} XP across ${totalCompleted} habit(s) — show up tomorrow to build momentum.`
      );
    } else if (w7Sched > 0) {
      insights.push(
        `You completed ${weeklyConsistency}% of your planned habits in the last 7 days (${w7Done}/${w7Sched}).`
      );
    }
    if (weeklyLearningMinutes > 0) {
      insights.push(
        `You invested ${formatDuration(weeklyLearningMinutes)} into skill development this week.`
      );
    }
    if (mostConsistentHabit) {
      insights.push(
        `Most consistent habit: “${mostConsistentHabit.habit.title}” (${mostConsistentHabit.rate}% rate).`
      );
    }
    if (mostPractisedSkill) {
      insights.push(
        `Top skill: ${mostPractisedSkill.name} (${formatDuration(mostPractisedSkill.minutes)}).`
      );
    }
    if (restDayCount > 0) {
      insights.push(
        `${restDayCount} recovery rest ${restDayCount === 1 ? 'day' : 'days'} excluded so your rate reflects active days fairly.`
      );
    }
  }

  return {
    dailySeries,
    totalScheduled,
    totalCompleted,
    overallCompletionRate,
    totalLearningMinutes,
    totalXpInRange,
    weeklyConsistency,
    weeklyLearningMinutes,
    mostConsistentHabit,
    mostPractisedSkill,
    skillBreakdown,
    hasAnyActivity,
    activeDaysInRange,
    restDayCount,
    insights,
  };
}
