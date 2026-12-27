import React, { useMemo, useState } from 'react';
import {
  Plus,
  Check,
  Flame,
  Calendar as CalendarIcon,
  List,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Bell,
  Coffee,
  History,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import { CATEGORY_COLORS, HABIT_CATEGORIES } from '../../lib/constants';
import {
  formatMonthYear,
  formatShortDate,
  formatTimeDisplay,
  formatWeekdayShort,
  getMonthGrid,
  isHabitScheduledOnDate,
} from '../../lib/dates';
import {
  calculateHabitStreak,
  completionKey,
  getDayHabitSummary,
  getWeeklyHabitCount,
} from '../../lib/stats';
import { useApp } from '../../store/AppContext';
import type { Habit, HabitCategory, ScheduleType } from '../../types';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { TimePickerField } from '../ui/TimePickerModal';

interface HabitsViewProps {
  externalCreateOpen: boolean;
  onExternalCreateClose: () => void;
}

export function HabitsView({
  externalCreateOpen,
  onExternalCreateClose,
}: HabitsViewProps) {
  const {
    state,
    todayKey,
    addHabit,
    updateHabit,
    archiveHabit,
    deleteHabit,
    toggleHabitCompletion,
    toggleRestDay,
  } = useApp();

  const [mode, setMode] = useState<'list' | 'calendar'>('list');
  const [selectedCategory, setSelectedCategory] = useState<HabitCategory | 'All'>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [historyHabit, setHistoryHabit] = useState<Habit | null>(null);
  const [confirmDeleteHabit, setConfirmDeleteHabit] = useState<Habit | null>(null);

  // Calendar month state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState(todayKey);

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Personal Development');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(4);
  const [targetMinutes, setTargetMinutes] = useState(20);
  const [xpReward, setXpReward] = useState(10);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('08:30');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const isModalOpen = formOpen || externalCreateOpen;

  const openCreate = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('Personal Development');
    setScheduleType('daily');
    setCustomDays([1, 2, 3, 4, 5]);
    setWeeklyTarget(4);
    setTargetMinutes(20);
    setXpReward(10);
    setReminderEnabled(false);
    setReminderTime('08:30');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditingHabit(h);
    setTitle(h.title);
    setCategory(h.category);
    setScheduleType(h.scheduleType);
    setCustomDays(h.customDays.length > 0 ? h.customDays : [1, 2, 3, 4, 5]);
    setWeeklyTarget(h.weeklyTarget);
    setTargetMinutes(h.targetMinutes);
    setXpReward(h.xpReward);
    setReminderEnabled(h.reminderEnabled);
    setReminderTime(h.reminderTime || '08:30');
    setNotes(h.notes || '');
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingHabit(null);
    onExternalCreateClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a habit name.');
      return;
    }
    if (scheduleType === 'custom' && customDays.length === 0) {
      setFormError('Select at least one day for a custom schedule.');
      return;
    }
    const payload = {
      title: title.trim(),
      category,
      scheduleType,
      customDays: scheduleType === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : customDays,
      weeklyTarget:
        scheduleType === 'daily'
          ? 7
          : scheduleType === 'custom'
          ? customDays.length
          : weeklyTarget,
      targetMinutes: Math.max(1, Math.min(480, targetMinutes)),
      xpReward: Math.max(5, Math.min(50, xpReward)),
      reminderEnabled,
      reminderTime: reminderEnabled ? reminderTime : undefined,
      notes: notes.trim() || undefined,
      color: CATEGORY_COLORS[category],
    };
    if (editingHabit) {
      updateHabit(editingHabit.id, payload);
    } else {
      addHabit(payload);
    }
    closeForm();
  };

  const filteredHabits = useMemo(
    () =>
      state.habits.filter(
        (h) => !h.archived && (selectedCategory === 'All' || h.category === selectedCategory)
      ),
    [state.habits, selectedCategory]
  );

  const archivedHabits = useMemo(
    () => state.habits.filter((h) => h.archived),
    [state.habits]
  );

  const monthGrid = useMemo(
    () => getMonthGrid(calYear, calMonth, state.profile.weekStart),
    [calYear, calMonth, state.profile.weekStart]
  );

  const weekdayHeaders =
    state.profile.weekStart === 'mon'
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const selectedDayHabits = useMemo(
    () => state.habits.filter((h) => isHabitScheduledOnDate(h, selectedCalDate)),
    [state.habits, selectedCalDate]
  );

  return (
    <div className="flex flex-col gap-5 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Habits</h1>
          <p className="text-xs text-muted">
            {state.habits.filter((h) => !h.archived).length} active{' '}
            {state.habits.filter((h) => !h.archived).length === 1 ? 'habit' : 'habits'} tracked
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-line bg-surface p-0.5">
            <button
              onClick={() => setMode('list')}
              aria-label="List view"
              className={`rounded-lg p-2 transition ${
                mode === 'list' ? 'bg-accent text-accent-ink' : 'text-muted'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => setMode('calendar')}
              aria-label="Calendar view"
              className={`rounded-lg p-2 transition ${
                mode === 'calendar' ? 'bg-accent text-accent-ink' : 'text-muted'
              }`}
            >
              <CalendarIcon className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={openCreate}
            aria-label="Create habit"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-glow transition active:scale-95"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>
      </header>

      {mode === 'list' ? (
        <>
          {/* Category Filter Chips */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {(['All', ...HABIT_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-accent/60 bg-accent-soft text-accent'
                      : 'border-line bg-surface text-muted hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {filteredHabits.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-surface/60 p-8 text-center">
              <p className="text-sm font-bold text-ink">No habits found</p>
              <p className="mt-1 text-xs text-muted">
                Build your routine with daily, weekly, or custom-day habits.
              </p>
              <button
                onClick={openCreate}
                className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-ink"
              >
                <Plus className="h-4 w-4" />
                Add Habit
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredHabits.map((habit) => {
                const doneToday = Boolean(
                  state.completions[completionKey(habit.id, todayKey)]?.completed
                );
                const streak = calculateHabitStreak(state, habit, todayKey);
                const weeklyCount = getWeeklyHabitCount(state, habit.id, todayKey);

                const scheduleLabel =
                  habit.scheduleType === 'daily'
                    ? 'Every day'
                    : habit.scheduleType === 'weekly'
                    ? `${weeklyCount}/${habit.weeklyTarget} this week`
                    : habit.customDays.map(formatWeekdayShort).join(', ');

                return (
                  <div
                    key={habit.id}
                    className="rounded-3xl border border-line bg-surface p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleHabitCompletion(habit.id, todayKey)}
                        aria-label={`Toggle ${habit.title}`}
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-90 ${
                          doneToday
                            ? 'border-accent bg-accent text-accent-ink shadow-glow'
                            : 'border-ink/20 bg-elevated text-transparent hover:border-accent/60'
                        }`}
                      >
                        <Check className="h-4 w-4 stroke-[3]" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-ink">
                            {habit.title}
                          </h3>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-400">
                            <Flame className="h-3 w-3" />
                            {streak.current}
                            {streak.unit}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: habit.color }}
                            />
                            {habit.category}
                          </span>
                          <span>{scheduleLabel}</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="h-3 w-3" />
                            {habit.targetMinutes}m
                          </span>
                          {habit.reminderEnabled && habit.reminderTime && (
                            <span className="inline-flex items-center gap-1 text-sky-400">
                              <Bell className="h-3 w-3" />
                              {formatTimeDisplay(
                                habit.reminderTime,
                                state.profile.timeFormat
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer stats + actions */}
                    <div className="mt-3.5 flex items-center justify-between border-t border-line pt-3">
                      <div className="flex items-center gap-3 text-[11px] text-muted">
                        <span>
                          30d rate:{' '}
                          <strong className="font-mono text-ink">
                            {streak.completionRate30d}%
                          </strong>
                        </span>
                        <span>
                          Best:{' '}
                          <strong className="font-mono text-ink">
                            {streak.longest}
                            {streak.unit}
                          </strong>
                        </span>
                        <span className="font-mono font-semibold text-accent">
                          +{habit.xpReward} XP
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setHistoryHabit(habit)}
                          aria-label={`View history for ${habit.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-ink"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(habit)}
                          aria-label={`Edit ${habit.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-ink"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => archiveHabit(habit.id, true)}
                          aria-label={`Archive ${habit.title}`}
                          title="Archive (keeps history)"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-amber-500/15 hover:text-amber-400"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteHabit(habit)}
                          aria-label={`Delete ${habit.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Archived habits collapsible section */}
          {archivedHabits.length > 0 && (
            <div className="mt-2 rounded-3xl border border-line bg-surface/60 p-4">
              <button
                onClick={() => setShowArchived((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-muted"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Archive className="h-3.5 w-3.5" />
                  Archived ({archivedHabits.length})
                </span>
                <span>{showArchived ? 'Hide' : 'Show'}</span>
              </button>
              {showArchived && (
                <div className="mt-3 flex flex-col gap-2">
                  {archivedHabits.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-2xl border border-line bg-elevated/50 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink/80">{h.title}</p>
                        <p className="text-[10px] text-faint">{h.category} · Paused</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => archiveHabit(h.id, false)}
                          aria-label={`Restore ${h.title}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-accent-soft px-2.5 py-1.5 text-[11px] font-bold text-accent"
                        >
                          <ArchiveRestore className="h-3.5 w-3.5" />
                          Restore
                        </button>
                        <button
                          onClick={() => setConfirmDeleteHabit(h)}
                          aria-label={`Delete ${h.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* CALENDAR TRACKING VIEW */
        <div className="flex flex-col gap-4">
          <div className="rounded-3xl border border-line bg-surface p-4">
            <div className="mb-4 flex items-center justify-between">
              <button
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-ink active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="text-sm font-bold text-ink">
                {formatMonthYear(calYear, calMonth)}
              </h2>
              <button
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-ink active:scale-95"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-faint">
              {weekdayHeaders.map((w, i) => (
                <div key={i} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {monthGrid.map(({ key, inMonth }) => {
                const s = getDayHabitSummary(state, key);
                const isSelected = key === selectedCalDate;
                const isToday = key === todayKey;
                const isFuture = key > todayKey;
                const dayNum = Number(key.slice(8));

                let dotColor = '';
                let bgClass = 'bg-elevated/50 text-ink';
                if (s.isRestDay) {
                  dotColor = 'bg-amber-400';
                  bgClass = 'bg-amber-500/12 text-amber-300';
                } else if (s.isFrozen) {
                  dotColor = 'bg-sky-400';
                  bgClass = 'bg-sky-500/12 text-sky-300';
                } else if (isFuture) {
                  dotColor = s.scheduled > 0 ? 'bg-zinc-500/50' : '';
                  bgClass = 'bg-transparent text-muted';
                } else if (s.scheduled > 0 && s.completed === s.scheduled) {
                  dotColor = 'bg-accent';
                  bgClass = 'bg-accent/20 text-accent font-bold';
                } else if (s.completed > 0) {
                  dotColor = 'bg-emerald-400';
                  bgClass = 'bg-emerald-500/15 text-emerald-300';
                } else if (s.scheduled > 0 && key < todayKey) {
                  dotColor = 'bg-rose-400';
                  bgClass = 'bg-rose-500/12 text-rose-300';
                }

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedCalDate(key)}
                    className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-xs transition active:scale-95 ${bgClass} ${
                      !inMonth ? 'opacity-30' : ''
                    } ${isSelected ? 'ring-2 ring-accent' : ''} ${
                      isToday && !isSelected ? 'ring-1 ring-ink/30' : ''
                    }`}
                  >
                    <span className="font-mono tabular-nums">{dayNum}</span>
                    {dotColor && (
                      <span className={`mt-0.5 h-1 w-1 rounded-full ${dotColor}`} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[10px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-400" />
                Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-zinc-500/60" />
                Upcoming
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Rest Day
              </span>
            </div>
          </div>

          {/* Selected Date Detail */}
          <div className="rounded-3xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-ink">
                  {selectedCalDate === todayKey
                    ? 'Today'
                    : formatShortDate(selectedCalDate)}
                </h3>
                <p className="text-[11px] text-muted">
                  {state.restDays[selectedCalDate]
                    ? 'Marked as a recovery rest day'
                    : `${selectedDayHabits.length} habit(s) scheduled`}
                </p>
              </div>
              <button
                onClick={() => toggleRestDay(selectedCalDate)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  state.restDays[selectedCalDate]
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-elevated text-muted hover:text-ink'
                }`}
              >
                <Coffee className="h-3.5 w-3.5" />
                {state.restDays[selectedCalDate] ? 'Rest Day' : 'Set Rest'}
              </button>
            </div>

            {selectedDayHabits.length === 0 ? (
              <p className="mt-4 text-xs text-faint">
                No habits scheduled on this date.
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {selectedDayHabits.map((h) => {
                  const done = Boolean(
                    state.completions[completionKey(h.id, selectedCalDate)]?.completed
                  );
                  return (
                    <button
                      key={h.id}
                      disabled={selectedCalDate > todayKey}
                      onClick={() => toggleHabitCompletion(h.id, selectedCalDate)}
                      className={`flex items-center justify-between rounded-2xl border p-3 text-left transition ${
                        done
                          ? 'border-accent/40 bg-accent-soft/50'
                          : 'border-line bg-elevated/50'
                      } ${selectedCalDate > todayKey ? 'opacity-60' : ''}`}
                    >
                      <div>
                        <p className="text-xs font-bold text-ink">{h.title}</p>
                        <p className="text-[11px] text-muted">
                          {h.category} · {h.targetMinutes}m
                        </p>
                      </div>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                          done
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-ink/20'
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Habit Modal */}
      <Modal
        open={isModalOpen}
        onClose={closeForm}
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
        subtitle="Make it specific, achievable, and rewarding."
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError && (
            <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-400">
              {formError}
            </p>
          )}
          <div>
            <label className="text-xs font-bold text-muted">Habit Name *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError('');
              }}
              placeholder="e.g., Practise coding, Read 10 pages"
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 text-sm font-medium text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as HabitCategory)}
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 text-sm font-medium text-ink focus:border-accent focus:outline-none"
            >
              {HABIT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Schedule</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['daily', 'weekly', 'custom'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setScheduleType(t)}
                  className={`rounded-xl border py-2.5 text-xs font-bold capitalize transition ${
                    scheduleType === t
                      ? 'border-accent/60 bg-accent-soft text-accent'
                      : 'border-line bg-elevated text-muted'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {scheduleType === 'custom' && (
              <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const active = customDays.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() =>
                        setCustomDays((prev) =>
                          prev.includes(d)
                            ? prev.filter((x) => x !== d)
                            : [...prev, d]
                        )
                      }
                      className={`rounded-xl py-2 text-[11px] font-bold transition ${
                        active
                          ? 'bg-accent text-accent-ink'
                          : 'bg-elevated text-muted'
                      }`}
                    >
                      {formatWeekdayShort(d).slice(0, 2)}
                    </button>
                  );
                })}
              </div>
            )}

            {scheduleType === 'weekly' && (
              <div className="mt-2.5 flex items-center justify-between rounded-xl border border-line bg-elevated px-3.5 py-2.5">
                <span className="text-xs font-semibold text-muted">Times per week</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease times per week"
                    onClick={() => setWeeklyTarget((v) => Math.max(1, v - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-sm font-bold text-ink active:scale-90"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-mono text-sm font-bold text-ink tabular-nums">
                    {weeklyTarget}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase times per week"
                    onClick={() => setWeeklyTarget((v) => Math.min(7, v + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-sm font-bold text-ink active:scale-90"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-muted">Target (min)</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={targetMinutes === 0 ? '' : String(targetMinutes)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                  setTargetMinutes(digits === '' ? 0 : Math.min(480, parseInt(digits, 10)));
                }}
                onBlur={() => {
                  if (targetMinutes < 1) setTargetMinutes(20);
                }}
                className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 font-mono text-sm font-semibold text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-muted">XP Reward</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={xpReward === 0 ? '' : String(xpReward)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                  setXpReward(digits === '' ? 0 : Math.min(50, parseInt(digits, 10)));
                }}
                onBlur={() => {
                  if (xpReward < 5) setXpReward(10);
                }}
                className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 font-mono text-sm font-semibold text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-line bg-elevated px-4 py-3">
            <label className="flex items-center gap-2 text-xs font-bold text-ink">
              <Bell className="h-4 w-4 text-accent" />
              Habit Reminder
            </label>
            <div className="flex items-center gap-2">
              {reminderEnabled && (
                <TimePickerField
                  value={reminderTime}
                  onChange={setReminderTime}
                  timeFormat={state.profile.timeFormat}
                  label="Habit Reminder Time"
                  compact
                />
              )}
              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                aria-label="Toggle habit reminder"
                onClick={() => setReminderEnabled((v) => !v)}
                className={`relative h-6 w-11 rounded-full transition ${
                  reminderEnabled ? 'bg-accent' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                    reminderEnabled ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Notes (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why does this habit matter to you?"
              className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-elevated px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="mt-2 w-full rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink shadow-glow active:scale-[0.98]"
          >
            {editingHabit ? 'Save Changes' : 'Create Habit'}
          </button>
        </form>
      </Modal>

      {/* Habit History Drawer */}
      <Modal
        open={Boolean(historyHabit)}
        onClose={() => setHistoryHabit(null)}
        title={historyHabit?.title}
        subtitle="Completion history & consistency"
      >
        {historyHabit && (() => {
          const streak = calculateHabitStreak(state, historyHabit, todayKey);
          const entries = Object.values(state.completions)
            .filter((c) => c.habitId === historyHabit.id && c.completed)
            .sort((a, b) => b.date.localeCompare(a.date));

          return (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl border border-line bg-elevated p-3">
                  <p className="font-mono text-lg font-extrabold text-amber-400">
                    {streak.current}
                    {streak.unit}
                  </p>
                  <p className="text-[10px] font-bold uppercase text-muted">Current</p>
                </div>
                <div className="rounded-2xl border border-line bg-elevated p-3">
                  <p className="font-mono text-lg font-extrabold text-ink">
                    {streak.longest}
                    {streak.unit}
                  </p>
                  <p className="text-[10px] font-bold uppercase text-muted">Longest</p>
                </div>
                <div className="rounded-2xl border border-line bg-elevated p-3">
                  <p className="font-mono text-lg font-extrabold text-accent">
                    {streak.completionRate30d}%
                  </p>
                  <p className="text-[10px] font-bold uppercase text-muted">30d Rate</p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">
                  Recent Completions ({entries.length})
                </p>
                {entries.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line p-5 text-center text-xs text-muted">
                    No completions logged yet. Check off this habit today!
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {entries.slice(0, 20).map((e) => (
                      <div
                        key={e.date}
                        className="flex items-center justify-between rounded-xl border border-line bg-elevated/60 px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-ink">
                          {formatShortDate(e.date)}
                        </span>
                        <span className="font-mono text-muted">
                          {e.minutesSpent} min completed
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDeleteHabit)}
        title="Delete habit?"
        message={`Delete "${confirmDeleteHabit?.title ?? ''}" and its completion history? Consider archiving instead if you want to keep past records.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteHabit(null)}
        onConfirm={() => {
          if (confirmDeleteHabit) {
            deleteHabit(confirmDeleteHabit.id);
          }
          setConfirmDeleteHabit(null);
        }}
      />
    </div>
  );
}
