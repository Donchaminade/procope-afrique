import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { toLocalInput } from '../../utils.js';

export default function AppelForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [call, setCall] = useState(isEdit ? null : {});
  useEffect(() => { if (isEdit) apiGet(`/api/admin/appels/${id}`).then((data) => setCall(data.call)); }, [id, isEdit]);
  if (!call) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? "Modifier l'appel" : 'Nouvel appel'}</h1>
          {isEdit ? <p className="mt-1 text-sm text-slate-500">{call.title}</p> : null}
        </div>
        <Link className="btn-ghost" to="/appels"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>
      <form className="max-w-4xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.target);
        const body = {
          title: form.get('title'),
          sector: form.get('sector'),
          description: form.get('description'),
          opens_at: form.get('opens_at'),
          closes_at: form.get('closes_at'),
          is_published: form.get('is_published') === '1',
        };
        const res = await apiPost(isEdit ? `/api/admin/appels/${id}` : '/api/admin/appels', body);
        flash.show('success', res.message || 'Appel enregistré.');
        navigate('/appels');
      }}>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="megaphone" /></span>Informations de l&apos;appel</h2>
          <div className="space-y-5">
            <div><label className="label">Titre *</label><input className="input" name="title" required defaultValue={call.title || ''} /></div>
            <div><label className="label">Secteur</label><input className="input" name="sector" defaultValue={call.sector || ''} /></div>
            <div><label className="label">Description</label><textarea className="input min-h-[220px]" name="description" defaultValue={call.description || ''} /></div>
          </div>
        </div>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="calendar" /></span>Dates et publication</h2>
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label className="label">Ouverture *</label><input className="input" type="datetime-local" name="opens_at" required defaultValue={toLocalInput(call.opens_at)} /></div>
              <div><label className="label">Clôture *</label><input className="input" type="datetime-local" name="closes_at" required defaultValue={toLocalInput(call.closes_at)} /></div>
            </div>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200"><input type="checkbox" className="checkbox" name="is_published" value="1" defaultChecked={Number(call.is_published) === 1} /><span className="text-sm font-medium text-slate-700">Appel publié (visible sur le site s&apos;il est dans ses dates)</span></label>
          </div>
        </div>
        <div className="flex flex-wrap gap-3"><button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : "Créer l'appel"}</button><Link className="btn-ghost" to="/appels">Annuler</Link></div>
      </form>
    </>
  );
}
