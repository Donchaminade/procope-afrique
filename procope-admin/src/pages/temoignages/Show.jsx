import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { TESTIMONIAL_BADGES, TESTIMONIAL_SOURCE_BADGES, TESTIMONIAL_SOURCE_LABELS, TESTIMONIAL_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials } from '../../utils.js';

export default function TemoignageShow() {
  const { id } = useParams();
  const flash = useFlash();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  async function load() { const data = await apiGet(`/api/admin/temoignages/${id}`); setItem(data.testimonial); }
  useEffect(() => { load(); }, [id]);
  if (!item) return <p className="text-sm text-slate-500">Chargement…</p>;
  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, {});
    flash.show('success', res.message);
    if (path.endsWith('/delete')) navigate('/temoignages');
    else load();
  }
  return (
    <>
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(item.author_name)}</span>
          <div className="min-w-0">
            <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3"><span className="break-words">{item.author_name}</span><span className={`badge ${TESTIMONIAL_BADGES[item.statut]}`}>{TESTIMONIAL_STATUT_LABELS[item.statut]}</span></h1>
            <p className="page-lead">{item.role_title || '—'} — reçu le {formatDatetime(item.created_at)}</p>
          </div>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/temoignages">Retour à la liste</Link>
          <Link className="btn-secondary" to={`/temoignages/${id}/edit`}>Modifier</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="chat-bubble" /></span>Témoignage</h2>
          <div className="whitespace-pre-line break-words rounded-xl bg-slate-50 p-5 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200">{item.quote}</div>
        </div>
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Détails</h2>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Source</dt><dd className="mt-1"><span className={`badge ${TESTIMONIAL_SOURCE_BADGES[item.source]}`}>{TESTIMONIAL_SOURCE_LABELS[item.source]}</span></dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">E-mail</dt><dd className="mt-1">{item.author_email || '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Publié le</dt><dd className="mt-1">{formatDatetime(item.published_at)}</dd></div>
            </dl>
          </div>
          <div className="card space-y-3">
            <h2 className="card-title">Actions</h2>
            {item.statut !== 'publie' ? <button className="btn-primary w-full" type="button" onClick={() => act(`/api/admin/temoignages/${id}/publish`)}>Valider et publier</button> : null}
            {item.statut !== 'refuse' ? <button className="btn-secondary w-full" type="button" onClick={() => act(`/api/admin/temoignages/${id}/refuse`)}>Refuser</button> : null}
            <button className="btn-danger w-full" type="button" onClick={() => act(`/api/admin/temoignages/${id}/delete`, `Supprimer définitivement le témoignage de ${item.author_name} ?`)}>Supprimer</button>
          </div>
        </div>
      </div>
    </>
  );
}
