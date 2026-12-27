import { Link, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_STATUT_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import { downloadBlob, formatDatetime, initials } from '../../utils.js';

export default function InscriptionsIndex() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = {
    formation_id: params.get('formation_id') || '',
    statut: params.get('statut') || '',
    q: params.get('q') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
    page: params.get('page') || 1,
  };
  const { data, loading } = useAsync(() => apiGet('/api/admin/inscriptions', filters), [params.toString()]);

  function onFilter(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const next = {};
    ['formation_id', 'statut', 'q', 'from', 'to'].forEach((key) => {
      const value = form.get(key);
      if (value) next[key] = value;
    });
    setParams(next);
  }

  async function exportExcel() {
    const file = await apiDownload('/api/admin/inscriptions/export', filters, 'inscriptions.xlsx');
    downloadBlob(file.blob, file.filename);
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">
            Inscriptions
            <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 align-middle text-sm font-semibold text-brand-blue">{data.total}</span>
          </h1>
          <p className="page-lead">Filtrez, consultez et validez les candidatures.</p>
        </div>
        {can('admin') ? (
          <div className="page-actions">
            <button type="button" className="btn-secondary" onClick={exportExcel}><Icon name="download" className="h-5 w-5" /> Exporter Excel</button>
          </div>
        ) : null}
      </div>

      <form onSubmit={onFilter} className="card mb-6 !p-4 sm:!p-5">
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div>
            <label className="label" htmlFor="f-formation">Formation</label>
            <select className="input" id="f-formation" name="formation_id" defaultValue={filters.formation_id}>
              <option value="">Toutes</option>
              {(data.formations || []).map((formation) => (
                <option key={formation.id} value={formation.id}>{formation.titre}{formation.archived_at ? ' (archivée)' : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-statut">Statut</label>
            <select className="input" id="f-statut" name="statut" defaultValue={filters.statut}>
              <option value="">Tous</option>
              {Object.entries(INSCRIPTION_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-q">Recherche</label>
            <div className="input-icon-wrap">
              <Icon name="search" />
              <input className="input" id="f-q" name="q" placeholder="Nom, téléphone, e-mail" defaultValue={filters.q} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="f-from">Du</label>
            <input className="input" id="f-from" type="date" name="from" defaultValue={filters.from} />
          </div>
          <div>
            <label className="label" htmlFor="f-to">Au</label>
            <input className="input" id="f-to" type="date" name="to" defaultValue={filters.to} />
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary flex-1" type="submit"><Icon name="funnel" className="h-4 w-4" /> Filtrer</button>
            <Link className="btn-ghost" to="/inscriptions" title="Réinitialiser les filtres"><Icon name="arrow-path" className="h-4 w-4" /></Link>
          </div>
        </div>
      </form>

      <div className="card">
        {(data.rows || []).length ? (
          <>
            <MobileList>
              {data.rows.map((row) => (
                <DataCard key={row.id}>
                  <div className="flex items-start gap-3">
                    <span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.full_name)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="data-card-title">{row.full_name}</div>
                      <div className="mt-1"><span className={`badge ${INSCRIPTION_BADGES[row.statut]}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span></div>
                    </div>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Téléphone"><WhatsAppPhone phone={row.phone} /></CardMeta>
                    <CardMeta label="Ville">{row.city || '—'}</CardMeta>
                    <CardMeta label="Paiement">{row.payment_method === 'mobile_money' ? 'Mobile Money' : row.payment_method === 'ecobank' ? 'Ecobank' : '—'}</CardMeta>
                    <CardMeta label="Preuve">{row.payment_proof_path ? 'Oui' : '—'}</CardMeta>
                    <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/inscriptions/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir le détail</Link>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Candidat</th><th>Téléphone</th><th>Ville</th><th>Paiement</th><th>Preuve</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="text-slate-400">{row.id}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.full_name)}</span>
                          <span className="font-semibold text-brand-navy">{row.full_name}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap"><WhatsAppPhone phone={row.phone} /></td>
                      <td>{row.city || '—'}</td>
                      <td className="whitespace-nowrap">{row.payment_method === 'mobile_money' ? 'Mobile Money' : row.payment_method === 'ecobank' ? 'Ecobank' : '—'}</td>
                      <td>{row.payment_proof_path ? <span className="inline-flex items-center gap-1 font-medium text-emerald-600"><Icon name="paper-clip" className="h-4 w-4" /> Oui</span> : <span className="text-slate-400">—</span>}</td>
                      <td><span className={`badge ${INSCRIPTION_BADGES[row.statut]}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span></td>
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/inscriptions/${row.id}`} title="Voir le détail"><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/inscriptions" query={filters} />
          </>
        ) : (
          <EmptyState>
            Aucune inscription ne correspond à ces critères.
            <div className="mt-3"><Link className="btn-ghost btn-sm" to="/inscriptions"><Icon name="arrow-path" className="h-4 w-4" /> Réinitialiser les filtres</Link></div>
          </EmptyState>
        )}
      </div>
    </>
  );
}
