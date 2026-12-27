import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { ROLE_LABELS } from '../../constants.js';

export default function UserForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [user, setUser] = useState(isEdit ? null : { role: 'operator', is_active: 1 });
  const [show, setShow] = useState(false);
  useEffect(() => { if (isEdit) apiGet(`/api/admin/users/${id}`).then((data) => setUser(data.user)); }, [id, isEdit]);
  if (!user) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? "Modifier l'utilisateur" : 'Nouvel utilisateur'}</h1>
          {isEdit ? <p className="mt-1 text-sm text-slate-500">{user.name}</p> : null}
        </div>
        <Link className="btn-ghost" to="/users"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>
      <form className="max-w-xl" onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.target);
        const body = {
          name: form.get('name'),
          email: form.get('email'),
          role: form.get('role'),
          password: form.get('password'),
          is_active: isEdit ? form.get('is_active') === '1' : true,
        };
        const res = await apiPost(isEdit ? `/api/admin/users/${id}` : '/api/admin/users', body);
        flash.show('success', res.message || 'Utilisateur enregistré.');
        navigate('/users');
      }}>
        <div className="card space-y-5">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="user" /></span>Informations du compte</h2>
          <div><label className="label">Nom complet *</label><div className="input-icon-wrap"><Icon name="user" /><input className="input" name="name" required defaultValue={user.name || ''} /></div></div>
          <div><label className="label">Adresse e-mail *</label><div className="input-icon-wrap"><Icon name="envelope" /><input className="input" type="email" name="email" required defaultValue={user.email || ''} /></div></div>
          <div><label className="label">Rôle</label><select className="input" name="role" defaultValue={user.role || 'operator'}>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div>
            <label className="label">Mot de passe {isEdit ? <span className="hint">(laisser vide pour conserver)</span> : '* '}</label>
            <div className="input-icon-wrap">
              <Icon name="lock-closed" />
              <input className="input pr-11" id="u-password" type={show ? 'text' : 'password'} name="password" required={!isEdit} minLength={isEdit ? undefined : 10} autoComplete="new-password" />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400" onClick={() => setShow((v) => !v)}><Icon name={show ? 'eye-off' : 'eye'} /></button>
            </div>
          </div>
          {isEdit ? (
            <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200"><input type="checkbox" className="checkbox" name="is_active" value="1" defaultChecked={Number(user.is_active) === 1} /><span className="text-sm font-medium text-slate-700">Compte actif</span></label>
          ) : null}
          <button className="btn-primary w-full" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : "Créer l'utilisateur"}</button>
        </div>
      </form>
    </>
  );
}
