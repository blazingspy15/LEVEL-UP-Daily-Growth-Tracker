import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, Sparkles, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export function ToastStack() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="pointer-events-none fixed bottom-24 left-0 right-0 z-[70] mx-auto flex max-w-md flex-col-reverse gap-2 px-4 safe-bottom">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const icon =
            toast.kind === 'xp' ? (
              <Sparkles className="h-4 w-4 text-accent" />
            ) : toast.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : toast.kind === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            ) : (
              <Info className="h-4 w-4 text-sky-400" />
            );

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-surface/95 px-3.5 py-2.5 shadow-card glass-nav"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-elevated">
                {icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{toast.title}</p>
                {toast.subtitle && (
                  <p className="truncate text-xs text-muted">{toast.subtitle}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss"
                className="rounded-lg p-1 text-faint hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
