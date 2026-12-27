import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

// Reference-counted body scroll lock prevents stuck `overflow: hidden`
// when multiple modals open/close or transition rapidly on mobile.
let activeModalLockCount = 0;

function lockBodyScroll() {
  activeModalLockCount += 1;
  if (activeModalLockCount === 1) {
    document.body.style.overflow = 'hidden';
  }
}

function unlockBodyScroll() {
  activeModalLockCount = Math.max(0, activeModalLockCount - 1);
  if (activeModalLockCount === 0) {
    document.body.style.overflow = '';
  }
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  fullScreen?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  fullScreen = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    lockBodyScroll();
    window.addEventListener('keydown', onKey);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className={
              fullScreen
                ? 'relative z-10 flex h-[100dvh] w-full max-w-lg flex-col bg-bg text-ink safe-top safe-bottom'
                : 'relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-card sm:rounded-3xl'
            }
          >
            {!fullScreen && (
              <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink/15 sm:hidden" />
            )}
            {(title || subtitle) && (
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  {title && (
                    <h2 className="truncate text-lg font-bold tracking-tight text-ink">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-muted transition hover:text-ink active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div
              className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-8"
              style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorY: 'contain' }}
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
