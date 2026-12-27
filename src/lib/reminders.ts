import type { Habit, UserProfile } from '../types';

export interface ScheduledReminderItem {
  id: number;
  title: string;
  body: string;
  hour: number;
  minute: number;
  weekday?: number; // Capacitor weekday: 1=Sun .. 7=Sat (undefined = every day)
  scope: 'daily' | 'habit';
}

export const FOCUS_TIMER_NOTIFICATION_ID = 9000;
export const TEST_NOTIFICATION_ID = 99999;

/**
 * Deterministic positive integer hash for stable per-habit notification IDs
 * in the range [10000, 900000).
 */
export function hashHabitReminderId(habitId: string, dayOffset = 0): number {
  let hash = 0;
  for (let i = 0; i < habitId.length; i++) {
    hash = (hash * 31 + habitId.charCodeAt(i)) | 0;
  }
  return 10000 + (Math.abs(hash) % 880000) + dayOffset;
}

/**
 * Pure reminder planner that respects:
 * - master notifications toggle
 * - configured daily weekdays
 * - archived habits exclusion
 * - habit custom-day schedules (never fires Mon/Wed/Fri habits on Tue/Thu!)
 * - deduplication (zero duplicate IDs)
 */
export function buildReminderPlan(
  profile: UserProfile,
  habits: Habit[],
  currentStreak: number
): ScheduledReminderItem[] {
  if (!profile.notificationsEnabled) return [];

  const items: ScheduledReminderItem[] = [];
  const usedIds = new Set<number>();

  const pushUnique = (item: ScheduledReminderItem) => {
    if (usedIds.has(item.id)) return;
    usedIds.add(item.id);
    items.push(item);
  };

  // Daily reminders per chosen weekday (IDs 100..106)
  const [dhRaw, dmRaw] = (profile.reminderTime || '09:00').split(':').map(Number);
  const dh = Number.isFinite(dhRaw) ? dhRaw : 9;
  const dm = Number.isFinite(dmRaw) ? dmRaw : 0;

  const uniqueDays = Array.from(new Set(profile.reminderDays)).filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6
  );

  for (const jsDay of uniqueDays) {
    pushUnique({
      id: 100 + jsDay,
      title:
        currentStreak > 0
          ? `Keep your ${currentStreak}-day streak alive!`
          : 'Your daily missions are waiting',
      body: 'Open LEVEL UP and become 1% better today.',
      hour: dh,
      minute: dm,
      weekday: jsDay + 1, // Capacitor: 1=Sun .. 7=Sat
      scope: 'daily',
    });
  }

  // Individual habit reminders (respecting scheduleType & archived state)
  const activeHabits = habits.filter(
    (h) => !h.archived && h.reminderEnabled && h.reminderTime
  );

  for (const h of activeHabits) {
    const [hhRaw, mmRaw] = (h.reminderTime || '08:30').split(':').map(Number);
    const hh = Number.isFinite(hhRaw) ? hhRaw : 8;
    const mm = Number.isFinite(mmRaw) ? mmRaw : 30;
    const title = `Time to LEVEL UP: ${h.title}`;
    const body = `${h.targetMinutes} min session · +${h.xpReward} XP waiting.`;

    if (h.scheduleType === 'custom' && Array.isArray(h.customDays) && h.customDays.length > 0) {
      const days = Array.from(new Set(h.customDays)).filter(
        (d) => Number.isInteger(d) && d >= 0 && d <= 6
      );
      for (const jsDay of days) {
        pushUnique({
          id: hashHabitReminderId(h.id, jsDay + 1),
          title,
          body,
          hour: hh,
          minute: mm,
          weekday: jsDay + 1,
          scope: 'habit',
        });
      }
    } else {
      // Daily or weekly habits fire once per day at configured time
      pushUnique({
        id: hashHabitReminderId(h.id, 0),
        title,
        body,
        hour: hh,
        minute: mm,
        scope: 'habit',
      });
    }
  }

  return items;
}
