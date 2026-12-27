import { describe, expect, it } from 'vitest';
import {
  FOCUS_TIMER_NOTIFICATION_ID,
  buildReminderPlan,
} from '../reminders';
import {
  buildTimerDedupeKey,
  computeRemainingSeconds,
  createPausedTimer,
  createResetTimer,
  createSkippedTimer,
  createStartedTimer,
  getCompletedTimerDateKey,
  getNextPhaseAfterFocus,
  isTimerExpired,
} from '../timer';
import { createInitialState } from '../storage';
import type { FocusTimerState, Habit } from '../../types';

const baseTimer: FocusTimerState = {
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
};

describe('focus timer reliability', () => {
  it('computes wall-clock remaining seconds accurately and prevents drift', () => {
    const startMs = 1_700_000_000_000;
    const started = createStartedTimer(baseTimer, startMs);
    expect(started.isRunning).toBe(true);
    expect(started.endTimestamp).toBe(startMs + 1500 * 1000);

    // 10 minutes later (even if app was backgrounded)
    expect(computeRemainingSeconds(started, startMs + 600_000)).toBe(900);
    expect(isTimerExpired(started, startMs + 1499_999)).toBe(false);
    expect(isTimerExpired(started, startMs + 1500_000)).toBe(true);
  });

  it('guards rapid double-taps on start and pause', () => {
    const startMs = 1_700_000_000_000;
    const firstStart = createStartedTimer(baseTimer, startMs);
    const secondTapStart = createStartedTimer(firstStart, startMs + 50);
    expect(secondTapStart.endTimestamp).toBe(firstStart.endTimestamp);

    const paused = createPausedTimer(firstStart, startMs + 120_000);
    expect(paused.isRunning).toBe(false);
    expect(paused.remainingSeconds).toBe(1380);
    expect(createPausedTimer(paused, startMs + 200_000)).toBe(paused);

    const reset = createResetTimer(paused);
    expect(reset.remainingSeconds).toBe(1500);
    expect(reset.endTimestamp).toBeNull();
  });

  it('transitions to long break after Pomodoro round 4 on both finish and skip', () => {
    expect(getNextPhaseAfterFocus('pomodoro', 1).nextPhase).toBe('short_break');
    expect(getNextPhaseAfterFocus('pomodoro', 4).nextPhase).toBe('long_break');
    expect(getNextPhaseAfterFocus('pomodoro', 4).nextRound).toBe(5);

    const round4: FocusTimerState = { ...baseTimer, pomodoroRound: 4 };
    const skipped = createSkippedTimer(round4);
    expect(skipped.phase).toBe('long_break');
    expect(skipped.durationSeconds).toBe(15 * 60);
  });

  it('generates stable dedupe keys and local completion dates across midnight', () => {
    const lateNightEnd = new Date(2026, 11, 26, 23, 55, 0).getTime();
    const timer: FocusTimerState = { ...baseTimer, isRunning: true, endTimestamp: lateNightEnd };
    expect(buildTimerDedupeKey(timer)).toBe(`focus_end::${lateNightEnd}`);
    expect(getCompletedTimerDateKey(timer, '2026-12-27')).toBe('2026-12-26');
  });
});

describe('reminder notification planner', () => {
  const sampleHabits: Habit[] = [
    {
      id: 'h_custom',
      title: 'Gym',
      category: 'Physical Fitness',
      scheduleType: 'custom',
      customDays: [1, 3, 5],
      weeklyTarget: 3,
      targetMinutes: 45,
      xpReward: 15,
      reminderEnabled: true,
      reminderTime: '18:00',
      color: '#F97316',
      createdDate: '2026-12-01',
    },
    {
      id: 'h_archived',
      title: 'Archived Habit',
      category: 'Reading',
      scheduleType: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      targetMinutes: 15,
      xpReward: 10,
      reminderEnabled: true,
      reminderTime: '20:00',
      color: '#FBBF24',
      createdDate: '2026-12-01',
      archived: true,
    },
  ];

  it('returns empty plan when notifications are disabled', () => {
    const state = createInitialState('2026-12-27');
    state.profile.notificationsEnabled = false;
    expect(buildReminderPlan(state.profile, sampleHabits, 5)).toEqual([]);
  });

  it('respects custom habit days, skips archived habits, and avoids duplicate/timer IDs', () => {
    const state = createInitialState('2026-12-27');
    state.profile.notificationsEnabled = true;
    state.profile.reminderDays = [1, 2, 3, 4, 5];
    state.profile.reminderTime = '09:00';

    const plan = buildReminderPlan(state.profile, sampleHabits, 7);
    const daily = plan.filter((p) => p.scope === 'daily');
    const habits = plan.filter((p) => p.scope === 'habit');

    expect(daily).toHaveLength(5);
    expect(daily[0].title).toContain('7-day streak');
    // Only Mon/Wed/Fri (Capacitor weekdays 2, 4, 6) for Gym; Archived excluded
    expect(habits).toHaveLength(3);
    expect(habits.map((h) => h.weekday).sort()).toEqual([2, 4, 6]);
    expect(plan.every((p) => p.id !== FOCUS_TIMER_NOTIFICATION_ID)).toBe(true);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
  });
});
