import { Link, useSearchParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import useAsync from '../../hooks/useAsync.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { CardActions, DataCard, MobileList } from '../../components/ResponsiveList.jsx';
import {
  buildWhatsAppUrl,
  confirmAction,
  formatPrice,
  formatRemindedAt,
  isRemindedToday,
  paymentReminderWhatsAppText,
  trackingPageUrl,
} from '../../utils.js';

const FILTERS = [
  ['all', 'Tous'],
  ['partial', 'Partiellement payé'],
  ['paid', 'Totalement payé'],
  ['unpaid', 'Non payé / en attente'],
];

const STATE_LABELS = {
  paid: 'Totalement payé',
  partial: 'Partiellement payé',
  unpaid: 'Non payé / en attente',
};

const STATE_BADGES = {
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  partial: 'bg-violet-50 text-violet-700 ring-violet-200',
  unpaid: 'bg-amber-50 text-amber-700 ring-amber-200',
};

function deviseOf(row) {
  return (row.formation_devise || 'XOF') === 'XOF' ? 'F CFA' : row.formation_devise;
}

export default function PaiementsIndex() {
  const flash = useFlash();
  const [params, setParams] = useSearchParams();
  const filters = {
    filter: params.get('filter') || 'all',
    formation_id: params.get('formation_id') || '',
    q: params.get('q') || '',
    page: params.get('page') || 1,
  };
  const { data, loading, reload } = useAsync(() => apiGet('/api/admin/payments', filters), [params.toString()]);

  function setFilter(next) {
    const merged = { ...filters, ...next, page: next.page || 1 };
    const clean = {};
    Object.entries(merged).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined && !(key === 'filter' && value === 'all') && !(key === 'page' && Number(value) === 1)) {
        clean[key] = value;
      }
    });
    setParams(clean);
  }

  async function remind(row, force = false) {
    const reminded = row.reminded_today || isRemindedToday(row.last_whatsapp_reminder_at);
    if (reminded && !force) {
      if (!confirmAction('Ce participant a déjà été relancé aujourd\'hui. Envoyer quand même une nouvelle relance WhatsApp ?')) {
        return;
      }
      return remind(row, true);
    }
    const devise = deviseOf(row);
    const paid = formatPrice(row.amount_paid ?? row.amount_received ?? 0, devise);
    const reste = formatPrice(row.reste ?? 0, devise);
    const text = paymentReminderWhatsAppText({
      fullName: row.full_name,
      formation: row.formation_titre,
      amountPaid: paid,
      reste,
      trackingUrl: trackingPageUrl(row.uuid),
    });
    const href = buildWhatsAppUrl(row.phone, text);
    if (!href) {
      flash.show('error', 'Numéro WhatsApp invalide pour ce participant.');
      return;
    }
    try {
      await apiPost(`/api/admin/inscriptions/${row.id}/whatsapp-reminded`, { force: force ? 1 : 0 });
      window.open(href, '_blank', 'noopener,noreferrer');
      flash.show('success', 'Relance WhatsApp enregistrée.');
      reload();
    } catch (err) {
      if (err.status === 409 && !force) {
        if (confirmAction(`${err.message} Envoyer quand même ?`)) {
          return remind(row, true);
        }
        return;
      }
      flash.show('error', err.message);
    }
  }

  if (loading || !data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const rows = data.rows || [];

  function ReminderBadge({ row }) {
    if (!(row.reminded_today || isRemindedToday(row.last_whatsapp_reminder_at))) return null;
    return (
      <span className="badge bg-sky-50 text-sky-700 ring-sky-200">
        Relancé aujourd'hui ({formatRemindedAt(row.last_whatsapp_reminder_at)})
      </span>
    );
  }

  function Actions({ row }) {
    const reminded = row.reminded_today || isRemindedToday(row.last_whatsapp_reminder_at);
    return (
      <>
        <Link className="btn-secondary btn-sm" to={`/inscriptions/${row.id}`}>
          <Icon name="eye" className="h-4 w-4" /> Détails
        </Link>
        {Number(row.amount_paid ?? row.amount_received ?? 0) > 0 ? (
          <button
            className="btn-secondary btn-sm"
            type="button"
            onClick={async () => {
              try {
                const file = await apiDownload(`/api/admin/inscriptions/${row.id}/receipt`);
                const url = URL.createObjectURL(file.blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = file.filename || `Recu-PROCOPE-${row.uuid}.pdf`;
                link.click();
                URL.revokeObjectURL(url);
              } catch (err) {
                flash.show('error', err.message);
              }
            }}
          >
            <Icon name="download" className="h-4 w-4" /> Reçu PDF
          </button>
        ) : null}
        <button
          className={reminded ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'}
          type="button"
          onClick={() => remind(row)}
        >
          <Icon name="phone" className="h-4 w-4" />
          {reminded ? 'Relancé aujourd\'hui' : 'Relancer sur WhatsApp'}
        </button>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="min-w-0">
          <h1 className="page-title">
            Suivi des paiements
            <span className="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 align-middle text-sm font-semibold text-brand-blue">{data.total}</span>
          </h1>
          <p className="page-lead">Suivez les soldes, ouvrez le dossier d'un participant et relancez-le sur WhatsApp.</p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab-btn justify-center rounded-xl bg-slate-200/70 ${filters.filter === key ? 'tab-btn-active' : ''}`}
            onClick={() => setFilter({ filter: key })}
          >
            {label}
          </button>
        ))}
      </div>

      <form
        className="card mb-6 !p-4 sm:!p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.target);
          setFilter({ formation_id: form.get('formation_id') || '', q: form.get('q') || '' });
        }}
      >
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="p-formation">Formation</label>
            <select className="input" id="p-formation" name="formation_id" defaultValue={filters.formation_id}>
              <option value="">Toutes</option>
              {(data.formations || []).map((formation) => (
                <option key={formation.id} value={formation.id}>{formation.titre}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="label" htmlFor="p-q">Recherche</label>
            <div className="input-icon-wrap"><Icon name="search" /><input className="input" id="p-q" name="q" defaultValue={filters.q} placeholder="Nom, téléphone, e-mail, référence" /></div>
          </div>
          <button className="btn-secondary" type="submit">Filtrer</button>
        </div>
      </form>

      {rows.length ? (
        <>
          <MobileList>
            {rows.map((row) => {
              const devise = deviseOf(row);
              return (
                <DataCard key={row.id}>
                  <div className="data-card-title">{row.full_name}</div>
                  <div className="text-xs text-slate-400">{row.formation_titre}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`badge ${STATE_BADGES[row.payment_state] || STATE_BADGES.unpaid}`}>{STATE_LABELS[row.payment_state] || STATE_LABELS.unpaid}</span>
                    <ReminderBadge row={row} />
                  </div>
                  <div className="data-card-meta">
                    <div className="data-card-row"><dt>Montant payé</dt><dd>{formatPrice(row.amount_paid ?? row.amount_received ?? 0, devise)}</dd></div>
                    <div className="data-card-row"><dt>Reste à payer</dt><dd>{formatPrice(row.reste ?? 0, devise)}</dd></div>
                  </div>
                  <CardActions>
                    <Actions row={row} />
                  </CardActions>
                </DataCard>
              );
            })}
          </MobileList>

          <div className="table-wrap card !p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Formation</th>
                  <th>Montant payé</th>
                  <th>Reste à payer</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const devise = deviseOf(row);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="font-semibold text-brand-navy">{row.full_name}</div>
                        <ReminderBadge row={row} />
                      </td>
                      <td>{row.formation_titre}</td>
                      <td>{formatPrice(row.amount_paid ?? row.amount_received ?? 0, devise)}</td>
                      <td className={Number(row.reste) > 0 ? 'font-semibold text-red-600' : ''}>{formatPrice(row.reste ?? 0, devise)}</td>
                      <td><span className={`badge ${STATE_BADGES[row.payment_state] || STATE_BADGES.unpaid}`}>{STATE_LABELS[row.payment_state] || STATE_LABELS.unpaid}</span></td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Actions row={row} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={Number(data.page)} pages={Number(data.pages)} basePath="/paiements" query={{ filter: filters.filter === 'all' ? '' : filters.filter, formation_id: filters.formation_id, q: filters.q }} />
        </>
      ) : (
        <EmptyState>Aucun participant ne correspond à ces filtres.</EmptyState>
      )}
    </>
  );
}
