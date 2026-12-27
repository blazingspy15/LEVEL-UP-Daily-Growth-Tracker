import { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, CheckCircle2, Sparkles, Minus, Plus } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Modal } from '../ui/Modal';
import { ProgressRing } from '../ui/ProgressRing';

export function FocusTimerModal() {
  const {
    state,
    timerOpen,
    setTimerOpen,
    timerSummary,
    dismissTimerSummary,
    setTimerConfig,
    startTimer,
    pauseTimer,
    resetTimer,
    skipTimerPhase,
  } = useApp();

  const { timer } = state;
  const [customDraft, setCustomDraft] = useState<string>(String(timer.customMinutes));

  useEffect(() => {
    setCustomDraft(String(timer.customMinutes));
  }, [timer.customMinutes, timerOpen]);

  const commitCustomMinutes = (raw: string) => {
    const parsed = parseInt(raw, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.max(1, Math.min(180, parsed))
      : timer.customMinutes || 25;
    setCustomDraft(String(clamped));
    setTimerConfig({ customMinutes: clamped });
  };

  const stepCustomMinutes = (delta: number) => {
    const base = parseInt(customDraft, 10);
    const current = Number.isFinite(base) ? base : timer.customMinutes;
    const next = Math.max(1, Math.min(180, current + delta));
    setCustomDraft(String(next));
    setTimerConfig({ customMinutes: next });
  };

  const minutes = Math.floor(timer.remainingSeconds / 60);
  const seconds = timer.remainingSeconds % 60;
  const percent =
    timer.durationSeconds > 0
      ? Math.round(
          ((timer.durationSeconds - timer.remainingSeconds) / timer.durationSeconds) *
            100
        )
      : 0;

  const phaseLabel =
    timer.phase === 'focus'
      ? 'Focus Session'
      : timer.phase === 'short_break'
      ? 'Short Break'
      : 'Long Break';

  const ringColor =
    timer.phase === 'focus'
      ? 'var(--accent)'
      : timer.phase === 'short_break'
      ? '#38BDF8'
      : '#A78BFA';

  return (
    <Modal
      open={timerOpen}
      onClose={() => setTimerOpen(false)}
      title="Focus Timer"
      subtitle={
        timer.isRunning
          ? 'Keep going — timer stays accurate even if you switch apps.'
          : 'Stay deeply focused and auto-log your growth.'
      }
    >
      {timerSummary ? (
        <div className="flex flex-col items-center py-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent-soft text-accent">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h3 className="mt-4 text-2xl font-extrabold text-ink">
            Session Complete!
          </h3>
          <p className="mt-1 text-sm text-muted">
            You stayed locked in for{' '}
            <span className="font-bold text-ink">{timerSummary.minutes} minutes</span>.
          </p>
          {(timerSummary.linkedSkillName || timerSummary.linkedHabitTitle) && (
            <p className="mt-2 rounded-full bg-elevated px-3 py-1 text-xs font-semibold text-ink">
              Logged to {timerSummary.linkedSkillName || timerSummary.linkedHabitTitle}
            </p>
          )}
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-4 py-1.5 text-sm font-bold text-accent">
            <Sparkles className="h-4 w-4" />+{timerSummary.xpEarned} XP earned
          </div>
          <button
            onClick={dismissTimerSummary}
            className="mt-6 w-full rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink active:scale-[0.98]"
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {/* Mode toggle */}
          <div className="grid w-full grid-cols-2 rounded-2xl border border-line bg-elevated p-1">
            <button
              onClick={() =>
                setTimerConfig({ mode: 'pomodoro', phase: 'focus' })
              }
              disabled={timer.isRunning}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                timer.mode === 'pomodoro'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted'
              }`}
            >
              Pomodoro (25/5/15)
            </button>
            <button
              onClick={() =>
                setTimerConfig({ mode: 'custom', phase: 'focus' })
              }
              disabled={timer.isRunning}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                timer.mode === 'custom'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted'
              }`}
            >
              Custom Timer
            </button>
          </div>

          {/* Pomodoro phase pills */}
          {timer.mode === 'pomodoro' ? (
            <div className="mt-3 flex gap-2">
              {(
                [
                  { id: 'focus', label: '25m Focus' },
                  { id: 'short_break', label: '5m Break' },
                  { id: 'long_break', label: '15m Long' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  disabled={timer.isRunning}
                  onClick={() => setTimerConfig({ phase: p.id })}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    timer.phase === p.id
                      ? 'border-accent/60 bg-accent-soft text-accent'
                      : 'border-line bg-elevated text-muted'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 flex w-full flex-col items-center gap-2.5">
              <div className="flex flex-wrap justify-center gap-2">
                {[15, 25, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={timer.isRunning}
                    onClick={() => {
                      setCustomDraft(String(m));
                      setTimerConfig({ customMinutes: m });
                    }}
                    className={`min-h-[34px] rounded-full border px-3 py-1 font-mono text-xs font-bold transition active:scale-95 disabled:opacity-50 ${
                      timer.customMinutes === m
                        ? 'border-accent/60 bg-accent-soft text-accent'
                        : 'border-line bg-elevated text-muted'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={timer.isRunning}
                  aria-label="Decrease custom minutes by 5"
                  onClick={() => stepCustomMinutes(-5)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-elevated text-ink transition active:scale-90 disabled:opacity-50"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 rounded-xl border border-line bg-bg px-3 py-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    disabled={timer.isRunning}
                    value={customDraft}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                      setCustomDraft(digits);
                      const parsed = parseInt(digits, 10);
                      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 180) {
                        setTimerConfig({ customMinutes: parsed });
                      }
                    }}
                    onBlur={() => commitCustomMinutes(customDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitCustomMinutes(customDraft);
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    aria-label="Custom minutes"
                    className="w-12 bg-transparent text-center font-mono text-sm font-bold text-ink focus:outline-none disabled:opacity-50"
                  />
                  <span className="text-xs font-semibold text-muted">min</span>
                </div>
                <button
                  type="button"
                  disabled={timer.isRunning}
                  aria-label="Increase custom minutes by 5"
                  onClick={() => stepCustomMinutes(5)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-elevated text-ink transition active:scale-90 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Main ring */}
          <div className="my-7">
            <ProgressRing
              percent={percent}
              size={220}
              strokeWidth={13}
              color={ringColor}
            >
              <span className="text-[11px] font-bold uppercase tracking-widest text-muted">
                {phaseLabel}
              </span>
              <span className="mt-1 font-mono text-5xl font-bold tracking-tight text-ink tabular-nums">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
              {timer.mode === 'pomodoro' && (
                <span className="mt-1.5 text-[11px] font-medium text-faint">
                  Round #{timer.pomodoroRound}
                </span>
              )}
            </ProgressRing>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={resetTimer}
              aria-label="Reset timer"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-elevated text-muted transition hover:text-ink active:scale-95"
            >
              <RotateCcw className="h-5 w-5" />
            </button>

            <button
              onClick={() => {
                if (timer.isRunning) {
                  pauseTimer();
                } else {
                  if (timer.mode === 'custom' && customDraft !== String(timer.customMinutes)) {
                    commitCustomMinutes(customDraft);
                  }
                  startTimer();
                }
              }}
              className="flex h-16 w-28 items-center justify-center gap-2 rounded-3xl bg-accent text-base font-extrabold text-accent-ink shadow-glow transition active:scale-95"
            >
              {timer.isRunning ? (
                <>
                  <Pause className="h-5 w-5 fill-current" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current" />
                  {timer.remainingSeconds < timer.durationSeconds ? 'Resume' : 'Start'}
                </>
              )}
            </button>

            <button
              onClick={skipTimerPhase}
              aria-label="Skip phase"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-elevated text-muted transition hover:text-ink active:scale-95"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          {/* Link Skill / Habit */}
          <div className="mt-7 grid w-full grid-cols-1 gap-3 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Link Skill
              </label>
              <select
                value={timer.linkedSkillId}
                disabled={timer.isRunning}
                onChange={(e) =>
                  setTimerConfig({ linkedSkillId: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-line bg-elevated px-3 py-2.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              >
                <option value="">None (general focus)</option>
                {state.skills.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Link Habit
              </label>
              <select
                value={timer.linkedHabitId}
                disabled={timer.isRunning}
                onChange={(e) =>
                  setTimerConfig({ linkedHabitId: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-line bg-elevated px-3 py-2.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              >
                <option value="">None</option>
                {state.habits
                  .filter((h) => !h.archived)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
