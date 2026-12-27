import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';

const EMPTY = {
  title: '',
  subtitle: '',
  badge: '',
  price: '',
  currency: 'FCFA',
  billing_period: '',
  features: [''],
  cta_label: 'Demander un devis',
  cta_url: 'contact.html',
  is_featured: 0,
  sort_order: 0,
  is_active: 1,
};

export default function PricingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [item, setItem] = useState(isEdit ? null : EMPTY);

  useEffect(() => {
    if (!isEdit) return;
    apiGet(`/api/admin/pricing/${id}`).then((data) => {
      const plan = data.plan || {};
      setItem({
        ...EMPTY,
        ...plan,
        features: Array.isArray(plan.features) && plan.features.length ? plan.features : [''],
      });
    });
  }, [id, isEdit]);

  if (!item) return <p className="text-sm text-slate-500">Chargement…</p>;

  function setField(key, value) {
    setItem((prev) => ({ ...prev, [key]: value }));
  }

  function setFeature(index, value) {
    setItem((prev) => {
      const next = [...(prev.features || [])];
      next[index] = value;
      return { ...prev, features: next };
    });
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? 'Modifier l\'offre' : 'Nouvelle offre'}</h1>
          <p className="page-lead">Les avantages s'affichent ligne par ligne sur la carte publique.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/pricing"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
        </div>
      </div>

      <form
        className="max-w-3xl space-y-6"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const payload = {
              ...item,
              features: (item.features || []).map((line) => String(line).trim()).filter(Boolean),
              is_featured: item.is_featured ? 1 : 0,
              is_active: item.is_active ? 1 : 0,
              sort_order: Number(item.sort_order) || 0,
            };
            const res = await apiPost(isEdit ? `/api/admin/pricing/${id}` : '/api/admin/pricing', payload);
            flash.show('success', res.message || 'Offre enregistrée.');
            navigate('/pricing');
          } catch (err) {
            flash.show('error', err.message);
          }
        }}
      >
        <div className="card space-y-5">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="banknotes" /></span>Présentation</h2>
          <div><label className="label">Nom de l'offre *</label><input className="input" required value={item.title} onChange={(e) => setField('title', e.target.value)} /></div>
          <div><label className="label">Sous-titre</label><input className="input" value={item.subtitle || ''} onChange={(e) => setField('subtitle', e.target.value)} /></div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div><label className="label">Badge</label><input className="input" placeholder="Populaire, Recommandé…" value={item.badge || ''} onChange={(e) => setField('badge', e.target.value)} /></div>
            <div><label className="label">Ordre d'affichage</label><input className="input" type="number" value={item.sort_order} onChange={(e) => setField('sort_order', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div><label className="label">Prix *</label><input className="input" required value={item.price} onChange={(e) => setField('price', e.target.value)} /></div>
            <div><label className="label">Devise</label><input className="input" value={item.currency || 'FCFA'} onChange={(e) => setField('currency', e.target.value)} /></div>
            <div><label className="label">Période</label><input className="input" placeholder="/ projet, / mois…" value={item.billing_period || ''} onChange={(e) => setField('billing_period', e.target.value)} /></div>
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="check" /></span>Avantages inclus</h2>
          {(item.features || ['']).map((line, index) => (
            <div key={index} className="flex gap-2">
              <input className="input" value={line} placeholder={`Avantage ${index + 1}`} onChange={(e) => setFeature(index, e.target.value)} />
              <button className="btn-ghost btn-sm shrink-0" type="button" onClick={() => setItem((prev) => ({ ...prev, features: prev.features.filter((_, i) => i !== index) }))}>Retirer</button>
            </div>
          ))}
          <button className="btn-secondary" type="button" onClick={() => setItem((prev) => ({ ...prev, features: [...(prev.features || []), ''] }))}>
            <Icon name="plus" className="h-4 w-4" /> Ajouter un avantage
          </button>
        </div>

        <div className="card space-y-5">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="paper-airplane" /></span>Bouton et visibilité</h2>
          <div><label className="label">Libellé du bouton</label><input className="input" value={item.cta_label || ''} onChange={(e) => setField('cta_label', e.target.value)} /></div>
          <div><label className="label">Lien du bouton</label><input className="input" placeholder="contact.html ou https://wa.me/…" value={item.cta_url || ''} onChange={(e) => setField('cta_url', e.target.value)} /></div>
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-slate-700">
            <input className="checkbox" type="checkbox" checked={Boolean(Number(item.is_featured))} onChange={(e) => setField('is_featured', e.target.checked ? 1 : 0)} />
            Mettre en avant (carte recommandée)
          </label>
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-slate-700">
            <input className="checkbox" type="checkbox" checked={Boolean(Number(item.is_active))} onChange={(e) => setField('is_active', e.target.checked ? 1 : 0)} />
            Offre active sur le site
          </label>
        </div>

        <button className="btn-primary w-full sm:w-auto" type="submit"><Icon name="check" className="h-5 w-5" /> Enregistrer l'offre</button>
      </form>
    </>
  );
}
