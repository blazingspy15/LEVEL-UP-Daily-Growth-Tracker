# LEVEL UP – Daily Growth Tracker

<p align="center">
  <img src="assets/icon/levelup-icon-1024.png" width="120" alt="LEVEL UP App Icon" />
</p>

<p align="center">
  <strong>Version 1.1.0</strong> — A personal growth operating system for habits, streaks, skill mastery, focus sessions, and daily reflection.<br/>
  <em>“Don’t aim to be perfect. Aim to be 1% better every day.”</em>
</p>

<p align="center">
  <a href="https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker/releases"><strong>Download Android APK</strong></a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="docs/BUILD_ANDROID.md">Android Build Guide</a> ·
  <a href="supabase/schema.sql">Supabase Schema</a>
</p>

---

## Screenshots

| Today Dashboard | Streaks & Activity Heatmap |
| :---: | :---: |
| <img src="docs/screenshots/home-dashboard.png" width="380" alt="LEVEL UP Today Dashboard" /> | <img src="docs/screenshots/streaks-heatmap.png" width="380" alt="LEVEL UP Streaks and Annual Heatmap" /> |

---

## Features

- **Today Dashboard (`Home`)**: Animated daily progress ring, greeting, local date & day, streak/XP/level pills, quick action strip (**Focus**, **Log Skill**, **Reflect**, **New Habit**), Streak Freeze badge, Rest Day toggle, Today’s Missions with editable actual minutes, active skills strip, Daily Challenges preview, Daily Reflection prompt, and rotating mindset quote.
- **Habit Tracker (`Habits`)**: Create, edit, **archive/restore**, and delete habits across 9 categories. Supports **daily**, **weekly** (consecutive *week* streaks & pro-rated completion rates), and **custom-day** schedules, per-habit reminders, completion history drawer, and monthly **Calendar Tracking View**.
- **My Skills (`Skills`)**: Target hours, progressive skill levels, milestones (+40 XP each), manual practice logs with notes, learning history, and one-tap Focus Timer linking.
- **Daily Reflection Journal**: Mood check-in (`Crushed it`, `Solid`, `Okay`, `Tough`), daily wins, lessons learned, tomorrow’s #1 1% focus (+15 XP once/day), and entry history.
- **Streak System & Contribution Heatmap**: Strict **local-timezone safe** date math (no UTC drift), overall/habit/skill streaks, weekly consistency score, **Streak Freeze** recovery system earned via achievements, and a 52-week GitHub-style contribution heatmap.
- **Gamification & XP**: Anti-duplicate XP ledger (prevents repeat-click XP farming), Levels 1–7 (`Beginner` → `Master`), celebratory level-up modal, daily bonus XP (+30), 7-day streak bonus (+50), and 10 achievement badges.
- **Analytics & Challenges (`Progress`)**: `7D`, `30D`, `90D`, and `All` range switcher, KPI cards (excluding rest days fairly from denominators), dynamic insights tailored to 0-day / 1-day / active ranges, Recharts visualizations, and Daily/Weekly challenges.
- **Focus Timer**: Pomodoro (`25/5/15`) and custom countdown modes using drift-free wall-clock `endTimestamp`, double-completion protection, automatic linked habit/skill session logging, Android background completion notifications, sound/haptics, and completion summary.
- **Native Android Experience**: Capacitor 6 Android app (`com.blazingspy15.levelup`, v1.1.0 / `versionCode 2`) with hardware back button handling, theme-synced status bar, native splash screen, adaptive launcher icons, Android 13+ local reminder notifications respecting custom habit schedules, haptics, and safe keyboard resizing.
- **Profile, Backup & Theme**: Avatar emoji/color/photo upload, dark & light mode (accessible contrast), reduced motion support, goals, week start day, 12h/24h format, validated JSON backup export/import, XP history, and in-app confirmation modals.

---

## Technologies Used

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Recharts, Lucide React
- **Testing**: Vitest 3
- **Mobile Runtime**: Capacitor 6 Android (`@capacitor/app`, `haptics`, `keyboard`, `local-notifications`, `preferences`, `splash-screen`, `status-bar`)
- **PWA**: Web App Manifest + versioned Service Worker (`level-up-v2`) with offline caching & update prompt

---

## Installation & Development

```bash
git clone https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker.git
cd LEVEL-UP-Daily-Growth-Tracker
npm install
```

### Commands

```bash
npm run dev          # Start local dev server
npm run typecheck    # TypeScript strict check
npm test             # Run automated Vitest suite
npm run build        # Build production web bundle -> dist/
npm run preview      # Preview production build locally
npm run cap:sync     # Build web bundle and sync into android/
npm run android:debug    # Build debug APK
npm run android:release  # Build release APK (signed if key.properties present)
npm run android:bundle   # Build release AAB for Google Play Store
```

---

## Android APK Installation

1. Open the [**Releases page**](https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker/releases) on your Android phone.
2. Download the APK asset from the desired release (e.g., `LEVEL-UP-v1.0.0.apk` or newer).
3. Tap the downloaded APK and allow **Install unknown apps** for your browser or Files app if prompted.
4. Launch **LEVEL UP**, complete onboarding (or tap **Skip setup**), and optionally enable notifications in **Profile**.

For building and securely signing your own release APK or Play Store AAB, see [docs/BUILD_ANDROID.md](docs/BUILD_ANDROID.md).

---

## PWA Deployment

- **Netlify**: Ready out of the box via [`netlify.toml`](netlify.toml) (SPA fallback + `no-cache` header for `/sw.js`).
- **Vercel**: Import repository with Framework Preset `Vite`, build command `npm run build`, output directory `dist`.
- **Install on Mobile**: Open the deployed HTTPS URL in Chrome (Android) or Safari (iOS) → **Add to Home Screen**.

---

## Data Storage & Known Limitations

- **Local-First Persistence**: All user data (profile, habits, completions, rest days, streak freezes, skills, sessions, XP ledger, achievements, reflections, preferences) persists locally in `localStorage` and is mirrored to Android `SharedPreferences` via `@capacitor/preferences` on native devices. On startup, native hydration finishes before any write occurs so cached resets never overwrite saved progress.
- **Schema Migrations**: Persisted state is versioned (`CURRENT_SCHEMA_VERSION = 2`) and migrated automatically with validation and XP ledger deduplication.
- **Backup & Restore**: Export/import validated JSON backups directly from **Profile → Backup & Data**.
- **Known Limitations**:
  - **Cloud Sync (Optional / Not Yet Active)**: `supabase/schema.sql` and `src/lib/supabase.ts` are included as preparation, but user sign-in and automatic cross-device sync are **not yet implemented** in v1.1.0. The app works completely offline without any Supabase account.
  - **Web Browser Reminders**: Browser notifications only trigger while the app tab is open. Use the Android APK for scheduled background local alarms.
  - **Android Battery Optimization**: Some OEM Android skins (MIUI, One UI, ColorOS) may delay exact local alarms under aggressive battery saver modes.
  - **Release Signing**: Unsigned release APK/AAB configs are ready; signing requires a local private keystore via `android/key.properties` (never committed).

---

## Version History

- **v1.1.0** (`versionCode 2`) — Stability, weekly habit streaks, habit archiving, native hydration safety, timer reliability & background alerts, schedule-aware reminders, automated Vitest tests, PWA v2 update flow, accessibility & reduced motion polish. See [CHANGELOG.md](CHANGELOG.md).
- **v1.0.0** (`versionCode 1`) — Initial React PWA & Capacitor 6 Android release.

---

## License

Released under the [MIT License](LICENSE).
