import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { TESTIMONIAL_BADGES, TESTIMONIAL_SOURCE_BADGES, TESTIMONIAL_SOURCE_LABELS, TESTIMONIAL_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials } from '../../utils.js';

export default function TemoignagesIndex() {
  const flash = useFlash();
  const [params, setParams] = useSearchParams();
  const filters = { statut: params.get('statut') || '', source: params.get('source') || '', q: params.get('q') || '', page: params.get('page') || 1 };
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/temoignages', filters), [params.toString()]);
  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, { from: 'list' });
    flash.show('success', res.message);
    reload();
  }
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Témoignages <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="page-lead">Dépôts publics à valider, et témoignages publiés sur le site.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-primary" to="/temoignages/create"><Icon name="plus" className="h-4 w-4" /> Nouveau témoignage</Link>
        </div>
      </div>
      <form className="card mb-6 !p-4 sm:!p-5" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.target); const next = {}; ['statut', 'source', 'q'].forEach((k) => { if (form.get(k)) next[k] = form.get(k); }); setParams(next); }}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div><label className="label">Statut</label><select className="input" name="statut" defaultValue={filters.statut}><option value="">Tous</option>{Object.entries(TESTIMONIAL_STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label">Source</label><select className="input" name="source" defaultValue={filters.source}><option value="">Toutes</option>{Object.entries(TESTIMONIAL_SOURCE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Recherche</label><div className="input-icon-wrap"><Icon name="search" /><input className="input" name="q" defaultValue={filters.q} placeholder="Nom, rôle, texte, e-mail" /></div></div>
          <div className="flex gap-2"><button className="btn-secondary flex-1" type="submit">Filtrer</button><Link className="btn-ghost" to="/temoignages"><Icon name="arrow-path" className="h-4 w-4" /></Link></div>
        </div>
      </form>
      {(data.rows || []).length ? (
        <div className="card">
          <MobileList>
            {data.rows.map((row) => (
              <DataCard key={row.id}>
                <div className="flex items-start gap-3">
                  <span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.author_name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="data-card-title">{row.author_name}</div>
                    <div className="truncate text-xs text-slate-400">{row.role_title || '—'}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className={`badge ${TESTIMONIAL_SOURCE_BADGES[row.source]}`}>{TESTIMONIAL_SOURCE_LABELS[row.source]}</span>
                      <span className={`badge ${TESTIMONIAL_BADGES[row.statut]}`}>{TESTIMONIAL_STATUT_LABELS[row.statut]}</span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 line-clamp-3 text-sm text-slate-600">{String(row.quote || '')}</p>
                <div className="data-card-meta">
                  <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                </div>
                <CardActions>
                  <Link className="btn-ghost" to={`/temoignages/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir</Link>
                  <Link className="btn-ghost" to={`/temoignages/${row.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                  {row.statut !== 'publie' ? <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/temoignages/${row.id}/publish`)}><Icon name="check" className="h-4 w-4" /> Publier</button> : null}
                  {row.statut !== 'refuse' ? <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/temoignages/${row.id}/refuse`)}><Icon name="x-mark" className="h-4 w-4" /> Refuser</button> : null}
                  <button type="button" className="btn-danger" onClick={() => act(`/api/admin/temoignages/${row.id}/delete`, `Supprimer définitivement le témoignage de ${row.author_name} ?`)}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                </CardActions>
              </DataCard>
            ))}
          </MobileList>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Auteur</th><th>Extrait</th><th>Source</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    <td><div className="flex items-center gap-3"><span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.author_name)}</span><div><div className="font-semibold text-brand-navy">{row.author_name}</div><div className="truncate text-xs text-slate-400">{row.role_title || '—'}</div></div></div></td>
                    <td className="max-w-xs"><span className="block truncate text-slate-500">{String(row.quote || '').slice(0, 90)}{String(row.quote || '').length > 90 ? '…' : ''}</span></td>
                    <td><span className={`badge ${TESTIMONIAL_SOURCE_BADGES[row.source]}`}>{TESTIMONIAL_SOURCE_LABELS[row.source]}</span></td>
                    <td><span className={`badge ${TESTIMONIAL_BADGES[row.statut]}`}>{TESTIMONIAL_STATUT_LABELS[row.statut]}</span></td>
                    <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                    <td className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Link className="btn-icon" to={`/temoignages/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link>
                        <Link className="btn-icon" to={`/temoignages/${row.id}/edit`}><Icon name="pencil" className="h-4 w-4" /></Link>
                        {row.statut !== 'publie' ? <button type="button" className="btn-icon" onClick={() => act(`/api/admin/temoignages/${row.id}/publish`)}><Icon name="check" className="h-4 w-4" /></button> : null}
                        {row.statut !== 'refuse' ? <button type="button" className="btn-icon" onClick={() => act(`/api/admin/temoignages/${row.id}/refuse`)}><Icon name="x-mark" className="h-4 w-4" /></button> : null}
                        <button type="button" className="btn-icon" onClick={() => act(`/api/admin/temoignages/${row.id}/delete`, `Supprimer définitivement le témoignage de ${row.author_name} ?`)}><Icon name="trash" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} basePath="/temoignages" query={filters} />
        </div>
      ) : <div className="card"><EmptyState icon="chat-bubble">Aucun témoignage ne correspond à ces critères.</EmptyState></div>}
    </>
  );
}
