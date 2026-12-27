import type { FocusTimerState } from '../types';
import { timestampToLocalDateKey } from './dates';

/**
 * Compute remaining seconds using wall-clock endTimestamp (drift-free across backgrounding).
 */
export function computeRemainingSeconds(timer: FocusTimerState, nowMs: number = Date.now()): number {
  if (!timer.isRunning || timer.endTimestamp === null) {
    return Math.max(0, timer.remainingSeconds);
  }
  return Math.max(0, Math.round((timer.endTimestamp - nowMs) / 1000));
}

export function isTimerExpired(timer: FocusTimerState, nowMs: number = Date.now()): boolean {
  return timer.isRunning && timer.endTimestamp !== null && nowMs >= timer.endTimestamp;
}

export function getTimerPhaseDurationSeconds(
  mode: FocusTimerState['mode'],
  phase: FocusTimerState['phase'],
  customMinutes: number
): number {
  if (mode === 'custom') {
    return Math.max(1, Math.min(180, Math.round(customMinutes))) * 60;
  }
  if (phase === 'short_break') return 5 * 60;
  if (phase === 'long_break') return 15 * 60;
  return 25 * 60;
}

export function createStartedTimer(timer: FocusTimerState, nowMs: number = Date.now()): FocusTimerState {
  if (timer.isRunning && timer.endTimestamp !== null) {
    return timer; // Guard against duplicate start taps
  }
  const rem = timer.remainingSeconds > 0 ? timer.remainingSeconds : timer.durationSeconds;
  return {
    ...timer,
    isRunning: true,
    remainingSeconds: rem,
    endTimestamp: nowMs + rem * 1000,
  };
}

export function createPausedTimer(timer: FocusTimerState, nowMs: number = Date.now()): FocusTimerState {
  if (!timer.isRunning) return timer;
  const rem = computeRemainingSeconds(timer, nowMs);
  return {
    ...timer,
    isRunning: false,
    remainingSeconds: rem,
    endTimestamp: null,
  };
}

export function createResetTimer(timer: FocusTimerState): FocusTimerState {
  return {
    ...timer,
    isRunning: false,
    endTimestamp: null,
    remainingSeconds: timer.durationSeconds,
  };
}

export function getNextPhaseAfterFocus(
  mode: FocusTimerState['mode'],
  pomodoroRound: number
): { nextPhase: FocusTimerState['phase']; nextRound: number } {
  if (mode !== 'pomodoro') {
    return { nextPhase: 'focus', nextRound: pomodoroRound };
  }
  const nextPhase = pomodoroRound % 4 === 0 ? 'long_break' : 'short_break';
  return { nextPhase, nextRound: pomodoroRound + 1 };
}

export function createSkippedTimer(timer: FocusTimerState): FocusTimerState {
  const nextPhase: FocusTimerState['phase'] =
    timer.phase === 'focus'
      ? timer.mode === 'pomodoro' && timer.pomodoroRound % 4 === 0
        ? 'long_break'
        : 'short_break'
      : 'focus';
  const durationSeconds = getTimerPhaseDurationSeconds(
    timer.mode,
    nextPhase,
    timer.customMinutes
  );
  return {
    ...timer,
    phase: nextPhase,
    isRunning: false,
    endTimestamp: null,
    durationSeconds,
    remainingSeconds: durationSeconds,
  };
}

export function getCompletedTimerDateKey(timer: FocusTimerState, fallbackDateKey: string): string {
  if (timer.endTimestamp !== null) {
    return timestampToLocalDateKey(timer.endTimestamp);
  }
  return fallbackDateKey;
}

export function buildTimerDedupeKey(timer: FocusTimerState): string {
  if (timer.endTimestamp !== null) {
    return `focus_end::${timer.endTimestamp}`;
  }
  return `focus_manual::${Date.now()}`;
}
