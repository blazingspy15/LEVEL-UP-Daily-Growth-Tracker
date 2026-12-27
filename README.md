# LEVEL UP – Daily Growth Tracker

<p align="center">
  <img src="assets/icon/levelup-icon-1024.png" width="120" alt="LEVEL UP App Icon" />
</p>

<p align="center">
  <strong>A personal growth operating system for habits, streaks, skill mastery, focus sessions, and daily reflection.</strong><br/>
  <em>“Don’t aim to be perfect. Aim to be 1% better every day.”</em>
</p>

<p align="center">
  <a href="https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker/releases"><strong>Download Android APK</strong></a> ·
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

- **Today Dashboard (`Home`)**: Animated daily progress ring, personalized greeting, local date & day, streak/XP/level pills, level XP bar, Streak Freeze indicator, Rest Day toggle, Focus Timer launcher pill, Today’s Missions with inline editable minutes, active skills strip, Daily Challenges preview, Daily Reflection prompt, and rotating mindset quote.
- **Habit Tracker (`Habits`)**: Full create/edit/delete CRUD across 9 categories, daily / weekly / custom-day schedules, per-habit reminders, completion history drawer, and a monthly **Calendar Tracking View** (Completed, Missed, Upcoming, Rest Day).
- **My Skills (`Skills`)**: Goal & target hours tracking, progressive skill levels, milestones (+40 XP each), practice session logging with notes, learning history, and one-tap Focus Timer linking.
- **Daily Reflection Journal**: Mood check-in (`Crushed it`, `Solid`, `Okay`, `Tough`), daily wins, lessons learned, tomorrow’s #1 1% focus (+15 XP once per day), and reflection history.
- **Streak System & Contribution Heatmap**: Strict **local-timezone safe** streak math (never shifts or resets due to UTC conversions), overall/habit/skill streaks, weekly consistency score, **Streak Freeze** recovery system earned via achievements, and a 52-week GitHub-style contribution heatmap.
- **Gamification & XP**: Anti-duplicate XP transaction ledger (prevents repeat-click XP farming), Levels 1–7 (`Beginner` → `Master`), celebratory level-up modal, daily all-missions bonus (+30 XP), 7-day streak bonus (+50 XP), and 10 achievement badges.
- **Analytics & Challenges (`Progress`)**: `7D`, `30D`, `90D`, and `All` range switcher, KPI cards, dynamic insight generation, interactive Recharts visualizations (Completion Rate, XP Over Time, Hours by Skill), and Daily/Weekly challenges.
- **Focus Timer**: Pomodoro (`25/5/15`) and custom countdown modes with wall-clock `endTimestamp` accuracy across mobile backgrounding, automatic skill/habit session logging, sound/haptics, and completion summaries.
- **Native Android Experience**: Capacitor Android app (`com.blazingspy15.levelup`) with hardware back button handling, theme-synced status bar, native splash screen, adaptive launcher icons, Android 13+ local reminder notifications, haptic feedback, soft keyboard resizing, and dual-layer persistence (`localStorage` + Android `SharedPreferences`).
- **Profile, Backup & Theme**: Avatar emoji/color/photo upload, dark & light mode, goals, week start day, 12h/24h format, JSON backup export/import, XP history, and optional Supabase cloud sync readiness.

---

## Technologies Used

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Recharts, Lucide React
- **Mobile Runtime**: Capacitor 6 Android (`@capacitor/app`, `haptics`, `keyboard`, `local-notifications`, `preferences`, `splash-screen`, `status-bar`)
- **Persistence**: Local-first (`localStorage` + Android `SharedPreferences` via `@capacitor/preferences`) + optional Supabase PostgreSQL schema with Row Level Security
- **PWA**: Web App Manifest + custom Service Worker for offline caching and home-screen install

---

## Project Structure

```text
LEVEL-UP-Daily-Growth-Tracker/
├── src/                    # React + TypeScript application source
│   ├── components/         # UI primitives, views, modals, onboarding, timer, reflection
│   ├── lib/                # Local dates, streak/analytics engine, storage, native bridge
│   ├── store/              # AppContext state & anti-duplicate XP reducer
│   └── types/              # Shared TypeScript interfaces
├── public/                 # PWA manifest, service worker, web icons
├── android/                # Native Capacitor Android project (Gradle)
├── assets/
│   ├── icon/               # High-res 1024px app icon source
│   └── splash/             # Splash screen artwork
├── docs/
│   ├── screenshots/        # App screenshots
│   └── BUILD_ANDROID.md    # Android APK/AAB build & signing guide
├── supabase/
│   └── schema.sql          # Optional cloud sync database schema (RLS)
├── capacitor.config.ts     # Capacitor configuration
├── package.json
├── .gitignore
└── LICENSE
```

---

## Quick Start (Web Development)

```bash
git clone https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker.git
cd LEVEL-UP-Daily-Growth-Tracker
npm install
npm run dev
```

Build the web production bundle:

```bash
npm run typecheck
npm run build
npm run preview
```

---

## Android APK Installation

1. Open the [**Releases page**](https://github.com/blazingspy15/LEVEL-UP-Daily-Growth-Tracker/releases) on your Android phone.
2. Download the latest `LEVEL-UP-v1.0.0.apk` file from the **v1.0.0** release assets.
3. Tap the downloaded APK and allow **Install unknown apps** for your browser/file manager if prompted.
4. Launch **LEVEL UP**, complete the quick onboarding (or tap **Skip setup**), and start building your streak!

---

## Building the Android APK & AAB

See [docs/BUILD_ANDROID.md](docs/BUILD_ANDROID.md) for full JDK/SDK setup and secure keystore signing instructions.

```bash
# Sync web build into android/
npm run cap:sync

# Build debug APK
npm run android:debug

# Build release APK / Google Play AAB
npm run android:release
npm run android:bundle
```

---

## Optional Supabase Cloud Sync

The app works **100% offline / local-first** out of the box. To prepare cloud synchronization:

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor.
2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

*(Never commit `.env`, `.jks`, `.keystore`, or `key.properties` files.)*

---

## Roadmap

- [ ] End-to-end Supabase Auth & real-time cloud sync engine
- [ ] Android home screen streak & daily mission widget
- [ ] Weekly AI-style growth summary cards exportable as images
- [ ] Social accountability groups / friend streak challenges
- [ ] Google Play Store signed AAB publishing

---

## License

Released under the [MIT License](LICENSE).
