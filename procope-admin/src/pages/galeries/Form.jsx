import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost, apiUpload } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { MONTH_LABELS } from '../../constants.js';
import { confirmAction } from '../../utils.js';

export default function GalerieForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [gallery, setGallery] = useState(isEdit ? null : { kind: 'photos' });
  const [images, setImages] = useState([]);
  const [formations, setFormations] = useState([]);
  const [kind, setKind] = useState('photos');

  async function load() {
    const options = await apiGet('/api/admin/formations/options');
    setFormations(options.formations || []);
    if (!isEdit) return;
    const data = await apiGet(`/api/admin/galeries/${id}`);
    setGallery(data.gallery);
    setImages(data.images || []);
    setKind(data.gallery.kind || 'photos');
    setFormations(data.formations || options.formations || []);
  }

  useEffect(() => { load(); }, [id]);

  if (!gallery) return <p className="text-sm text-slate-500">Chargement…</p>;
  const isAffiche = kind === 'affiche';

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    try {
      const res = await apiUpload(isEdit ? `/api/admin/galeries/${id}` : '/api/admin/galeries', form);
      flash.show('success', res.message || 'Album enregistré.');
      navigate(isEdit ? `/galeries/${id}/edit` : '/galeries');
      if (isEdit) load();
    } catch (err) {
      flash.show('error', err.message);
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? (isAffiche ? "Modifier l'affiche" : "Modifier l'album") : 'Nouvel album'}</h1>
          <p className="mt-1 text-sm text-slate-500">{isEdit ? gallery.title : "Photos de formation ou affiche d'événement passé, puis visibles sur Actualités."}</p>
        </div>
        <Link className="btn-ghost" to="/galeries"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>

      <form onSubmit={onSubmit} className="max-w-4xl space-y-6">
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Album</h2>
          <div className="space-y-5">
            <fieldset>
              <legend className="label mb-2">Type *</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
                  <input type="radio" className="mt-0.5" name="kind" value="photos" checked={kind === 'photos'} onChange={() => setKind('photos')} />
                  <span><span className="block text-sm font-semibold text-brand-navy">Photos de formation</span><span className="mt-0.5 block text-xs text-slate-500">Galerie d&apos;une vague : plusieurs photos, bandeau + grille.</span></span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
                  <input type="radio" className="mt-0.5" name="kind" value="affiche" checked={kind === 'affiche'} onChange={() => setKind('affiche')} />
                  <span><span className="block text-sm font-semibold text-brand-navy">Affiche événement</span><span className="mt-0.5 block text-xs text-slate-500">Événement passé : 1 visuel principal, éventuellement quelques extras.</span></span>
                </label>
              </div>
            </fieldset>
            <div>
              <label className="label" htmlFor="g-formation">Formation existante <span className="hint">(optionnel)</span></label>
              <select className="input" id="g-formation" name="formation_id" defaultValue={gallery.formation_id || ''} onChange={(e) => {
                const option = e.target.selectedOptions[0];
                if (!option?.value) return;
                const title = document.getElementById('g-title');
                const year = document.getElementById('g-year');
                const month = document.getElementById('g-month');
                if (title && option.dataset.title) title.value = option.dataset.title;
                if (year && option.dataset.year) year.value = option.dataset.year;
                if (month) month.value = option.dataset.month || '';
              }}>
                <option value="">Titre libre — sans lier une formation</option>
                {formations.map((formation) => {
                  const starts = formation.first_starts_at;
                  const date = starts ? new Date(String(starts).replace(' ', 'T')) : null;
                  return (
                    <option key={formation.id} value={formation.id} data-title={formation.titre} data-year={date ? date.getFullYear() : ''} data-month={date ? date.getMonth() + 1 : ''}>
                      {formation.titre}{formation.archived_at ? ' (archivée)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="g-title">Nom affiché *</label>
              <input className="input" id="g-title" name="title" required maxLength={200} defaultValue={gallery.title || ''} placeholder={isAffiche ? 'Ex. : Bootcamp pitch' : 'Ex. : Formation PROCOPE 2027 — 1ère vague'} />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="g-year">Année *</label>
                <input className="input" id="g-year" type="number" name="year" required min="1990" max="2100" defaultValue={gallery.year || ''} />
              </div>
              <div>
                <label className="label" htmlFor="g-month">Mois <span className="hint">(optionnel)</span></label>
                <select className="input" id="g-month" name="month" defaultValue={gallery.month || ''}>
                  <option value="">Non précisé</option>
                  {Object.entries(MONTH_LABELS).map(([num, label]) => <option key={num} value={num}>{label.charAt(0).toUpperCase() + label.slice(1)}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="g-description">Description <span className="hint">(optionnel)</span></label>
              <textarea className="input min-h-[90px]" id="g-description" name="description" defaultValue={gallery.description || ''} />
            </div>
          </div>
        </div>

        {!isEdit ? (
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>{isAffiche ? 'Affiche principale *' : <>Photos <span className="hint">(optionnel)</span></>}</h2>
            <input className="input" type="file" name="images[]" multiple accept="image/jpeg,image/png,image/webp" required={isAffiche} />
          </div>
        ) : null}

        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="eye" /></span>Publication</h2>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
            <input type="checkbox" className="checkbox" name="is_published" value="1" defaultChecked={Number(gallery.is_published) === 1} />
            <span className="text-sm font-medium text-slate-700">{isAffiche ? 'Affiche publiée (visible sur Actualités — événements passés)' : 'Album publié (visible sur Actualités — galerie photos)'}</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : 'Créer'}</button>
          <Link className="btn-ghost" to="/galeries">Annuler</Link>
        </div>
      </form>

      {isEdit ? (
        <>
          <div className="mt-8 max-w-4xl">
            <div className="card">
              <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>{isAffiche ? 'Affiche et visuels' : "Photos de l'album"}</h2>
              {images.length ? (
                <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {images.map((image, i) => (
                    <div key={image.id} className="overflow-hidden rounded-xl ring-1 ring-inset ring-slate-200">
                      <div className="relative aspect-[4/3] bg-slate-100">
                        {i === 0 ? <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-orange px-2 py-0.5 text-[11px] font-bold text-white shadow">{isAffiche ? 'Principale' : 'Couverture'}</span> : null}
                      </div>
                      <div className="flex items-center justify-between gap-1 bg-white px-2 py-2">
                        <div className="flex items-center gap-1">
                          <button type="button" className="btn-icon" disabled={i === 0} onClick={async () => { await apiPost(`/api/admin/galeries/${id}/images/${image.id}/up`, {}); load(); }}><Icon name="chevron-up" className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon" disabled={i === images.length - 1} onClick={async () => { await apiPost(`/api/admin/galeries/${id}/images/${image.id}/down`, {}); load(); }}><Icon name="chevron-down" className="h-4 w-4" /></button>
                        </div>
                        <button type="button" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50" onClick={async () => { if (!confirmAction('Supprimer définitivement cette photo ?')) return; await apiPost(`/api/admin/galeries/${id}/images/${image.id}/delete`, {}); load(); }}><Icon name="trash" className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="mb-6 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-400 ring-1 ring-inset ring-slate-200">Aucune photo pour le moment : l&apos;album s&apos;affiche sans couverture sur le site.</p>}
              <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); await apiUpload(`/api/admin/galeries/${id}/images`, new FormData(e.target)); load(); }}>
                <div className="min-w-64 flex-1">
                  <label className="label">Ajouter des photos</label>
                  <input className="input" type="file" name="images[]" multiple required accept="image/jpeg,image/png,image/webp" />
                </div>
                <button className="btn-secondary" type="submit"><Icon name="plus" className="h-4 w-4" /> Ajouter</button>
              </form>
            </div>
          </div>
          <div className="mt-8 max-w-4xl">
            <div className="card border border-red-100 !ring-red-100">
              <h2 className="card-title !text-red-600"><span className="card-title-icon !bg-red-50 !text-red-500"><Icon name="exclamation-triangle" /></span>Zone dangereuse</h2>
              <button className="btn-danger" type="button" onClick={async () => { if (!confirmAction('Supprimer définitivement cet album et toutes ses photos ?')) return; await apiPost(`/api/admin/galeries/${id}/delete`, {}); navigate('/galeries'); }}><Icon name="trash" className="h-4 w-4" /> Supprimer l&apos;album</button>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
