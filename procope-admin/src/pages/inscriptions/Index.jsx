import { Link, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_STATUT_LABELS } from '../../constants.js';
import { downloadBlob, formatDatetime, formatPrice, initials, qs } from '../../utils.js';

export default function InscriptionsIndex() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = {
    formation_id: params.get('formation_id') || '',
    statut: params.get('statut') || '',
    soldes: params.get('soldes') || '',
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
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">
            Inscriptions
            <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 align-middle text-sm font-semibold text-brand-blue">{data.total}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">Filtrez, consultez et validez les candidatures.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={`btn-secondary ${filters.soldes === '1' ? 'ring-2 ring-brand-orange' : ''}`} to="/inscriptions?soldes=1">
            <Icon name="banknotes" className="h-5 w-5" /> Soldes en attente
          </Link>
          {can('admin') ? (
            <button type="button" className="btn-secondary" onClick={exportExcel}><Icon name="download" className="h-5 w-5" /> Exporter Excel</button>
          ) : null}
        </div>
      </div>

      <form onSubmit={onFilter} className="card mb-6 !p-5">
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
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Candidat</th><th>Téléphone</th>{filters.soldes === '1' ? null : <><th>Ville</th><th>Paiement</th><th>Preuve</th></>}<th>Statut</th>{filters.soldes === '1' ? <th>Reste</th> : null}<th>Date</th><th className="text-right">Actions</th></tr></thead>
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
                      <td className="whitespace-nowrap">{row.phone}</td>
                      {filters.soldes === '1' ? null : (
                        <>
                          <td>{row.city || '—'}</td>
                          <td className="whitespace-nowrap">{row.payment_method === 'mobile_money' ? 'Mobile Money' : row.payment_method === 'ecobank' ? 'Ecobank' : '—'}</td>
                          <td>{row.payment_proof_path ? <span className="inline-flex items-center gap-1 font-medium text-emerald-600"><Icon name="paper-clip" className="h-4 w-4" /> Oui</span> : <span className="text-slate-400">—</span>}</td>
                        </>
                      )}
                      <td><span className={`badge ${INSCRIPTION_BADGES[row.statut]}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span></td>
                      {filters.soldes === '1' ? <td className="whitespace-nowrap font-semibold text-red-600">{formatPrice(Math.max(0, Number(row.formation_prix || 0) - Number(row.amount_received || 0)))}</td> : null}
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                      <td className="whitespace-nowrap text-right">
                        {row.statut === 'paiement_partiel' && row.whatsapp_url ? (
                          <a className="btn-icon" href={row.whatsapp_url} target="_blank" rel="noreferrer" title="Relancer sur WhatsApp"><Icon name="phone" className="h-4 w-4" /></a>
                        ) : null}
                        <Link className="btn-icon" to={`/inscriptions/${row.id}`} title="Voir le détail"><Icon name="eye" className="h-4 w-4" /></Link>
                      </td>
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
