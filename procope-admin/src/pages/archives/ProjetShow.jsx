import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { PROJECT_BADGES, PROJECT_STATUT_LABELS, STAGE_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import { confirmAction, downloadBlob, formatDatetime } from '../../utils.js';

export default function ArchiveProjetShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const flash = useFlash();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { apiGet(`/api/admin/archives/projets/${id}`).then(setData); }, [id]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const { project, applications } = data;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title break-words">{project.title}</h1>
          <p className="page-lead">Projet archivé le {formatDatetime(project.archived_at)}</p>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/archives">Retour aux archives</Link>
          {can('admin') ? <button className="btn-primary" type="button" onClick={async () => { if (!confirmAction('Restaurer ce projet ?')) return; const res = await apiPost(`/api/admin/archives/projets/${id}/restore`, {}); flash.show('success', res.message); navigate('/projets'); }}>Restaurer</button> : null}
        </div>
      </div>
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="card-title">Détails du projet</h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-slate-500">Secteur</dt><dd>{project.sector || '—'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Stade</dt><dd>{STAGE_LABELS[project.stage] || project.stage}</dd></div>
            <div><dt className="font-semibold text-slate-500">Pays</dt><dd>{project.country || '—'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Année</dt><dd>{project.year || '—'}</dd></div>
          </dl>
        </div>
        <div className="card">
          <h2 className="card-title">Bilan des dépôts</h2>
          <p className="text-sm text-slate-500">{(applications || []).length} dépôt(s)</p>
        </div>
      </div>
      <div className="card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="card-title mb-0">Dépôts</h2>
          {(applications || []).length ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className="btn-secondary btn-sm" onClick={async () => { const file = await apiDownload(`/api/admin/archives/projets/${id}/export`); downloadBlob(file.blob, file.filename); }}>Excel / CSV</button>
              <button type="button" className="btn-secondary btn-sm" onClick={async () => { const file = await apiDownload(`/api/admin/archives/projets/${id}/pdf`); downloadBlob(file.blob, file.filename); }}>PDF</button>
            </div>
          ) : null}
        </div>
        {(applications || []).length ? (
          <>
            <MobileList>
              {applications.map((row) => (
                <DataCard key={row.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="data-card-title">{row.full_name}</h3>
                    <span className={`badge ${PROJECT_BADGES[row.statut]}`}>{PROJECT_STATUT_LABELS[row.statut]}</span>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Téléphone"><WhatsAppPhone phone={row.phone} /></CardMeta>
                    <CardMeta label="E-mail">{row.email}</CardMeta>
                    <CardMeta label="PDF">{row.file_path ? 'Oui' : '—'}</CardMeta>
                    <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/projets/depots/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir</Link>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Porteur</th><th>Téléphone</th><th>E-mail</th><th>PDF</th><th>Statut</th><th>Date</th><th className="text-right">Fiche</th></tr></thead>
                <tbody>
                  {applications.map((row) => (
                    <tr key={row.id}>
                      <td className="font-semibold text-brand-navy">{row.full_name}</td>
                      <td><WhatsAppPhone phone={row.phone} /></td>
                      <td>{row.email}</td>
                      <td>{row.file_path ? 'Oui' : '—'}</td>
                      <td><span className={`badge ${PROJECT_BADGES[row.statut]}`}>{PROJECT_STATUT_LABELS[row.statut]}</span></td>
                      <td>{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/projets/depots/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <EmptyState>Aucun dépôt reçu pour ce projet archivé.</EmptyState>}
      </div>
    </>
  );
}
