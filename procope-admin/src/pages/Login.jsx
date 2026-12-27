import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Icon from '../components/Icon.jsx';

export default function Login() {
  const { user, login, enterPreview } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Identifiants invalides.');
    } finally {
      setLoading(false);
    }
  }

  async function onPreview() {
    setError('');
    setLoading(true);
    try {
      await enterPreview();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Impossible d’ouvrir l’aperçu local.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-navy via-brand-navy2 to-[#04203a]">
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-blue/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-brand-orange/15 blur-3xl" />

        <div className="relative w-full max-w-md">
          <div className="rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-white/20 sm:p-10">
            <div className="mb-8 flex flex-col items-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-50 p-2.5 shadow-md ring-1 ring-slate-200">
                <img src="/logo.png" alt="Logo PROCOPE" className="h-full w-full object-contain" />
              </div>
              <h1 className="text-2xl font-bold text-brand-navy">
                PROCOPE <span className="text-brand-orange">Admin</span>
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">Espace réservé à l&apos;équipe PROCOPE Afrique</p>
            </div>

            {error ? (
              <div className="mb-5 flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3 ring-1 ring-inset ring-red-200">
                <Icon name="x-circle" className="h-5 w-5 shrink-0 text-red-500" />
                <p className="text-sm font-medium text-red-700">{error}</p>
              </div>
            ) : null}

            <form onSubmit={onSubmit} autoComplete="off" className="space-y-5">
              <div>
                <label className="label" htmlFor="login-email">Adresse e-mail ou identifiant</label>
                <div className="input-icon-wrap">
                  <Icon name="envelope" />
                  <input className="input" id="login-email" type="text" name="email" placeholder="vous@procope.org" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="login-password">Mot de passe</label>
                <div className="input-icon-wrap">
                  <Icon name="lock-closed" />
                  <input className="input pr-11" id="login-password" type={show ? 'text' : 'password'} name="password" placeholder="Votre mot de passe" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-blue">
                    {show ? <Icon name="eye-off" className="h-5 w-5" /> : <Icon name="eye" className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <button className="btn-primary w-full py-3 text-base disabled:pointer-events-none disabled:opacity-70" type="submit" disabled={loading}>
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <svg className="h-5 w-5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Connexion…
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Icon name="logout" className="h-5 w-5 -scale-x-100" /> Se connecter
                  </span>
                )}
              </button>
            </form>

            <button type="button" onClick={onPreview} disabled={loading} className="btn-ghost mt-4 w-full">
              Mode aperçu local
            </button>
            <p className="mt-3 text-center text-xs text-slate-400">
              Permet de parcourir toutes les vues avec des données d&apos;exemple si l&apos;API JSON n&apos;est pas encore disponible.
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">
            &copy; {new Date().getFullYear()} PROCOPE Afrique — Incubateur d&apos;entreprises, Lomé (Togo)
          </p>
        </div>
      </div>
    </div>
  );
}
