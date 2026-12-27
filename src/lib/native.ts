import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { APP_STORAGE_KEY } from './constants';
import type { Habit, ThemeMode, UserProfile } from '../types';

export const isNativeAndroid = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const isNativePlatform = () => Capacitor.isNativePlatform();

/**
 * Sync Android status bar colors & icon style with current app theme.
 */
export async function syncNativeStatusBar(theme: ThemeMode): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
    await StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#09090B' : '#F6F7F4',
    });
  } catch {
    // Ignore on platforms where status bar styling is unavailable
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch {
    // Ignore
  }
}

export async function triggerNativeHaptic(
  kind: 'light' | 'medium' | 'success' = 'light'
): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    if (kind === 'success') {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (kind === 'medium') {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch {
    // Ignore
  }
}

/**
 * Mirror persisted app state into native Android SharedPreferences
 * so user progress survives WebView cache clears or low-memory restarts.
 */
export async function persistToNativeStorage(json: string): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Preferences.set({ key: APP_STORAGE_KEY, value: json });
  } catch {
    // Non-fatal; localStorage remains active
  }
}

export async function readFromNativeStorage(): Promise<string | null> {
  if (!isNativePlatform()) return null;
  try {
    const { value } = await Preferences.get({ key: APP_STORAGE_KEY });
    return value;
  } catch {
    return null;
  }
}

/**
 * Register Android hardware back button & lifecycle resume listener.
 */
export function registerNativeLifecycleListeners(handlers: {
  onBackButton: () => boolean; // return true if consumed inside app
  onAppResume: () => void;
}): () => void {
  if (!isNativePlatform()) return () => {};

  const handles: { remove: () => Promise<void> }[] = [];

  CapApp.addListener('backButton', ({ canGoBack }) => {
    const consumed = handlers.onBackButton();
    if (!consumed && !canGoBack) {
      void CapApp.minimizeApp();
    }
  }).then((h) => handles.push(h));

  CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      handlers.onAppResume();
    }
  }).then((h) => handles.push(h));

  return () => {
    for (const h of handles) {
      void h.remove();
    }
  };
}

/**
 * Request notification permission cleanly on Android 13+ (or web fallback).
 */
export async function requestNativeNotificationPermission(): Promise<
  'granted' | 'denied' | 'unsupported'
> {
  if (!isNativePlatform()) {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      return res === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  try {
    const status = await LocalNotifications.requestPermissions();
    return status.display === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function checkNativeNotificationPermission(): Promise<
  'granted' | 'denied' | 'prompt' | 'unsupported'
> {
  if (!isNativePlatform()) {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return 'prompt';
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function sendNativeTestNotification(): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 99999,
          title: 'LEVEL UP Reminder',
          body: 'Keep your streak alive! Aim to be 1% better today.',
          schedule: { at: new Date(Date.now() + 1500) },
          smallIcon: 'ic_stat_levelup',
          iconColor: '#A3E635',
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sync recurring Android Local Notifications for daily & per-habit reminders.
 */
export async function syncScheduledReminders(
  profile: UserProfile,
  habits: Habit[],
  currentStreak: number
): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    if (!profile.notificationsEnabled) return;

    const notifications: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];

    // Daily reminder per selected weekday (IDs 100..106)
    const [dh, dm] = (profile.reminderTime || '09:00').split(':').map(Number);
    for (const jsDay of profile.reminderDays) {
      // Capacitor weekday: 1=Sun, 2=Mon, ..., 7=Sat
      const capWeekday = jsDay + 1;
      notifications.push({
        id: 100 + jsDay,
        title: currentStreak > 0 ? `Keep your ${currentStreak}-day streak alive!` : 'Your daily missions are waiting',
        body: "Open LEVEL UP and become 1% better today.",
        schedule: {
          on: { weekday: capWeekday, hour: dh || 9, minute: dm || 0 },
          repeats: true,
          allowWhileIdle: true,
        },
        smallIcon: 'ic_stat_levelup',
        iconColor: '#A3E635',
      });
    }

    // Individual habit reminders (IDs 1000+)
    habits
      .filter((h) => !h.archived && h.reminderEnabled && h.reminderTime)
      .slice(0, 20)
      .forEach((h, idx) => {
        const [hh, mm] = (h.reminderTime || '08:30').split(':').map(Number);
        notifications.push({
          id: 1000 + idx,
          title: `Time to LEVEL UP: ${h.title}`,
          body: `${h.targetMinutes} min session · +${h.xpReward} XP waiting.`,
          schedule: {
            on: { hour: hh || 8, minute: mm || 30 },
            repeats: true,
            allowWhileIdle: true,
          },
          smallIcon: 'ic_stat_levelup',
          iconColor: '#A3E635',
        });
      });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Non-fatal
  }
}
