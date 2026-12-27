import { Link, useSearchParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { STAGE_LABELS } from '../../constants.js';
import { confirmAction, formatDatetime } from '../../utils.js';

export default function ArchivesIndex() {
  const flash = useFlash();
  const [params] = useSearchParams();
  const page = params.get('page') || 1;
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/archives', { page }), [page]);
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-brand-navy">Archives</h1>
        <p className="mt-1 text-sm text-slate-500">Formations, offres d&apos;emploi, appels et projets incubés archivés.</p>
      </div>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-brand-navy"><Icon name="academic-cap" className="h-5 w-5 text-slate-400" /> Formations</h2>
      <div className="card">
        {(data.rows || []).length ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Titre</th><th>Créneaux</th><th>Lieu</th><th>Inscrits</th><th>Archivée le</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {data.rows.map((formation) => (
                    <tr key={formation.id}>
                      <td className="font-semibold text-brand-navy"><Link to={`/archives/${formation.id}`}>{formation.titre}</Link></td>
                      <td>{(formation.slots || []).map((slot) => <div key={slot.id || slot.label} className="text-sm text-slate-600">{slot.label}</div>)}</td>
                      <td>{formation.lieu || '—'}</td>
                      <td className="font-semibold text-brand-navy">{formation.nb_inscriptions || 0}</td>
                      <td className="whitespace-nowrap text-slate-500">{formatDatetime(formation.archived_at)}</td>
                      <td className="text-right"><Link className="btn-icon" to={`/archives/${formation.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} basePath="/archives" />
          </>
        ) : <EmptyState icon="archive-box">Aucune formation archivée.</EmptyState>}
      </div>

      <h2 className="mb-3 mt-8 flex items-center gap-2 text-lg font-bold text-brand-navy"><Icon name="briefcase" className="h-5 w-5 text-slate-400" /> Offres d&apos;emploi</h2>
      <div className="card">
        {(data.archivedOffers || []).length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Titre</th><th>Contrat</th><th>Lieu</th><th>Clôturée le</th><th>Candidatures</th><th>Archivée le</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.archivedOffers.map((offer) => (
                  <tr key={offer.id}>
                    <td className="font-semibold text-brand-navy"><Link to={`/archives/emplois/${offer.id}`}>{offer.title}</Link></td>
                    <td><span className="badge bg-brand-blue/10 text-brand-blue ring-brand-blue/20">{offer.contract_type}</span></td>
                    <td>{offer.location || '—'}</td>
                    <td>{formatDatetime(offer.closes_at)}</td>
                    <td>{offer.nb_candidatures || 0}</td>
                    <td>{formatDatetime(offer.archived_at)}</td>
                    <td className="text-right"><Link className="btn-icon" to={`/archives/emplois/${offer.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="briefcase">Aucune offre d&apos;emploi archivée.</EmptyState>}
      </div>

      <h2 className="mb-3 mt-8 flex items-center gap-2 text-lg font-bold text-brand-navy"><Icon name="rocket" className="h-5 w-5 text-slate-400" /> Projets incubés</h2>
      <div className="card">
        {(data.archivedProjects || []).length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Titre</th><th>Secteur</th><th>Stade</th><th>Pays</th><th>Dépôts</th><th>Archivé le</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.archivedProjects.map((project) => (
                  <tr key={project.id}>
                    <td className="font-semibold text-brand-navy"><Link to={`/archives/projets/${project.id}`}>{project.title}</Link></td>
                    <td>{project.sector || '—'}</td>
                    <td>{STAGE_LABELS[project.stage] || project.stage}</td>
                    <td>{project.country || '—'}</td>
                    <td>{project.nb_depots || 0}</td>
                    <td>{formatDatetime(project.archived_at)}</td>
                    <td className="text-right"><Link className="btn-icon" to={`/archives/projets/${project.id}`}><Icon name="eye" className="h-4 w-4" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="rocket">Aucun projet incubé archivé.</EmptyState>}
      </div>

      <h2 className="mb-3 mt-8 flex items-center gap-2 text-lg font-bold text-brand-navy"><Icon name="megaphone" className="h-5 w-5 text-slate-400" /> Appels à incubation</h2>
      <div className="card">
        {(data.archivedCalls || []).length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Titre</th><th>Secteur</th><th>Dépôts</th><th>Archivé le</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.archivedCalls.map((call) => (
                  <tr key={call.id}>
                    <td className="font-semibold text-brand-navy">{call.title}</td>
                    <td>{call.sector || '—'}</td>
                    <td>{call.nb_depots || 0}</td>
                    <td>{formatDatetime(call.archived_at)}</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Link className="btn-icon" to={`/projets/depots?call_id=${call.id}`}><Icon name="clipboard-list" className="h-4 w-4" /></Link>
                        <button type="button" className="btn-icon" onClick={async () => { if (!confirmAction('Restaurer cet appel ? Il réapparaîtra non publié.')) return; const res = await apiPost(`/api/admin/archives/appels/${call.id}/restore`, {}); flash.show('success', res.message); reload(); }}><Icon name="arrow-path" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="megaphone">Aucun appel archivé.</EmptyState>}
      </div>
    </>
  );
}
