import { Link } from 'react-router-dom';
import { apiGet } from '../api/index.js';
import useAsync from '../hooks/useAsync.js';
import { useAuth } from '../context/AuthContext.jsx';
import Icon from '../components/Icon.jsx';
import { BarsChart, DonutChart } from '../components/Charts.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_COLORS, INSCRIPTION_STATUT_LABELS } from '../constants.js';
import { formatDatetime, formatPrice, initials } from '../utils.js';

export default function Dashboard() {
  const { can } = useAuth();
  const { data, loading } = useAsync(() => apiGet('/api/admin/dashboard'), []);
  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;

  const stats = data.stats || {};
  const total = Object.values(stats).reduce((sum, n) => sum + Number(n || 0), 0);
  const donutData = Object.entries(INSCRIPTION_STATUT_LABELS).map(([key, label]) => ({
    label, value: Number(stats[key] || 0), color: INSCRIPTION_COLORS[key],
  }));
  const barsData = (data.perDay || []).map((day) => ({
    label: String(day.date).slice(8, 10) + '/' + String(day.date).slice(5, 7),
    value: Number(day.n || 0),
  }));
  const genderTotal = Number(data.byGender?.M || 0) + Number(data.byGender?.F || 0);
  const genderData = [
    { label: 'Hommes', value: Number(data.byGender?.M || 0), color: '#06A3DA' },
    { label: 'Femmes', value: Number(data.byGender?.F || 0), color: '#f5a623' },
  ];
  const active = data.active;

  const StatCard = ({ icon, wrap, value, label, extra }) => (
    <div className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${wrap}`}>
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <div>
        <div className="text-3xl font-bold leading-tight text-brand-navy">{value}</div>
        <div className="text-sm text-slate-500">{label}{extra}</div>
      </div>
    </div>
  );

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Tableau de bord</h1>
          <p className="mt-1 text-sm text-slate-500">
            Vue d&apos;ensemble{active ? ` — formation « ${active.titre} »` : ' de toutes les inscriptions'}
          </p>
        </div>
        <Link className="btn-primary" to="/inscriptions">
          <Icon name="clipboard-list" className="h-5 w-5" /> Voir les inscriptions
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="clipboard-list" wrap="bg-brand-blue/10 text-brand-blue" value={total} label={`Inscriptions${active ? ' (formation active)' : ' (total)'}`} />
        <StatCard icon="paper-clip" wrap="bg-amber-500/10 text-amber-500" value={stats.preuve_recue || 0} label="Preuves à vérifier" />
        <StatCard icon="check-circle" wrap="bg-emerald-500/10 text-emerald-500" value={stats.valide || 0} label="Validées" />
        <StatCard icon="user" wrap="bg-indigo-500/10 text-indigo-500" value={stats.preinscrit || 0} label="Préinscrits (sans preuve)" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600"><Icon name="banknotes" className="h-6 w-6" /></span>
          <div>
            <div className="text-2xl font-bold leading-tight text-brand-navy">{formatPrice(data.caTotal)}</div>
            <div className="text-sm text-slate-500">CA total encaissé</div>
          </div>
        </div>
        <div className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600"><Icon name="credit-card" className="h-6 w-6" /></span>
          <div>
            <div className="text-2xl font-bold leading-tight text-brand-navy">{active ? formatPrice(data.caActive) : '—'}</div>
            <div className="text-sm text-slate-500">
              {active ? (
                <>
                  CA formation en cours
                  <span className="block text-xs text-slate-400">Reste à encaisser : {formatPrice(data.resteAEncaisser)}</span>
                </>
              ) : 'CA formation en cours (aucune active)'}
            </div>
          </div>
        </div>
        <StatCard icon="archive-box" wrap="bg-violet-500/10 text-violet-500" value={data.archivedCount || 0} label="Formations bouclées" />
        <StatCard icon="user-plus" wrap="bg-rose-500/10 text-rose-500" value={!active ? '—' : (data.placesRestantes === null ? 'Illimité' : data.placesRestantes)} label="Places restantes (formation en cours)" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="briefcase" wrap="bg-brand-blue/10 text-brand-blue" value={data.offresPubliees || 0} label="Offres publiées en cours" />
        <StatCard icon="document-text" wrap="bg-sky-500/10 text-sky-600" value={data.dossiersTotal || 0} label="Dossiers déposés (toutes offres)" />
        <div className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500"><Icon name="clock" className="h-6 w-6" /></span>
          <div>
            <div className="text-3xl font-bold leading-tight text-brand-navy">{data.soonestOffer ? data.soonestOffer.nb_candidatures : '—'}</div>
            <div className="text-sm text-slate-500">
              {data.soonestOffer ? (
                <>
                  Dossiers — offre en cours
                  <span className="block truncate text-xs text-slate-400" title={data.soonestOffer.title}>
                    {data.soonestOffer.title} (clôture {formatDatetime(data.soonestOffer.closes_at)})
                  </span>
                </>
              ) : 'Dossiers — offre en cours (aucune offre ouverte)'}
            </div>
          </div>
        </div>
        <StatCard icon="star" wrap="bg-emerald-500/10 text-emerald-500" value={data.candidatsRetenus || 0} label="Candidats retenus" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="rocket" wrap="bg-brand-orange/10 text-brand-orange" value={data.projetsPublies || 0} label="Projets publiés" />
        <StatCard icon="megaphone" wrap="bg-violet-500/10 text-violet-600" value={data.appelsOuverts || 0} label="Appels ouverts" />
        <StatCard icon="clipboard-list" wrap="bg-sky-500/10 text-sky-600" value={data.depotsTotal || 0} label="Dépôts de projets" />
        <StatCard icon="star" wrap="bg-emerald-500/10 text-emerald-500" value={data.depotsRetenus || 0} label="Dépôts retenus" />
      </div>

      <div className="card mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title mb-0"><span className="card-title-icon"><Icon name="banknotes" /></span>Trésorerie</h2>
          <Link to="/inscriptions?soldes=1" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue transition hover:text-brand-navy">Soldes en attente <Icon name="chevron-right" className="h-4 w-4" /></Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total attendu</div>
            <div className="mt-1 text-2xl font-bold text-brand-navy">{formatPrice(data.tresorerie?.attendu)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total encaissé</div>
            <div className="mt-1 text-2xl font-bold text-brand-navy">{formatPrice(data.tresorerie?.encaisse)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Reste à recouvrer</div>
            <div className="mt-1 text-2xl font-bold text-brand-navy">{formatPrice(data.tresorerie?.reste)}</div>
          </div>
        </div>
        {(data.tresorerie?.formations || []).length ? (
          <div className="table-wrap mt-5">
            <table className="table">
              <thead><tr><th>Formation</th><th>Soldés</th><th>Paiement partiel</th><th>Attendu</th><th>Encaissé</th><th>Reste</th><th></th></tr></thead>
              <tbody>
                {data.tresorerie.formations.map((row) => (
                  <tr key={row.formation_id}>
                    <td className="font-semibold text-brand-navy">{row.titre}</td>
                    <td>{row.soldes}</td>
                    <td>{row.partiels}</td>
                    <td>{formatPrice(row.attendu)}</td>
                    <td>{formatPrice(row.encaisse)}</td>
                    <td className={`font-semibold ${row.reste > 0 ? 'text-red-600' : 'text-slate-500'}`}>{formatPrice(row.reste)}</td>
                    <td className="text-right"><Link className="btn-ghost btn-sm" to={`/inscriptions?soldes=1&formation_id=${row.formation_id}`}>Soldes</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="chart-bar" /></span>Inscriptions — 14 derniers jours</h2>
          <BarsChart data={barsData} />
        </div>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="sparkles" /></span>Répartition par statut</h2>
          <DonutChart data={donutData} thickness={5}>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-brand-navy">{total}</span>
              <span className="text-[11px] uppercase tracking-wide text-slate-400">au total</span>
            </div>
          </DonutChart>
          <ul className="mt-5 space-y-2">
            {Object.entries(INSCRIPTION_STATUT_LABELS).map(([key, label]) => (
              <li key={key} className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: INSCRIPTION_COLORS[key] }} />
                <span className="flex-1 text-slate-600">{label}</span>
                <span className="font-semibold text-brand-navy">{stats[key] || 0}</span>
                <span className="w-11 text-right text-xs text-slate-400">{total > 0 ? Math.round((stats[key] || 0) / total * 100) : 0} %</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="academic-cap" /></span>Formation active</h2>
          {active ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-lg font-bold text-brand-navy">{active.titre}</span>
                <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200"><Icon name="lock-open" className="h-3.5 w-3.5" /> Inscriptions ouvertes</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-slate-600">
                {active.lieu ? <span className="inline-flex items-center gap-1.5"><Icon name="map-pin" className="h-4 w-4 text-slate-400" /> {active.lieu}</span> : null}
                <span className="inline-flex items-center gap-1.5"><Icon name="banknotes" className="h-4 w-4 text-slate-400" /> {formatPrice(active.prix)}</span>
                {(data.activeSlots || []).map((slot) => (
                  <span key={slot.id || slot.label} className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4 text-slate-400" /> {slot.label}</span>
                ))}
              </div>
              {can('admin') ? (
                <Link className="btn-ghost btn-sm mt-5" to={`/formations/${active.id}/edit`}><Icon name="pencil" className="h-4 w-4" /> Modifier la formation</Link>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500">Aucune formation avec inscriptions ouvertes actuellement.</p>
              <Link className="btn-ghost btn-sm mt-4" to="/formations"><Icon name="academic-cap" className="h-4 w-4" /> Gérer les formations</Link>
            </>
          )}
        </div>
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="users" /></span>Hommes / Femmes</h2>
          <div className="flex items-center gap-6">
            <DonutChart data={genderData} thickness={6} className="relative h-28 w-28 shrink-0">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-brand-navy">{genderTotal}</span>
              </div>
            </DonutChart>
            <ul className="flex-1 space-y-3">
              {genderData.map((g) => (
                <li key={g.label} className="flex items-center gap-2.5 text-sm">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.color }} />
                  <span className="flex-1 text-slate-600">{g.label}</span>
                  <span className="font-semibold text-brand-navy">{g.value}</span>
                  <span className="w-11 text-right text-xs text-slate-400">{genderTotal > 0 ? Math.round(g.value / genderTotal * 100) : 0} %</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="card mt-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="card-title mb-0"><span className="card-title-icon"><Icon name="clock" /></span>Dernières inscriptions</h2>
          <Link to="/inscriptions" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue transition hover:text-brand-navy">
            Tout voir <Icon name="chevron-right" className="h-4 w-4" />
          </Link>
        </div>
        {(data.latest || []).length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Candidat</th><th>Téléphone</th><th>Formation</th><th>Statut</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.latest.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="avatar bg-gradient-to-br from-brand-navy2 to-brand-blue">{initials(row.full_name)}</span>
                        <span className="font-semibold text-brand-navy">{row.full_name}</span>
                      </div>
                    </td>
                    <td>{row.phone}</td>
                    <td>{row.formation_titre}</td>
                    <td><span className={`badge ${INSCRIPTION_BADGES[row.statut] || 'bg-slate-100 text-slate-600 ring-slate-300'}`}>{INSCRIPTION_STATUT_LABELS[row.statut]}</span></td>
                    <td className="whitespace-nowrap text-slate-500">{formatDatetime(row.created_at)}</td>
                    <td className="text-right">
                      <Link className="btn-icon" to={`/inscriptions/${row.id}`} title="Voir le détail"><Icon name="eye" className="h-4 w-4" /></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>Aucune inscription pour le moment.</EmptyState>
        )}
      </div>
    </>
  );
}
