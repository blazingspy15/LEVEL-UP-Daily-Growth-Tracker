import { AnimatePresence, motion } from 'framer-motion';
import { Trophy, Sparkles } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export function LevelUpModal() {
  const { levelUp, dismissLevelUp } = useApp();

  return (
    <AnimatePresence>
      {levelUp && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismissLevelUp}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          <motion.div
            initial={{ scale: 0.78, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-accent/30 bg-surface p-7 text-center shadow-glow"
          >
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-accent/20 blur-3xl" />

            <motion.div
              initial={{ rotate: -15, scale: 0.5 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
              className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-accent text-accent-ink shadow-glow"
            >
              <Trophy className="h-10 w-10" />
            </motion.div>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              Level Up!
            </div>

            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
              Level {levelUp.newLevel.level}
            </h2>
            <p className="mt-1 text-base font-semibold text-accent">
              {levelUp.newLevel.title}
            </p>
            <p className="mt-3 text-sm text-muted">
              Your daily consistency is compounding. Keep pushing 1% further every day.
            </p>

            <button
              onClick={dismissLevelUp}
              className="mt-6 w-full rounded-2xl bg-accent py-3.5 text-sm font-bold text-accent-ink transition active:scale-[0.98]"
            >
              Keep Going
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
