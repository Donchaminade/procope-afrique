import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api/index.js';
import { useFlash } from '../context/FlashContext.jsx';
import Icon from '../components/Icon.jsx';

export default function Settings() {
  const flash = useFlash();
  const [values, setValues] = useState(null);
  useEffect(() => { apiGet('/api/admin/settings').then((data) => setValues(data.values || data)); }, []);
  if (!values) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Réglages</h1>
          <p className="page-lead">Informations publiques du site et destinataires des alertes internes.</p>
        </div>
      </div>
      <form className="max-w-3xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.target);
        const body = {};
        form.forEach((value, key) => { body[key] = value; });
        const res = await apiPost('/api/admin/settings', body);
        flash.show('success', res.message || 'Réglages enregistrés.');
      }}>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="information-circle" /></span>Informations du site</h2>
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">E-mail public</label><div className="input-icon-wrap"><Icon name="envelope" /><input className="input" type="email" name="site_email" defaultValue={values.site_email || ''} /></div></div>
              <div><label className="label">Téléphone principal</label><div className="input-icon-wrap"><Icon name="phone" /><input className="input" name="site_phone" defaultValue={values.site_phone || ''} /></div></div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">Téléphone WhatsApp</label><div className="input-icon-wrap"><Icon name="phone" /><input className="input" name="site_whatsapp" defaultValue={values.site_whatsapp || ''} /></div></div>
              <div><label className="label">Adresse</label><div className="input-icon-wrap"><Icon name="map-pin" /><input className="input" name="site_address" defaultValue={values.site_address || ''} /></div></div>
            </div>
            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-600"><Icon name="paper-airplane" className="h-4 w-4 text-slate-400" /> Réseaux sociaux</h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {[['social_facebook', 'Facebook'], ['social_instagram', 'Instagram'], ['social_tiktok', 'TikTok'], ['social_linkedin', 'LinkedIn'], ['social_youtube', 'YouTube']].map(([name, label]) => (
                  <div key={name}><label className="label">{label}</label><input className="input" type="url" name={name} defaultValue={values[name] || ''} /></div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="envelope" /></span>E-mails</h2>
          <div className="space-y-5">
            <div>
              <label className="label">Destinataires des alertes internes <span className="hint">(virgules ou points-virgules)</span></label>
              <input className="input" name="mail_notify" defaultValue={values.mail_notify || ''} />
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
              <Icon name="information-circle" className="h-4 w-4 shrink-0 text-slate-400" />
              <span>La configuration SMTP se fait dans le fichier <span className="font-mono font-semibold">.env</span> du serveur. L&apos;activation des e-mails automatiques se gère sur la page <Link className="font-semibold text-brand-blue hover:underline" to="/automations">Automatisations</Link>.</span>
            </div>
          </div>
        </div>
        <button className="btn-primary w-full sm:w-auto" type="submit"><Icon name="check" className="h-5 w-5" /> Enregistrer les réglages</button>
      </form>
    </>
  );
}
