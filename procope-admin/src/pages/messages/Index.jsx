import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { MESSAGE_BADGES, MESSAGE_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials } from '../../utils.js';

export default function MessagesIndex() {
  const flash = useFlash();
  const [params, setParams] = useSearchParams();
  const filters = { statut: params.get('statut') || '', q: params.get('q') || '', page: params.get('page') || 1 };
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/messages', filters), [params.toString()]);
  const [selected, setSelected] = useState([]);

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const rows = data.rows || [];

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Messages <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="page-lead">Messages reçus via le formulaire de contact du site public.</p>
        </div>
      </div>
      <form className="card mb-6 !p-4 sm:!p-5" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.target); const next = {}; if (form.get('statut')) next.statut = form.get('statut'); if (form.get('q')) next.q = form.get('q'); setParams(next); }}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><label className="label">Statut</label><select className="input" name="statut" defaultValue={filters.statut}><option value="">Tous</option>{Object.entries(MESSAGE_STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Recherche</label><div className="input-icon-wrap"><Icon name="search" /><input className="input" name="q" defaultValue={filters.q} placeholder="Nom, e-mail, téléphone, sujet, message" /></div></div>
          <div className="flex gap-2"><button className="btn-secondary flex-1" type="submit">Filtrer</button><Link className="btn-ghost" to="/messages"><Icon name="arrow-path" className="h-4 w-4" /></Link></div>
        </div>
      </form>
      {rows.length ? (
        <div className="card">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
              <input type="checkbox" className="checkbox" checked={selected.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} />
              Tout sélectionner
            </label>
            <button className="btn-danger w-full sm:w-auto" type="button" onClick={async () => {
              if (!selected.length) { window.alert('Aucun message sélectionné.'); return; }
              if (!confirmAction(`Supprimer définitivement ${selected.length} message(s) sélectionné(s) ? Cette action est irréversible.`)) return;
              const res = await apiPost('/api/admin/messages/delete-batch', { ids: selected });
              flash.show('success', res.message);
              setSelected([]);
              reload();
            }}><Icon name="trash" className="h-4 w-4" /> Supprimer la sélection</button>
          </div>
          <MobileList>
            {rows.map((row) => (
              <DataCard key={row.id}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" className="checkbox mt-1" checked={selected.includes(row.id)} onChange={(e) => setSelected((ids) => e.target.checked ? [...ids, row.id] : ids.filter((id) => id !== row.id))} />
                  <span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="data-card-title">{row.name}</div>
                    <div className="truncate text-xs text-slate-400">{row.email || row.phone || '—'}</div>
                    <div className="mt-1"><span className={`badge ${MESSAGE_BADGES[row.statut]}`}>{MESSAGE_STATUT_LABELS[row.statut]}</span></div>
                  </div>
                </div>
                <div className="data-card-meta">
                  <CardMeta label="Sujet">{row.subject || '—'}</CardMeta>
                  <CardMeta label="Message"><span className="line-clamp-3 text-left">{String(row.message || '').slice(0, 140)}</span></CardMeta>
                  <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                </div>
                <CardActions>
                  <Link className="btn-ghost" to={`/messages/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir</Link>
                  {row.email ? <Link className="btn-ghost" to={`/messages/${row.id}#reply`}><Icon name="paper-airplane" className="h-4 w-4" /> Répondre</Link> : null}
                  <button type="button" className="btn-danger" onClick={async () => { if (!confirmAction(`Supprimer définitivement le message de ${row.name} ?`)) return; await apiPost(`/api/admin/messages/${row.id}/delete`, {}); reload(); }}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                </CardActions>
              </DataCard>
            ))}
          </MobileList>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th className="w-10" /><th>#</th><th>Expéditeur</th><th>Sujet</th><th>Message</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td><input type="checkbox" checked={selected.includes(row.id)} onChange={(e) => setSelected((ids) => e.target.checked ? [...ids, row.id] : ids.filter((id) => id !== row.id))} /></td>
                    <td className="text-slate-400">{row.id}</td>
                    <td><div className="flex items-center gap-3"><span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.name)}</span><div><div className="font-semibold text-brand-navy">{row.name}</div><div className="truncate text-xs text-slate-400">{row.email || row.phone || '—'}</div></div></div></td>
                    <td>{row.subject || '—'}</td>
                    <td className="max-w-xs"><span className="block truncate text-slate-500">{String(row.message || '').slice(0, 90)}</span></td>
                    <td><span className={`badge ${MESSAGE_BADGES[row.statut]}`}>{MESSAGE_STATUT_LABELS[row.statut]}</span></td>
                    <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                    <td className="text-right">
                      <div className="inline-flex gap-1">
                        <Link className="btn-icon" to={`/messages/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link>
                        {row.email ? <Link className="btn-icon" to={`/messages/${row.id}#reply`}><Icon name="paper-airplane" className="h-4 w-4" /></Link> : null}
                        <button type="button" className="btn-icon" onClick={async () => { if (!confirmAction(`Supprimer définitivement le message de ${row.name} ?`)) return; await apiPost(`/api/admin/messages/${row.id}/delete`, {}); reload(); }}><Icon name="trash" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} basePath="/messages" query={filters} />
        </div>
      ) : <div className="card"><EmptyState>Aucun message ne correspond à ces critères.</EmptyState></div>}
    </>
  );
}
