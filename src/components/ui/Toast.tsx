import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastRecord {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastRecord, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastRecord, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toasts.map((item) => (
          <div key={item.id} className="toast-item" role="status">
            <div className="row-wrap" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <span aria-hidden="true" style={{ marginTop: 2 }}>
                {item.tone === 'success' ? (
                  <CheckCircle2 size={18} color="var(--status-success)" />
                ) : item.tone === 'error' ? (
                  <AlertTriangle size={18} color="var(--status-danger)" />
                ) : (
                  <Info size={18} color="var(--status-info)" />
                )}
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.title}</div>
                {item.description ? (
                  <div className="field-hint" style={{ marginTop: 2 }}>
                    {item.description}
                  </div>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ width: 28, height: 28 }}
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
