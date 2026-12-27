import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import { confirmAction, formatDatetime } from '../../utils.js';

const RECIPIENT_LABELS = {
  equipe: 'Équipe', anciens: 'Anciens participants + candidats aux offres', communaute: 'Toute la communauté',
  candidat: 'Candidat', test: 'Adresse choisie', contact: 'Auteur du message', auteur: 'Auteur du témoignage',
};

function Toggle({ checked, onChange, label }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={onChange} aria-label={label} />
      <span className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-blue peer-focus-visible:ring-offset-2" />
      <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
    </label>
  );
}

export default function AutomationsIndex() {
  const flash = useFlash();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(() => (window.location.hash.replace('#', '') || 'automations'));
  const [data, setData] = useState(null);
  const [open, setOpen] = useState({});
  const [preview, setPreview] = useState(null);

  async function load() {
    setData(await apiGet('/api/admin/automations', {
      log_status: params.get('log_status') || '',
      log_type: params.get('log_type') || '',
      page: params.get('page') || 1,
    }));
  }
  useEffect(() => { load(); }, [params.toString()]);

  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;

  async function toggle(key, value) {
    const res = await apiPost('/api/admin/automations', { key, value });
    flash.show('success', res.message);
    load();
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-brand-navy">Automatisations</h1>
        <p className="mt-1 text-sm text-slate-500">E-mails automatiques, modèles de messages et journal des envois.</p>
      </div>
      <div className="mb-6 inline-flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1" role="tablist">
        {[['automations', 'bolt', 'Automatisations', Object.keys(data.autoMails || {}).length], ['templates', 'document-text', 'Modèles', Object.keys(data.templates || {}).length], ['journal', 'clock', 'Journal', data.logsTotal]].map(([key, icon, label, count]) => (
          <button key={key} type="button" className={`tab-btn ${tab === key ? 'tab-btn-active' : ''}`} onClick={() => { setTab(key); window.history.replaceState(null, '', `#${key}`); }}>
            <Icon name={icon} className="h-4 w-4" /> {label} <span className="tab-count">{count}</span>
          </button>
        ))}
      </div>

      {tab === 'automations' ? (
        <div className="max-w-3xl space-y-4">
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="bolt" /></span>État général</h2>
            <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
              <div>
                <div className="text-sm font-semibold text-slate-700">Envoi d&apos;e-mails activé</div>
                <p className="mt-0.5 text-xs text-slate-500">Interrupteur général : désactivé, plus aucun e-mail automatique ne part.</p>
              </div>
              <Toggle checked={data.mailEnabled} label="Envoi d'e-mails activé" onChange={(e) => toggle('mail_enabled', e.target.checked)} />
            </div>
            <div className={`mt-4 flex items-start gap-2.5 rounded-xl p-4 text-sm ring-1 ring-inset ${data.smtpConfigured ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-amber-200'}`}>
              <Icon name={data.smtpConfigured ? 'check-circle' : 'exclamation-triangle'} className="h-5 w-5 shrink-0" />
              <span>{data.smtpConfigured ? `SMTP configuré : ${data.smtpHost}` : 'SMTP non configuré — les e-mails sont journalisés mais ne partiront pas.'}</span>
            </div>
          </div>
          {Object.entries(data.autoMails || {}).map(([key, mail]) => (
            <div key={key} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="card-title-icon mt-0.5"><Icon name={mail.icon} /></span>
                  <div>
                    <div className="text-sm font-bold text-brand-navy">{mail.label}</div>
                    <p className="mt-1.5 text-xs text-slate-500">Déclencheur : {mail.trigger} · Modèle : <span className="font-mono">{mail.template}</span></p>
                    <p className="mt-0.5 text-xs text-slate-500">Destinataire : {RECIPIENT_LABELS[mail.recipient] || 'Participant'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Toggle checked={Boolean(data.toggles?.[key])} label={mail.label} onChange={(e) => toggle(`auto_${key}`, e.target.checked)} />
                  {['nouvelle_formation', 'offre_publiee', 'offre_rappel', 'projet_publie'].includes(key) ? (
                    <button type="button" className="btn-icon" onClick={() => setOpen((s) => ({ ...s, [key]: !s[key] }))}><Icon name="play" className="h-4 w-4" /></button>
                  ) : null}
                </div>
              </div>
              {open[key] && key === 'nouvelle_formation' ? (
                <form className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const id = new FormData(e.target).get('formation_id'); if (!id) return; if (!confirmAction("Envoyer l'annonce de cette formation ?")) return; const res = await apiPost(`/api/admin/formations/${id}/announce`, { return: 'automations' }); flash.show('success', res.message); }}>
                  <select className="input flex-1" name="formation_id" required><option value="">— Choisir une formation —</option>{(data.formations || []).map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}</select>
                  <button className="btn-secondary" type="submit">Envoyer l&apos;annonce</button>
                </form>
              ) : null}
              {open[key] && key === 'offre_publiee' ? (
                <form className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const id = new FormData(e.target).get('offer_id'); const res = await apiPost(`/api/admin/emplois/${id}/announce`, {}); flash.show('success', res.message); }}>
                  <select className="input flex-1" name="offer_id" required><option value="">— Choisir une offre —</option>{(data.offers || []).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select>
                  <button className="btn-secondary" type="submit">Envoyer l&apos;annonce</button>
                </form>
              ) : null}
              {open[key] && key === 'offre_rappel' ? (
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <button className="btn-secondary" type="button" onClick={async () => { const res = await apiPost('/api/admin/emplois/reminders/run', {}); flash.show('success', res.message); }}>Exécuter les rappels</button>
                </div>
              ) : null}
              {key === 'rappel_paiement_partiel' ? (
                <form className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200 sm:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.target); const res = await apiPost('/api/admin/automations', { rappel_paiement_j1: fd.get('rappel_paiement_j1'), rappel_paiement_j2: fd.get('rappel_paiement_j2'), rappel_paiement_avant: fd.get('rappel_paiement_avant'), rappel_paiement_max: fd.get('rappel_paiement_max') }); flash.show('success', res.message); load(); }}>
                  <div><label className="label" htmlFor="rp-j1">1re relance (J+)</label><input className="input" id="rp-j1" type="number" name="rappel_paiement_j1" min="1" max="90" defaultValue={data.paymentReminder?.j1 || 3} /></div>
                  <div><label className="label" htmlFor="rp-j2">2e relance (J+)</label><input className="input" id="rp-j2" type="number" name="rappel_paiement_j2" min="1" max="90" defaultValue={data.paymentReminder?.j2 || 7} /></div>
                  <div><label className="label" htmlFor="rp-avant">Avant formation (J-)</label><input className="input" id="rp-avant" type="number" name="rappel_paiement_avant" min="0" max="60" defaultValue={data.paymentReminder?.avant || 3} /></div>
                  <div><label className="label" htmlFor="rp-max">Plafond de relances</label><input className="input" id="rp-max" type="number" name="rappel_paiement_max" min="1" max="10" defaultValue={data.paymentReminder?.max || 3} /></div>
                  <div className="col-span-2 sm:col-span-4"><button className="btn-secondary" type="submit">Enregistrer les délais</button></div>
                </form>
              ) : null}
              {open[key] && key === 'projet_publie' ? (
                <form className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const id = new FormData(e.target).get('project_id'); const res = await apiPost(`/api/admin/projets/${id}/announce`, {}); flash.show('success', res.message); }}>
                  <select className="input flex-1" name="project_id" required><option value="">— Choisir un projet —</option>{(data.projects || []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
                  <button className="btn-secondary" type="submit">Envoyer l&apos;annonce</button>
                </form>
              ) : null}
            </div>
          ))}
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="paper-airplane" /></span>E-mail de test</h2>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const res = await apiPost('/api/admin/automations/test-mail', { test_email: new FormData(e.target).get('test_email') }); flash.show('success', res.message); }}>
              <div className="input-icon-wrap flex-1"><Icon name="envelope" /><input className="input" type="email" name="test_email" required placeholder="adresse@exemple.com" /></div>
              <button className="btn-secondary" type="submit">Envoyer</button>
            </form>
          </div>
        </div>
      ) : null}

      {tab === 'templates' ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {Object.entries(data.templates || {}).map(([name, tpl]) => {
              const override = data.overrides?.[name];
              const subject = override?.subject || data.defaults?.[name]?.subject;
              return (
                <div key={name} className="card flex flex-col p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-brand-navy">{tpl.label}</span>
                    {override ? <span className="badge bg-brand-orange/10 text-brand-orange ring-brand-orange/30">Personnalisé</span> : null}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">Sujet : <span className="font-mono">« {subject} »</span></p>
                  <p className="mt-1.5 flex-1 text-xs text-slate-500">{tpl.description}</p>
                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <button type="button" className="btn-icon" title="Prévisualiser" onClick={async () => { const file = await apiDownload(`/api/admin/automations/preview/${name}`); setPreview({ title: tpl.label, url: URL.createObjectURL(file.blob) }); }}><Icon name="eye" className="h-4 w-4" /></button>
                    <Link className="btn-icon" to={`/automations/templates/${name}/edit`}><Icon name="pencil" className="h-4 w-4" /></Link>
                    {override ? <button type="button" className="btn-icon-danger" onClick={async () => { if (!confirmAction(`Réinitialiser le modèle « ${tpl.label} » ?`)) return; await apiPost(`/api/admin/automations/templates/${name}/reset`, {}); load(); }}><Icon name="arrow-path" className="h-4 w-4" /></button> : null}
                  </div>
                </div>
              );
            })}
          </div>
          {preview ? (
            <div className="xl:sticky xl:top-2">
              <div className="card overflow-hidden p-0">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-brand-navy">{preview.title}</h3>
                  <button type="button" className="btn-icon" onClick={() => setPreview(null)}><Icon name="x-mark" className="h-4 w-4" /></button>
                </div>
                <iframe title="Prévisualisation" src={preview.url} className="h-[70vh] w-full bg-slate-100" />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'journal' ? (
        <div className="max-w-4xl">
          <div className="card">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h2 className="card-title mb-0 flex-1">Journal des envois</h2>
              <button type="button" className="btn-danger btn-sm" onClick={async () => { if (!confirmAction('Supprimer définitivement les e-mails en échec du journal ?')) return; await apiPost('/api/admin/automations/logs/purge-failed', {}); load(); }}>Supprimer les échecs</button>
            </div>
            <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.target); const next = {}; if (form.get('log_status')) next.log_status = form.get('log_status'); if (form.get('log_type')) next.log_type = form.get('log_type'); setParams(next); }}>
              <div><label className="label">Statut</label><select className="input" name="log_status" defaultValue={params.get('log_status') || ''}><option value="">Tous</option><option value="sent">Envoyé</option><option value="failed">Échec</option></select></div>
              <div><label className="label">Type</label><select className="input" name="log_type" defaultValue={params.get('log_type') || ''}><option value="">Tous</option>{(data.logTypes || []).map((type) => <option key={type} value={type}>{data.logTypeLabels?.[type] || type}</option>)}</select></div>
              <button className="btn-ghost" type="submit">Filtrer</button>
            </form>
            {(data.logs?.rows || []).length ? (
              <ul className="divide-y divide-slate-100">
                {data.logs.rows.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <div className="text-sm font-semibold text-slate-700">{log.to_email}</div>
                      <div className="text-xs text-slate-400">{formatDatetime(log.sent_at)}</div>
                    </div>
                    {log.status === 'sent' ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Envoyé</span> : <span className="badge bg-red-50 text-red-700 ring-red-200">Échec</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-400">Aucun e-mail journalisé pour ces critères.</p>}
            <Pagination page={data.logs?.page} pages={data.logs?.pages} basePath="/automations" query={{ log_status: params.get('log_status'), log_type: params.get('log_type') }} />
          </div>
        </div>
      ) : null}
    </>
  );
}
