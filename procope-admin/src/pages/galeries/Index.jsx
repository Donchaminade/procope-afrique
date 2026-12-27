import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { MONTH_LABELS } from '../../constants.js';
import { confirmAction } from '../../utils.js';

export default function GaleriesIndex() {
  const { can } = useAuth();
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/galeries', { page }), [page]);

  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, {});
    flash.show('success', res.message);
    reload();
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const galleries = data.rows || [];

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Galeries <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 align-middle text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="page-lead">Photos de formation et affiches d&apos;événements passés, affichées sur Actualités.</p>
        </div>
        {can('admin') ? <div className="page-actions"><Link className="btn-primary" to="/galeries/create"><Icon name="plus" className="h-5 w-5" /> Nouvel album</Link></div> : null}
      </div>
      <div className="card">
        {galleries.length ? (
          <>
            <MobileList>
              {galleries.map((gallery) => {
                const isAffiche = gallery.kind === 'affiche';
                const monthLabel = gallery.month ? MONTH_LABELS[Number(gallery.month)] : '';
                return (
                  <DataCard key={gallery.id}>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="data-card-title">{gallery.title}</h2>
                      {isAffiche ? <span className="badge bg-brand-orange/10 text-brand-orange ring-brand-orange/30">Affiche</span> : <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">Photos</span>}
                    </div>
                    <div className="data-card-meta">
                      <CardMeta label="Période">{monthLabel ? `${monthLabel.charAt(0).toUpperCase()}${monthLabel.slice(1)} ` : ''}{gallery.year}</CardMeta>
                      <CardMeta label="Formation">{gallery.formation_titre || 'Titre libre'}</CardMeta>
                      <CardMeta label="Photos">{gallery.nb_images || 0}</CardMeta>
                      <CardMeta label="Publié">{Number(gallery.is_published) ? 'Oui' : 'Non'}</CardMeta>
                    </div>
                    {can('admin') ? (
                      <CardActions>
                        <Link className="btn-ghost" to={`/galeries/${gallery.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                        <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/galeries/${gallery.id}/publish`)}><Icon name={Number(gallery.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /> {Number(gallery.is_published) ? 'Dépublier' : 'Publier'}</button>
                        <button type="button" className="btn-danger" onClick={() => act(`/api/admin/galeries/${gallery.id}/delete`, 'Supprimer définitivement cet album et toutes ses photos ?')}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                      </CardActions>
                    ) : null}
                  </DataCard>
                );
              })}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Album</th><th>Type</th><th>Année</th><th>Formation liée</th><th>Photos</th><th>Publié</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {galleries.map((gallery) => {
                    const isAffiche = gallery.kind === 'affiche';
                    const monthLabel = gallery.month ? MONTH_LABELS[Number(gallery.month)] : '';
                    return (
                      <tr key={gallery.id}>
                        <td className="font-semibold text-brand-navy">{gallery.title}</td>
                        <td>{isAffiche ? <span className="badge bg-brand-orange/10 text-brand-orange ring-brand-orange/30">Affiche</span> : <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">Photos</span>}</td>
                        <td><span className="whitespace-nowrap text-slate-600">{monthLabel ? `${monthLabel.charAt(0).toUpperCase()}${monthLabel.slice(1)} ` : ''}{gallery.year}</span></td>
                        <td>{gallery.formation_titre ? <span className="text-sm text-slate-600">{gallery.formation_titre}</span> : <span className="text-slate-400">Titre libre</span>}</td>
                        <td className="font-semibold text-brand-navy">{gallery.nb_images || 0}</td>
                        <td>{Number(gallery.is_published) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200"><Icon name="check-circle" className="h-3.5 w-3.5" /> Oui</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300"><Icon name="eye-off" className="h-3.5 w-3.5" /> Non</span>}</td>
                        <td>
                          <div className="flex items-center justify-end gap-1.5">
                            {can('admin') ? (
                              <>
                                <Link className="btn-icon" to={`/galeries/${gallery.id}/edit`} title="Modifier"><Icon name="pencil" className="h-4 w-4" /></Link>
                                <button type="button" className="btn-icon" title={Number(gallery.is_published) ? "Dépublier l'album" : "Publier l'album"} onClick={() => act(`/api/admin/galeries/${gallery.id}/publish`)}><Icon name={Number(gallery.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /></button>
                                <button type="button" className="btn-icon-danger" title="Supprimer" onClick={() => act(`/api/admin/galeries/${gallery.id}/delete`, 'Supprimer définitivement cet album et toutes ses photos ?')}><Icon name="trash" className="h-4 w-4" /></button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/galeries" />
          </>
        ) : <EmptyState icon="photo">Aucun album. Créez le premier pour afficher photos ou affiches sur Actualités.</EmptyState>}
      </div>
    </>
  );
}
