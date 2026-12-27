import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { MESSAGE_BADGES, MESSAGE_STATUT_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime, initials, phoneDigits } from '../../utils.js';

export default function MessageShow() {
  const { id } = useParams();
  const flash = useFlash();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const [data, setData] = useState(null);
  const [preview, setPreview] = useState('');
  async function load() { setData(await apiGet(`/api/admin/messages/${id}`)); }
  useEffect(() => { load(); }, [id]);
  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const message = data.message;
  const hasEmail = Boolean(message.email);
  const replySubject = message.subject ? `Re: ${message.subject}` : 'Re: votre message à PROCOPE Afrique';

  async function setStatus(statut) {
    const res = await apiPost(`/api/admin/messages/${id}/status`, { statut });
    flash.show('success', res.message);
    load();
  }

  return (
    <>
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(message.name)}</span>
          <div className="min-w-0">
            <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3"><span className="break-words">{message.name}</span><span className={`badge ${MESSAGE_BADGES[message.statut]}`}>{MESSAGE_STATUT_LABELS[message.statut]}</span></h1>
            <p className="page-lead">Reçu le {formatDatetime(message.created_at)}{message.subject ? ` — ${message.subject}` : ''}</p>
          </div>
        </div>
        <div className="page-actions">
          {hasEmail ? <a className="btn-primary" href="#reply"><Icon name="paper-airplane" className="h-4 w-4" /> Répondre</a> : null}
          <Link className="btn-ghost" to="/messages">Retour à la liste</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="envelope" /></span>Message</h2>
          {message.subject ? <p className="mb-3 text-sm"><span className="text-xs font-semibold uppercase text-slate-400">Sujet :</span> <span className="ml-1 font-medium">{message.subject}</span></p> : null}
          <div className="whitespace-pre-line rounded-xl bg-slate-50 p-5 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200">{message.message}</div>
          {(data.replies || []).length ? (
            <>
              <h3 className="mt-6 text-xs font-semibold uppercase text-slate-400">Réponses envoyées ({data.replies.length})</h3>
              <ol className="mt-3 space-y-4">
                {data.replies.map((reply) => (
                  <li key={reply.id} className="rounded-xl bg-white p-4 ring-1 ring-inset ring-slate-200">
                    <div className="mb-2 flex flex-col gap-1 text-xs text-slate-400 sm:flex-row sm:justify-between"><span>{reply.user_name} — {formatDatetime(reply.sent_at)}</span><span className="break-words">{reply.subject}</span></div>
                    <div className="text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: reply.body }} />
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </div>
        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title">Coordonnées</h2>
            <div className="space-y-4 text-sm">
              <div><div className="text-xs font-semibold uppercase text-slate-400">E-mail</div>{message.email ? <a className="mt-1 inline-flex items-center gap-1.5 font-medium text-brand-blue" href={`mailto:${message.email}`}>{message.email}</a> : <div className="mt-1 text-slate-400">Non renseigné</div>}</div>
              <div><div className="text-xs font-semibold uppercase text-slate-400">Téléphone</div>{message.phone ? <a className="mt-1 font-medium text-brand-blue" href={`tel:${phoneDigits(message.phone)}`}>{message.phone}</a> : <div className="mt-1 text-slate-400">Non renseigné</div>}</div>
            </div>
          </div>
          <div className="card space-y-3">
            <h2 className="card-title">Statut du message</h2>
            {message.statut !== 'lu' ? <button className="btn-secondary w-full" type="button" onClick={() => setStatus('lu')}>Marquer comme lu</button> : null}
            {message.statut !== 'traite' ? <button className="btn-primary w-full" type="button" onClick={() => setStatus('traite')}>Marquer comme traité</button> : null}
            {message.statut === 'traite' ? <button className="btn-secondary w-full" type="button" onClick={() => setStatus('nouveau')}>Repasser en « Nouveau »</button> : null}
          </div>
          <div className="card">
            <h2 className="card-title">Supprimer</h2>
            <button className="btn-danger w-full" type="button" onClick={async () => { if (!confirmAction(`Supprimer définitivement ce message de ${message.name} ?`)) return; await apiPost(`/api/admin/messages/${id}/delete`, {}); navigate('/messages'); }}>Supprimer ce message</button>
          </div>
        </div>
      </div>
      <div id="reply" className="mt-6 scroll-mt-8">
        <div className="card max-w-3xl">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="paper-airplane" /></span>Répondre par e-mail</h2>
          {!hasEmail ? <p className="text-sm text-slate-500">Impossible de répondre : ce message n&apos;a pas d&apos;adresse e-mail valide.</p> : (
            <form className="space-y-4" onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.target);
              const res = await apiPost(`/api/admin/messages/${id}/reply`, { subject: form.get('subject'), body: editorRef.current?.innerHTML || '' });
              flash.show('success', res.message);
              load();
            }}>
              <div><label className="label">Destinataire</label><input className="input bg-slate-50" readOnly value={message.email} /></div>
              <div><label className="label">Sujet</label><input className="input" name="subject" defaultValue={replySubject} /></div>
              <div>
                <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-slate-50 p-1.5 ring-1 ring-inset ring-slate-200">
                  <button type="button" className="tpl-tool font-bold" onClick={() => document.execCommand('bold')}>G</button>
                  <button type="button" className="tpl-tool italic" onClick={() => document.execCommand('italic')}>I</button>
                  <button type="button" className="tpl-tool" onClick={() => { const url = window.prompt('Adresse du lien :', 'https://'); if (url) document.execCommand('createLink', false, url); }}>Lien</button>
                </div>
                <div ref={editorRef} className="min-h-[10rem] rounded-xl bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200" contentEditable role="textbox" />
              </div>
              <div className="form-actions">
                <button className="btn-primary" type="submit">Envoyer la réponse</button>
                <button className="btn-secondary" type="button" onClick={() => setPreview(editorRef.current?.innerHTML || '')}>Aperçu</button>
              </div>
            </form>
          )}
          {preview ? <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm" dangerouslySetInnerHTML={{ __html: preview }} /> : null}
        </div>
      </div>
    </>
  );
}
