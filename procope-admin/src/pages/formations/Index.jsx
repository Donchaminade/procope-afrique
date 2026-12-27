import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { confirmAction, formatPrice } from '../../utils.js';

export default function FormationsIndex() {
  const { can } = useAuth();
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/formations', { page }), [page]);

  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    try {
      const res = await apiPost(path, {});
      flash.show('success', res.message || 'Action effectuée.');
      reload();
    } catch (err) {
      flash.show('error', err.message);
    }
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const formations = data.rows || [];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Formations</h1>
          <p className="mt-1 text-sm text-slate-500">Gérez les sessions de formation et leurs inscriptions.</p>
        </div>
        {can('admin') ? (
          <Link className="btn-primary" to="/formations/create"><Icon name="plus" className="h-5 w-5" /> Nouvelle formation</Link>
        ) : null}
      </div>
      <div className="card">
        {formations.length ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Titre</th><th>Lieu</th><th>Prix</th><th>Inscriptions</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {formations.map((formation) => (
                    <tr key={formation.id}>
                      <td className="font-semibold text-brand-navy">{formation.titre}</td>
                      <td>
                        {formation.lieu ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-600"><Icon name="map-pin" className="h-4 w-4 shrink-0 text-slate-400" />{formation.lieu}</span>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="whitespace-nowrap font-medium">{formatPrice(formation.prix)}</td>
                      <td>
                        <span className="font-semibold text-brand-navy">{formation.nb_inscriptions || 0}</span>
                        {formation.places_max ? <span className="text-slate-400">/ {formation.places_max} places</span> : null}
                      </td>
                      <td>
                        {Number(formation.inscriptions_ouvertes) ? (
                          <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200"><Icon name="lock-open" className="h-3.5 w-3.5" /> Ouvertes</span>
                        ) : (
                          <span className="badge bg-slate-100 text-slate-600 ring-slate-300"><Icon name="lock-closed" className="h-3.5 w-3.5" /> Fermées</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link className="btn-icon" to={`/inscriptions?formation_id=${formation.id}`} title="Voir les inscriptions"><Icon name="clipboard-list" className="h-4 w-4" /></Link>
                          {can('admin') ? (
                            <>
                              <Link className="btn-icon" to={`/formations/${formation.id}/edit`} title="Modifier"><Icon name="pencil" className="h-4 w-4" /></Link>
                              <button type="button" className="btn-icon" title={Number(formation.inscriptions_ouvertes) ? 'Fermer les inscriptions' : 'Ouvrir les inscriptions'} onClick={() => act(`/api/admin/formations/${formation.id}/toggle`)}>
                                <Icon name={Number(formation.inscriptions_ouvertes) ? 'lock-closed' : 'lock-open'} className="h-4 w-4" />
                              </button>
                              <button type="button" className="btn-icon" title="Archiver" onClick={() => act(`/api/admin/formations/${formation.id}/archive`, 'Archiver cette formation et ses inscriptions ?')}>
                                <Icon name="archive-box" className="h-4 w-4" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/formations" />
          </>
        ) : (
          <EmptyState icon="academic-cap">Aucune formation. Créez la première !</EmptyState>
        )}
      </div>
    </>
  );
}
