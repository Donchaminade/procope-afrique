import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { JOB_BADGES, JOB_STATUT_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import { downloadBlob, formatDatetime, initials } from '../../utils.js';

export default function Candidatures() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const statut = params.get('statut') || '';
  const page = params.get('page') || 1;
  const { data, loading } = useAsync(() => apiGet(`/api/admin/emplois/${id}/candidatures`, { statut, page }), [id, statut, page]);

  async function exportFile(kind) {
    const file = await apiDownload(`/api/admin/emplois/${id}/candidatures/${kind}`, { statut });
    downloadBlob(file.blob, file.filename);
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const offer = data.offer;
  const closed = new Date(String(offer.closes_at).replace(' ', 'T')) <= new Date();

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title flex flex-wrap items-center gap-3">Candidatures <span className="rounded-full bg-brand-blue/10 px-3 py-1 align-middle text-sm font-semibold text-brand-blue">{data.total}</span></h1>
          <p className="page-lead flex flex-wrap items-center gap-2">{offer.title} <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{offer.contract_type}</span> {closed ? <span className="badge bg-red-50 text-red-700 ring-red-200">Clôturée</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Clôture le {formatDatetime(offer.closes_at)}</span>}</p>
        </div>
        <div className="page-actions">
          {data.total > 0 ? (<><button type="button" className="btn-secondary" onClick={() => exportFile('export')}><Icon name="download" className="h-4 w-4" /> Excel / CSV</button><button type="button" className="btn-secondary" onClick={() => exportFile('pdf')}><Icon name="document-text" className="h-4 w-4" /> PDF</button></>) : null}
          <Link className="btn-ghost" to="/emplois"><Icon name="arrow-left" className="h-4 w-4" /> Retour aux offres</Link>
        </div>
      </div>
      <form className="card mb-6 !p-4 sm:!p-5" onSubmit={(e) => { e.preventDefault(); const value = new FormData(e.target).get('statut'); setParams(value ? { statut: value } : {}); }}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
          <div><label className="label">Statut</label><select className="input" name="statut" defaultValue={statut}><option value="">Tous</option>{Object.entries(JOB_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
          <div className="flex gap-2"><button className="btn-secondary flex-1" type="submit"><Icon name="funnel" className="h-4 w-4" /> Filtrer</button><Link className="btn-ghost" to={`/emplois/${id}/candidatures`}><Icon name="arrow-path" className="h-4 w-4" /></Link></div>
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
                      <div className="truncate text-xs text-slate-400">{row.email}</div>
                      <div className="mt-1"><span className={`badge ${JOB_BADGES[row.statut]}`}>{JOB_STATUT_LABELS[row.statut]}</span></div>
                    </div>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Téléphone"><WhatsAppPhone phone={row.phone} /></CardMeta>
                    <CardMeta label="CV">{row.cv_path ? 'Oui' : '—'}</CardMeta>
                    <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/emplois/candidatures/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir</Link>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Candidat</th><th>Téléphone</th><th>CV</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="text-slate-400">{row.id}</td>
                      <td><Link className="flex items-center gap-3" to={`/emplois/candidatures/${row.id}`}><span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.full_name)}</span><span><span className="block font-semibold text-brand-navy">{row.full_name}</span><span className="block truncate text-xs text-slate-400">{row.email}</span></span></Link></td>
                      <td><WhatsAppPhone phone={row.phone} /></td>
                      <td>{row.cv_path ? <span className="inline-flex items-center gap-1.5"><Icon name="paper-clip" className="h-4 w-4" /> Oui</span> : '—'}</td>
                      <td><span className={`badge ${JOB_BADGES[row.statut]}`}>{JOB_STATUT_LABELS[row.statut]}</span></td>
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/emplois/candidatures/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath={`/emplois/${id}/candidatures`} query={{ statut }} />
          </>
        ) : <EmptyState>{statut ? `Aucune candidature « ${JOB_STATUT_LABELS[statut]} » pour cette offre.` : 'Aucune candidature reçue pour cette offre pour le moment.'}</EmptyState>}
      </div>
    </>
  );
}
