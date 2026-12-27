import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiGet } from '../api/index.js';
import { ROLE_LABELS, SITE_URL } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { pageTitle } from '../pageTitle.js';
import { initials } from '../utils.js';
import Icon from './Icon.jsx';
import InstallApp from './InstallApp.jsx';

function navClass(isActive) {
  return `nav-link${isActive ? ' nav-link-active' : ''}`;
}

export default function Layout() {
  const { user, logout, can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ newMessages: 0, pendingTestimonials: 0, pendingPaymentProofs: 0 });
  const title = pageTitle(location.pathname);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    apiGet('/api/admin/nav-counts').then((data) => {
      if (data) setCounts(data);
    }).catch(() => {});
  }, [location.pathname]);

  const roleKey = user?.role || '';
  const roleBadge = roleKey === 'super_admin'
    ? 'bg-brand-orange/15 text-brand-orange ring-brand-orange/30'
    : roleKey === 'admin'
      ? 'bg-brand-blue/15 text-sky-300 ring-brand-blue/30'
      : 'bg-white/10 text-slate-300 ring-white/20';

  return (
    <div className="min-h-[100dvh]">
      <div
        id="sidebar-overlay"
        className={`fixed inset-0 z-30 bg-brand-navy/50 lg:hidden ${open ? '' : 'hidden'}`}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />

      <aside
        id="sidebar"
        className={`safe-drawer fixed inset-y-0 left-0 z-40 flex w-full max-w-sm flex-col bg-gradient-to-b from-brand-navy to-[#041d36] transition-transform duration-300 ease-in-out lg:w-72 lg:max-w-none lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-5 pt-5 lg:px-6 lg:pb-6 lg:pt-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-md">
              <img src="/logo.png" alt="Logo PROCOPE" className="h-full w-full object-contain" />
            </div>
            <div className="leading-tight">
              <div className="text-lg font-bold tracking-wide text-white">PROCOPE</div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-orange">Back-office</div>
            </div>
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-white ring-1 ring-inset ring-white/20 lg:hidden"
            aria-label="Fermer le menu"
            onClick={() => setOpen(false)}
          >
            <Icon name="x-mark" className="h-6 w-6" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          <NavLink to="/" end className={({ isActive }) => navClass(isActive)}>
            <Icon name="home" className="h-5 w-5 shrink-0" /> Tableau de bord
          </NavLink>
          <NavLink to="/formations" className={({ isActive }) => navClass(isActive)}>
            <Icon name="academic-cap" className="h-5 w-5 shrink-0" /> Formations
          </NavLink>
          <NavLink to="/galeries" className={({ isActive }) => navClass(isActive)}>
            <Icon name="photo" className="h-5 w-5 shrink-0" /> Galeries
          </NavLink>
          <NavLink to="/archives" className={({ isActive }) => navClass(isActive)}>
            <Icon name="archive-box" className="h-5 w-5 shrink-0" /> Archives
          </NavLink>
          <NavLink to="/inscriptions" className={({ isActive }) => navClass(isActive)}>
            <Icon name="clipboard-list" className="h-5 w-5 shrink-0" /> Inscriptions
          </NavLink>
          <NavLink to="/paiements" className={({ isActive }) => navClass(isActive)}>
            <Icon name="banknotes" className="h-5 w-5 shrink-0" /> Suivi des paiements
            {counts.pendingPaymentProofs > 0 ? (
              <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand-orange px-1.5 text-[11px] font-bold text-white">
                {counts.pendingPaymentProofs > 99 ? '99+' : counts.pendingPaymentProofs}
              </span>
            ) : null}
          </NavLink>
          <NavLink to="/messages" className={({ isActive }) => navClass(isActive)}>
            <Icon name="envelope" className="h-5 w-5 shrink-0" /> Messages
            {counts.newMessages > 0 ? (
              <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand-orange px-1.5 text-[11px] font-bold text-white">
                {counts.newMessages > 99 ? '99+' : counts.newMessages}
              </span>
            ) : null}
          </NavLink>
          <NavLink to="/temoignages" className={({ isActive }) => navClass(isActive)}>
            <Icon name="chat-bubble" className="h-5 w-5 shrink-0" /> Témoignages
            {counts.pendingTestimonials > 0 ? (
              <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand-orange px-1.5 text-[11px] font-bold text-white">
                {counts.pendingTestimonials > 99 ? '99+' : counts.pendingTestimonials}
              </span>
            ) : null}
          </NavLink>
          {can('admin') ? (
            <>
              <NavLink to="/emplois" className={({ isActive }) => navClass(isActive)}>
                <Icon name="briefcase" className="h-5 w-5 shrink-0" /> Offres d&apos;emploi
              </NavLink>
              <NavLink to="/appels" className={({ isActive }) => navClass(isActive)}>
                <Icon name="megaphone" className="h-5 w-5 shrink-0" /> Appels à incubation
              </NavLink>
              <NavLink to="/projets" className={({ isActive }) => navClass(isActive)}>
                <Icon name="rocket" className="h-5 w-5 shrink-0" /> Projets incubés
              </NavLink>
              <NavLink to="/automations" className={({ isActive }) => navClass(isActive)}>
                <Icon name="bolt" className="h-5 w-5 shrink-0" /> Automatisations
              </NavLink>
              <NavLink to="/pricing" className={({ isActive }) => navClass(isActive)}>
                <Icon name="credit-card" className="h-5 w-5 shrink-0" /> Tarifications
              </NavLink>
            </>
          ) : null}
          {can('super_admin') ? (
            <>
              <NavLink to="/users" className={({ isActive }) => navClass(isActive)}>
                <Icon name="users" className="h-5 w-5 shrink-0" /> Utilisateurs
              </NavLink>
              <NavLink to="/surveillance" className={({ isActive }) => navClass(isActive)}>
                <Icon name="shield-check" className="h-5 w-5 shrink-0" /> Surveillance
              </NavLink>
            </>
          ) : null}
          {can('admin') ? (
            <NavLink to="/settings" className={({ isActive }) => navClass(isActive)}>
              <Icon name="cog" className="h-5 w-5 shrink-0" /> Réglages
            </NavLink>
          ) : null}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <span className="avatar bg-gradient-to-br from-brand-orange to-amber-600 ring-2 ring-white/20">
              {initials(user?.name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{user?.name}</div>
              <span className={`badge mt-0.5 ${roleBadge}`}>{ROLE_LABELS[roleKey] || ''}</span>
            </div>
          </div>
          <InstallApp variant="sidebar" />
          <button
            type="button"
            onClick={async () => { await logout(); navigate('/login'); }}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 ring-1 ring-inset ring-white/15 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="logout" className="h-5 w-5" /> Se déconnecter
          </button>
        </div>
      </aside>

      <div className="flex h-[100dvh] flex-col lg:pl-72">
        <header className="safe-header sticky top-0 z-20 flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white py-2.5 lg:hidden">
          <button
            id="sidebar-toggle"
            type="button"
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={open}
            aria-controls="sidebar"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-brand-navy ring-1 ring-inset ring-slate-200 transition hover:bg-slate-100"
          >
            <Icon name={open ? 'x-mark' : 'menu'} className="h-6 w-6" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold text-brand-navy">{title}</p>
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-orange">PROCOPE Admin</p>
          </div>
        </header>

        <main className="safe-main min-w-0 flex-1 overflow-x-clip overflow-y-auto px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </main>

        <footer className="safe-footer flex shrink-0 flex-col items-center justify-between gap-1.5 border-t border-slate-200 bg-white py-2.5 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-10">
          <p className="text-center sm:text-left">&copy; {new Date().getFullYear()} PROCOPE Afrique — Tous droits réservés.</p>
          <p className="flex flex-wrap items-center justify-center gap-3">
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-500">Admin v1.0</span>
            <a href={SITE_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] items-center gap-1 font-medium transition hover:text-brand-blue md:min-h-0">
              <Icon name="paper-airplane" className="h-3.5 w-3.5" /> Voir le site public
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
