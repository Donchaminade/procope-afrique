import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { JOB_BADGES, JOB_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials, phoneDigits } from '../../utils.js';

export default function CandidatureShow() {
  const { id } = useParams();
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [cvUrl, setCvUrl] = useState('');

  async function load() {
    const next = await apiGet(`/api/admin/emplois/candidatures/${id}`);
    setData(next);
    if (next.application?.cv_path) {
      const file = await apiDownload(`/api/admin/emplois/candidatures/${id}/cv/fichier`);
      setCvUrl(URL.createObjectURL(file.blob));
    }
  }
  useEffect(() => { load(); }, [id]);
  useEffect(() => () => { if (cvUrl) URL.revokeObjectURL(cvUrl); }, [cvUrl]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const application = data.application;

  async function setStatus(statut, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(`/api/admin/emplois/candidatures/${id}/status`, { statut });
    flash.show('success', res.message);
    load();
  }

  return (
    <>
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(application.full_name)}</span>
          <div className="min-w-0">
            <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3"><span className="break-words">{application.full_name}</span><span className={`badge ${JOB_BADGES[application.statut]}`}>{JOB_STATUT_LABELS[application.statut]}</span></h1>
            <p className="page-lead">Candidature reçue le {formatDatetime(application.created_at)} — Offre : {application.offer_title}</p>
          </div>
        </div>
        <div className="page-actions">
          {application.statut !== 'retenue' ? <button className="btn-primary" type="button" onClick={() => setStatus('retenue', `Retenir ${application.full_name} pour la prochaine phase du recrutement ?`)}><Icon name="check-circle" className="h-4 w-4" /> Retenir pour la prochaine phase</button> : null}
          {application.statut !== 'refusee' ? <button className="btn-danger" type="button" onClick={() => setStatus('refusee', `Ne pas retenir la candidature de ${application.full_name} ?`)}><Icon name="x-circle" className="h-4 w-4" /> Ne pas retenir</button> : null}
          <Link className="btn-ghost" to={`/emplois/${application.offer_id}/candidatures`}><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="identification" /></span>Informations du candidat</h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">E-mail</dt><dd className="mt-1"><a className="font-medium text-brand-blue" href={`mailto:${application.email}`}>{application.email}</a></dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Téléphone</dt><dd className="mt-1">{application.phone ? <a className="font-medium text-brand-blue" href={`tel:${phoneDigits(application.phone)}`}>{application.phone}</a> : 'Non renseigné'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Offre liée</dt><dd className="mt-1">{application.offer_title}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Déposée le</dt><dd className="mt-1">{formatDatetime(application.created_at)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Adresse IP</dt><dd className="mt-1">{application.ip || '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Navigateur</dt><dd className="mt-1 break-all text-xs text-slate-500">{application.user_agent || '—'}</dd></div>
            </dl>
          </div>
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="document-text" /></span>Message / motivation</h2>
            {String(application.message || '').trim() ? <div className="whitespace-pre-line rounded-xl bg-slate-50 p-5 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200">{application.message}</div> : <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-400 ring-1 ring-inset ring-slate-200">Aucun message fourni par le candidat.</p>}
          </div>
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="arrow-path" /></span>Statut de la candidature</h2>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setStatus(new FormData(e.target).get('statut')); }}>
              <select className="input flex-1" name="statut" defaultValue={application.statut}>{Object.entries(JOB_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
              <button className="btn-secondary" type="submit"><Icon name="check" className="h-4 w-4" /> Mettre à jour</button>
            </form>
          </div>
        </div>
        <div className="card flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title mb-0"><span className="card-title-icon"><Icon name="paper-clip" /></span>CV du candidat</h2>
            {application.cv_path ? <Link className="btn-ghost btn-sm" to={`/emplois/candidatures/${id}/cv`}><Icon name="eye" className="h-4 w-4" /> Plein écran</Link> : null}
          </div>
          {application.cv_path && cvUrl ? (
            <>
              <p className="mb-3 truncate text-xs text-slate-400">{application.cv_name || 'CV.pdf'}</p>
              <iframe src={cvUrl} title={`CV de ${application.full_name}`} className="min-h-[50vh] w-full flex-1 rounded-xl bg-slate-100 ring-1 ring-inset ring-slate-200 md:min-h-[70vh]" />
            </>
          ) : (
            <div className="flex min-h-[40vh] flex-1 flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 text-center ring-1 ring-inset ring-slate-200 md:min-h-[70vh]">
              <Icon name="document-text" className="h-12 w-12 text-slate-300" />
              <p className="text-sm font-medium text-slate-500">Aucun CV joint à cette candidature</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
