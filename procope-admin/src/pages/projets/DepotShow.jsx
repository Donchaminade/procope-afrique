import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { PROJECT_BADGES, PROJECT_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials, phoneDigits } from '../../utils.js';

export default function DepotShow() {
  const { id } = useParams();
  const flash = useFlash();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  async function load() {
    const next = await apiGet(`/api/admin/projets/depots/${id}`);
    setData(next);
    if (next.application?.file_path) {
      const file = await apiDownload(`/api/admin/projets/depots/${id}/fichier/fichier`);
      setFileUrl(URL.createObjectURL(file.blob));
    }
  }
  useEffect(() => { load(); }, [id]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const application = data.application;
  async function setStatus(statut, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(`/api/admin/projets/depots/${id}/status`, { statut });
    flash.show('success', res.message);
    load();
  }
  return (
    <>
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(application.full_name)}</span>
          <div className="min-w-0">
            <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3"><span className="break-words">{application.full_name}</span><span className={`badge ${PROJECT_BADGES[application.statut]}`}>{PROJECT_STATUT_LABELS[application.statut]}</span></h1>
            <p className="page-lead">Dépôt reçu le {formatDatetime(application.created_at)} — {application.call_title || 'Candidature spontanée'}</p>
          </div>
        </div>
        <div className="page-actions">
          {application.statut !== 'retenue' ? <button className="btn-primary" type="button" onClick={() => setStatus('retenue', `Retenir ${application.full_name} pour la prochaine phase ?`)}>Retenir</button> : null}
          {application.statut !== 'refusee' ? <button className="btn-danger" type="button" onClick={() => setStatus('refusee', `Ne pas retenir le dépôt de ${application.full_name} ?`)}>Ne pas retenir</button> : null}
          {application.statut === 'retenue' ? (
            application.published_project_id
              ? <Link className="btn-secondary" to={`/projets/${application.published_project_id}/edit`}>{Number(application.published_is_published) ? 'Fiche publique' : 'Compléter la fiche'}</Link>
              : <button className="btn-secondary" type="button" onClick={async () => { const res = await apiPost(`/api/admin/projets/depots/${id}/prepare`, {}); flash.show('success', res.message); navigate(`/projets/${res.project_id}/edit`); }}>Compléter et publier</button>
          ) : null}
          <button className="btn-ghost text-red-600" type="button" onClick={async () => { if (!confirmAction('Supprimer définitivement ce dépôt ?')) return; await apiPost(`/api/admin/projets/depots/${id}/delete`, {}); navigate('/projets/depots'); }}>Supprimer</button>
          <Link className="btn-ghost" to="/projets/depots">Retour</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="identification" /></span>Informations du porteur</h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase text-slate-400">E-mail</dt><dd className="mt-1"><a className="text-brand-blue" href={`mailto:${application.email}`}>{application.email}</a></dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Téléphone</dt><dd className="mt-1">{application.phone ? <a className="text-brand-blue" href={`tel:${phoneDigits(application.phone)}`}>{application.phone}</a> : 'Non renseigné'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Origine</dt><dd className="mt-1">{application.call_title || 'Candidature spontanée'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Nom du projet porté</dt><dd className="mt-1">{application.project_name || '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Secteur</dt><dd className="mt-1">{application.sector || '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Déposé le</dt><dd className="mt-1">{formatDatetime(application.created_at)}</dd></div>
            </dl>
          </div>
          <div className="card"><h2 className="card-title">Pitch</h2>{application.pitch ? <div className="whitespace-pre-line rounded-xl bg-slate-50 p-5 text-sm">{application.pitch}</div> : <p className="text-sm text-slate-400">Aucun pitch fourni.</p>}</div>
          <div className="card"><h2 className="card-title">Message</h2>{application.message ? <div className="whitespace-pre-line rounded-xl bg-slate-50 p-5 text-sm">{application.message}</div> : <p className="text-sm text-slate-400">Aucun message fourni.</p>}</div>
          <div className="card">
            <h2 className="card-title">Statut du dépôt</h2>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setStatus(new FormData(e.target).get('statut')); }}>
              <select className="input flex-1" name="statut" defaultValue={application.statut}>{Object.entries(PROJECT_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
              <button className="btn-secondary" type="submit">Mettre à jour</button>
            </form>
          </div>
        </div>
        <div className="card flex flex-col">
          <div className="mb-4 flex items-center justify-between"><h2 className="card-title mb-0">Pitch deck (PDF)</h2>{application.file_path ? <Link className="btn-ghost btn-sm" to={`/projets/depots/${id}/fichier`}>Plein écran</Link> : null}</div>
          {application.file_path && fileUrl ? <iframe src={fileUrl} title="Pitch deck" className="min-h-[50vh] w-full flex-1 rounded-xl bg-slate-100 ring-1 ring-inset ring-slate-200 md:min-h-[70vh]" /> : <div className="flex min-h-[40vh] items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500 md:min-h-[70vh]">Aucun PDF joint à ce dépôt</div>}
        </div>
      </div>
    </>
  );
}
