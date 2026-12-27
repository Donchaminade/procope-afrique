import { useEffect, useState } from 'react';
import {
  getDeferredPrompt,
  isIosDevice,
  isStandaloneDisplay,
  promptInstall,
  subscribePwa,
} from '../pwa.js';
import Icon from './Icon.jsx';

function currentState() {
  return {
    standalone: isStandaloneDisplay(),
    ios: isIosDevice(),
    canPrompt: Boolean(getDeferredPrompt()),
  };
}

export default function InstallApp({ variant = 'sidebar' }) {
  const [state, setState] = useState(currentState);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    const sync = () => setState(currentState());
    const unsubscribe = subscribePwa(sync);
    const media = window.matchMedia('(display-mode: standalone)');
    media.addEventListener('change', sync);
    window.addEventListener('appinstalled', sync);
    return () => {
      unsubscribe();
      media.removeEventListener('change', sync);
      window.removeEventListener('appinstalled', sync);
    };
  }, []);

  if (state.standalone) return null;
  if (!state.ios && !state.canPrompt) return null;

  const sidebar = variant === 'sidebar';

  async function onInstall() {
    if (state.ios) {
      setShowIosHint((open) => !open);
      return;
    }
    await promptInstall();
  }

  return (
    <div className={sidebar ? 'mt-3' : 'mt-5'}>
      <button
        type="button"
        onClick={onInstall}
        className={
          sidebar
            ? 'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 ring-1 ring-inset ring-white/15 transition hover:bg-white/10 hover:text-white'
            : 'btn-ghost w-full'
        }
      >
        <Icon name="download" className="h-5 w-5" />
        Installer l&apos;application
      </button>
      {state.ios && showIosHint ? (
        <p
          className={
            sidebar
              ? 'mt-2 rounded-xl bg-white/5 px-3 py-2.5 text-xs leading-relaxed text-slate-300'
              : 'mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200'
          }
        >
          Touchez l&apos;icône Partager
          <br />
          puis «&nbsp;Sur l&apos;écran d&apos;accueil&nbsp;».
        </p>
      ) : null}
    </div>
  );
}
