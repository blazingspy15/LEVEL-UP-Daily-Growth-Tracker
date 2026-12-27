import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { APP_STORAGE_KEY } from './constants';
import {
  FOCUS_TIMER_NOTIFICATION_ID,
  TEST_NOTIFICATION_ID,
  buildReminderPlan,
} from './reminders';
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
export async function persistToNativeStorage(json: string): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    await Preferences.set({ key: APP_STORAGE_KEY, value: json });
    return true;
  } catch {
    return false;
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
          id: TEST_NOTIFICATION_ID,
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
 * Schedule a one-shot Android LocalNotification for when a Focus Timer finishes
 * (ensures alerts arrive reliably even when the app is backgrounded or screen locked).
 */
export async function scheduleFocusTimerNotification(
  endTimestamp: number,
  phase: 'focus' | 'short_break' | 'long_break',
  durationMinutes: number
): Promise<void> {
  if (!isNativePlatform()) return;
  if (endTimestamp <= Date.now() + 1000) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await LocalNotifications.cancel({
      notifications: [{ id: FOCUS_TIMER_NOTIFICATION_ID }],
    });

    const isFocus = phase === 'focus';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: FOCUS_TIMER_NOTIFICATION_ID,
          title: isFocus ? 'Focus session complete!' : 'Break finished!',
          body: isFocus
            ? `Great work! You stayed focused for ${durationMinutes} minutes.`
            : 'Ready to dive back into your next focus session?',
          schedule: { at: new Date(endTimestamp), allowWhileIdle: true },
          smallIcon: 'ic_stat_levelup',
          iconColor: '#A3E635',
        },
      ],
    });
  } catch {
    // Non-fatal
  }
}

export async function cancelFocusTimerNotification(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: FOCUS_TIMER_NOTIFICATION_ID }],
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Sync recurring Android Local Notifications for daily & per-habit reminders.
 * Strictly preserves active Focus Timer notification ID (9000) and avoids duplicates.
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
    const toCancel = pending.notifications
      .filter((n) => n.id !== FOCUS_TIMER_NOTIFICATION_ID && n.id !== TEST_NOTIFICATION_ID)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }

    const plan = buildReminderPlan(profile, habits, currentStreak);
    if (plan.length === 0) return;

    await LocalNotifications.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          on:
            item.weekday !== undefined
              ? { weekday: item.weekday, hour: item.hour, minute: item.minute }
              : { hour: item.hour, minute: item.minute },
          repeats: true,
          allowWhileIdle: true,
        },
        smallIcon: 'ic_stat_levelup',
        iconColor: '#A3E635',
      })),
    });
  } catch {
    // Non-fatal
  }
}
