import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost, apiUpload } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { CONTRACT_TYPES } from '../../constants.js';
import { confirmAction, toLocalInput } from '../../utils.js';

export default function EmploiForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [offer, setOffer] = useState(isEdit ? null : {});
  const [images, setImages] = useState([]);
  const [recipients, setRecipients] = useState(0);

  async function load() {
    if (!isEdit) return;
    const data = await apiGet(`/api/admin/emplois/${id}`);
    setOffer(data.offer);
    setImages(data.images || []);
    setRecipients(data.recipients || 0);
  }
  useEffect(() => { load(); }, [id]);
  if (!offer) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? "Modifier l'offre" : 'Nouvelle offre'}</h1>
          {isEdit ? <p className="mt-1 text-sm text-slate-500">{offer.title}</p> : null}
        </div>
        <Link className="btn-ghost" to="/emplois"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>
      <form className="max-w-4xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const res = await apiUpload(isEdit ? `/api/admin/emplois/${id}` : '/api/admin/emplois', new FormData(e.target));
        flash.show('success', res.message || 'Offre enregistrée.');
        navigate('/emplois');
      }}>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="briefcase" /></span>Informations de l&apos;offre</h2>
          <div className="space-y-5">
            <div><label className="label" htmlFor="o-title">Titre du poste *</label><input className="input" id="o-title" name="title" required maxLength={200} defaultValue={offer.title || ''} placeholder="Ex. : Chargé(e) de communication digitale" /></div>
            <div><label className="label" htmlFor="o-description">Description complète <span className="hint">(missions, profil recherché, comment postuler…)</span></label><textarea className="input min-h-[220px]" id="o-description" name="description" defaultValue={offer.description || ''} /></div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div><label className="label">Lieu</label><div className="input-icon-wrap"><Icon name="map-pin" /><input className="input" name="location" defaultValue={offer.location || ''} placeholder="Lomé, Togo" /></div></div>
              <div><label className="label">Type de contrat *</label><select className="input" name="contract_type" required defaultValue={offer.contract_type || 'CDD'}>{CONTRACT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select></div>
              <div><label className="label">Salaire / indemnité <span className="hint">(optionnel)</span></label><div className="input-icon-wrap"><Icon name="banknotes" /><input className="input" name="salary" defaultValue={offer.salary || ''} /></div></div>
            </div>
          </div>
        </div>
        {!isEdit ? (
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Affiches de l&apos;offre <span className="hint">(optionnel)</span></h2>
            <input className="input" type="file" name="images[]" multiple accept="image/jpeg,image/png,image/webp" />
          </div>
        ) : null}
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="calendar" /></span>Publication et clôture</h2>
          <div className="space-y-5">
            <div className="max-w-xs"><label className="label">Clôture des candidatures *</label><input className="input" type="datetime-local" name="closes_at" required defaultValue={toLocalInput(offer.closes_at)} /></div>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200"><input type="checkbox" className="checkbox" name="is_published" value="1" defaultChecked={Number(offer.is_published) === 1} /><span className="text-sm font-medium text-slate-700">Offre publiée (visible sur le site et ouverte aux candidatures)</span></label>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : "Créer l'offre"}</button>
          <Link className="btn-ghost" to="/emplois">Annuler</Link>
        </div>
      </form>
      {isEdit ? (
        <>
          <div className="mt-8 max-w-4xl"><div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Affiches de l&apos;offre</h2>
            <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((image) => (
                <div key={image.id} className={`overflow-hidden rounded-xl ring-1 ring-inset ${Number(image.is_main) ? 'ring-2 ring-brand-orange' : 'ring-slate-200'}`}>
                  <div className="relative aspect-[4/3] bg-slate-100">{Number(image.is_main) ? <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-orange px-2 py-0.5 text-[11px] font-bold text-white shadow"><Icon name="star" className="h-3 w-3" /> Principale</span> : null}</div>
                  <div className="flex items-center justify-between gap-2 bg-white px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600"><input type="radio" className="radio" checked={Number(image.is_main) === 1} disabled={Number(image.is_main) === 1} onChange={async () => { await apiPost(`/api/admin/emplois/${id}/images/${image.id}/main`, {}); load(); }} /> Principale</label>
                    <button type="button" className="text-xs font-medium text-red-500" onClick={async () => { if (!confirmAction('Supprimer définitivement cette affiche ?')) return; await apiPost(`/api/admin/emplois/${id}/images/${image.id}/delete`, {}); load(); }}>Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
            <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); await apiUpload(`/api/admin/emplois/${id}/images`, new FormData(e.target)); load(); }}>
              <input className="input min-w-64 flex-1" type="file" name="images[]" multiple required accept="image/jpeg,image/png,image/webp" />
              <button className="btn-secondary" type="submit"><Icon name="plus" className="h-4 w-4" /> Ajouter</button>
            </form>
          </div></div>
          {Number(offer.is_published) && new Date(String(offer.closes_at).replace(' ', 'T')) > new Date() ? (
            <div className="mt-8 max-w-4xl"><div className="card">
              <h2 className="card-title"><span className="card-title-icon"><Icon name="megaphone" /></span>Annoncer l&apos;offre par e-mail</h2>
              <p className="mb-4 text-sm text-slate-500">Envoie l&apos;annonce à {recipients} destinataire{recipients > 1 ? 's' : ''}.</p>
              <button className="btn-secondary" type="button" disabled={!recipients} onClick={async () => { if (!confirmAction(`Envoyer l'annonce de cette offre à ${recipients} destinataire${recipients > 1 ? 's' : ''} ?`)) return; const res = await apiPost(`/api/admin/emplois/${id}/announce`, {}); flash.show('success', res.message); }}><Icon name="megaphone" className="h-4 w-4" /> Annoncer par e-mail</button>
            </div></div>
          ) : null}
          <div className="mt-8 max-w-4xl"><div className="card border border-red-100 !ring-red-100">
            <h2 className="card-title !text-red-600"><span className="card-title-icon !bg-red-50 !text-red-500"><Icon name="exclamation-triangle" /></span>Zone dangereuse</h2>
            <button className="btn-danger" type="button" onClick={async () => { if (!confirmAction('Supprimer définitivement cette offre, ses candidatures et les CV associés ?')) return; await apiPost(`/api/admin/emplois/${id}/delete`, {}); navigate('/emplois'); }}><Icon name="trash" className="h-4 w-4" /> Supprimer l&apos;offre</button>
          </div></div>
        </>
      ) : null}
    </>
  );
}
