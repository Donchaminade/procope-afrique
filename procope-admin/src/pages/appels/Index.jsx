import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { confirmAction, daysUntil, formatDatetime } from '../../utils.js';

function CallBadge({ call }) {
  const now = Date.now();
  const opens = new Date(String(call.opens_at).replace(' ', 'T')).getTime();
  const closes = new Date(String(call.closes_at).replace(' ', 'T')).getTime();
  if (opens > now) return <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Pas encore ouvert</span>;
  if (closes <= now) return <span className="badge bg-red-50 text-red-700 ring-red-200">Clos</span>;
  const days = daysUntil(call.closes_at);
  return <span className={`badge ${days <= 5 ? 'bg-amber-50 text-amber-700 ring-amber-200' : 'bg-slate-100 text-slate-600 ring-slate-300'}`}>J-{days}</span>;
}

export default function AppelsIndex() {
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/appels', { page }), [page]);
  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, {});
    flash.show('success', res.message);
    reload();
  }
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const calls = data.rows || [];
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Appels à incubation</h1>
          <p className="page-lead">Lancez un appel par secteur : les porteurs candidatent à cet appel.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-secondary" to="/projets/depots"><Icon name="clipboard-list" className="h-5 w-5" /> Voir les dépôts</Link>
          <Link className="btn-primary" to="/appels/create"><Icon name="plus" className="h-5 w-5" /> Nouvel appel</Link>
        </div>
      </div>
      <div className="card">
        {calls.length ? (
          <>
            <MobileList>
              {calls.map((call) => (
                <DataCard key={call.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="data-card-title">{call.title}</h2>
                    <CallBadge call={call} />
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Secteur">{call.sector || '—'}</CardMeta>
                    <CardMeta label="Ouverture">{formatDatetime(call.opens_at)}</CardMeta>
                    <CardMeta label="Clôture">{formatDatetime(call.closes_at)}</CardMeta>
                    <CardMeta label="Publié">{Number(call.is_published) ? 'Oui' : 'Non'}</CardMeta>
                    <CardMeta label="Dépôts">{call.nb_depots || 0}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/projets/depots?call_id=${call.id}`}><Icon name="clipboard-list" className="h-4 w-4" /> Dépôts</Link>
                    <Link className="btn-ghost" to={`/appels/${call.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/appels/${call.id}/publish`)}><Icon name={Number(call.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /> {Number(call.is_published) ? 'Dépublier' : 'Publier'}</button>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/appels/${call.id}/archive`, 'Archiver cet appel ?')}><Icon name="archive-box" className="h-4 w-4" /> Archiver</button>
                    <button type="button" className="btn-danger" onClick={() => act(`/api/admin/appels/${call.id}/delete`, 'Supprimer définitivement cet appel ?')}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Titre</th><th>Secteur</th><th>Ouverture</th><th>Clôture</th><th>Publié</th><th>Dépôts</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {calls.map((call) => (
                    <tr key={call.id}>
                      <td className="font-semibold text-brand-navy">{call.title}</td>
                      <td>{call.sector ? <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{call.sector}</span> : '—'}</td>
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(call.opens_at)}</td>
                      <td className="whitespace-nowrap"><div className="flex items-center gap-2"><span className="text-slate-500">{formatDatetime(call.closes_at)}</span><CallBadge call={call} /></div></td>
                      <td>{Number(call.is_published) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Oui</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Non</span>}</td>
                      <td className="font-semibold text-brand-navy">{call.nb_depots || 0}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link className="btn-icon" to={`/projets/depots?call_id=${call.id}`}><Icon name="clipboard-list" className="h-4 w-4" /></Link>
                          <Link className="btn-icon" to={`/appels/${call.id}/edit`}><Icon name="pencil" className="h-4 w-4" /></Link>
                          <button type="button" className="btn-icon" onClick={() => act(`/api/admin/appels/${call.id}/publish`)}><Icon name={Number(call.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon" onClick={() => act(`/api/admin/appels/${call.id}/archive`, 'Archiver cet appel ?')}><Icon name="archive-box" className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon-danger" onClick={() => act(`/api/admin/appels/${call.id}/delete`, 'Supprimer définitivement cet appel ?')}><Icon name="trash" className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/appels" />
          </>
        ) : <EmptyState icon="megaphone">Aucun appel à incubation. Créez le premier !</EmptyState>}
      </div>
    </>
  );
}
