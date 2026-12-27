import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Bell,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Cloud,
  Volume2,
  VolumeX,
  Trophy,
  Camera,
  Check,
  Sparkles,
} from 'lucide-react';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  LEVEL_TIERS,
} from '../../lib/constants';
import { formatDuration, formatShortDate, formatWeekdayShort } from '../../lib/dates';
import { showNativeNotification } from '../../lib/notifications';
import {
  checkNativeNotificationPermission,
  isNativePlatform,
  requestNativeNotificationPermission,
  sendNativeTestNotification,
} from '../../lib/native';
import { exportBackupJson } from '../../lib/storage';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useApp } from '../../store/AppContext';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { TimePickerField } from '../ui/TimePickerModal';

export function ProfileView() {
  const {
    state,
    totalXp,
    levelInfo,
    overallStreak,
    updateProfile,
    importBackup,
    reopenOnboarding,
    resetAllData,
    pushToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState<'granted' | 'denied' | 'prompt' | 'unsupported'>('prompt');

  useEffect(() => {
    void checkNativeNotificationPermission().then(setNotifPerm);
  }, []);

  const totalHabitsDone = useMemo(
    () => Object.values(state.completions).filter((c) => c.completed).length,
    [state.completions]
  );
  const totalLearningMinutes = useMemo(
    () => state.sessions.reduce((sum, s) => sum + s.minutes, 0),
    [state.sessions]
  );

  const handleToggleNotifications = async () => {
    if (state.profile.notificationsEnabled) {
      updateProfile({ notificationsEnabled: false });
      return;
    }
    const perm = await requestNativeNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      updateProfile({ notificationsEnabled: true });
      if (isNativePlatform()) {
        void sendNativeTestNotification();
      } else {
        void showNativeNotification(
          'LEVEL UP Notifications Enabled',
          'We’ll remind you to protect your daily streak!'
        );
      }
      pushToast({ kind: 'success', title: 'Notifications enabled' });
    } else if (perm === 'unsupported') {
      pushToast({
        kind: 'warning',
        title: 'Notifications unsupported',
        subtitle: 'Your browser does not support native notifications.',
      });
    } else {
      pushToast({
        kind: 'warning',
        title: 'Permission blocked',
        subtitle: 'Enable notifications in your browser/device settings.',
      });
    }
  };

  const handleExport = () => {
    const json = exportBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `level-up-backup-${state.profile.joinedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ kind: 'success', title: 'Backup exported' });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Backup file is larger than 5 MB.');
      }
      const text = await file.text();
      importBackup(text);
    } catch (err) {
      pushToast({
        kind: 'warning',
        title: 'Import failed',
        subtitle:
          err instanceof Error
            ? err.message
            : 'Please choose a valid LEVEL UP JSON backup.',
      });
    }
    e.target.value = '';
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfile({ avatarDataUrl: reader.result });
        pushToast({ kind: 'success', title: 'Avatar updated' });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5 pb-28">
      <header className="pt-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Profile</h1>
        <p className="text-xs text-muted">
          Personalize your growth system & manage backups
        </p>
      </header>

      {/* Profile Hero Card */}
      <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setAvatarOpen(true)}
            aria-label="Change avatar"
            className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-3xl text-3xl shadow-sm transition active:scale-95"
            style={{ backgroundColor: `${state.profile.avatarColor}28` }}
          >
            {state.profile.avatarDataUrl ? (
              <img
                src={state.profile.avatarDataUrl}
                alt="Avatar"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{state.profile.avatarEmoji}</span>
            )}
            <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-tl-xl bg-accent text-accent-ink">
              <Camera className="h-3 w-3" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={state.profile.name}
              onChange={(e) => updateProfile({ name: e.target.value })}
              placeholder="Your name"
              className="w-full truncate bg-transparent text-xl font-extrabold tracking-tight text-ink focus:outline-none"
            />
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-bold text-accent">
                Level {levelInfo.level} · {levelInfo.title}
              </span>
              <span className="text-muted">
                Joined {formatShortDate(state.profile.joinedDate)}
              </span>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-elevated/60 p-3 text-center">
            <p className="font-mono text-base font-extrabold text-accent">
              {totalXp.toLocaleString()}
            </p>
            <p className="text-[10px] font-bold uppercase text-muted">Total XP</p>
          </div>
          <div className="rounded-2xl border border-line bg-elevated/60 p-3 text-center">
            <p className="font-mono text-base font-extrabold text-amber-400">
              {overallStreak.longest}d
            </p>
            <p className="text-[10px] font-bold uppercase text-muted">Best Streak</p>
          </div>
          <div className="rounded-2xl border border-line bg-elevated/60 p-3 text-center">
            <p className="font-mono text-base font-extrabold text-ink">
              {totalHabitsDone}
            </p>
            <p className="text-[10px] font-bold uppercase text-muted">Habits Done</p>
          </div>
          <div className="rounded-2xl border border-line bg-elevated/60 p-3 text-center">
            <p className="font-mono text-base font-extrabold text-sky-400">
              {formatDuration(totalLearningMinutes)}
            </p>
            <p className="text-[10px] font-bold uppercase text-muted">Learned</p>
          </div>
        </div>
      </section>

      {/* Level Ladder */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
            <Trophy className="h-3.5 w-3.5 text-accent" />
            Level Progression
          </h2>
          <span className="font-mono text-xs font-bold text-accent">
            {levelInfo.progressPercent}% to next
          </span>
        </div>
        <div className="mt-3 flex flex-col gap-1.5">
          {LEVEL_TIERS.map((tier) => {
            const reached = totalXp >= tier.minXp;
            const current = levelInfo.level === tier.level;
            return (
              <div
                key={tier.level}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                  current
                    ? 'border border-accent/40 bg-accent-soft font-bold text-ink'
                    : reached
                    ? 'bg-elevated/50 text-ink'
                    : 'text-faint'
                }`}
              >
                <span className="flex items-center gap-2">
                  {reached ? (
                    <Check className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <span className="h-3.5 w-3.5" />
                  )}
                  Level {tier.level} — {tier.title}
                </span>
                <span className="font-mono">{tier.minXp.toLocaleString()} XP</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Preferences */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
          Preferences & Goals
        </h2>

        <div className="flex flex-col gap-3.5">
          {/* Theme */}
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              {state.profile.theme === 'dark' ? (
                <Moon className="h-4 w-4 text-accent" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
              Appearance
            </span>
            <div className="flex rounded-xl border border-line bg-elevated p-0.5">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => updateProfile({ theme: t })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                    state.profile.theme === t
                      ? 'bg-accent text-accent-ink'
                      : 'text-muted'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Sound */}
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              {state.profile.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-accent" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted" />
              )}
              Completion Sounds
            </span>
            <button
              role="switch"
              aria-checked={state.profile.soundEnabled}
              aria-label="Toggle completion sounds"
              onClick={() =>
                updateProfile({ soundEnabled: !state.profile.soundEnabled })
              }
              className={`relative h-6 w-11 rounded-full transition ${
                state.profile.soundEnabled ? 'bg-accent' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                  state.profile.soundEnabled ? 'left-5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {/* Week start & time format */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] font-bold text-muted">Week Starts</label>
              <select
                value={state.profile.weekStart}
                onChange={(e) =>
                  updateProfile({ weekStart: e.target.value as 'mon' | 'sun' })
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-semibold text-ink"
              >
                <option value="mon">Monday</option>
                <option value="sun">Sunday</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted">Time Format</label>
              <select
                value={state.profile.timeFormat}
                onChange={(e) =>
                  updateProfile({ timeFormat: e.target.value as '12h' | '24h' })
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-3 py-2 text-xs font-semibold text-ink"
              >
                <option value="12h">12-hour</option>
                <option value="24h">24-hour</option>
              </select>
            </div>
          </div>

          {/* Daily & Weekly Targets */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label className="text-[10px] font-bold text-muted">Daily XP</label>
              <input
                type="number"
                min={10}
                max={1000}
                value={state.profile.dailyXpGoal}
                onChange={(e) =>
                  updateProfile({ dailyXpGoal: Math.max(10, Number(e.target.value) || 60) })
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 font-mono text-xs font-bold text-ink"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted">Daily Habits</label>
              <input
                type="number"
                min={1}
                max={30}
                value={state.profile.dailyHabitGoal}
                onChange={(e) =>
                  updateProfile({ dailyHabitGoal: Math.max(1, Number(e.target.value) || 4) })
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 font-mono text-xs font-bold text-ink"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted">Wk Hours</label>
              <input
                type="number"
                min={1}
                max={100}
                value={state.profile.weeklyLearningHoursGoal}
                onChange={(e) =>
                  updateProfile({
                    weeklyLearningHoursGoal: Math.max(1, Number(e.target.value) || 7),
                  })
                }
                className="mt-1 w-full rounded-xl border border-line bg-elevated px-2.5 py-2 font-mono text-xs font-bold text-ink"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Bell className="h-4 w-4 text-accent" />
              Reminders & Notifications
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">
              Permission: <span className="capitalize">{notifPerm}</span>
            </p>
          </div>
          <button
            role="switch"
            aria-checked={state.profile.notificationsEnabled}
            aria-label="Toggle reminders and notifications"
            onClick={handleToggleNotifications}
            className={`relative h-6 w-11 rounded-full transition ${
              state.profile.notificationsEnabled ? 'bg-accent' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                state.profile.notificationsEnabled ? 'left-5' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl border border-line bg-elevated/60 px-3.5 py-2.5">
          <span className="text-xs font-semibold text-muted">Daily Reminder Time</span>
          <TimePickerField
            value={state.profile.reminderTime}
            onChange={(next) => updateProfile({ reminderTime: next })}
            timeFormat={state.profile.timeFormat}
            label="Daily Reminder Time"
          />
        </div>

        <div className="mt-2.5 grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const active = state.profile.reminderDays.includes(d);
            return (
              <button
                key={d}
                onClick={() =>
                  updateProfile({
                    reminderDays: active
                      ? state.profile.reminderDays.filter((x) => x !== d)
                      : [...state.profile.reminderDays, d],
                  })
                }
                className={`rounded-xl py-1.5 text-[11px] font-bold ${
                  active ? 'bg-accent text-accent-ink' : 'bg-elevated text-muted'
                }`}
              >
                {formatWeekdayShort(d).slice(0, 2)}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11px] leading-relaxed text-faint">
          {isNativePlatform()
            ? 'On Android, reminders are scheduled natively using local alarms and respect each habit’s custom days. Some devices may delay alarms under aggressive battery saver modes.'
            : 'Web browser limitation: browser reminders only fire while this tab is open. For reliable background alarms, install the LEVEL UP Android app.'}
        </p>

        {notifPerm === 'granted' && (
          <button
            onClick={() =>
              isNativePlatform()
                ? void sendNativeTestNotification()
                : void showNativeNotification(
                    'Keep your streak alive!',
                    'Your daily missions on LEVEL UP are waiting.'
                  )
            }
            className="mt-3 w-full rounded-xl border border-line bg-elevated py-2 text-xs font-bold text-ink hover:border-accent/40"
          >
            Send Test Notification
          </button>
        )}
      </section>

      {/* Cloud Sync Status (Clearly labeled optional & incomplete) */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
            <Cloud className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-ink">
                Local-First Storage Active
              </p>
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-bold text-muted">
                Cloud Sync: Planned
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              {isSupabaseConfigured
                ? 'Supabase keys are configured, but automatic cloud sync and sign-in are not yet enabled in v1.1.0. Your data stays safely stored on this device.'
                : 'No account required — everything is stored locally on your device (with native Android SharedPreferences backup). Supabase schema is included for a future optional cloud sync update.'}
            </p>
          </div>
        </div>
      </section>

      {/* Data Backup & Reset */}
      <section className="rounded-3xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
          Backup & Data
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleExport}
            className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-elevated py-3 text-xs font-bold text-ink active:scale-95"
          >
            <Download className="h-4 w-4 text-accent" />
            Export JSON
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-elevated py-3 text-xs font-bold text-ink active:scale-95"
          >
            <Upload className="h-4 w-4 text-sky-400" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button
            onClick={reopenOnboarding}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-elevated/60 py-2.5 text-xs font-semibold text-muted hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Setup Wizard
          </button>
          <button
            onClick={() => setResetConfirmOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset Data
          </button>
        </div>
      </section>

      {/* Recent XP Ledger */}
      {state.xpLedger.length > 0 && (
        <section className="rounded-3xl border border-line bg-surface p-4">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Recent XP History
          </h2>
          <div className="flex flex-col gap-2">
            {state.xpLedger.slice(0, 10).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-xl border border-line bg-elevated/50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{tx.label}</p>
                  <p className="text-[10px] text-faint">{formatShortDate(tx.date)}</p>
                </div>
                <span className="shrink-0 font-mono font-bold text-accent">
                  +{tx.amount} XP
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Avatar Picker Modal */}
      <Modal
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        title="Customize Avatar"
        subtitle="Pick an emoji & color or upload your photo."
      >
        <div className="flex flex-col gap-5">
          <div>
            <p className="mb-2 text-xs font-bold text-muted">Emoji</p>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_EMOJIS.map((em) => (
                <button
                  key={em}
                  onClick={() => updateProfile({ avatarEmoji: em, avatarDataUrl: undefined })}
                  className={`flex h-12 items-center justify-center rounded-2xl border text-2xl transition ${
                    state.profile.avatarEmoji === em && !state.profile.avatarDataUrl
                      ? 'border-accent bg-accent-soft'
                      : 'border-line bg-elevated'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-muted">Backdrop Color</p>
            <div className="flex gap-2.5">
              {AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  onClick={() => updateProfile({ avatarColor: hex })}
                  className={`h-8 w-8 rounded-full ${
                    state.profile.avatarColor === hex
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-surface'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <button
            onClick={() => avatarInputRef.current?.click()}
            className="w-full rounded-2xl border border-line bg-elevated py-3 text-xs font-bold text-ink"
          >
            Upload Custom Photo
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />
        </div>
      </Modal>

      <ConfirmModal
        open={resetConfirmOpen}
        title="Reset all data?"
        message="This permanently clears all habits, skills, streaks, reflections, and XP on this device. Export a JSON backup first if you want to keep your progress."
        confirmLabel="Reset Everything"
        destructive
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetAllData();
          setResetConfirmOpen(false);
        }}
      />
    </div>
  );
}
