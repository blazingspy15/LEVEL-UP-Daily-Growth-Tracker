import { describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION } from '../constants';
import {
  createInitialState,
  exportBackupJson,
  normalizeState,
  parseBackupJson,
  resolveHydratedState,
} from '../storage';

describe('storage migration, validation, and hydration safety', () => {
  it('migrates v1 state to v2 preserving all existing progress', () => {
    const v1Raw = {
      version: 1,
      profile: {
        name: 'Kishan',
        joinedDate: '2026-12-01',
        theme: 'dark',
        onboardingCompleted: true,
      },
      habits: [
        {
          id: 'h1',
          title: 'Read',
          category: 'Reading',
          scheduleType: 'daily',
          targetMinutes: 15,
          xpReward: 10,
          createdDate: '2026-12-01',
        },
      ],
      completions: {
        'h1::2026-12-20': {
          habitId: 'h1',
          date: '2026-12-20',
          completed: true,
          minutesSpent: 15,
          completedAt: '2026-12-20T10:00:00.000Z',
        },
      },
      xpLedger: [
        {
          id: 'xp1',
          dedupeKey: 'habit::h1::2026-12-20',
          amount: 10,
          source: 'habit',
          label: 'Read',
          date: '2026-12-20',
          createdAt: '2026-12-20T10:00:00.000Z',
        },
        // Duplicate XP entry must be stripped during normalization
        {
          id: 'xp_dup',
          dedupeKey: 'habit::h1::2026-12-20',
          amount: 10,
          source: 'habit',
          label: 'Read dup',
          date: '2026-12-20',
          createdAt: '2026-12-20T10:00:01.000Z',
        },
      ],
      skills: [],
      sessions: [],
    };

    const migrated = normalizeState(v1Raw, '2026-12-27');
    expect(migrated.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.profile.name).toBe('Kishan');
    expect(migrated.habits[0].weeklyTarget).toBe(7);
    expect(migrated.habits[0].customDays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(migrated.completions['h1::2026-12-20']?.completed).toBe(true);
    expect(migrated.xpLedger).toHaveLength(1);
    expect(migrated.reflections).toEqual({});
  });

  it('restores native backup when localStorage is empty (never overwrites with fresh default)', () => {
    const saved = createInitialState('2026-12-20');
    saved.profile.name = 'Kishan';
    saved.profile.onboardingCompleted = true;
    saved.lastModified = '2026-12-27T10:00:00.000Z';
    saved.xpLedger.push({
      id: 'xp1',
      dedupeKey: 'habit::h1::2026-12-20',
      amount: 55,
      source: 'habit',
      label: 'Read',
      date: '2026-12-20',
      createdAt: '2026-12-20T10:00:00.000Z',
    });

    const resolved = resolveHydratedState(null, JSON.stringify(saved), '2026-12-27');
    expect(resolved.source).toBe('native');
    expect(resolved.state.profile.name).toBe('Kishan');
    expect(resolved.state.xpLedger[0].amount).toBe(55);
  });

  it('prefers newer timestamp when both local and native exist', () => {
    const older = createInitialState('2026-12-20');
    older.profile.name = 'Older';
    older.lastModified = '2026-12-26T08:00:00.000Z';

    const newer = createInitialState('2026-12-20');
    newer.profile.name = 'Newer';
    newer.lastModified = '2026-12-27T08:00:00.000Z';

    const r1 = resolveHydratedState(JSON.stringify(older), JSON.stringify(newer), '2026-12-27');
    expect(r1.source).toBe('native');
    expect(r1.state.profile.name).toBe('Newer');

    const r2 = resolveHydratedState(JSON.stringify(newer), JSON.stringify(older), '2026-12-27');
    expect(r2.source).toBe('local');
    expect(r2.state.profile.name).toBe('Newer');
  });

  it('validates backup JSON with clear user-friendly errors', () => {
    expect(() => parseBackupJson('')).toThrow(/empty/i);
    expect(() => parseBackupJson('{bad json')).toThrow(/parse json/i);
    expect(() => parseBackupJson('{"foo":"bar"}')).toThrow(/missing profile/i);
    expect(() => parseBackupJson('{"profile":{"name":"A"}}')).toThrow(/does not appear to be/i);
  });

  it('round-trips full export -> import preserving all user collections', () => {
    const original = createInitialState('2026-12-27');
    original.profile.name = 'Kishan';
    original.profile.theme = 'light';
    original.profile.onboardingCompleted = true;
    original.habits.push({
      id: 'h1',
      title: 'Code',
      category: 'Coding & Technology',
      scheduleType: 'custom',
      customDays: [1, 3, 5],
      weeklyTarget: 3,
      targetMinutes: 45,
      xpReward: 15,
      reminderEnabled: true,
      reminderTime: '19:30',
      color: '#A3E635',
      createdDate: '2026-12-01',
    });
    original.reflections['2026-12-27'] = {
      date: '2026-12-27',
      mood: 'great',
      wins: 'Shipped v1.1.0',
      lesson: 'Tests catch subtle bugs',
      tomorrowFocus: 'Stay consistent',
      updatedAt: '2026-12-27T14:00:00.000Z',
    };

    const json = exportBackupJson(original);
    const restored = parseBackupJson(json, '2026-12-27');

    expect(restored.profile.name).toBe('Kishan');
    expect(restored.profile.theme).toBe('light');
    expect(restored.habits).toHaveLength(1);
    expect(restored.habits[0].customDays).toEqual([1, 3, 5]);
    expect(restored.reflections['2026-12-27']?.wins).toBe('Shipped v1.1.0');
  });
});
