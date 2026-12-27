import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';

const FlashContext = createContext(null);

export function FlashProvider({ children }) {
  const [flash, setFlash] = useState(null);

  const show = useCallback((type, message) => {
    setFlash({ type, message });
  }, []);

  const hide = useCallback(() => setFlash(null), []);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = window.setTimeout(() => setFlash(null), 6000);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const value = useMemo(() => ({ flash, show, hide }), [flash, show, hide]);

  return (
    <FlashContext.Provider value={value}>
      {children}
      {flash ? (
        <div
          id="flash"
          className={`fixed z-50 flex w-[calc(100%-2rem)] max-w-sm items-start gap-3 rounded-xl px-4 py-3.5 shadow-lg ring-1 ring-inset transition-all duration-500 ${
            flash.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
              : 'bg-red-50 text-red-800 ring-red-200'
          }`}
          style={{
            top: 'max(1rem, env(safe-area-inset-top))',
            right: 'max(1rem, env(safe-area-inset-right))',
            left: 'max(1rem, env(safe-area-inset-left))',
            marginLeft: 'auto',
          }}
        >
          {flash.type === 'success'
            ? <Icon name="check-circle" className="h-6 w-6 shrink-0 text-emerald-500" />
            : <Icon name="x-circle" className="h-6 w-6 shrink-0 text-red-500" />}
          <p className="flex-1 pt-0.5 text-sm font-medium">{flash.message}</p>
          <button type="button" onClick={hide} aria-label="Fermer" className="shrink-0 rounded-lg p-1 opacity-60 transition hover:opacity-100">
            <Icon name="x-mark" className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </FlashContext.Provider>
  );
}

export function useFlash() {
  return useContext(FlashContext);
}
