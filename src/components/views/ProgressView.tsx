import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Flame,
  Snowflake,
  Sparkles,
  Trophy,
  Lock,
  Check,
  TrendingUp,
  Award,
  Zap,
  Clock,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  DAILY_CHALLENGES,
  WEEKLY_CHALLENGES,
} from '../../lib/constants';
import { addDays, formatDuration, formatShortDate } from '../../lib/dates';
import {
  buildHeatmapData,
  calculateHabitStreak,
  challengeStateKey,
  getAnalyticsData,
  getChallengeProgress,
  getSkillStats,
  hasActivityOnDate,
  type HeatmapDay,
} from '../../lib/stats';
import { useApp } from '../../store/AppContext';
import type { AnalyticsRange } from '../../types';

interface ProgressViewProps {
  initialSubTab?: string;
}

export function ProgressView({ initialSubTab }: ProgressViewProps) {
  const {
    state,
    todayKey,
    overallStreak,
    acceptChallenge,
    claimChallenge,
    useStreakFreeze,
  } = useApp();

  const [subTab, setSubTab] = useState<'analytics' | 'streaks' | 'challenges'>(
    initialSubTab === 'streaks' || initialSubTab === 'challenges'
      ? initialSubTab
      : 'analytics'
  );
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [selectedHeatDay, setSelectedHeatDay] = useState<HeatmapDay | null>(null);
  const heatmapScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (subTab === 'streaks' && heatmapScrollRef.current) {
      heatmapScrollRef.current.scrollLeft = heatmapScrollRef.current.scrollWidth;
    }
  }, [subTab]);

  const analytics = useMemo(
    () => getAnalyticsData(state, range, todayKey),
    [state, range, todayKey]
  );

  // Full year (52 weeks = 364 days) GitHub-style contribution heatmap
  const heatmapDays = useMemo(
    () => buildHeatmapData(state, 364, todayKey),
    [state, todayKey]
  );

  // Organize into columns of 7 days (oldest left, newest right)
  const heatmapWeeks = useMemo(() => {
    const weeks: HeatmapDay[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      weeks.push(heatmapDays.slice(i, i + 7));
    }
    return weeks;
  }, [heatmapDays]);

  const yesterdayKey = addDays(todayKey, -1);
  const canRecoverYesterday =
    state.profile.streakFreezes > 0 &&
    !hasActivityOnDate(state, yesterdayKey) &&
    !state.restDays[yesterdayKey] &&
    !state.freezeUsedDates[yesterdayKey];

  const habitRankings = useMemo(
    () =>
      state.habits
        .filter((h) => !h.archived)
        .map((h) => ({ habit: h, streak: calculateHabitStreak(state, h, todayKey) }))
        .sort((a, b) => b.streak.current - a.streak.current || b.streak.longest - a.streak.longest),
    [state, todayKey]
  );

  const skillRankings = useMemo(
    () =>
      state.skills
        .map((s) => ({ skill: s, stats: getSkillStats(state, s, todayKey) }))
        .sort((a, b) => b.stats.streak - a.stats.streak || b.stats.totalMinutes - a.stats.totalMinutes),
    [state, todayKey]
  );

  const intensityClass = (day: HeatmapDay) => {
    if (day.isFrozen) return 'bg-sky-400';
    if (day.isRestDay) return 'bg-amber-400/70';
    switch (day.intensity) {
      case 4:
        return 'bg-lime-400';
      case 3:
        return 'bg-lime-500/80';
      case 2:
        return 'bg-lime-600/65';
      case 1:
        return 'bg-lime-700/45';
      default:
        return state.profile.theme === 'dark' ? 'bg-white/[0.11]' : 'bg-black/[0.08]';
    }
  };

  const tooltipStyle = {
    backgroundColor: state.profile.theme === 'dark' ? '#181A20' : '#FFFFFF',
    borderColor: state.profile.theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
    borderRadius: '14px',
    fontSize: '12px',
    color: state.profile.theme === 'dark' ? '#F4F4F5' : '#0F1115',
  };

  const tickColor = state.profile.theme === 'dark' ? '#71717A' : '#64748B';
  const gridColor = state.profile.theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const accentHex = state.profile.theme === 'dark' ? '#A3E635' : '#65A30D';

  return (
    <div className="flex flex-col gap-5 pb-28">
      <header className="pt-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Progress</h1>
        <p className="text-xs text-muted">
          Data-driven analytics, streaks, challenges & badges
        </p>

        {/* Sub-tabs */}
        <div className="mt-4 grid grid-cols-3 rounded-2xl border border-line bg-surface p-1">
          {(
            [
              { id: 'analytics', label: 'Analytics' },
              { id: 'streaks', label: 'Streaks' },
              { id: 'challenges', label: 'Challenges' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                subTab === t.id
                  ? 'bg-accent text-accent-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* ANALYTICS SUB-TAB */}
      {subTab === 'analytics' && (
        <div className="flex flex-col gap-4">
          {/* Range Switcher */}
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: '7d', label: '7D' },
                { id: '30d', label: '30D' },
                { id: '90d', label: '90D' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={`rounded-xl border py-2 font-mono text-xs font-bold transition ${
                  range === r.id
                    ? 'border-accent/60 bg-accent-soft text-accent'
                    : 'border-line bg-surface text-muted'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-line bg-surface p-4">
              <div className="flex items-center gap-1.5 text-accent">
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Completion
                </span>
              </div>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink tabular-nums">
                {analytics.overallCompletionRate}%
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {analytics.totalCompleted}/{analytics.totalScheduled} planned
              </p>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-4">
              <div className="flex items-center gap-1.5 text-sky-400">
                <Clock className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Hours Invested
                </span>
              </div>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink tabular-nums">
                {formatDuration(analytics.totalLearningMinutes)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {formatDuration(analytics.weeklyLearningMinutes)} last 7d
              </p>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-4">
              <div className="flex items-center gap-1.5 text-violet-400">
                <Zap className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  XP Earned
                </span>
              </div>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink tabular-nums">
                {analytics.totalXpInRange.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">in selected range</p>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-4">
              <div className="flex items-center gap-1.5 text-amber-400">
                <Flame className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Longest Streak
                </span>
              </div>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink tabular-nums">
                {overallStreak.longest}d
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {analytics.weeklyConsistency}% weekly rate
              </p>
            </div>
          </div>

          {/* Dynamic Insights */}
          <div className="rounded-3xl border border-accent/25 bg-accent-soft/60 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              Growth Insights
            </div>
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {analytics.insights.map((line, i) => (
                <li key={i} className="text-xs leading-relaxed text-ink">
                  • {line}
                </li>
              ))}
            </ul>
          </div>

          {/* Daily Completion Rate Chart */}
          <div className="rounded-3xl border border-line bg-surface p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Daily Completion Rate (%)
            </h3>
            {!analytics.hasAnyActivity ? (
              <p className="mt-3 rounded-2xl border border-dashed border-line py-10 text-center text-xs text-muted">
                Complete a habit to see your daily completion chart.
              </p>
            ) : (
              <div className="mt-3 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.dailySeries} margin={{ left: -8, right: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={range === '7d' ? 8 : 24}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="completionRate"
                      name="Completion %"
                      fill={accentHex}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* XP Over Time Chart */}
          <div className="rounded-3xl border border-line bg-surface p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              XP Earned Over Time
            </h3>
            {!analytics.hasAnyActivity ? (
              <p className="mt-3 rounded-2xl border border-dashed border-line py-10 text-center text-xs text-muted">
                Your XP growth curve will appear after your first activity.
              </p>
            ) : (
              <div className="mt-3 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.dailySeries} margin={{ left: -8, right: 4 }}>
                    <defs>
                      <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={accentHex} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={accentHex} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={range === '7d' ? 8 : 24}
                    />
                    <YAxis
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={34}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="xp"
                      name="XP"
                      stroke={accentHex}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#xpGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Skill Hours Breakdown */}
          {analytics.skillBreakdown.some((s) => s.minutes > 0) && (
            <div className="rounded-3xl border border-line bg-surface p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Hours by Skill
              </h3>
              <div className="mt-3 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.skillBreakdown.filter((s) => s.minutes > 0)}
                    layout="vertical"
                    margin={{ left: 10, right: 16 }}
                  >
                    <XAxis
                      type="number"
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={92}
                      tick={{ fill: tickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="hours" name="Hours" radius={[0, 6, 6, 0]} maxBarSize={20}>
                      {analytics.skillBreakdown
                        .filter((s) => s.minutes > 0)
                        .map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Highlights */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Most Consistent Habit
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {analytics.mostConsistentHabit
                  ? `${analytics.mostConsistentHabit.habit.title} (${analytics.mostConsistentHabit.rate}%)`
                  : 'Complete habits to reveal'}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Most Practised Skill
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {analytics.mostPractisedSkill
                  ? `${analytics.mostPractisedSkill.name} (${formatDuration(analytics.mostPractisedSkill.minutes)})`
                  : 'Log a session to reveal'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STREAKS SUB-TAB */}
      {subTab === 'streaks' && (
        <div className="flex flex-col gap-4">
          {/* Streak Hero */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-3xl border border-amber-500/25 bg-surface p-4 text-center">
              <Flame className="mx-auto h-5 w-5 text-amber-400" />
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink">
                {overallStreak.current}
              </p>
              <p className="text-[10px] font-bold uppercase text-muted">Current</p>
            </div>
            <div className="rounded-3xl border border-line bg-surface p-4 text-center">
              <Trophy className="mx-auto h-5 w-5 text-accent" />
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink">
                {overallStreak.longest}
              </p>
              <p className="text-[10px] font-bold uppercase text-muted">Longest</p>
            </div>
            <div className="rounded-3xl border border-line bg-surface p-4 text-center">
              <Snowflake className="mx-auto h-5 w-5 text-sky-400" />
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-ink">
                {state.profile.streakFreezes}
              </p>
              <p className="text-[10px] font-bold uppercase text-muted">Freezes</p>
            </div>
          </div>

          {/* Weekly Consistency Score */}
          <div className="rounded-3xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                Weekly Consistency
              </span>
              <span className="font-mono text-sm font-extrabold text-accent">
                {overallStreak.activeDaysLast7}/7 days
              </span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${Math.round((overallStreak.activeDaysLast7 / 7) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              Missed a day? Never stress — restart today or use a Streak Freeze earned from achievements.
            </p>
            {canRecoverYesterday && (
              <button
                onClick={() => useStreakFreeze(yesterdayKey)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-400 active:scale-[0.98]"
              >
                <Snowflake className="h-4 w-4" />
                Apply Streak Freeze to Yesterday ({formatShortDate(yesterdayKey)})
              </button>
            )}
          </div>

          {/* GitHub-style Contribution Heatmap */}
          <div className="rounded-3xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Annual Activity Heatmap
              </h3>
              <span className="text-[10px] font-medium text-faint">
                Last 52 weeks · Local TZ
              </span>
            </div>

            <div
              ref={heatmapScrollRef}
              className="no-scrollbar mt-3 overflow-x-auto pb-2"
            >
              <div className="inline-flex gap-1">
                {heatmapWeeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col gap-1">
                    {week.map((day) => (
                      <button
                        key={day.date}
                        onClick={() => setSelectedHeatDay(day)}
                        title={`${day.date}: ${day.count} habits, ${day.minutes}m`}
                        className={`h-3 w-3 rounded-[3px] transition ${intensityClass(day)} ${
                          selectedHeatDay?.date === day.date ? 'ring-2 ring-white' : ''
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] text-faint">
              <span>
                {selectedHeatDay
                  ? `${formatShortDate(selectedHeatDay.date)} · ${selectedHeatDay.count} habits · ${selectedHeatDay.minutes}m · ${selectedHeatDay.xp} XP`
                  : 'Tap any square to inspect activity'}
              </span>
              <div className="flex items-center gap-1">
                <span>Less</span>
                <span
                  className={`h-2.5 w-2.5 rounded-[2px] ${
                    state.profile.theme === 'dark' ? 'bg-white/[0.11]' : 'bg-black/[0.08]'
                  }`}
                />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-lime-700/45" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-lime-600/65" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-lime-500/80" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-lime-400" />
                <span>More</span>
              </div>
            </div>
          </div>

          {/* Individual Habit Streaks */}
          {habitRankings.length > 0 && (
            <div className="rounded-3xl border border-line bg-surface p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                Habit Streaks
              </h3>
              <div className="flex flex-col gap-2">
                {habitRankings.map(({ habit, streak }) => (
                  <div
                    key={habit.id}
                    className="flex items-center justify-between rounded-2xl border border-line bg-elevated/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">{habit.title}</p>
                      <p className="text-[10px] text-muted">
                        Best: {streak.longest}
                        {streak.unit}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-400">
                      <Flame className="h-3 w-3" />
                      {streak.current}
                      {streak.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Individual Skill Streaks */}
          {skillRankings.length > 0 && (
            <div className="rounded-3xl border border-line bg-surface p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                Skill Learning Streaks
              </h3>
              <div className="flex flex-col gap-2">
                {skillRankings.map(({ skill, stats }) => (
                  <div
                    key={skill.id}
                    className="flex items-center justify-between rounded-2xl border border-line bg-elevated/60 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: skill.color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">{skill.name}</p>
                        <p className="text-[10px] text-muted">
                          {stats.totalHours.toFixed(1)}h total
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 font-mono text-xs font-bold text-accent">
                      <Flame className="h-3 w-3" />
                      {stats.streak}d
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CHALLENGES & ACHIEVEMENTS SUB-TAB */}
      {subTab === 'challenges' && (
        <div className="flex flex-col gap-5">
          {/* Daily */}
          <section>
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-muted">
              Daily Challenges
            </h3>
            <div className="flex flex-col gap-2.5">
              {DAILY_CHALLENGES.map((ch) => {
                const progress = getChallengeProgress(state, ch, todayKey);
                const key = challengeStateKey(ch.id, progress.periodKey);
                const cState = state.challengeStates[key];
                const accepted = Boolean(cState?.accepted);
                const claimed = Boolean(cState?.claimed);

                return (
                  <div
                    key={ch.id}
                    className={`rounded-3xl border p-4 ${
                      claimed
                        ? 'border-accent/30 bg-accent-soft/40'
                        : 'border-line bg-surface'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{ch.title}</p>
                        <p className="mt-0.5 text-xs text-muted">{ch.description}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-bold text-accent">
                        +{ch.xpReward} XP
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-muted tabular-nums">
                        {progress.percent}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-faint">
                        {progress.current}/{progress.target} {ch.unit}
                      </span>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                          <Check className="h-3.5 w-3.5" />
                          Claimed
                        </span>
                      ) : progress.complete ? (
                        <button
                          onClick={() => claimChallenge(ch)}
                          className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-ink shadow-glow active:scale-95"
                        >
                          Claim XP
                        </button>
                      ) : accepted ? (
                        <span className="rounded-xl bg-elevated px-3 py-1 text-[11px] font-bold text-muted">
                          Active
                        </span>
                      ) : (
                        <button
                          onClick={() => acceptChallenge(ch)}
                          className="rounded-xl border border-line bg-elevated px-3 py-1 text-[11px] font-bold text-ink hover:border-accent/50"
                        >
                          Accept
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Weekly */}
          <section>
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-muted">
              Weekly Challenges
            </h3>
            <div className="flex flex-col gap-2.5">
              {WEEKLY_CHALLENGES.map((ch) => {
                const progress = getChallengeProgress(state, ch, todayKey);
                const key = challengeStateKey(ch.id, progress.periodKey);
                const cState = state.challengeStates[key];
                const accepted = Boolean(cState?.accepted);
                const claimed = Boolean(cState?.claimed);

                return (
                  <div
                    key={ch.id}
                    className={`rounded-3xl border p-4 ${
                      claimed
                        ? 'border-accent/30 bg-accent-soft/40'
                        : 'border-line bg-surface'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{ch.title}</p>
                        <p className="mt-0.5 text-xs text-muted">{ch.description}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-violet-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-violet-400">
                        +{ch.xpReward} XP
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                        <div
                          className="h-full rounded-full bg-violet-400 transition-all"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-muted tabular-nums">
                        {progress.percent}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-faint">
                        {progress.current}/{progress.target} {ch.unit}
                      </span>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                          <Check className="h-3.5 w-3.5" />
                          Claimed
                        </span>
                      ) : progress.complete ? (
                        <button
                          onClick={() => claimChallenge(ch)}
                          className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-ink shadow-glow active:scale-95"
                        >
                          Claim XP
                        </button>
                      ) : accepted ? (
                        <span className="rounded-xl bg-elevated px-3 py-1 text-[11px] font-bold text-muted">
                          Active
                        </span>
                      ) : (
                        <button
                          onClick={() => acceptChallenge(ch)}
                          className="rounded-xl border border-line bg-elevated px-3 py-1 text-[11px] font-bold text-ink hover:border-accent/50"
                        >
                          Accept
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Achievement Badges */}
          <section>
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-muted">
              Achievements ({Object.keys(state.achievements).length}/{ACHIEVEMENTS.length})
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = Boolean(state.achievements[ach.id]);
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col rounded-3xl border p-4 transition ${
                      unlocked
                        ? 'border-accent/35 bg-surface'
                        : 'border-line bg-surface/50 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: unlocked
                            ? `${ach.badgeColor}24`
                            : 'rgba(161,161,170,0.12)',
                          color: unlocked ? ach.badgeColor : '#71717A',
                        }}
                      >
                        {unlocked ? (
                          <Award className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <span className="font-mono text-[10px] font-bold text-accent">
                        +{ach.xpBonus} XP
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-bold text-ink">{ach.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">
                      {ach.requirementLabel}
                    </p>
                    {ach.grantsFreeze && (
                      <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[9px] font-bold text-sky-400">
                        <Snowflake className="h-2.5 w-2.5" />
                        +1 Freeze
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
