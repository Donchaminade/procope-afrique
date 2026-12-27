import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { confirmAction, daysUntil, formatDatetime } from '../../utils.js';

function DeadlineBadge({ closesAt }) {
  const days = daysUntil(closesAt);
  if (days === null) return null;
  if (days <= 0) return <span className="badge bg-red-50 text-red-700 ring-red-200">Clôturée</span>;
  return <span className={`badge ${days <= 5 ? 'bg-amber-50 text-amber-700 ring-amber-200' : 'bg-slate-100 text-slate-600 ring-slate-300'}`}>J-{days}</span>;
}

export default function EmploisIndex() {
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/emplois', { page }), [page]);

  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, {});
    flash.show('success', res.message);
    reload();
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const offers = data.rows || [];

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Offres d&apos;emploi</h1>
          <p className="page-lead">Publiez les offres et suivez les candidatures reçues.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-secondary" to="/emplois/candidatures"><Icon name="clipboard-list" className="h-5 w-5" /> Voir les candidatures</Link>
          <Link className="btn-primary" to="/emplois/create"><Icon name="plus" className="h-5 w-5" /> Nouvelle offre</Link>
        </div>
      </div>
      <div className="card">
        {offers.length ? (
          <>
            <MobileList>
              {offers.map((offer) => (
                <DataCard key={offer.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="data-card-title">{offer.title}</h2>
                    <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{offer.contract_type}</span>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Lieu">{offer.location || '—'}</CardMeta>
                    <CardMeta label="Clôture"><span className="inline-flex flex-wrap items-center justify-end gap-2">{formatDatetime(offer.closes_at)} <DeadlineBadge closesAt={offer.closes_at} /></span></CardMeta>
                    <CardMeta label="Publiée">{Number(offer.is_published) ? 'Oui' : 'Non'}</CardMeta>
                    <CardMeta label="Candidatures">{offer.nb_candidatures || 0}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/emplois/${offer.id}/candidatures`}><Icon name="clipboard-list" className="h-4 w-4" /> Candidatures</Link>
                    <Link className="btn-ghost" to={`/emplois/${offer.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/emplois/${offer.id}/publish`)}><Icon name={Number(offer.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /> {Number(offer.is_published) ? 'Dépublier' : 'Publier'}</button>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/emplois/${offer.id}/archive`, 'Archiver cette offre ? Elle sera dépubliée et disparaîtra des listes actives, mais restera consultable (avec ses candidatures) dans les Archives.')}><Icon name="archive-box" className="h-4 w-4" /> Archiver</button>
                    <button type="button" className="btn-danger" onClick={() => act(`/api/admin/emplois/${offer.id}/delete`, 'Supprimer définitivement cette offre, ses candidatures et les CV associés ?')}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Titre</th><th>Contrat</th><th>Lieu</th><th>Clôture</th><th>Publiée</th><th>Candidatures</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {offers.map((offer) => (
                    <tr key={offer.id}>
                      <td className="font-semibold text-brand-navy">{offer.title}</td>
                      <td><span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{offer.contract_type}</span></td>
                      <td>{offer.location ? <span className="inline-flex items-center gap-1.5 text-slate-600"><Icon name="map-pin" className="h-4 w-4 shrink-0 text-slate-400" />{offer.location}</span> : <span className="text-slate-400">—</span>}</td>
                      <td className="whitespace-nowrap"><div className="flex items-center gap-2"><span className="text-slate-500">{formatDatetime(offer.closes_at)}</span><DeadlineBadge closesAt={offer.closes_at} /></div></td>
                      <td>{Number(offer.is_published) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200"><Icon name="check-circle" className="h-3.5 w-3.5" /> Oui</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300"><Icon name="eye-off" className="h-3.5 w-3.5" /> Non</span>}</td>
                      <td><span className="font-semibold text-brand-navy">{offer.nb_candidatures || 0}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link className="btn-icon" to={`/emplois/${offer.id}/candidatures`} title="Voir les candidatures"><Icon name="clipboard-list" className="h-4 w-4" /></Link>
                          <Link className="btn-icon" to={`/emplois/${offer.id}/edit`} title="Modifier"><Icon name="pencil" className="h-4 w-4" /></Link>
                          <button type="button" className="btn-icon" onClick={() => act(`/api/admin/emplois/${offer.id}/publish`)}><Icon name={Number(offer.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon" title="Archiver l'offre" onClick={() => act(`/api/admin/emplois/${offer.id}/archive`, 'Archiver cette offre ? Elle sera dépubliée et disparaîtra des listes actives, mais restera consultable (avec ses candidatures) dans les Archives.')}><Icon name="archive-box" className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon-danger" title="Supprimer" onClick={() => act(`/api/admin/emplois/${offer.id}/delete`, 'Supprimer définitivement cette offre, ses candidatures et les CV associés ?')}><Icon name="trash" className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/emplois" />
          </>
        ) : <EmptyState icon="briefcase">Aucune offre d&apos;emploi. Créez la première !</EmptyState>}
      </div>
    </>
  );
}
