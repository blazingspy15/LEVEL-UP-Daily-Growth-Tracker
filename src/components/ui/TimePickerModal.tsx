import { useEffect, useState } from 'react';
import { Clock, Minus, Plus } from 'lucide-react';
import { formatTimeDisplay } from '../../lib/dates';
import type { TimeFormat } from '../../types';
import { Modal } from './Modal';

function parseHHMM(value: string): { hour24: number; minute: number } {
  if (/^\d{2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(':').map(Number);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { hour24: h, minute: m };
    }
  }
  return { hour24: 9, minute: 0 };
}

function toHHMM(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const m = ((minute % 60) + 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const PRESET_TIMES = ['06:30', '08:00', '09:00', '12:00', '18:00', '20:00', '21:30'];

interface TimePickerFieldProps {
  value: string; // HH:mm (24h)
  onChange: (nextHHMM: string) => void;
  timeFormat: TimeFormat;
  label?: string;
  compact?: boolean;
}

/**
 * Reliable, mobile-first time picker that avoids Android WebView `<input type="time">`
 * bugs (blank fields, invisible icons in dark mode, flaky native pickers, ignored 12h/24h).
 */
export function TimePickerField({
  value,
  onChange,
  timeFormat,
  label = 'Set Reminder Time',
  compact = false,
}: TimePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [hour24, setHour24] = useState(() => parseHHMM(value).hour24);
  const [minute, setMinute] = useState(() => parseHHMM(value).minute);

  useEffect(() => {
    if (!open) return;
    const parsed = parseHHMM(value);
    setHour24(parsed.hour24);
    setMinute(parsed.minute);
  }, [open, value]);

  const is12h = timeFormat === '12h';
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const displayHour = is12h ? (hour24 % 12 === 0 ? 12 : hour24 % 12) : hour24;

  const shiftHour = (delta: number) => {
    setHour24((h) => (h + delta + 24) % 24);
  };

  const shiftMinute = (delta: number) => {
    setMinute((m) => (m + delta + 60) % 60);
  };

  const setPeriod = (next: 'AM' | 'PM') => {
    if (next === period) return;
    setHour24((h) => (next === 'PM' ? (h % 12) + 12 : h % 12));
  };

  const handleSave = () => {
    onChange(toHHMM(hour24, minute));
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${label}: ${formatTimeDisplay(value, timeFormat)}`}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-bg font-mono font-bold text-ink transition hover:border-accent/60 active:scale-95 ${
          compact ? 'min-h-[36px] px-2.5 py-1 text-xs' : 'min-h-[42px] px-3.5 py-2 text-sm'
        }`}
      >
        <Clock className="h-3.5 w-3.5 text-accent" />
        <span className="tabular-nums">{formatTimeDisplay(value, timeFormat)}</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={`Currently ${formatTimeDisplay(toHHMM(hour24, minute), timeFormat)}`}
      >
        <div className="flex flex-col gap-5">
          {/* Interactive Hour / Minute Steppers */}
          <div className="flex items-center justify-center gap-3 rounded-3xl border border-line bg-elevated p-5">
            {/* Hour Column */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                aria-label="Increase hour"
                onClick={() => shiftHour(1)}
                className="flex h-11 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink transition active:scale-90"
              >
                <Plus className="h-5 w-5" />
              </button>
              <span className="min-w-[64px] text-center font-mono text-4xl font-extrabold text-ink tabular-nums">
                {String(displayHour).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label="Decrease hour"
                onClick={() => shiftHour(-1)}
                className="flex h-11 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink transition active:scale-90"
              >
                <Minus className="h-5 w-5" />
              </button>
              <span className="text-[10px] font-bold uppercase tracking-wider text-faint">
                Hour
              </span>
            </div>

            <span className="pb-6 font-mono text-3xl font-bold text-accent">:</span>

            {/* Minute Column */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                aria-label="Increase minute"
                onClick={() => shiftMinute(1)}
                className="flex h-11 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink transition active:scale-90"
              >
                <Plus className="h-5 w-5" />
              </button>
              <span className="min-w-[64px] text-center font-mono text-4xl font-extrabold text-ink tabular-nums">
                {String(minute).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label="Decrease minute"
                onClick={() => shiftMinute(-1)}
                className="flex h-11 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink transition active:scale-90"
              >
                <Minus className="h-5 w-5" />
              </button>
              <span className="text-[10px] font-bold uppercase tracking-wider text-faint">
                Min
              </span>
            </div>

            {/* AM / PM toggle in 12h mode */}
            {is12h && (
              <div className="ml-1 flex flex-col gap-2 pb-6">
                {(['AM', 'PM'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`min-h-[44px] w-14 rounded-2xl border font-mono text-xs font-extrabold transition active:scale-95 ${
                      period === p
                        ? 'border-accent bg-accent text-accent-ink shadow-glow'
                        : 'border-line bg-surface text-muted'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Minute Quick Chips */}
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
              Quick Minutes
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinute(m)}
                  className={`min-h-[36px] rounded-xl border font-mono text-xs font-bold transition active:scale-95 ${
                    minute === m
                      ? 'border-accent/70 bg-accent-soft text-accent'
                      : 'border-line bg-elevated text-muted'
                  }`}
                >
                  :{String(m).padStart(2, '0')}
                </button>
              ))}
            </div>
          </div>

          {/* Common Presets */}
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
              Quick Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TIMES.map((preset) => {
                const selected = toHHMM(hour24, minute) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      const p = parseHHMM(preset);
                      setHour24(p.hour24);
                      setMinute(p.minute);
                    }}
                    className={`rounded-full border px-3 py-1.5 font-mono text-xs font-bold transition active:scale-95 ${
                      selected
                        ? 'border-accent/70 bg-accent-soft text-accent'
                        : 'border-line bg-elevated text-muted'
                    }`}
                  >
                    {formatTimeDisplay(preset, timeFormat)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[46px] rounded-2xl border border-line bg-elevated text-sm font-bold text-ink transition active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[46px] rounded-2xl bg-accent text-sm font-bold text-accent-ink shadow-glow transition active:scale-[0.98]"
            >
              Set Time
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
