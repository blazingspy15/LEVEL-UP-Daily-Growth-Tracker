import type { Habit, WeekStart } from '../types';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate a strict local YYYY-MM-DD date string.
 */
export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/**
 * Local-timezone safe YYYY-MM-DD formatter.
 * NEVER uses toISOString() so streaks never shift or reset due to UTC conversion.
 */
export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

/**
 * Convert an ISO timestamp string (or epoch ms) into a local YYYY-MM-DD key.
 */
export function timestampToLocalDateKey(ts: string | number): string {
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return getTodayKey();
  return toLocalDateKey(dt);
}

/**
 * Parse YYYY-MM-DD into a local Date at noon (avoids DST midnight edge cases).
 */
export function parseLocalDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const dt = parseLocalDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseLocalDateKey(fromKey);
  const b = parseLocalDateKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDayOfWeek(key: string): number {
  return parseLocalDateKey(key).getDay(); // 0=Sun..6=Sat
}

export function getWeekStartKey(key: string, weekStart: WeekStart = 'mon'): string {
  const dow = getDayOfWeek(key);
  const offset = weekStart === 'mon' ? (dow === 0 ? -6 : 1 - dow) : -dow;
  return addDays(key, offset);
}

export function getWeekEndKey(key: string, weekStart: WeekStart = 'mon'): string {
  return addDays(getWeekStartKey(key, weekStart), 6);
}

export function getWeekPeriodKey(key: string, weekStart: WeekStart = 'mon'): string {
  return `week-${getWeekStartKey(key, weekStart)}`;
}

export function getDateRangeKeys(startKey: string, endKey: string): string[] {
  const keys: string[] = [];
  if (startKey > endKey) return keys;
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 1800) {
    keys.push(cursor);
    cursor = addDays(cursor, 1);
    guard++;
  }
  return keys;
}

export function getLastNDaysKeys(n: number, endKey: string = getTodayKey()): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    keys.push(addDays(endKey, -i));
  }
  return keys;
}

export function getMonthGrid(
  year: number,
  monthIndex: number,
  weekStart: WeekStart = 'mon'
): { key: string; inMonth: boolean }[] {
  const first = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const firstDow = first.getDay();
  const leading = weekStart === 'mon' ? (firstDow === 0 ? 6 : firstDow - 1) : firstDow;
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;
  const startDate = new Date(year, monthIndex, 1 - leading, 12, 0, 0, 0);
  const cells: { key: string; inMonth: boolean }[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(startDate);
    dt.setDate(startDate.getDate() + i);
    cells.push({
      key: toLocalDateKey(dt),
      inMonth: dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function isHabitScheduledOnDate(habit: Habit, dateKey: string): boolean {
  if (habit.archived) return false;
  if (dateKey < habit.createdDate) return false;
  if (habit.scheduleType === 'daily') return true;
  if (habit.scheduleType === 'custom') {
    return Array.isArray(habit.customDays) && habit.customDays.includes(getDayOfWeek(dateKey));
  }
  // Weekly habits are available any day within their week
  return true;
}

export function formatReadableDate(key: string): string {
  const dt = parseLocalDateKey(key);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDate(key: string): string {
  const dt = parseLocalDateKey(key);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 15).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function formatWeekdayShort(dow: number): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow] ?? '';
}

export function formatTimeDisplay(hhmm: string, format: '12h' | '24h'): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  if (format === '24h') return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatHours(minutes: number): string {
  const hrs = minutes / 60;
  return hrs >= 10 ? hrs.toFixed(0) : hrs.toFixed(1).replace(/\.0$/, '');
}
