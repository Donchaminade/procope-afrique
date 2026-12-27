import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost, apiUpload } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { STAGE_LABELS } from '../../constants.js';
import { confirmAction } from '../../utils.js';

export default function ProjetForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [project, setProject] = useState(isEdit ? null : {});
  const [images, setImages] = useState([]);
  const [recipients, setRecipients] = useState(0);
  const [source, setSource] = useState(null);

  async function load() {
    if (!isEdit) return;
    const data = await apiGet(`/api/admin/projets/${id}`);
    setProject(data.project);
    setImages(data.images || []);
    setRecipients(data.recipients || 0);
    setSource(data.sourceApplication);
  }
  useEffect(() => { load(); }, [id]);
  if (!project) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? 'Modifier le projet' : 'Nouveau projet'}</h1>
          {isEdit ? <p className="mt-1 text-sm text-slate-500">{project.title}</p> : <p className="mt-1 text-sm text-slate-500">Projet vitrine créé à la main, sans dépôt candidat.</p>}
        </div>
        <Link className="btn-ghost" to="/projets"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>
      <form className="max-w-4xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const res = await apiUpload(isEdit ? `/api/admin/projets/${id}` : '/api/admin/projets', new FormData(e.target));
        flash.show('success', res.message || 'Projet enregistré.');
        navigate('/projets');
      }}>
        {source ? (
          <div className="rounded-xl bg-brand-blue/5 p-4 text-sm text-slate-700 ring-1 ring-inset ring-brand-blue/20">
            <p className="font-semibold text-brand-navy">Issu d&apos;un dépôt retenu</p>
            <p className="mt-1">Porteur : {source.full_name} ({source.email}) — {source.call_title || 'Candidature spontanée'}. <Link className="font-medium text-brand-blue hover:underline" to={`/projets/depots/${source.id}`}>Voir le dossier</Link></p>
          </div>
        ) : null}
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="rocket" /></span>Informations du projet</h2>
          <div className="space-y-5">
            <div><label className="label">Titre *</label><input className="input" name="title" required defaultValue={project.title || ''} /></div>
            <div><label className="label">Accroche</label><textarea className="input min-h-[90px]" name="pitch" maxLength={500} defaultValue={project.pitch || ''} /></div>
            <div><label className="label">Description complète</label><textarea className="input min-h-[220px]" name="description" defaultValue={project.description || ''} /></div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">Secteur</label><input className="input" name="sector" defaultValue={project.sector || ''} /></div>
              <div><label className="label">Stade *</label><select className="input" name="stage" required defaultValue={project.stage || 'idee'}>{Object.entries(STAGE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
              <div><label className="label">Pays</label><div className="input-icon-wrap"><Icon name="map-pin" /><input className="input" name="country" defaultValue={project.country || ''} /></div></div>
              <div><label className="label">Année</label><input className="input" type="number" name="year" defaultValue={project.year || ''} /></div>
              <div className="sm:col-span-2"><label className="label">Site web</label><input className="input" type="url" name="website" defaultValue={project.website || ''} /></div>
              <div className="sm:col-span-2"><label className="label">Réseaux sociaux</label><textarea className="input min-h-[90px]" name="socials" defaultValue={project.socials || ''} /></div>
            </div>
          </div>
        </div>
        {!isEdit ? <div className="card"><h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Affiches du projet</h2><input className="input" type="file" name="images[]" multiple accept="image/jpeg,image/png,image/webp" /></div> : null}
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="eye" /></span>Publication</h2>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200"><input type="checkbox" className="checkbox" name="is_published" value="1" defaultChecked={Number(project.is_published) === 1} /><span className="text-sm font-medium text-slate-700">Projet publié (visible sur le site)</span></label>
        </div>
        <div className="flex flex-wrap gap-3"><button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : 'Créer le projet'}</button><Link className="btn-ghost" to="/projets">Annuler</Link></div>
      </form>
      {isEdit ? (
        <>
          <div className="mt-8 max-w-4xl"><div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Affiches du projet</h2>
            <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((image) => (
                <div key={image.id} className={`overflow-hidden rounded-xl ${Number(image.is_main) ? 'ring-2 ring-brand-orange' : 'ring-1 ring-slate-200'}`}>
                  <div className="aspect-[4/3] bg-slate-100" />
                  <div className="flex items-center justify-between px-3 py-2">
                    <button type="button" className="text-xs" onClick={async () => { await apiPost(`/api/admin/projets/${id}/images/${image.id}/main`, {}); load(); }}>Principale</button>
                    <button type="button" className="text-xs text-red-500" onClick={async () => { if (!confirmAction('Supprimer définitivement cette affiche ?')) return; await apiPost(`/api/admin/projets/${id}/images/${image.id}/delete`, {}); load(); }}>Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
            <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); await apiUpload(`/api/admin/projets/${id}/images`, new FormData(e.target)); load(); }}>
              <input className="input min-w-64 flex-1" type="file" name="images[]" multiple required accept="image/jpeg,image/png,image/webp" />
              <button className="btn-secondary" type="submit">Ajouter</button>
            </form>
          </div></div>
          {Number(project.is_published) && !project.archived_at ? (
            <div className="mt-8 max-w-4xl"><div className="card">
              <h2 className="card-title"><span className="card-title-icon"><Icon name="megaphone" /></span>Annoncer le projet par e-mail</h2>
              <button className="btn-secondary" type="button" disabled={!recipients} onClick={async () => { if (!confirmAction(`Envoyer l'annonce de ce projet à ${recipients} destinataire${recipients > 1 ? 's' : ''} ?`)) return; const res = await apiPost(`/api/admin/projets/${id}/announce`, {}); flash.show('success', res.message); }}>Annoncer par e-mail</button>
            </div></div>
          ) : null}
          <div className="mt-8 max-w-4xl"><div className="card border border-red-100 !ring-red-100">
            <h2 className="card-title !text-red-600">Zone dangereuse</h2>
            <button className="btn-danger" type="button" onClick={async () => { if (!confirmAction('Supprimer définitivement ce projet et ses affiches ?')) return; await apiPost(`/api/admin/projets/${id}/delete`, {}); navigate('/projets'); }}>Supprimer le projet</button>
          </div></div>
        </>
      ) : null}
    </>
  );
}
