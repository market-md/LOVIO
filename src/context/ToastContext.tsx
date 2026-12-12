import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface ToastItem {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface ToastContextValue {
  notify: (message: string, kind?: 'success' | 'error' | 'info') => void;
  confirmAction: (opts: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    opts: ConfirmOptions;
    resolve: (val: boolean) => void;
  } | null>(null);

  const notify = useCallback(
    (message: string, kind: 'success' | 'error' | 'info' = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const confirmAction = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ opts, resolve });
    });
  }, []);

  const handleConfirmClose = (accepted: boolean) => {
    if (confirmState) {
      confirmState.resolve(accepted);
      setConfirmState(null);
    }
  };

  return (
    <ToastContext.Provider value={{ notify, confirmAction }}>
      {children}

      {/* Toast stack */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl shadow-lg border bg-white/95 backdrop-blur-md text-sm ${
                t.kind === 'error'
                  ? 'border-[#C85C78]/40 text-[#7E283F]'
                  : t.kind === 'info'
                    ? 'border-[#7A69A6]/30 text-[#2A1E26]'
                    : 'border-[#2A1E26]/10 text-[#2A1E26]'
              }`}
            >
              {t.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 mt-0.5 text-[#A6425D] shrink-0" />
              ) : t.kind === 'info' ? (
                <Info className="w-4 h-4 mt-0.5 text-[#7A69A6] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#3F7A5B] shrink-0" />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="Закрыть уведомление"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="text-[#6C5863] hover:text-[#2A1E26] p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Confirm dialog */}
      <AnimatePresence>
        {confirmState && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-[#2A1E26]/35 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#2A1E26]/10 shadow-xl max-w-md w-full p-6"
            >
              <h3 className="text-2xl font-semibold text-[#2A1E26] mb-2">
                {confirmState.opts.title}
              </h3>
              <p className="text-sm text-[#6C5863] leading-relaxed mb-6">
                {confirmState.opts.message}
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => handleConfirmClose(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#6C5863] hover:bg-[#F9F5F2] transition-colors min-h-[44px]"
                >
                  {confirmState.opts.cancelLabel || 'Отмена'}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmClose(true)}
                  className={`px-5 py-2.5 rounded-xl text-sm font-medium text-white transition-colors min-h-[44px] ${
                    confirmState.opts.danger
                      ? 'bg-[#A6425D] hover:bg-[#8E354D]'
                      : 'bg-[#2A1E26] hover:bg-[#41303B]'
                  }`}
                >
                  {confirmState.opts.confirmLabel || 'Подтвердить'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
