import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

// App-wide toast messages.
//   const toast = useToast();
//   toast.success('Added to cart');   toast.error(err.message);   toast.info('Logged out');
// Success/info disappear after ~3.5s, errors after ~6s. Click a toast to dismiss it.
const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

const DURATION = { success: 3500, info: 3500, error: 6000 };
const MAX_VISIBLE = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback((type, message) => {
    if (!message) return;
    const id = nextId.current++;
    setToasts((list) => {
      // An identical message already on screen is not repeated (e.g. rapid double clicks).
      if (list.some((t) => t.type === type && t.message === message)) return list;
      return [...list, { id, type, message }].slice(-MAX_VISIBLE);
    });
    setTimeout(() => dismiss(id), DURATION[type]);
  }, [dismiss]);

  const api = useMemo(
    () => ({
      success: (m) => show('success', m),
      error: (m) => show('error', m),
      info: (m) => show('info', m),
    }),
    [show]
  );

  const icons = { success: '✓', error: '!', info: 'i' };

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* aria-live so screen readers announce new messages; errors are announced assertively */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`toast ${t.type}`}
            role={t.type === 'error' ? 'alert' : 'status'}
            onClick={() => dismiss(t.id)}
            title="Click to dismiss"
          >
            <span className="toast-icon" aria-hidden="true">{icons[t.type]}</span>
            <span className="toast-msg">{t.message}</span>
          </button>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
