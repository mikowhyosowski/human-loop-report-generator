import { AnimatePresence, motion } from 'framer-motion';
import { useToastStore, type ToastTone } from '../store/toastStore';
import { cn } from '../lib/utils';

const toneStyles: Record<ToastTone, string> = {
  success: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950',
  error: 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950',
  info: 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950',
};

const toneText: Record<ToastTone, string> = {
  success: 'text-emerald-800 dark:text-emerald-200',
  error: 'text-red-800 dark:text-red-200',
  info: 'text-blue-800 dark:text-blue-200',
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={cn('pointer-events-auto rounded-xl border px-4 py-3 shadow-lg', toneStyles[t.tone])}
          >
          <div className="flex items-start justify-between gap-2">
            <p className={cn('text-sm font-semibold', toneText[t.tone])}>{t.title}</p>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Zamknij powiadomienie"
              className={cn('rounded p-0.5 opacity-60 hover:opacity-100 focus-visible:outline-2', toneText[t.tone])}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {t.description && <p className={cn('mt-0.5 text-xs break-words', toneText[t.tone])}>{t.description}</p>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
