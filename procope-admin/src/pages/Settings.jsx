import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api/index.js';
import { useFlash } from '../context/FlashContext.jsx';
import Icon from '../components/Icon.jsx';

const EMPTY_ACCOUNT = { label: '', account_number: '', holder_name: '', is_active: 1, sort_order: 0 };

export default function Settings() {
  const flash = useFlash();
  const [values, setValues] = useState(null);
  const [payment, setPayment] = useState(null);

  useEffect(() => {
    apiGet('/api/admin/settings').then((data) => setValues(data.values || data));
    apiGet('/api/admin/payment-settings').then((data) => {
      setPayment({
        instructions: data.instructions || '',
        tracking_url: data.tracking_url || 'https://www.procopeafrique.org/suivi-paiement.html',
        accounts: (data.accounts || []).map((row, index) => ({
          id: row.id,
          label: row.label || '',
          account_number: row.account_number || '',
          holder_name: row.holder_name || '',
          is_active: Number(row.is_active) ? 1 : 0,
          sort_order: row.sort_order ?? index,
        })),
      });
    }).catch(() => {
      setPayment({
        instructions: '',
        tracking_url: 'https://www.procopeafrique.org/suivi-paiement.html',
        accounts: [],
      });
    });
  }, []);

  if (!values || !payment) return <p className="text-sm text-slate-500">Chargement…</p>;

  function updateAccount(index, key, value) {
    setPayment((prev) => {
      const accounts = [...prev.accounts];
      accounts[index] = { ...accounts[index], [key]: value };
      return { ...prev, accounts };
    });
  }

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Réglages</h1>
          <p className="page-lead">Informations publiques du site, paiements et destinataires des alertes internes.</p>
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

      <form
        className="mt-8 max-w-3xl space-y-6"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await apiPost('/api/admin/payment-settings', {
              instructions: payment.instructions,
              tracking_url: payment.tracking_url,
              accounts: payment.accounts,
            });
            flash.show('success', res.message || 'Informations de paiement enregistrées.');
            if (res.accounts) {
              setPayment((prev) => ({ ...prev, accounts: res.accounts, instructions: res.instructions, tracking_url: res.tracking_url }));
            }
          } catch (err) {
            flash.show('error', err.message);
          }
        }}
      >
        <div className="card space-y-5">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="credit-card" /></span>Informations de paiement</h2>
          <p className="text-sm text-slate-500">Ces coordonnées s&apos;affichent avant le formulaire d&apos;inscription et sur la page de suivi. Les participants y envoient leur dépôt.</p>
          <div>
            <label className="label">Instructions de dépôt</label>
            <textarea className="input min-h-[120px]" value={payment.instructions} onChange={(e) => setPayment((prev) => ({ ...prev, instructions: e.target.value }))} />
          </div>
          <div>
            <label className="label">URL publique de la page de suivi</label>
            <input className="input" type="url" value={payment.tracking_url} onChange={(e) => setPayment((prev) => ({ ...prev, tracking_url: e.target.value }))} />
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-600">Moyens de paiement</h3>
              <button className="btn-secondary btn-sm" type="button" onClick={() => setPayment((prev) => ({ ...prev, accounts: [...prev.accounts, { ...EMPTY_ACCOUNT, sort_order: prev.accounts.length }] }))}>
                <Icon name="plus" className="h-4 w-4" /> Ajouter
              </button>
            </div>
            {payment.accounts.length ? payment.accounts.map((account, index) => (
              <div key={account.id || `new-${index}`} className="space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div><label className="label">Libellé</label><input className="input" placeholder="Mixx by Yas / TMoney" value={account.label} onChange={(e) => updateAccount(index, 'label', e.target.value)} /></div>
                  <div><label className="label">Numéro / compte</label><input className="input" value={account.account_number} onChange={(e) => updateAccount(index, 'account_number', e.target.value)} /></div>
                </div>
                <div><label className="label">Nom du titulaire</label><input className="input" value={account.holder_name} onChange={(e) => updateAccount(index, 'holder_name', e.target.value)} /></div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
                    <input className="checkbox" type="checkbox" checked={Boolean(Number(account.is_active))} onChange={(e) => updateAccount(index, 'is_active', e.target.checked ? 1 : 0)} />
                    Actif
                  </label>
                  <button className="btn-danger btn-sm" type="button" onClick={() => setPayment((prev) => ({ ...prev, accounts: prev.accounts.filter((_, i) => i !== index) }))}>Retirer</button>
                </div>
              </div>
            )) : (
              <p className="text-sm text-slate-400">Aucun moyen de paiement pour le moment. Ajoutez TMoney, Flooz, un virement ou un autre compte.</p>
            )}
          </div>
        </div>
        <button className="btn-primary w-full sm:w-auto" type="submit"><Icon name="check" className="h-5 w-5" /> Enregistrer les informations de paiement</button>
      </form>
    </>
  );
}
