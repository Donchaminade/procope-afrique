import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiUpload } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { TESTIMONIAL_STATUT_LABELS } from '../../constants.js';

export default function TemoignageForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [item, setItem] = useState(isEdit ? null : { statut: 'publie' });
  useEffect(() => { if (isEdit) apiGet(`/api/admin/temoignages/${id}`).then((data) => setItem(data.testimonial)); }, [id, isEdit]);
  if (!item) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? 'Modifier le témoignage' : 'Nouveau témoignage'}</h1>
          <p className="mt-1 text-sm text-slate-500">{isEdit ? item.author_name : "Créé par l'équipe : publié sur le site par défaut. Photo facultative."}</p>
        </div>
        <Link className="btn-ghost" to={isEdit ? `/temoignages/${id}` : '/temoignages'}><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>
      <form className="max-w-3xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const res = await apiUpload(isEdit ? `/api/admin/temoignages/${id}` : '/api/admin/temoignages', new FormData(e.target));
        flash.show('success', res.message || 'Témoignage enregistré.');
        navigate('/temoignages');
      }}>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="chat-bubble" /></span>Contenu</h2>
          <div className="space-y-5">
            <div><label className="label">Nom *</label><input className="input" name="author_name" required defaultValue={item.author_name || ''} /></div>
            <div><label className="label">Rôle / activité</label><input className="input" name="role_title" defaultValue={item.role_title || ''} /></div>
            <div><label className="label">E-mail <span className="hint">(facultatif)</span></label><input className="input" type="email" name="author_email" defaultValue={item.author_email || ''} /></div>
            <div><label className="label">Témoignage *</label><textarea className="input min-h-[160px]" name="quote" required maxLength={2000} defaultValue={item.quote || ''} /></div>
            <div><label className="label">Statut</label><select className="input" name="statut" defaultValue={item.statut || 'publie'}>{Object.entries(TESTIMONIAL_STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          </div>
        </div>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="photo" /></span>Photo <span className="hint font-normal">(facultative, JPEG / PNG / WebP, 2 Mo max)</span></h2>
          {item.photo_path ? <label className="mb-4 inline-flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="remove_photo" value="1" /> Retirer la photo actuelle</label> : null}
          <input className="input" type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
        </div>
        <div className="flex flex-wrap gap-3"><button className="btn-primary" type="submit"><Icon name="check" className="h-4 w-4" /> Enregistrer</button><Link className="btn-ghost" to="/temoignages">Annuler</Link></div>
      </form>
    </>
  );
}
