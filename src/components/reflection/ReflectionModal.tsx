import React, { useEffect, useState } from 'react';
import { BookHeart, Sparkles, History } from 'lucide-react';
import { formatShortDate } from '../../lib/dates';
import { useApp } from '../../store/AppContext';
import type { ReflectionMood } from '../../types';
import { Modal } from '../ui/Modal';

const MOODS: { id: ReflectionMood; emoji: string; label: string }[] = [
  { id: 'great', emoji: '🔥', label: 'Crushed it' },
  { id: 'good', emoji: '😊', label: 'Solid' },
  { id: 'okay', emoji: '😐', label: 'Okay' },
  { id: 'tough', emoji: '💪', label: 'Tough' },
];

interface ReflectionModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReflectionModal({ open, onClose }: ReflectionModalProps) {
  const { state, todayKey, saveReflection } = useApp();
  const [tab, setTab] = useState<'write' | 'history'>('write');

  const existing = state.reflections[todayKey];
  const [mood, setMood] = useState<ReflectionMood>(existing?.mood ?? 'good');
  const [wins, setWins] = useState(existing?.wins ?? '');
  const [lesson, setLesson] = useState(existing?.lesson ?? '');
  const [tomorrowFocus, setTomorrowFocus] = useState(existing?.tomorrowFocus ?? '');

  useEffect(() => {
    if (!open) return;
    const rec = state.reflections[todayKey];
    setMood(rec?.mood ?? 'good');
    setWins(rec?.wins ?? '');
    setLesson(rec?.lesson ?? '');
    setTomorrowFocus(rec?.tomorrowFocus ?? '');
    setTab('write');
  }, [open, state.reflections, todayKey]);

  const pastEntries = Object.values(state.reflections).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wins.trim() && !lesson.trim() && !tomorrowFocus.trim()) return;
    saveReflection({
      mood,
      wins: wins.trim(),
      lesson: lesson.trim(),
      tomorrowFocus: tomorrowFocus.trim(),
      date: todayKey,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Daily Reflection"
      subtitle="Capture wins, lessons, and your 1% focus for tomorrow."
    >
      <div className="mb-4 grid grid-cols-2 rounded-2xl border border-line bg-elevated p-1">
        <button
          onClick={() => setTab('write')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            tab === 'write' ? 'bg-surface text-ink shadow-sm' : 'text-muted'
          }`}
        >
          <BookHeart className="h-3.5 w-3.5 text-accent" />
          Today
        </button>
        <button
          onClick={() => setTab('history')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            tab === 'history' ? 'bg-surface text-ink shadow-sm' : 'text-muted'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          History ({pastEntries.length})
        </button>
      </div>

      {tab === 'write' ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-xs font-bold text-muted">How did today feel?</p>
            <div className="grid grid-cols-4 gap-2">
              {MOODS.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setMood(m.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 text-center transition active:scale-95 ${
                    mood === m.id
                      ? 'border-accent/60 bg-accent-soft text-ink'
                      : 'border-line bg-elevated text-muted'
                  }`}
                >
                  <span className="text-xl">{m.emoji}</span>
                  <span className="text-[10px] font-bold">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-muted">
              What went well today?
            </label>
            <textarea
              rows={2}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="e.g., Finished coding session without distractions..."
              className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">
              One lesson or mistake to learn from
            </label>
            <textarea
              rows={2}
              value={lesson}
              onChange={(e) => setLesson(e.target.value)}
              placeholder="e.g., Starting earlier beats rushing late at night..."
              className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted">
              Tomorrow’s #1 priority (1% better)
            </label>
            <input
              type="text"
              value={tomorrowFocus}
              onChange={(e) => setTomorrowFocus(e.target.value)}
              placeholder="e.g., Complete 45m React module before noon"
              className="mt-1.5 w-full rounded-2xl border border-line bg-elevated px-3.5 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!wins.trim() && !lesson.trim() && !tomorrowFocus.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink shadow-glow transition active:scale-[0.98] disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            {existing ? 'Update Reflection' : 'Save Reflection (+15 XP)'}
          </button>
        </form>
      ) : pastEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center">
          <p className="text-sm font-bold text-ink">No reflections yet</p>
          <p className="mt-1 text-xs text-muted">
            Write your first evening check-in to build self-awareness.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {pastEntries.map((entry) => {
            const moodMeta = MOODS.find((m) => m.id === entry.mood) ?? MOODS[1];
            return (
              <div
                key={entry.date}
                className="rounded-2xl border border-line bg-elevated/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    {entry.date === todayKey ? 'Today' : formatShortDate(entry.date)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">
                    {moodMeta.emoji} {moodMeta.label}
                  </span>
                </div>
                {entry.wins && (
                  <p className="mt-2 text-xs text-ink">
                    <span className="font-bold text-accent">Wins:</span> {entry.wins}
                  </p>
                )}
                {entry.lesson && (
                  <p className="mt-1 text-xs text-muted">
                    <span className="font-bold text-ink">Lesson:</span> {entry.lesson}
                  </p>
                )}
                {entry.tomorrowFocus && (
                  <p className="mt-1 text-xs text-sky-400">
                    <span className="font-bold">Next:</span> {entry.tomorrowFocus}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
