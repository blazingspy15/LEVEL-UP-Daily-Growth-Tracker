import React, { useMemo, useState } from 'react';
import {
  Plus,
  Flame,
  Clock,
  Check,
  Trash2,
  Timer,
  Flag,
  ChevronRight,
  Edit3,
  BookOpen,
} from 'lucide-react';
import {
  CATEGORY_COLORS,
  HABIT_CATEGORIES,
  STARTER_SKILLS,
  computeSkillLevel,
} from '../../lib/constants';
import { formatDuration, formatShortDate } from '../../lib/dates';
import { getSkillStats } from '../../lib/stats';
import { useApp } from '../../store/AppContext';
import type { HabitCategory, Skill } from '../../types';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';

interface SkillsViewProps {
  quickLogSkillId: string | null;
  onQuickLogHandled: () => void;
}

export function SkillsView({
  quickLogSkillId,
  onQuickLogHandled,
}: SkillsViewProps) {
  const {
    state,
    todayKey,
    addSkill,
    updateSkill,
    deleteSkill,
    addMilestone,
    toggleMilestone,
    deleteMilestone,
    logLearningSession,
    deleteSession,
    setTimerOpen,
    setTimerConfig,
  } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [detailSkillId, setDetailSkillId] = useState<string | null>(null);
  const [logModalSkillId, setLogModalSkillId] = useState<string | null>(null);
  const [confirmDeleteSkill, setConfirmDeleteSkill] = useState<Skill | null>(null);

  // Sync external quick log trigger
  const activeLogSkillId = logModalSkillId || quickLogSkillId;
  const activeLogSkill = activeLogSkillId
    ? state.skills.find((s) => s.id === activeLogSkillId) ?? null
    : null;
  const detailSkill = detailSkillId
    ? state.skills.find((s) => s.id === detailSkillId) ?? null
    : null;

  // Create/Edit Skill form
  const [name, setName] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Coding & Technology');
  const [goal, setGoal] = useState('');
  const [targetHours, setTargetHours] = useState(100);
  const [milestoneDraft, setMilestoneDraft] = useState('');
  const [color, setColor] = useState('#A3E635');
  const [formError, setFormError] = useState('');

  // Log session form
  const [sessionMinutes, setSessionMinutes] = useState(45);
  const [sessionNote, setSessionNote] = useState('');
  const [sessionDate, setSessionDate] = useState(todayKey);

  // Detail milestone input
  const [newMilestone, setNewMilestone] = useState('');

  const totalLearningMinutes = useMemo(
    () => state.sessions.reduce((sum, s) => sum + s.minutes, 0),
    [state.sessions]
  );

  const openCreate = () => {
    setEditingSkill(null);
    setName('');
    setCategory('Coding & Technology');
    setGoal('');
    setTargetHours(60);
    setMilestoneDraft('');
    setColor('#A3E635');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (sk: Skill) => {
    setEditingSkill(sk);
    setName(sk.name);
    setCategory(sk.category);
    setGoal(sk.goal);
    setTargetHours(sk.targetHours);
    setColor(sk.color);
    setFormError('');
    setFormOpen(true);
  };

  const applyTemplate = (tplName: string) => {
    const tpl = STARTER_SKILLS.find((s) => s.name === tplName);
    if (!tpl) return;
    setName(tpl.name);
    setCategory(tpl.category);
    setGoal(tpl.goal);
    setTargetHours(tpl.targetHours);
    setColor(tpl.color);
    setMilestoneDraft(tpl.milestones.join('\n'));
  };

  const handleSaveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Please enter a skill name.');
      return;
    }
    if (editingSkill) {
      updateSkill(editingSkill.id, {
        name: name.trim(),
        category,
        goal: goal.trim() || `Master ${name.trim()}`,
        targetHours: Math.max(1, targetHours),
        color,
      });
    } else {
      addSkill({
        name: name.trim(),
        category,
        goal: goal.trim() || `Master ${name.trim()}`,
        targetHours: Math.max(1, targetHours),
        color,
        milestoneTitles: milestoneDraft
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      });
    }
    setFormOpen(false);
    setEditingSkill(null);
  };

  const handleLogSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLogSkill) return;
    logLearningSession({
      skillId: activeLogSkill.id,
      minutes: Math.max(1, sessionMinutes),
      note: sessionNote,
      date: sessionDate,
      source: 'manual',
    });
    setSessionNote('');
    setSessionMinutes(45);
    setSessionDate(todayKey);
    setLogModalSkillId(null);
    onQuickLogHandled();
  };

  const closeLogModal = () => {
    setLogModalSkillId(null);
    onQuickLogHandled();
  };

  const startSkillTimer = (skillId: string) => {
    setTimerConfig({
      mode: 'pomodoro',
      phase: 'focus',
      linkedSkillId: skillId,
      linkedHabitId: '',
    });
    setTimerOpen(true);
  };

  return (
    <div className="flex flex-col gap-5 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            My Skills
          </h1>
          <p className="text-xs text-muted">
            {state.skills.length} {state.skills.length === 1 ? 'skill' : 'skills'} ·{' '}
            {formatDuration(totalLearningMinutes)} total invested
          </p>
        </div>
        <button
          onClick={openCreate}
          aria-label="Add skill"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-glow transition active:scale-95"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
        </button>
      </header>

      {state.skills.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface/60 p-8 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-accent/80" />
          <p className="mt-3 text-sm font-bold text-ink">Start tracking a skill</p>
          <p className="mt-1 text-xs text-muted">
            Set target hours, track milestones, and log every practice session.
          </p>
          <button
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-ink"
          >
            <Plus className="h-4 w-4" />
            Add First Skill
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {state.skills.map((skill) => {
            const st = getSkillStats(state, skill, todayKey);
            const lvl = computeSkillLevel(st.totalHours);
            const nextMilestone = skill.milestones.find((m) => !m.completed);

            return (
              <div
                key={skill.id}
                className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-sm"
              >
                <div
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-15 blur-2xl"
                  style={{ backgroundColor: skill.color }}
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: skill.color }}
                      />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted">
                        Level {lvl.level} · {skill.category}
                      </span>
                    </div>
                    <h2 className="mt-1.5 truncate text-lg font-extrabold tracking-tight text-ink">
                      {skill.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted line-clamp-1">
                      {skill.goal}
                    </p>
                  </div>
                  <button
                    onClick={() => setDetailSkillId(skill.id)}
                    aria-label={`Open ${skill.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-elevated text-muted hover:text-ink"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Hours progress */}
                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-mono font-bold text-ink tabular-nums">
                      {st.totalHours.toFixed(1)} / {skill.targetHours} hrs
                    </span>
                    <span
                      className="font-mono font-bold tabular-nums"
                      style={{ color: skill.color }}
                    >
                      {st.progressPercent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${st.progressPercent}%`,
                        backgroundColor: skill.color,
                      }}
                    />
                  </div>
                </div>

                {/* Mini stats */}
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-sky-400" />
                    {st.weeklyHours.toFixed(1)}h this week
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    {st.streak}d streak
                  </span>
                  <span>
                    {st.sessionCount} {st.sessionCount === 1 ? 'session' : 'sessions'}
                  </span>
                </div>

                {/* Next milestone */}
                {nextMilestone && (
                  <div className="mt-3.5 flex items-center gap-2 rounded-2xl border border-line bg-elevated/60 px-3 py-2 text-xs">
                    <Flag className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span className="truncate text-muted">
                      Next: <strong className="text-ink">{nextMilestone.title}</strong>
                    </span>
                  </div>
                )}

                {/* Action buttons */}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    onClick={() => {
                      setSessionDate(todayKey);
                      setLogModalSkillId(skill.id);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent py-2.5 text-xs font-bold text-accent-ink transition active:scale-[0.98]"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    Log Practice
                  </button>
                  <button
                    onClick={() => startSkillTimer(skill.id)}
                    aria-label={`Focus timer for ${skill.name}`}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-line bg-elevated px-3.5 text-xs font-bold text-ink transition hover:border-accent/40 active:scale-95"
                  >
                    <Timer className="h-3.5 w-3.5 text-accent" />
                    Focus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Skill Modal */}
      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingSkill(null);
        }}
        title={editingSkill ? 'Edit Skill' : 'Add New Skill'}
        subtitle="Track learning hours, milestones & notes."
      >
        <form onSubmit={handleSaveSkill} className="flex flex-col gap-4">
          {!editingSkill && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Quick Templates
              </p>
              <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
                {STARTER_SKILLS.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => applyTemplate(tpl.name)}
                    className="shrink-0 rounded-full border border-line bg-elevated px-3 py-1 text-[11px] font-semibold text-muted hover:border-accent/50 hover:text-ink"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-400">
              {formError}
            </p>
          )}

          <div>
            <label className="text-xs font-bold text-muted">Skill Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFormError('');
              }}
              placeholder="e.g., Web Development, Chess"
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 text-sm font-medium text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-muted">Category</label>
              <select
                value={category}
                onChange={(e) => {
                  const cat = e.target.value as HabitCategory;
                  setCategory(cat);
                  setColor(CATEGORY_COLORS[cat]);
                }}
                className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-3 py-3 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
              >
                {HABIT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-muted">Target Hours</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={targetHours}
                onChange={(e) => setTargetHours(Number(e.target.value))}
                className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 font-mono text-sm font-semibold text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Learning Goal</label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What do you want to achieve with this skill?"
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Accent Color</label>
            <div className="mt-2 flex gap-2.5">
              {['#A3E635', '#38BDF8', '#A78BFA', '#F97316', '#FBBF24', '#FB7185', '#34D399'].map(
                (hex) => (
                  <button
                    type="button"
                    key={hex}
                    onClick={() => setColor(hex)}
                    className={`h-7 w-7 rounded-full transition ${
                      color === hex ? 'ring-2 ring-white ring-offset-2 ring-offset-surface' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                )
              )}
            </div>
          </div>

          {!editingSkill && (
            <div>
              <label className="text-xs font-bold text-muted">
                Milestones (one per line)
              </label>
              <textarea
                rows={3}
                value={milestoneDraft}
                onChange={(e) => setMilestoneDraft(e.target.value)}
                placeholder={'Complete fundamentals\nBuild first mini project\nReview and improve'}
                className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-elevated px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            className="mt-2 w-full rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink shadow-glow active:scale-[0.98]"
          >
            {editingSkill ? 'Save Changes' : 'Create Skill'}
          </button>
        </form>
      </Modal>

      {/* Log Practice Session Modal */}
      <Modal
        open={Boolean(activeLogSkill)}
        onClose={closeLogModal}
        title={activeLogSkill ? `Log ${activeLogSkill.name}` : 'Log Practice'}
        subtitle="Record time spent & capture what you learned."
      >
        <form onSubmit={handleLogSession} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-bold text-muted">Duration (minutes)</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {[15, 25, 45, 60, 90].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setSessionMinutes(m)}
                  className={`rounded-full border px-3 py-1.5 font-mono text-xs font-bold ${
                    sessionMinutes === m
                      ? 'border-accent/60 bg-accent-soft text-accent'
                      : 'border-line bg-elevated text-muted'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={sessionMinutes === 0 ? '' : String(sessionMinutes)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                setSessionMinutes(digits === '' ? 0 : Math.min(600, parseInt(digits, 10)));
              }}
              onBlur={() => {
                if (sessionMinutes < 1) setSessionMinutes(15);
              }}
              aria-label="Practice duration in minutes"
              className="mt-2.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 font-mono text-sm font-bold text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">Date</label>
            <input
              type="date"
              max={todayKey}
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-4 py-3 text-sm font-medium text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">What did you learn?</label>
            <textarea
              rows={3}
              value={sessionNote}
              onChange={(e) => setSessionNote(e.target.value)}
              placeholder="e.g., Built custom hooks & practiced array methods..."
              className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-elevated px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink shadow-glow active:scale-[0.98]"
          >
            Save Practice Session (+{sessionMinutes >= 60 ? 25 : sessionMinutes >= 30 ? 20 : 15} XP)
          </button>
        </form>
      </Modal>

      {/* Skill Detail Modal (Milestones + Session History) */}
      <Modal
        open={Boolean(detailSkill)}
        onClose={() => setDetailSkillId(null)}
        title={detailSkill?.name}
        subtitle={detailSkill?.goal}
      >
        {detailSkill && (() => {
          const st = getSkillStats(state, detailSkill, todayKey);
          const lvl = computeSkillLevel(st.totalHours);

          return (
            <div className="flex flex-col gap-5">
              {/* Quick Edit / Delete */}
              <div className="flex items-center justify-between rounded-2xl border border-line bg-elevated p-3.5">
                <div>
                  <p className="font-mono text-sm font-extrabold text-ink">
                    Level {lvl.level} · {st.totalHours.toFixed(1)}/{detailSkill.targetHours}h
                  </p>
                  <p className="text-[11px] text-muted">
                    {st.weeklyHours.toFixed(1)}h this week · {st.streak}d streak
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      const sk = detailSkill;
                      setDetailSkillId(null);
                      openEdit(sk);
                    }}
                    className="rounded-xl bg-surface p-2 text-muted hover:text-ink"
                    aria-label="Edit skill"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteSkill(detailSkill)}
                    className="rounded-xl bg-surface p-2 text-muted hover:text-rose-400"
                    aria-label="Delete skill"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Milestones */}
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted">
                  Milestones (+40 XP each)
                </h3>
                <div className="flex flex-col gap-2">
                  {detailSkill.milestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-elevated/60 px-3 py-2.5"
                    >
                      <button
                        onClick={() => toggleMilestone(detailSkill.id, m.id)}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                          m.completed
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-ink/20'
                        }`}
                      >
                        {m.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </button>
                      <span
                        className={`flex-1 text-xs font-semibold ${
                          m.completed ? 'text-muted line-through' : 'text-ink'
                        }`}
                      >
                        {m.title}
                      </span>
                      <button
                        onClick={() => deleteMilestone(detailSkill.id, m.id)}
                        aria-label="Delete milestone"
                        className="text-faint hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newMilestone.trim()) {
                        addMilestone(detailSkill.id, newMilestone);
                        setNewMilestone('');
                      }
                    }}
                    placeholder="Add a milestone..."
                    className="flex-1 rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      if (newMilestone.trim()) {
                        addMilestone(detailSkill.id, newMilestone);
                        setNewMilestone('');
                      }
                    }}
                    className="rounded-xl bg-accent px-3.5 text-xs font-bold text-accent-ink"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Learning History */}
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-muted">
                  Recent Sessions ({st.recentSessions.length})
                </h3>
                {st.recentSessions.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line p-5 text-center text-xs text-muted">
                    No sessions logged yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {st.recentSessions.slice(0, 15).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-start justify-between gap-2 rounded-2xl border border-line bg-elevated/60 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-accent">
                              {s.minutes}m
                            </span>
                            <span className="text-muted">{formatShortDate(s.date)}</span>
                            {s.source === 'timer' && (
                              <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-400">
                                TIMER
                              </span>
                            )}
                          </div>
                          {s.note && (
                            <p className="mt-1 text-xs text-ink/90">{s.note}</p>
                          )}
                        </div>
                        <button
                          onClick={() => deleteSession(s.id)}
                          aria-label="Delete session"
                          className="shrink-0 p-1 text-faint hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
        open={Boolean(confirmDeleteSkill)}
        title="Delete skill?"
        message={`This removes "${confirmDeleteSkill?.name ?? ''}" and its milestones from My Skills. Logged XP remains safe.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteSkill(null)}
        onConfirm={() => {
          if (confirmDeleteSkill) {
            deleteSkill(confirmDeleteSkill.id);
            setDetailSkillId(null);
          }
          setConfirmDeleteSkill(null);
        }}
      />
    </div>
  );
}
