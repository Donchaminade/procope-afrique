import { Link, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { PROJECT_BADGES, PROJECT_STATUT_LABELS } from '../../constants.js';
import { downloadBlob, formatDatetime, initials } from '../../utils.js';

export default function Depots() {
  const [params, setParams] = useSearchParams();
  const filters = { call_id: params.get('call_id') || '', statut: params.get('statut') || '', page: params.get('page') || 1 };
  const { data, loading } = useAsync(() => apiGet('/api/admin/projets/depots', filters), [params.toString()]);
  async function exportFile(kind) {
    const file = await apiDownload(`/api/admin/projets/depots/${kind}`, filters);
    downloadBlob(file.blob, file.filename);
  }
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold text-brand-navy">Tous les dépôts <span className="rounded-full bg-brand-blue/10 px-3 py-1 text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="mt-1 text-sm text-slate-500">Dossiers d&apos;un appel à incubation ou candidatures spontanées.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.total > 0 ? (<><button type="button" className="btn-secondary" onClick={() => exportFile('export')}>Excel / CSV</button><button type="button" className="btn-secondary" onClick={() => exportFile('pdf')}>PDF</button></>) : null}
          <Link className="btn-ghost" to="/projets"><Icon name="arrow-left" className="h-4 w-4" /> Retour aux projets</Link>
        </div>
      </div>
      <form className="card mb-6 !p-5" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.target); const next = {}; if (form.get('call_id')) next.call_id = form.get('call_id'); if (form.get('statut')) next.statut = form.get('statut'); setParams(next); }}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><label className="label">Origine</label><select className="input" name="call_id" defaultValue={filters.call_id}><option value="">Tous</option><option value="-1">Candidatures spontanées</option>{(data.calls || []).map((call) => <option key={call.id} value={call.id}>{call.title}{call.archived_at ? ' (archivé)' : ''}</option>)}</select></div>
          <div><label className="label">Statut</label><select className="input" name="statut" defaultValue={filters.statut}><option value="">Tous</option>{Object.entries(PROJECT_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
          <div className="flex gap-2"><button className="btn-secondary flex-1" type="submit">Filtrer</button><Link className="btn-ghost" to="/projets/depots"><Icon name="arrow-path" className="h-4 w-4" /></Link></div>
        </div>
      </form>
      <div className="card">
        {(data.rows || []).length ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Porteur</th><th>Origine</th><th>Téléphone</th><th>PDF</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="text-slate-400">{row.id}</td>
                      <td><Link className="flex items-center gap-3" to={`/projets/depots/${row.id}`}><span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.full_name)}</span><span><span className="block font-semibold text-brand-navy">{row.full_name}</span><span className="block truncate text-xs text-slate-400">{row.email}</span></span></Link></td>
                      <td>{row.call_title || 'Candidature spontanée'}{row.project_name ? <span className="block truncate text-xs text-slate-400">{row.project_name}</span> : null}</td>
                      <td>{row.phone || '—'}</td>
                      <td>{row.file_path ? 'Oui' : '—'}</td>
                      <td><span className={`badge ${PROJECT_BADGES[row.statut]}`}>{PROJECT_STATUT_LABELS[row.statut]}</span></td>
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/projets/depots/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/projets/depots" query={filters} />
          </>
        ) : <EmptyState>{filters.call_id || filters.statut ? 'Aucun dépôt ne correspond aux filtres sélectionnés.' : 'Aucun dépôt reçu pour le moment.'}</EmptyState>}
      </div>
    </>
  );
}
