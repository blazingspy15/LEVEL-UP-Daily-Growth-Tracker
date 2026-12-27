import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Flame,
  Zap,
  Trophy,
  Timer,
  Plus,
  ChevronRight,
  Snowflake,
  Coffee,
  Sparkles,
  Clock,
  BookHeart,
  Brain,
} from 'lucide-react';
import { DAILY_CHALLENGES, MOTIVATIONAL_QUOTES } from '../../lib/constants';
import { formatDuration, formatReadableDate, parseLocalDateKey } from '../../lib/dates';
import {
  challengeStateKey,
  completionKey,
  getChallengeProgress,
  getDayHabitSummary,
  getScheduledHabitsForDate,
  getSkillStats,
  getXpOnDate,
} from '../../lib/stats';
import { useApp } from '../../store/AppContext';
import type { TabId } from '../../types';
import { ProgressRing } from '../ui/ProgressRing';

interface HomeViewProps {
  onNavigate: (tab: TabId, subTab?: string) => void;
  onQuickAddHabit: () => void;
  onQuickLogSkill: (skillId?: string) => void;
}

export function HomeView({
  onNavigate,
  onQuickAddHabit,
  onQuickLogSkill,
}: HomeViewProps) {
  const {
    state,
    todayKey,
    totalXp,
    levelInfo,
    overallStreak,
    toggleHabitCompletion,
    updateHabitMinutes,
    toggleRestDay,
    setTimerOpen,
    setTimerConfig,
    setReflectionOpen,
  } = useApp();

  const [editingMinId, setEditingMinId] = useState<string | null>(null);
  const [editingMinDraft, setEditingMinDraft] = useState<string>('');

  const summary = useMemo(
    () => getDayHabitSummary(state, todayKey),
    [state, todayKey]
  );
  const scheduledHabits = useMemo(
    () => getScheduledHabitsForDate(state, todayKey),
    [state, todayKey]
  );
  const todayXp = useMemo(() => getXpOnDate(state, todayKey), [state, todayKey]);

  const quote = useMemo(() => {
    const dt = parseLocalDateKey(todayKey);
    const dayIndex =
      Math.floor(dt.getTime() / (1000 * 60 * 60 * 24)) % MOTIVATIONAL_QUOTES.length;
    return MOTIVATIONAL_QUOTES[Math.abs(dayIndex)];
  }, [todayKey]);

  const topChallenges = useMemo(
    () =>
      DAILY_CHALLENGES.slice(0, 3).map((ch) => {
        const progress = getChallengeProgress(state, ch, todayKey);
        const st = state.challengeStates[challengeStateKey(ch.id, progress.periodKey)];
        return { ch, progress, claimed: Boolean(st?.claimed) };
      }),
    [state, todayKey]
  );

  const formatTimerClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const launchHabitTimer = (habitId: string, minutes: number) => {
    setTimerConfig({
      mode: 'custom',
      phase: 'focus',
      customMinutes: Math.max(5, Math.min(180, minutes)),
      linkedHabitId: habitId,
      linkedSkillId: '',
    });
    setTimerOpen(true);
  };

  const streakMsg =
    overallStreak.current >= 14
      ? `${overallStreak.current} days strong — you’re unstoppable!`
      : overallStreak.current >= 7
      ? `One full week+ streak! Protect your momentum.`
      : overallStreak.current >= 3
      ? `Momentum is building! Keep the chain going.`
      : overallStreak.current === 1
      ? `Great start! Day 2 turns effort into a streak.`
      : `Complete just 1 mission today to ignite your streak.`;

  return (
    <div className="flex flex-col gap-5 pb-28">
      {/* Header */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            {formatReadableDate(todayKey)}
          </p>
          <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
            Let’s become <span className="text-accent">1% better</span> today
            {state.profile.name ? `, ${state.profile.name.split(' ')[0]}` : ''}.
          </h1>
        </div>
        <button
          onClick={() => setTimerOpen(true)}
          className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-95 ${
            state.timer.isRunning
              ? 'border-accent/50 bg-accent-soft text-accent animate-pulse-ring'
              : 'border-line bg-surface text-ink hover:border-accent/40'
          }`}
        >
          <Timer className="h-4 w-4 text-accent" />
          <span className="font-mono tabular-nums">
            {state.timer.isRunning
              ? formatTimerClock(state.timer.remainingSeconds)
              : 'Focus'}
          </span>
        </button>
      </header>

      {/* Hero Progress Ring Card */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative flex items-center gap-5">
          <ProgressRing percent={summary.percent} size={118} strokeWidth={10}>
            <span className="font-mono text-2xl font-extrabold tracking-tight text-ink tabular-nums">
              {summary.percent}%
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              done
            </span>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent">
              Today’s Progress
            </p>
            <p className="mt-1 text-base font-bold text-ink">
              {summary.isRestDay
                ? 'Rest & Recovery Day'
                : summary.scheduled === 0
                ? 'No habits scheduled yet'
                : summary.completed === summary.scheduled
                ? 'All missions complete!'
                : `${summary.completed} of ${summary.scheduled} missions done`}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              +{todayXp} XP earned today · {formatDuration(summary.minutesLogged)} logged
            </p>

            {/* Level progress bar */}
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-ink">
                  Lvl {levelInfo.level} · {levelInfo.title}
                </span>
                <span className="font-mono text-muted tabular-nums">
                  {levelInfo.isMax
                    ? 'MAX'
                    : `${levelInfo.xpIntoLevel}/${levelInfo.xpForNextLevel}`}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${levelInfo.progressPercent}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  className="h-full rounded-full bg-accent"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Stat pills */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <button
            onClick={() => onNavigate('progress', 'streaks')}
            className="flex flex-col rounded-2xl border border-line bg-elevated/70 p-3 text-left transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-1.5 text-amber-400">
              <Flame className="h-3.5 w-3.5 fill-amber-400/30" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Streak
              </span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-ink tabular-nums">
              {overallStreak.current}d
            </p>
          </button>

          <button
            onClick={() => onNavigate('progress', 'analytics')}
            className="flex flex-col rounded-2xl border border-line bg-elevated/70 p-3 text-left transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-1.5 text-accent">
              <Zap className="h-3.5 w-3.5 fill-accent/30" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Total XP
              </span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-ink tabular-nums">
              {totalXp.toLocaleString()}
            </p>
          </button>

          <button
            onClick={() => onNavigate('profile')}
            className="flex flex-col rounded-2xl border border-line bg-elevated/70 p-3 text-left transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-1.5 text-violet-400">
              <Trophy className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Level
              </span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-ink tabular-nums">
              Lv {levelInfo.level}
            </p>
          </button>
        </div>

        {/* Streak encouragement + Freeze / Rest controls */}
        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl border border-line bg-bg/50 px-3.5 py-2.5">
          <p className="min-w-0 truncate text-xs text-muted">{streakMsg}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            {state.profile.streakFreezes > 0 && (
              <span
                title="Streak Freezes available"
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-400"
              >
                <Snowflake className="h-3 w-3" />
                {state.profile.streakFreezes}
              </span>
            )}
            <button
              onClick={() => toggleRestDay(todayKey)}
              title="Toggle rest day"
              aria-pressed={summary.isRestDay}
              className={`inline-flex min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                summary.isRestDay
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-elevated text-muted hover:text-ink'
              }`}
            >
              <Coffee className="h-3 w-3" />
              {summary.isRestDay ? 'Rest On' : 'Rest'}
            </button>
          </div>
        </div>
      </section>

      {/* Primary Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-4 gap-2">
        <button
          onClick={() => setTimerOpen(true)}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface p-2 text-center transition hover:border-accent/40 active:scale-95"
        >
          <Timer className="h-4 w-4 text-accent" />
          <span className="text-[10px] font-bold text-ink">Focus</span>
        </button>
        <button
          onClick={() => onQuickLogSkill()}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface p-2 text-center transition hover:border-sky-400/40 active:scale-95"
        >
          <Brain className="h-4 w-4 text-sky-400" />
          <span className="text-[10px] font-bold text-ink">Log Skill</span>
        </button>
        <button
          onClick={() => setReflectionOpen(true)}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface p-2 text-center transition hover:border-violet-400/40 active:scale-95"
        >
          <BookHeart className="h-4 w-4 text-violet-400" />
          <span className="text-[10px] font-bold text-ink">Reflect</span>
        </button>
        <button
          onClick={onQuickAddHabit}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface p-2 text-center transition hover:border-accent/40 active:scale-95"
        >
          <Plus className="h-4 w-4 text-emerald-400" />
          <span className="text-[10px] font-bold text-ink">New Habit</span>
        </button>
      </section>

      {/* Today's Missions */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted">
            Today’s Missions
          </h2>
          <button
            onClick={onQuickAddHabit}
            className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-1 text-[11px] font-bold text-ink transition hover:bg-accent hover:text-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Habit
          </button>
        </div>

        {scheduledHabits.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-surface/60 p-7 text-center">
            <p className="text-sm font-semibold text-ink">No missions scheduled today</p>
            <p className="mt-1 text-xs text-muted">
              Create your first habit to start building streaks and earning XP.
            </p>
            <button
              onClick={onQuickAddHabit}
              className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-ink"
            >
              <Plus className="h-4 w-4" />
              Create Habit
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {scheduledHabits.map((habit) => {
              const rec = state.completions[completionKey(habit.id, todayKey)];
              const done = Boolean(rec?.completed);
              const actualMin = rec?.minutesSpent ?? 0;

              return (
                <motion.div
                  key={habit.id}
                  layout
                  initial={false}
                  className={`group flex items-center gap-3.5 rounded-2xl border p-3.5 transition ${
                    done
                      ? 'border-accent/30 bg-accent-soft/50'
                      : 'border-line bg-surface hover:border-ink/15'
                  }`}
                >
                  <button
                    onClick={() => toggleHabitCompletion(habit.id, todayKey)}
                    aria-label={done ? `Undo ${habit.title}` : `Complete ${habit.title}`}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-90 ${
                      done
                        ? 'border-accent bg-accent text-accent-ink shadow-glow'
                        : 'border-ink/20 bg-elevated text-transparent hover:border-accent/60'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-bold transition ${
                        done ? 'text-muted line-through' : 'text-ink'
                      }`}
                    >
                      {habit.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: habit.color }}
                        />
                        {habit.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" />
                        {done ? `${actualMin}/${habit.targetMinutes}m` : `${habit.targetMinutes}m`}
                      </span>
                      <span className="font-mono font-semibold text-accent">
                        +{habit.xpReward} XP
                      </span>
                    </div>

                    {done && editingMinId === habit.id && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={editingMinDraft}
                          onChange={(e) =>
                            setEditingMinDraft(e.target.value.replace(/\D/g, '').slice(0, 3))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const parsed = parseInt(editingMinDraft, 10);
                              if (Number.isFinite(parsed) && parsed >= 1) {
                                updateHabitMinutes(habit.id, todayKey, Math.min(600, parsed));
                              }
                              setEditingMinId(null);
                            }
                          }}
                          autoFocus
                          aria-label={`Actual minutes for ${habit.title}`}
                          className="w-16 rounded-lg border border-accent bg-bg px-2 py-1.5 text-center font-mono text-xs font-bold text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const cur = parseInt(editingMinDraft, 10) || 0;
                            setEditingMinDraft(String(Math.min(600, cur + 5)));
                          }}
                          className="rounded-lg border border-line bg-elevated px-2 py-1.5 font-mono text-[11px] font-bold text-ink active:scale-95"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = parseInt(editingMinDraft, 10);
                            updateHabitMinutes(
                              habit.id,
                              todayKey,
                              Number.isFinite(parsed) && parsed >= 1
                                ? Math.min(600, parsed)
                                : actualMin || habit.targetMinutes
                            );
                            setEditingMinId(null);
                          }}
                          className="rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-bold text-accent-ink active:scale-95"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMinId(null)}
                          className="rounded-lg px-1.5 py-1.5 text-[11px] font-semibold text-muted hover:text-ink"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  {done ? (
                    <button
                      onClick={() => {
                        if (editingMinId === habit.id) {
                          setEditingMinId(null);
                        } else {
                          setEditingMinDraft(String(actualMin || habit.targetMinutes));
                          setEditingMinId(habit.id);
                        }
                      }}
                      className="min-h-[36px] rounded-xl bg-elevated px-3 py-1.5 text-[11px] font-bold text-muted hover:text-ink active:scale-95"
                    >
                      Time
                    </button>
                  ) : (
                    <button
                      onClick={() => launchHabitTimer(habit.id, habit.targetMinutes)}
                      aria-label={`Start timer for ${habit.title}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-elevated text-muted transition hover:border-accent/50 hover:text-accent active:scale-95"
                    >
                      <Timer className="h-4 w-4" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Skills strip */}
      {state.skills.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">
              Continue Learning
            </h2>
            <button
              onClick={() => onNavigate('skills')}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent"
            >
              View all
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {state.skills.slice(0, 5).map((skill) => {
              const st = getSkillStats(state, skill, todayKey);
              return (
                <button
                  key={skill.id}
                  onClick={() => onQuickLogSkill(skill.id)}
                  className="flex w-44 shrink-0 flex-col rounded-2xl border border-line bg-surface p-3.5 text-left transition active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: skill.color }}
                    />
                    <span className="font-mono text-[11px] font-bold text-muted">
                      {st.progressPercent}%
                    </span>
                  </div>
                  <p className="mt-2 truncate text-sm font-bold text-ink">
                    {skill.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                    {st.totalHours.toFixed(1)} / {skill.targetHours}h
                  </p>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${st.progressPercent}%`,
                        backgroundColor: skill.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily Challenges preview */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted">
            Daily Challenges
          </h2>
          <button
            onClick={() => onNavigate('progress', 'challenges')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent"
          >
            All challenges
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {topChallenges.map(({ ch, progress, claimed }) => (
            <button
              key={ch.id}
              onClick={() => onNavigate('progress', 'challenges')}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left transition active:scale-[0.99]"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-ink">{ch.title}</p>
                  <span className="shrink-0 font-mono text-xs font-bold text-accent">
                    {claimed ? 'Claimed' : `+${ch.xpReward} XP`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-muted tabular-nums">
                {progress.percent}%
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Daily Reflection Journal Card */}
      <section>
        <button
          onClick={() => setReflectionOpen(true)}
          className="flex w-full items-center gap-3.5 rounded-3xl border border-line bg-surface p-4 text-left transition hover:border-accent/40 active:scale-[0.99]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-400">
            <BookHeart className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">
              Daily Reflection Journal
            </p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {state.reflections[todayKey]
                ? 'Reflection logged today · Tap to edit or view history'
                : 'Log wins, lessons & tomorrow’s 1% focus (+15 XP)'}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
        </button>
      </section>

      {/* Motivational Quote Card */}
      <section className="rounded-3xl border border-line bg-gradient-to-br from-surface to-elevated/60 p-5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          Daily Mindset
        </div>
        <p className="mt-2 text-sm font-medium leading-relaxed text-ink">
          “{quote}”
        </p>
      </section>
    </div>
  );
}
