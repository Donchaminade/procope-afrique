import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, CardMeta, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import { STAGE_LABELS } from '../../constants.js';
import { confirmAction } from '../../utils.js';

export default function ProjetsIndex() {
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/projets', { page }), [page]);
  async function act(path, confirmMsg) {
    if (confirmMsg && !confirmAction(confirmMsg)) return;
    const res = await apiPost(path, {});
    flash.show('success', res.message);
    reload();
  }
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const projects = data.rows || [];
  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">Projets incubés</h1>
          <p className="page-lead">Portfolio public : projets créés à la main, ou fiches issues d&apos;un dépôt retenu.</p>
        </div>
        <div className="page-actions">
          <Link className="btn-secondary" to="/projets/depots"><Icon name="clipboard-list" className="h-5 w-5" /> Voir les dépôts</Link>
          <Link className="btn-primary" to="/projets/create"><Icon name="plus" className="h-5 w-5" /> Nouveau projet</Link>
        </div>
      </div>
      <div className="card">
        {projects.length ? (
          <>
            <MobileList>
              {projects.map((project) => (
                <DataCard key={project.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="data-card-title">{project.title}</h2>
                    {project.application_id ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Dépôt</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Manuel</span>}
                  </div>
                  <div className="data-card-meta">
                    <CardMeta label="Secteur">{project.sector || '—'}</CardMeta>
                    <CardMeta label="Stade">{STAGE_LABELS[project.stage] || project.stage}</CardMeta>
                    <CardMeta label="Pays">{project.country || '—'}</CardMeta>
                    <CardMeta label="Publié">{Number(project.is_published) ? 'Oui' : 'Non'}</CardMeta>
                  </div>
                  <CardActions>
                    {project.application_id ? <Link className="btn-ghost" to={`/projets/depots/${project.application_id}`}><Icon name="clipboard-list" className="h-4 w-4" /> Dépôt</Link> : null}
                    <Link className="btn-ghost" to={`/projets/${project.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier</Link>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/projets/${project.id}/publish`)}><Icon name={Number(project.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /> {Number(project.is_published) ? 'Dépublier' : 'Publier'}</button>
                    <button type="button" className="btn-ghost" onClick={() => act(`/api/admin/projets/${project.id}/archive`, 'Archiver ce projet ?')}><Icon name="archive-box" className="h-4 w-4" /> Archiver</button>
                    <button type="button" className="btn-danger" onClick={() => act(`/api/admin/projets/${project.id}/delete`, 'Supprimer définitivement ce projet et ses affiches ?')}><Icon name="trash" className="h-4 w-4" /> Supprimer</button>
                  </CardActions>
                </DataCard>
              ))}
            </MobileList>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Titre</th><th>Origine</th><th>Secteur</th><th>Stade</th><th>Pays</th><th>Publié</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.id}>
                      <td className="font-semibold text-brand-navy">{project.title}</td>
                      <td>{project.application_id ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Dépôt</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Manuel</span>}</td>
                      <td>{project.sector ? <span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{project.sector}</span> : '—'}</td>
                      <td>{STAGE_LABELS[project.stage] || project.stage}</td>
                      <td>{project.country || '—'}</td>
                      <td>{Number(project.is_published) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Oui</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Non</span>}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          {project.application_id ? <Link className="btn-icon" to={`/projets/depots/${project.application_id}`}><Icon name="clipboard-list" className="h-4 w-4" /></Link> : null}
                          <Link className="btn-icon" to={`/projets/${project.id}/edit`}><Icon name="pencil" className="h-4 w-4" /></Link>
                          <button type="button" className="btn-icon" onClick={() => act(`/api/admin/projets/${project.id}/publish`)}><Icon name={Number(project.is_published) ? 'eye-off' : 'eye'} className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon" onClick={() => act(`/api/admin/projets/${project.id}/archive`, 'Archiver ce projet ?')}><Icon name="archive-box" className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon-danger" onClick={() => act(`/api/admin/projets/${project.id}/delete`, 'Supprimer définitivement ce projet et ses affiches ?')}><Icon name="trash" className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/projets" />
          </>
        ) : <EmptyState icon="rocket">Aucun projet incubé. Créez le premier !</EmptyState>}
      </div>
    </>
  );
}
