import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { JOB_BADGES, JOB_STATUT_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import { confirmAction, downloadBlob, formatDatetime } from '../../utils.js';

export default function ArchiveEmploiShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const flash = useFlash();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { apiGet(`/api/admin/archives/emplois/${id}`).then(setData); }, [id]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const { offer, applications } = data;
  const byStatut = { nouvelle: 0, en_examen: 0, retenue: 0, refusee: 0 };
  (applications || []).forEach((a) => { byStatut[a.statut] = (byStatut[a.statut] || 0) + 1; });
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title break-words">{offer.title}</h1>
          <p className="page-lead">Offre archivée le {formatDatetime(offer.archived_at)}</p>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/archives">Retour aux archives</Link>
          {can('admin') ? <button className="btn-primary" type="button" onClick={async () => { if (!confirmAction('Restaurer cette offre ?')) return; const res = await apiPost(`/api/admin/archives/emplois/${id}/restore`, {}); flash.show('success', res.message); navigate('/emplois'); }}>Restaurer</button> : null}
        </div>
      </div>
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="card-title">Détails de l&apos;offre</h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-slate-500">Type de contrat</dt><dd>{offer.contract_type}</dd></div>
            <div><dt className="font-semibold text-slate-500">Lieu</dt><dd>{offer.location || '—'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Rémunération</dt><dd>{offer.salary || '—'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Clôture</dt><dd>{formatDatetime(offer.closes_at)}</dd></div>
          </dl>
        </div>
        <div className="card">
          <h2 className="card-title">Bilan des candidatures</h2>
          {Object.entries(JOB_STATUT_LABELS).map(([key, label]) => (
            <div key={key} className="flex items-center gap-2.5 text-sm"><span className={`badge ${JOB_BADGES[key]}`}>{label}</span><span className="ml-auto font-semibold text-brand-navy">{byStatut[key]}</span></div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="card-title mb-0">Candidats</h2>
          {(applications || []).length ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className="btn-secondary btn-sm" onClick={async () => { const file = await apiDownload(`/api/admin/archives/emplois/${id}/export`); downloadBlob(file.blob, file.filename); }}>Excel / CSV</button>
              <button type="button" className="btn-secondary btn-sm" onClick={async () => { const file = await apiDownload(`/api/admin/archives/emplois/${id}/pdf`); downloadBlob(file.blob, file.filename); }}>PDF</button>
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
                    <span className={`badge ${JOB_BADGES[row.statut]}`}>{JOB_STATUT_LABELS[row.statut]}</span>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Téléphone"><WhatsAppPhone phone={row.phone} /></CardMeta>
                    <CardMeta label="E-mail">{row.email}</CardMeta>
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
                <thead><tr><th>Candidat</th><th>Téléphone</th><th>E-mail</th><th>CV</th><th>Statut</th><th>Date</th><th className="text-right">Fiche</th></tr></thead>
                <tbody>
                  {applications.map((row) => (
                    <tr key={row.id}>
                      <td className="font-semibold text-brand-navy">{row.full_name}</td>
                      <td><WhatsAppPhone phone={row.phone} /></td>
                      <td>{row.email}</td>
                      <td>{row.cv_path ? 'Oui' : '—'}</td>
                      <td><span className={`badge ${JOB_BADGES[row.statut]}`}>{JOB_STATUT_LABELS[row.statut]}</span></td>
                      <td>{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/emplois/candidatures/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <EmptyState>Aucune candidature reçue pour cette offre archivée.</EmptyState>}
      </div>
    </>
  );
}
