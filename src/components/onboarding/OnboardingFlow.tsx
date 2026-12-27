import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Plus,
  Sparkles,
  Bell,
} from 'lucide-react';
import {
  ONBOARDING_GOALS,
  STARTER_HABITS,
  STARTER_SKILLS,
} from '../../lib/constants';
import { useApp } from '../../store/AppContext';

export function OnboardingFlow() {
  const { completeOnboarding, skipOnboarding, state } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name || '');
  const [goals, setGoals] = useState<string[]>([
    'Build rock-solid daily discipline',
    'Master coding & tech skills',
  ]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    'Web Development',
    'Chess',
  ]);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [customSkills, setCustomSkills] = useState<string[]>([]);

  const [selectedHabits, setSelectedHabits] = useState<string[]>([
    'Learn coding',
    'Practise chess',
    'Read a book',
    'Exercise',
  ]);
  const [customHabitInput, setCustomHabitInput] = useState('');
  const [customHabits, setCustomHabits] = useState<string[]>([]);

  const [dailyMinutes, setDailyMinutes] = useState(90);
  const [reminderTime, setReminderTime] = useState('09:00');

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const addCustomSkill = () => {
    const val = customSkillInput.trim();
    if (!val || customSkills.includes(val)) return;
    setCustomSkills((p) => [...p, val]);
    setCustomSkillInput('');
  };

  const addCustomHabit = () => {
    const val = customHabitInput.trim();
    if (!val || customHabits.includes(val)) return;
    setCustomHabits((p) => [...p, val]);
    setCustomHabitInput('');
  };

  const totalSteps = 5;

  const finish = () => {
    completeOnboarding({
      name: name.trim() || 'Student',
      goals,
      selectedHabitTitles: selectedHabits,
      selectedSkillNames: selectedSkills,
      customHabits,
      customSkills,
      dailyAvailableMinutes: dailyMinutes,
      reminderTime,
    });
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-bg text-ink subtle-grid-bg">
      <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col px-5 pb-8 pt-6 safe-top safe-bottom">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src="/icon-192.png"
              alt="LEVEL UP"
              className="h-8 w-8 rounded-xl"
            />
            <span className="text-sm font-extrabold tracking-[0.12em]">
              LEVEL <span className="text-accent">UP</span>
            </span>
          </div>
          <button
            onClick={skipOnboarding}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition hover:bg-elevated hover:text-ink"
          >
            Skip setup
          </button>
        </div>

        {/* Step progress bar */}
        <div className="mt-5 flex gap-1.5">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className="h-1 flex-1 overflow-hidden rounded-full bg-ink/10"
            >
              <motion.div
                initial={false}
                animate={{ width: i <= step ? '100%' : '0%' }}
                transition={{ duration: 0.3 }}
                className="h-full rounded-full bg-accent"
              />
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="mt-8 flex-1">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="s0"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col"
              >
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
                  <Sparkles className="h-3.5 w-3.5" />
                  Personal Growth OS
                </span>
                <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
                  Don’t aim to be perfect.
                  <br />
                  Aim to be <span className="text-accent">1% better</span> every day.
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Build unstoppable streaks, master real skills, earn XP, and track
                  your transformation — one focused day at a time.
                </p>

                <label className="mt-8 block text-xs font-semibold uppercase tracking-wider text-muted">
                  What should we call you?
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  maxLength={32}
                  className="mt-2 w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-base font-medium text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="s1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="text-2xl font-extrabold tracking-tight">
                  What are your main goals?
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  Pick everything you want to focus on this semester.
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  {ONBOARDING_GOALS.map((g) => {
                    const active = goals.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() => toggleItem(goals, setGoals, g)}
                        className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition active:scale-[0.99] ${
                          active
                            ? 'border-accent/60 bg-accent-soft text-ink'
                            : 'border-line bg-surface text-muted hover:text-ink'
                        }`}
                      >
                        <span>{g}</span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            active
                              ? 'border-accent bg-accent text-accent-ink'
                              : 'border-line'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="s2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Skills you want to master
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  We’ll create progress cards & milestones automatically.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {STARTER_SKILLS.map((sk) => {
                    const active = selectedSkills.includes(sk.name);
                    return (
                      <button
                        key={sk.name}
                        onClick={() =>
                          toggleItem(selectedSkills, setSelectedSkills, sk.name)
                        }
                        className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition active:scale-95 ${
                          active
                            ? 'border-accent/70 bg-accent-soft text-ink'
                            : 'border-line bg-surface text-muted hover:text-ink'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: sk.color }}
                        />
                        {sk.name}
                      </button>
                    );
                  })}
                  {customSkills.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCustomSkills((p) => p.filter((x) => x !== c))}
                      className="flex items-center gap-1.5 rounded-2xl border border-accent/70 bg-accent-soft px-3.5 py-2.5 text-xs font-semibold text-ink"
                    >
                      {c} ×
                    </button>
                  ))}
                </div>
                <div className="mt-5 flex gap-2">
                  <input
                    type="text"
                    value={customSkillInput}
                    onChange={(e) => setCustomSkillInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addCustomSkill()}
                    placeholder="Add custom skill..."
                    className="flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    onClick={addCustomSkill}
                    aria-label="Add custom skill"
                    className="flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-ink transition hover:bg-accent hover:text-accent-ink"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="s3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Daily habits to build
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  Start small — you can edit, add, or pause habits anytime.
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  {STARTER_HABITS.map((h) => {
                    const active = selectedHabits.includes(h.title);
                    return (
                      <button
                        key={h.title}
                        onClick={() =>
                          toggleItem(selectedHabits, setSelectedHabits, h.title)
                        }
                        className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                          active
                            ? 'border-accent/60 bg-accent-soft'
                            : 'border-line bg-surface'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-ink">{h.title}</p>
                          <p className="text-xs text-muted">
                            {h.category} · {h.targetMinutes}m · +{h.xpReward} XP
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            active
                              ? 'border-accent bg-accent text-accent-ink'
                              : 'border-line'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={customHabitInput}
                    onChange={(e) => setCustomHabitInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addCustomHabit()}
                    placeholder="Add custom habit..."
                    className="flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    onClick={addCustomHabit}
                    aria-label="Add custom habit"
                    className="flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-ink transition hover:bg-accent hover:text-accent-ink"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
                {customHabits.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {customHabits.map((c) => (
                      <button
                        key={c}
                        onClick={() => setCustomHabits((p) => p.filter((x) => x !== c))}
                        className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent"
                      >
                        {c} ×
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="s4"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Set your daily rhythm
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  A realistic daily pace builds streaks that last all year.
                </p>

                <div className="mt-6 rounded-3xl border border-line bg-surface p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Clock className="h-4 w-4 text-accent" />
                      Daily time available
                    </span>
                    <span className="font-mono text-lg font-bold text-accent tabular-nums">
                      {dailyMinutes} min
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={240}
                    step={15}
                    value={dailyMinutes}
                    onChange={(e) => setDailyMinutes(Number(e.target.value))}
                    className="mt-4 w-full accent-lime-400"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-faint">
                    <span>15m light</span>
                    <span>90m balanced</span>
                    <span>4h deep</span>
                  </div>
                </div>

                <div className="mt-4 rounded-3xl border border-line bg-surface p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Bell className="h-4 w-4 text-accent" />
                      Preferred reminder time
                    </span>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="rounded-xl border border-line bg-elevated px-3 py-1.5 font-mono text-sm font-semibold text-ink focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 rounded-3xl border border-accent/25 bg-accent-soft p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-accent">
                    Your starter system
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="font-mono text-xl font-bold text-ink">
                        {selectedHabits.length + customHabits.length}
                      </p>
                      <p className="text-xs text-muted">Daily habits ready</p>
                    </div>
                    <div>
                      <p className="font-mono text-xl font-bold text-ink">
                        {selectedSkills.length + customSkills.length}
                      </p>
                      <p className="text-xs text-muted">Skills with milestones</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer buttons */}
        <div className="mt-8 flex items-center gap-3">
          {step > 0 && (
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              aria-label="Back"
              className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface p-3.5 text-ink transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={() => (step < totalSteps - 1 ? setStep((s) => s + 1) : finish())}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink shadow-glow transition active:scale-[0.98]"
          >
            {step === totalSteps - 1 ? 'Launch LEVEL UP' : 'Continue'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
