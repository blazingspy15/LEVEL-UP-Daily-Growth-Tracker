import { describe, expect, it } from 'vitest';
import { DAILY_CHALLENGES, WEEKLY_CHALLENGES } from '../constants';
import {
  addDays,
  isHabitScheduledOnDate,
  isValidDateKey,
  timestampToLocalDateKey,
  toLocalDateKey,
} from '../dates';
import {
  areAllDailyMissionsDone,
  calculateHabitStreak,
  calculateOverallStreak,
  completionKey,
  getAnalyticsData,
  getChallengeProgress,
  getDayHabitSummary,
  getScheduledHabitsForDate,
  getWeeklyHabitCount,
} from '../stats';
import { createInitialState } from '../storage';
import type { AppState, Habit } from '../../types';

function makeHabit(overrides: Partial<Habit>): Habit {
  return {
    id: 'h1',
    title: 'Habit',
    category: 'Personal Development',
    scheduleType: 'daily',
    customDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
    targetMinutes: 20,
    xpReward: 10,
    reminderEnabled: false,
    color: '#A3E635',
    createdDate: '2026-12-01',
    archived: false,
    ...overrides,
  };
}

function addCompletion(state: AppState, habitId: string, date: string, minutes = 20) {
  state.completions[completionKey(habitId, date)] = {
    habitId,
    date,
    completed: true,
    minutesSpent: minutes,
    completedAt: `${date}T12:00:00.000Z`,
  };
}

describe('dates & local timezone safety', () => {
  it('formats local dates without UTC drift', () => {
    const localEarlyMorning = new Date(2026, 11, 27, 0, 15, 0);
    expect(toLocalDateKey(localEarlyMorning)).toBe('2026-12-27');
    expect(timestampToLocalDateKey(localEarlyMorning.getTime())).toBe('2026-12-27');
  });

  it('validates strict YYYY-MM-DD keys', () => {
    expect(isValidDateKey('2026-12-27')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('not-a-date')).toBe(false);
  });
});

describe('habit scheduling & archived exclusion', () => {
  it('excludes archived habits from today missions and daily bonus', () => {
    const state = createInitialState('2026-12-27');
    state.habits = [
      makeHabit({ id: 'h_active', title: 'Read', createdDate: '2026-12-01' }),
      makeHabit({ id: 'h_arch', title: 'Old Habit', createdDate: '2026-12-01', archived: true }),
    ];
    expect(isHabitScheduledOnDate(state.habits[1], '2026-12-27')).toBe(false);
    expect(getScheduledHabitsForDate(state, '2026-12-27').map((h) => h.id)).toEqual(['h_active']);

    addCompletion(state, 'h_active', '2026-12-27');
    expect(areAllDailyMissionsDone(state, '2026-12-27')).toBe(true);
  });

  it('handles custom schedules and empty customDays safely', () => {
    const monWedFri = makeHabit({
      id: 'h_mwf',
      scheduleType: 'custom',
      customDays: [1, 3, 5],
      createdDate: '2026-12-01',
    });
    const emptyCustom = makeHabit({
      id: 'h_empty',
      scheduleType: 'custom',
      customDays: [],
      createdDate: '2026-12-01',
    });
    // 2026-12-27 is Sunday (0), 2026-12-28 is Monday (1)
    expect(isHabitScheduledOnDate(monWedFri, '2026-12-27')).toBe(false);
    expect(isHabitScheduledOnDate(monWedFri, '2026-12-28')).toBe(true);
    expect(isHabitScheduledOnDate(emptyCustom, '2026-12-28')).toBe(false);
  });

  it('hides weekly habit after weeklyTarget is met on earlier days', () => {
    const state = createInitialState('2026-12-27');
    state.profile.weekStart = 'mon';
    const gym = makeHabit({
      id: 'h_gym',
      title: 'Gym',
      scheduleType: 'weekly',
      weeklyTarget: 3,
      createdDate: '2026-12-01',
    });
    state.habits = [gym];

    // Week of Mon 2026-12-21 .. Sun 2026-12-27
    addCompletion(state, 'h_gym', '2026-12-21');
    addCompletion(state, 'h_gym', '2026-12-23');
    expect(getWeeklyHabitCount(state, 'h_gym', '2026-12-27')).toBe(2);
    expect(getScheduledHabitsForDate(state, '2026-12-27')).toHaveLength(1);

    // Hit target 3/3 on Friday 2026-12-25
    addCompletion(state, 'h_gym', '2026-12-25');
    expect(getWeeklyHabitCount(state, 'h_gym', '2026-12-27')).toBe(3);
    // On Sunday, target already met -> no longer penalized in today's missions
    expect(getScheduledHabitsForDate(state, '2026-12-27')).toHaveLength(0);
    // On Friday itself, it remains visible as completed
    expect(getScheduledHabitsForDate(state, '2026-12-25')).toHaveLength(1);
  });
});

describe('streaks, rest days, and streak freezes', () => {
  it('computes weekly habit streaks in consecutive weeks', () => {
    const state = createInitialState('2026-12-27');
    state.profile.weekStart = 'mon';
    const weekly = makeHabit({
      id: 'h_wk',
      scheduleType: 'weekly',
      weeklyTarget: 2,
      createdDate: '2026-12-07', // Monday
    });
    state.habits = [weekly];

    // Week 1: Dec 7 - Dec 13 (2 completions -> met)
    addCompletion(state, 'h_wk', '2026-12-08');
    addCompletion(state, 'h_wk', '2026-12-10');
    // Week 2: Dec 14 - Dec 20 (2 completions -> met)
    addCompletion(state, 'h_wk', '2026-12-15');
    addCompletion(state, 'h_wk', '2026-12-19');
    // Week 3 (current): Dec 21 - Dec 27 (0 completions yet -> grace!)

    const streak = calculateHabitStreak(state, weekly, '2026-12-27');
    expect(streak.unit).toBe('w');
    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);

    // Completing 2 in week 3 advances streak to 3 weeks
    addCompletion(state, 'h_wk', '2026-12-26');
    addCompletion(state, 'h_wk', '2026-12-27');
    expect(calculateHabitStreak(state, weekly, '2026-12-27').current).toBe(3);
  });

  it('preserves overall streak across rest days and streak freezes without inflating count', () => {
    const state = createInitialState('2026-12-27');
    const h = makeHabit({ id: 'h1', createdDate: '2026-12-20' });
    state.habits = [h];

    addCompletion(state, 'h1', '2026-12-24');
    state.restDays['2026-12-25'] = 'Holiday';
    state.freezeUsedDates['2026-12-26'] = true;
    addCompletion(state, 'h1', '2026-12-27');

    const streak = calculateOverallStreak(state, '2026-12-27');
    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);
    expect(streak.activeDaysLast7).toBe(4);
  });

  it('excludes rest days from analytics completion rate denominator', () => {
    const state = createInitialState('2026-12-27');
    const h = makeHabit({ id: 'h1', createdDate: '2026-12-25' });
    state.habits = [h];
    addCompletion(state, 'h1', '2026-12-25');
    state.restDays['2026-12-26'] = 'Rest';
    addCompletion(state, 'h1', '2026-12-27');

    const analytics = getAnalyticsData(state, '7d', '2026-12-27');
    expect(analytics.restDayCount).toBe(1);
    expect(analytics.totalScheduled).toBe(2);
    expect(analytics.totalCompleted).toBe(2);
    expect(analytics.overallCompletionRate).toBe(100);
    expect(getDayHabitSummary(state, '2026-12-26').isRestDay).toBe(true);
  });
});

describe('analytics & challenge edge cases', () => {
  it('handles zero activity and single day of activity gracefully', () => {
    const empty = createInitialState('2026-12-27');
    const emptyStats = getAnalyticsData(empty, '7d', '2026-12-27');
    expect(emptyStats.hasAnyActivity).toBe(false);
    expect(emptyStats.overallCompletionRate).toBe(0);
    expect(emptyStats.insights[0]).toMatch(/No activity/i);

    const oneDay = createInitialState('2026-12-27');
    oneDay.habits = [makeHabit({ id: 'h1', createdDate: '2026-12-27' })];
    addCompletion(oneDay, 'h1', '2026-12-27');
    oneDay.xpLedger.push({
      id: 'xp1',
      dedupeKey: 'habit::h1::2026-12-27',
      amount: 10,
      source: 'habit',
      label: 'Habit',
      date: '2026-12-27',
      createdAt: new Date().toISOString(),
    });
    const oneDayStats = getAnalyticsData(oneDay, '30d', '2026-12-27');
    expect(oneDayStats.hasAnyActivity).toBe(true);
    expect(oneDayStats.activeDaysInRange).toBe(1);
    expect(oneDayStats.insights[0]).toMatch(/Day 1/i);
  });

  it('does not double-count learn_minutes when timer session is linked to a coding habit', () => {
    const state = createInitialState('2026-12-27');
    state.habits = [
      makeHabit({
        id: 'h_code',
        title: 'Learn coding',
        category: 'Coding & Technology',
        targetMinutes: 30,
        createdDate: '2026-12-27',
      }),
    ];
    addCompletion(state, 'h_code', '2026-12-27', 25);
    state.sessions.push({
      id: 's1',
      habitId: 'h_code',
      date: '2026-12-27',
      minutes: 25,
      note: 'Focus timer: Learn coding',
      source: 'timer',
      createdAt: new Date().toISOString(),
    });
    const ch = DAILY_CHALLENGES.find((c) => c.id === 'dc_learn_30')!;
    const progress = getChallengeProgress(state, ch, '2026-12-27');
    expect(progress.current).toBe(25);
    expect(progress.complete).toBe(false);
  });

  it('evaluates weekly_milestone using local calendar date boundaries', () => {
    const state = createInitialState('2026-12-27');
    state.profile.weekStart = 'mon';
    const localDt = new Date(2026, 11, 21, 0, 30, 0); // Mon Dec 21 00:30 local
    state.skills.push({
      id: 'sk1',
      name: 'Web Dev',
      category: 'Coding & Technology',
      goal: 'Learn React',
      targetHours: 50,
      color: '#A3E635',
      createdDate: addDays('2026-12-27', -10),
      milestones: [
        {
          id: 'm1',
          title: 'Build first app',
          completed: true,
          completedAt: localDt.toISOString(),
        },
      ],
    });
    const wkMilestone = WEEKLY_CHALLENGES.find((c) => c.id === 'wc_milestone')!;
    expect(getChallengeProgress(state, wkMilestone, '2026-12-27').current).toBe(1);
  });
});
