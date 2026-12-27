import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_STATUT_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import { confirmAction, formatDatetime, formatPrice } from '../../utils.js';

export default function ArchiveShow() {
  const { id } = useParams();
  const { can } = useAuth();
  const flash = useFlash();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { apiGet(`/api/admin/archives/${id}`).then(setData); }, [id]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const { formation, slots, inscriptions } = data;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title break-words">{formation.titre}</h1>
          <p className="page-lead flex items-center gap-1.5"><Icon name="archive-box" className="h-4 w-4" /> Formation archivée le {formatDatetime(formation.archived_at)}</p>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/archives">Retour aux archives</Link>
          {can('admin') ? <button className="btn-primary" type="button" onClick={async () => { if (!confirmAction('Restaurer cette formation ? Elle réapparaîtra dans la liste des formations (inscriptions fermées).')) return; const res = await apiPost(`/api/admin/archives/${id}/restore`, {}); flash.show('success', res.message); navigate('/formations'); }}>Restaurer</button> : null}
        </div>
      </div>
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="card-title">Détails de la formation</h2>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-slate-500">Lieu</dt><dd>{formation.lieu || '—'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Frais de participation</dt><dd>{formatPrice(formation.prix)}</dd></div>
            <div><dt className="font-semibold text-slate-500">Places max</dt><dd>{formation.places_max || 'Illimité'}</dd></div>
            <div><dt className="font-semibold text-slate-500">Téléphone de contact</dt><dd>{formation.contact_phone || '—'}</dd></div>
          </dl>
        </div>
        <div className="card">
          <h2 className="card-title">Créneaux</h2>
          {(slots || []).length ? slots.map((slot) => <div key={slot.id || slot.label} className="mb-3 rounded-xl bg-slate-50 p-3 text-sm">{slot.label}</div>) : <p className="text-sm text-slate-500">Aucun créneau enregistré.</p>}
        </div>
      </div>
      <div className="card">
        <h2 className="card-title">Inscrits <span className="ml-1 rounded-full bg-brand-blue/10 px-2.5 py-0.5 text-sm font-semibold text-brand-blue">{(inscriptions || []).length}</span></h2>
        {(inscriptions || []).length ? (
          <>
            <MobileList>
              {inscriptions.map((row) => (
                <DataCard key={row.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="data-card-title">{row.full_name}</h3>
                    <span className={`badge ${INSCRIPTION_BADGES[row.statut]}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span>
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Téléphone"><WhatsAppPhone phone={row.phone} /></CardMeta>
                    <CardMeta label="E-mail">{row.email || '—'}</CardMeta>
                    <CardMeta label="Montant payé">{row.amount_received != null ? formatPrice(row.amount_received) : '—'}</CardMeta>
                    <CardMeta label="Date">{formatDatetime(row.created_at)}</CardMeta>
                  </div>
                  <CardActions>
                    <Link className="btn-ghost" to={`/inscriptions/${row.id}`}><Icon name="eye" className="h-4 w-4" /> Voir la fiche</Link>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Candidat</th><th>Téléphone</th><th>E-mail</th><th>Statut</th><th>Montant payé</th><th>Date</th><th className="text-right">Fiche</th></tr></thead>
                <tbody>
                  {inscriptions.map((row) => (
                    <tr key={row.id}>
                      <td className="font-semibold text-brand-navy">{row.full_name}</td>
                      <td><WhatsAppPhone phone={row.phone} /></td>
                      <td>{row.email || '—'}</td>
                      <td><span className={`badge ${INSCRIPTION_BADGES[row.statut]}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span></td>
                      <td>{row.amount_received != null ? formatPrice(row.amount_received) : '—'}</td>
                      <td>{formatDatetime(row.created_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/inscriptions/${row.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <EmptyState>Aucun inscrit pour cette formation archivée.</EmptyState>}
      </div>
    </>
  );
}
