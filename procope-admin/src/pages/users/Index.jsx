import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { ROLE_LABELS, USER_ROLE_BADGES } from '../../constants.js';
import { confirmAction, formatDatetime, initials } from '../../utils.js';

export default function UsersIndex() {
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/users', { page }), [page]);
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Utilisateurs</h1>
          <p className="page-lead">Comptes de l&apos;équipe ayant accès au back-office.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-primary" to="/users/create"><Icon name="user-plus" className="h-5 w-5" /> Nouvel utilisateur</Link>
        </div>
      </div>
      <div className="card">
        <MobileList>
          {(data.rows || []).map((user) => (
            <DataCard key={user.id}>
              <div className="flex items-start gap-3">
                <span className="avatar bg-gradient-to-br from-brand-orange to-amber-600">{initials(user.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="data-card-title">{user.name}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className={`badge ${USER_ROLE_BADGES[user.role]}`}>{ROLE_LABELS[user.role]}</span>
                    {Number(user.is_active) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Actif</span> : <span className="badge bg-red-50 text-red-600 ring-red-200">Désactivé</span>}
                  </div>
                </div>
              </div>
              <div className="data-card-meta">
                <CardMeta label="E-mail">{user.email}</CardMeta>
                <CardMeta label="Dernière connexion">{formatDatetime(user.last_login_at)}</CardMeta>
              </div>
              <CardActions>
                <Link className="btn-ghost" to={`/users/${user.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                {Number(user.is_active) ? <button type="button" className="btn-danger" onClick={async () => { if (!confirmAction('Désactiver ce compte ?')) return; const res = await apiPost(`/api/admin/users/${user.id}/delete`, {}); flash.show('success', res.message); reload(); }}><Icon name="trash" className="h-4 w-4" /> Désactiver</button> : null}
              </CardActions>
            </DataCard>
          ))}
        </MobileList>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Utilisateur</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Dernière connexion</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {(data.rows || []).map((user) => (
                <tr key={user.id}>
                  <td><div className="flex items-center gap-3"><span className="avatar bg-gradient-to-br from-brand-orange to-amber-600">{initials(user.name)}</span><span className="font-semibold text-brand-navy">{user.name}</span></div></td>
                  <td>{user.email}</td>
                  <td><span className={`badge ${USER_ROLE_BADGES[user.role]}`}>{ROLE_LABELS[user.role]}</span></td>
                  <td>{Number(user.is_active) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Actif</span> : <span className="badge bg-red-50 text-red-600 ring-red-200">Désactivé</span>}</td>
                  <td className="whitespace-nowrap text-slate-500">{formatDatetime(user.last_login_at)}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Link className="btn-icon" to={`/users/${user.id}/edit`}><Icon name="pencil" className="h-4 w-4" /></Link>
                      {Number(user.is_active) ? <button type="button" className="btn-icon-danger" onClick={async () => { if (!confirmAction('Désactiver ce compte ?')) return; const res = await apiPost(`/api/admin/users/${user.id}/delete`, {}); flash.show('success', res.message); reload(); }}><Icon name="trash" className="h-4 w-4" /></button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={data.page} pages={data.pages} basePath="/users" />
        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
          <Icon name="shield-check" className="h-4 w-4 shrink-0 text-slate-400" />
          <p>Rôles : <strong className="text-slate-700">Opérateur</strong> consulte et valide les inscriptions · <strong className="text-slate-700">Admin</strong> gère aussi les formations, exports et réglages · <strong className="text-slate-700">Super admin</strong> gère en plus les utilisateurs.</p>
        </div>
      </div>
    </>
  );
}
