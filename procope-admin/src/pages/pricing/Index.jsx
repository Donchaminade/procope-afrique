import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { confirmAction } from '../../utils.js';

export default function PricingIndex() {
  const flash = useFlash();
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/pricing'), []);

  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    try {
      const res = await apiPost(path, {});
      flash.show('success', res.message);
      reload();
    } catch (err) {
      flash.show('error', err.message);
    }
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const rows = data.rows || [];

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Tarifications</h1>
          <p className="page-lead">Offres affichées en bas de la page Nos services. Une offre inactive reste masquée sur le site.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-primary" to="/pricing/create"><Icon name="plus" className="h-4 w-4" /> Nouvelle offre</Link>
        </div>
      </div>

      {rows.length ? (
        <>
          <MobileList>
            {rows.map((row) => (
              <DataCard key={row.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="data-card-title">{row.title}</div>
                    <div className="text-xs text-slate-400">{row.subtitle || '—'}</div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {row.is_featured ? <span className="badge bg-brand-orange/15 text-amber-700 ring-brand-orange/30">Mise en avant</span> : null}
                    <span className={`badge ${row.is_active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-300'}`}>
                      {row.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="data-card-meta">
                  <div className="data-card-row"><dt>Prix</dt><dd>{row.price} {row.currency} {row.billing_period || ''}</dd></div>
                  <div className="data-card-row"><dt>Ordre</dt><dd>{row.sort_order}</dd></div>
                  <div className="data-card-row"><dt>Badge</dt><dd>{row.badge || '—'}</dd></div>
                </div>
                <CardActions>
                  <Link className="btn-secondary btn-sm" to={`/pricing/${row.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                  <button className="btn-ghost btn-sm" type="button" onClick={() => act(`/api/admin/pricing/${row.id}/toggle`)}>{row.is_active ? 'Désactiver' : 'Activer'}</button>
                  <button className="btn-danger btn-sm" type="button" onClick={() => act(`/api/admin/pricing/${row.id}/delete`, `Supprimer l'offre « ${row.title} » ?`)}>Supprimer</button>
                </CardActions>
              </DataCard>
            ))}
          </MobileList>

          <div className="table-wrap card !p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Offre</th>
                  <th>Prix</th>
                  <th>Ordre</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="font-semibold text-brand-navy">{row.title}</div>
                      <div className="text-xs text-slate-400">{row.subtitle || '—'}</div>
                      {row.badge ? <span className="badge mt-1 bg-slate-100 text-slate-600 ring-slate-300">{row.badge}</span> : null}
                    </td>
                    <td>{row.price} {row.currency} <span className="text-slate-400">{row.billing_period || ''}</span></td>
                    <td>{row.sort_order}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {row.is_featured ? <span className="badge bg-brand-orange/15 text-amber-700 ring-brand-orange/30">Mise en avant</span> : null}
                        <span className={`badge ${row.is_active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-300'}`}>
                          {row.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link className="btn-secondary btn-sm" to={`/pricing/${row.id}/edit`}>Modifier</Link>
                        <button className="btn-ghost btn-sm" type="button" onClick={() => act(`/api/admin/pricing/${row.id}/toggle`)}>{row.is_active ? 'Désactiver' : 'Activer'}</button>
                        <button className="btn-danger btn-sm" type="button" onClick={() => act(`/api/admin/pricing/${row.id}/delete`, `Supprimer l'offre « ${row.title} » ?`)}>Supprimer</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <EmptyState>Aucune tarification pour le moment. Créez une première offre pour l'afficher sur la page Nos services.</EmptyState>
      )}
    </>
  );
}
