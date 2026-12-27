# Changelog

All notable changes to **LEVEL UP – Daily Growth Tracker** are documented here.

## [1.1.1] - 2026-12-27

### Fixed
- **Custom Time Picker for Mobile & Android WebView (`TimePickerField`)**: Replaced native `<input type="time">` controls in **Profile**, **Habits**, and **Onboarding** with a custom touch-friendly modal time picker (`+`/`-` hour & minute steppers, `AM`/`PM` toggle in 12h mode, quick minute chips, common presets, and explicit **Set Time** / **Cancel** buttons) that respects 12h/24h preferences and never clears to an invalid empty string.
- **Custom Focus Timer Duration Input**: Fixed a bug where clearing `25` to type another number immediately snapped back to `25` (causing `4` to become `254` → clamped to `180`). Added buffered numeric draft state (`inputMode="numeric"`) plus `−5` / `+5` step buttons and a `25m` preset chip.
- **Completed Habit Inline "Time" Editor (`Home`)**: Replaced fragile `onBlur`-only number input with a controlled numeric draft, `+5` chip, and explicit **Save** / **Cancel** buttons.
- **Mobile Numeric Inputs (`Habits` & `Skills`)**: Updated `targetMinutes`, `xpReward`, and `sessionMinutes` inputs to allow free backspacing/typing without snapping to `0`, and replaced `weeklyTarget` number input with `−` / `+` stepper buttons.

### Changed
- Bumped web version to `1.1.1`, service worker cache to `level-up-v3`, and Android `versionName` to `"1.1.1"` (`versionCode 3`).

## [1.1.0] - 2026-12-27

### Added
- **Weekly Habit Streaks & Smart Scheduling**: Weekly habits now track consecutive *weeks* meeting their target (`w` unit), stop penalizing remaining days once the weekly goal is satisfied, and compute pro-rated 30-day completion rates.
- **Habit Archiving**: Archive / restore habits without losing historical completions or XP (excluded from Today's Missions, reminders, and active analytics).
- **In-App Confirmation Modals**: Replaced blocking browser `window.confirm()` dialogs with mobile-friendly `ConfirmModal` components for deleting habits, deleting skills, and resetting data.
- **Home Quick Action Strip**: One-tap access to **Focus**, **Log Skill**, **Reflect**, and **New Habit** directly beneath Today's Progress ring.
- **Background Focus Timer Notifications (Android)**: Schedules a dedicated native local alarm (ID `9000`) when a Focus Timer starts and cancels it cleanly on pause, reset, skip, or completion.
- **Versioned Storage Migrations (`v1` → `v2`)**: `migrateState()` and `normalizeState()` validate field types, sanitize invalid values, deduplicate XP ledger entries, and preserve all user data across upgrades.
- **Automated Test Suite (Vitest)**: 18+ unit tests covering local-timezone dates, weekly/custom/daily schedules, streaks, rest days, analytics edge cases, migrations, native hydration safety, backup import validation, focus timer drift/double-completion guards, and reminder scheduling.
- **PWA Update Prompt & Offline Shell**: Bumped service worker cache to `level-up-v2`, precached PNG icons, added cache-first handling for hashed assets, and surfaced an in-app update banner when a new web build is ready.
- **Accessibility & Reduced Motion**: Wrapped app in Framer Motion `<MotionConfig reducedMotion="user">`, added `prefers-reduced-motion` CSS rules, `:focus-visible` outlines, `role="switch"` / `aria-checked`, and explicit `aria-label`s.

### Fixed
- **Mobile & Android WebView Scrolling Bug**: Removed `overflow-x: hidden` and `overscroll-behavior-y: contain` from `html, body` (replaced with `overflow-x: clip` + `touch-action: pan-y` + `-webkit-overflow-scrolling: touch`), removed Capacitor `captureInput: true` which intercepted touch-scroll gestures on Android WebView, switched Keyboard resize mode to `native`, added `touch-action: pan-x pan-y` on horizontal strips, and replaced Modal scroll locking with a reference-counted lock to prevent stuck `overflow: hidden`.
- **Native Hydration Race Condition**: Deferred `localStorage` and Android `SharedPreferences` writes until native restoration completes so empty WebView defaults can never overwrite saved progress.
- **Focus Timer Double-Completion**: Added synchronous `endTimestamp` deduplication (`focus_end::<ms>`) and updater-level verification so concurrent `setInterval`, `visibilitychange`, and `focus` events cannot record duplicate sessions or XP.
- **Focus Timer Midnight Boundary**: Sessions finishing before midnight and reopened the next day now record on the actual local completion date.
- **Pomodoro Round 4 Skip**: Skipping round 4 now correctly transitions to `long_break` (15m) instead of `short_break` (5m).
- **Storage Thrashing**: Avoided writing full JSON state to Android `SharedPreferences` every second during active timer countdown ticks.
- **Custom Habit Reminders**: Android notifications now respect `scheduleType: 'custom'` (`customDays`) and exclude archived habits instead of firing every day.
- **Web Reminder Deduplication**: Prevented duplicate web habit notifications within the same minute and checked scheduled dates.
- **UTC Date Bug in `weekly_milestone`**: Replaced `.completedAt.slice(0, 10)` with local-timezone `timestampToLocalDateKey()`.
- **Challenge `learn_minutes` Double Counting**: Avoided double-counting timer sessions linked to coding/education habits.
- **Rest Days in Analytics**: Excluded rest days from completion-rate denominators so recovery days never lower consistency percentages.
- **StrictMode Duplicate Toasts**: Removed `pushToast()` side effects inside `setState` updater callbacks.
- **Backup Import Validation**: Added 5 MB limit and clear error messages for empty files, malformed JSON, missing profiles, or unrecognized files.
- **Cloud Sync Labeling**: Explicitly marked optional Supabase cloud sync as planned / not yet active in v1.1.0.

### Changed
- Bumped web `package.json` version to `1.1.0`.
- Bumped Android `versionName` to `"1.1.0"` and `versionCode` to `2` (application ID `com.blazingspy15.levelup` preserved).
- Refined light-mode accent contrast (`#4D7C0F`) and faint text contrast for improved legibility.

## [1.0.0] - 2026-12-27
- Initial React/TypeScript PWA and Capacitor 6 Android release (`LEVEL-UP-v1.0.0.apk`).
- Today Dashboard, Habit Tracker (list & calendar), My Skills, Daily Reflection Journal, Streaks & 52-week Heatmap, Gamification/XP, Recharts Analytics, Focus Timer, Profile, JSON Backup, and native Android integration.
