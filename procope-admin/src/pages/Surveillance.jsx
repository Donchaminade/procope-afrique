import { Link, useSearchParams } from 'react-router-dom';
import { apiGet } from '../api/index.js';
import useAsync from '../hooks/useAsync.js';
import Icon from '../components/Icon.jsx';
import Pagination from '../components/Pagination.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { CardMeta, DataCard, MobileList } from '../components/ResponsiveList.jsx';
import { formatDatetime } from '../utils.js';

const ACTION_LABELS = {
  login: 'Connexion', logout: 'Déconnexion', 'formation.create': 'Formation créée', 'formation.update': 'Formation modifiée',
  'inscription.validate_payment': 'Paiement validé', 'settings.update': 'Réglages modifiés',
};

function actionBadge(action) {
  const family = String(action).includes('.') ? String(action).split('.')[0] : action;
  if (family === 'login' || family === 'logout') return 'bg-sky-50 text-sky-700 ring-sky-200';
  if (family === 'formation' || family === 'formations') return 'bg-indigo-50 text-indigo-700 ring-indigo-200';
  if (family === 'inscription' || family === 'inscriptions') return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  if (family === 'user' || family === 'users') return 'bg-amber-50 text-amber-700 ring-amber-200';
  return 'bg-slate-100 text-slate-600 ring-slate-300';
}

function entityUrl(entity, id) {
  if (!id) return null;
  if (entity === 'inscription') return `/inscriptions/${id}`;
  if (entity === 'formation') return `/formations/${id}/edit`;
  if (entity === 'user') return `/users/${id}/edit`;
  if (entity === 'contact_message') return `/messages/${id}`;
  return null;
}

export default function Surveillance() {
  const [params, setParams] = useSearchParams();
  const filters = { user_id: params.get('user_id') || '', action: params.get('action') || '', from: params.get('from') || '', to: params.get('to') || '', page: params.get('page') || 1 };
  const { data, loading } = useAsync(() => apiGet('/api/admin/surveillance', filters), [params.toString()]);
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Surveillance <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="page-lead">Journal des actions effectuées dans le back-office. Les journaux sont conservés 30 jours.</p>
        </div>
      </div>
      <form className="card mb-6 !p-4 sm:!p-5" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.target); const next = {}; ['user_id', 'action', 'from', 'to'].forEach((k) => { if (form.get(k)) next[k] = form.get(k); }); setParams(next); }}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div><label className="label">Utilisateur</label><select className="input" name="user_id" defaultValue={filters.user_id}><option value="">Tous</option>{(data.users || []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          <div><label className="label">Action</label><select className="input" name="action" defaultValue={filters.action}><option value="">Toutes</option>{(data.actions || []).map((action) => <option key={action} value={action}>{ACTION_LABELS[action] || action}</option>)}</select></div>
          <div><label className="label">Du</label><input className="input" type="date" name="from" defaultValue={filters.from} /></div>
          <div><label className="label">Au</label><input className="input" type="date" name="to" defaultValue={filters.to} /></div>
          <div className="flex gap-2"><button className="btn-secondary flex-1" type="submit">Filtrer</button><Link className="btn-ghost" to="/surveillance"><Icon name="arrow-path" className="h-4 w-4" /></Link></div>
        </div>
      </form>
      <div className="card">
        {(data.rows || []).length ? (
          <>
            <MobileList>
              {data.rows.map((row) => {
                const url = entityUrl(row.entity, row.entity_id);
                let meta = null;
                try { meta = row.meta ? JSON.parse(row.meta) : null; } catch { meta = null; }
                return (
                  <DataCard key={row.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="data-card-title">{row.user_name || 'Système'}</div>
                        {row.user_email ? <div className="truncate text-xs text-slate-400">{row.user_email}</div> : null}
                      </div>
                      <span className={`badge ${actionBadge(row.action)}`}>{ACTION_LABELS[row.action] || row.action}</span>
                    </div>
                    <div className="data-card-meta">
                      <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                      <CardMeta label="Entité">{url ? <Link className="font-medium text-brand-blue" to={url}>{row.entity} #{row.entity_id}</Link> : (row.entity || '—')}</CardMeta>
                      <CardMeta label="IP">{row.ip || '—'}</CardMeta>
                    </div>
                    {meta ? <details className="mt-3"><summary className="cursor-pointer text-sm font-medium text-brand-blue">Voir ({Object.keys(meta).length})</summary><pre className="mt-2 overflow-x-auto rounded-lg bg-white p-3 text-xs">{JSON.stringify(meta, null, 2)}</pre></details> : null}
                  </DataCard>
                );
              })}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Entité</th><th>IP</th><th>Détails</th></tr></thead>
                <tbody>
                  {data.rows.map((row) => {
                    const url = entityUrl(row.entity, row.entity_id);
                    let meta = null;
                    try { meta = row.meta ? JSON.parse(row.meta) : null; } catch { meta = null; }
                    return (
                      <tr key={row.id}>
                        <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                        <td>{row.user_name ? <><div className="font-semibold text-brand-navy">{row.user_name}</div><div className="text-xs text-slate-400">{row.user_email}</div></> : <span className="text-slate-400">Système</span>}</td>
                        <td><span className={`badge ${actionBadge(row.action)}`}>{ACTION_LABELS[row.action] || row.action}</span></td>
                        <td>{url ? <Link className="font-medium text-brand-blue" to={url}>{row.entity} #{row.entity_id}</Link> : (row.entity || '—')}</td>
                        <td>{row.ip || '—'}</td>
                        <td>{meta ? <details><summary className="cursor-pointer text-sm font-medium text-brand-blue">Voir ({Object.keys(meta).length})</summary><pre className="mt-2 rounded-lg bg-slate-50 p-3 text-xs">{JSON.stringify(meta, null, 2)}</pre></details> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/surveillance" query={filters} />
          </>
        ) : <EmptyState icon="shield-check">Aucune entrée de journal ne correspond à ces critères.</EmptyState>}
      </div>
    </>
  );
}
