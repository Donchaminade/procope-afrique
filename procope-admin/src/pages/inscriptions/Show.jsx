import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_STATUT_LABELS } from '../../constants.js';
import { downloadBlob, formatDatetime, formatPrice, initials } from '../../utils.js';

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-start sm:gap-4">
      <dt className="w-full shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400 sm:w-44 sm:pt-0.5">{label}</dt>
      <dd className="flex-1 text-sm text-slate-700">{children}</dd>
    </div>
  );
}

export default function InscriptionShow() {
  const { id } = useParams();
  const flash = useFlash();
  const [data, setData] = useState(null);
  const [proofUrl, setProofUrl] = useState('');

  async function load() {
    const next = await apiGet(`/api/admin/inscriptions/${id}`);
    setData(next);
    if (next.inscription?.payment_proof_path) {
      try {
        const file = await apiDownload(`/api/admin/inscriptions/${id}/proof`);
        setProofUrl(URL.createObjectURL(file.blob));
      } catch {
        setProofUrl('');
      }
    }
  }

  useEffect(() => { load(); }, [id]);
  useEffect(() => () => { if (proofUrl) URL.revokeObjectURL(proofUrl); }, [proofUrl]);

  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;
  const inscription = data.inscription;
  const modules = inscription.modules ? (typeof inscription.modules === 'string' ? JSON.parse(inscription.modules || '[]') : inscription.modules) : [];
  const prix = Number(inscription.formation_prix);
  const devise = (inscription.formation_devise || 'XOF') === 'XOF' ? 'F CFA' : inscription.formation_devise;
  const proofIsImage = inscription.payment_proof_mime && String(inscription.payment_proof_mime).startsWith('image/');

  async function post(path, body, okMsg) {
    try {
      const res = await apiPost(path, body);
      flash.show('success', res.message || okMsg);
      load();
    } catch (err) {
      flash.show('error', err.message);
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(inscription.full_name)}</span>
          <div>
            <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold text-brand-navy">
              {inscription.full_name}
              <span className={`badge ${INSCRIPTION_BADGES[inscription.statut]}`}>{INSCRIPTION_STATUT_LABELS[inscription.statut]}</span>
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">Inscrit le {formatDatetime(inscription.created_at)} — {inscription.formation_titre}</p>
          </div>
        </div>
        <Link className="btn-ghost" to="/inscriptions"><Icon name="arrow-left" className="h-4 w-4" /> Retour à la liste</Link>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="identification" /></span>Candidat</h2>
          <dl className="divide-y divide-slate-100">
            <InfoRow label="Référence"><span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs">{inscription.uuid}</span></InfoRow>
            <InfoRow label="Formation"><span className="font-semibold text-brand-navy">{inscription.formation_titre}</span></InfoRow>
            <InfoRow label="Sexe">{inscription.gender === 'M' ? 'Masculin' : inscription.gender === 'F' ? 'Féminin' : '—'}</InfoRow>
            <InfoRow label="Téléphone (WhatsApp)"><span className="inline-flex items-center gap-1.5"><Icon name="phone" className="h-4 w-4 text-slate-400" />{inscription.phone}</span></InfoRow>
            <InfoRow label="E-mail">{inscription.email ? <span className="inline-flex items-center gap-1.5"><Icon name="envelope" className="h-4 w-4 text-slate-400" />{inscription.email}</span> : '—'}</InfoRow>
            <InfoRow label="Ville / Quartier">{inscription.city || '—'}</InfoRow>
            <InfoRow label="Situation professionnelle">{inscription.professional_status || '—'}</InfoRow>
            <InfoRow label="Déjà entrepreneur">{inscription.is_entrepreneur === null || inscription.is_entrepreneur === undefined ? '—' : Number(inscription.is_entrepreneur) ? <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">Oui</span> : <span className="badge bg-slate-100 text-slate-600 ring-slate-300">Non</span>}</InfoRow>
            <InfoRow label="Entreprise">{inscription.company_name || '—'}</InfoRow>
            <InfoRow label="Secteur d'activité">{inscription.sector || '—'}</InfoRow>
            <InfoRow label="Motivation"><span className="whitespace-pre-line">{inscription.motivation || '—'}</span></InfoRow>
            <InfoRow label="Modules choisis">{modules.length ? modules.map((mod) => <span key={mod} className="badge mb-1 mr-1 bg-sky-50 text-sky-700 ring-sky-200">{mod}</span>) : '—'}</InfoRow>
            <InfoRow label="Source">{`${inscription.acquisition_source || '—'}${inscription.acquisition_other ? ` — ${inscription.acquisition_other}` : ''}`}</InfoRow>
            <InfoRow label="Autorisation images">{Number(inscription.consent_image) ? 'Oui' : 'Non'}</InfoRow>
            <InfoRow label="Adresse IP">{inscription.ip || '—'}</InfoRow>
          </dl>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="credit-card" /></span>Paiement</h2>
            <div className="space-y-4 text-sm">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Modalité choisie</div>
                <div className="mt-1 font-medium text-slate-700">{inscription.payment_method === 'mobile_money' ? 'Mobile Money (TMoney / Flooz)' : inscription.payment_method === 'ecobank' ? 'Ecobank' : '—'}</div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Type de paiement déclaré</div>
                <div className="mt-1 font-medium text-slate-700">
                  {(inscription.payment_type || 'total') === 'partiel' ? 'Paiement partiel' : 'Paiement de la totalité'}
                  {inscription.amount_declared !== null && inscription.amount_declared !== undefined ? ` — ${formatPrice(inscription.amount_declared, devise)} déclarés` : ''}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Preuve de dépôt / paiement</div>
                {inscription.payment_proof_path ? (
                  proofIsImage && proofUrl ? (
                    <a href={proofUrl} target="_blank" rel="noreferrer" title="Ouvrir la preuve dans un nouvel onglet" className="mt-2 block w-fit overflow-hidden rounded-xl ring-1 ring-slate-200 transition hover:ring-brand-blue">
                      <img src={proofUrl} alt="Miniature de la preuve de paiement" className="max-h-56 w-auto max-w-full object-contain" />
                    </a>
                  ) : (
                    <div className="mt-2 flex items-center gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500"><Icon name="document-text" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-700">Document PDF</div>
                        <div className="truncate text-xs text-slate-400">{inscription.payment_proof_name || ''}</div>
                      </div>
                      {proofUrl ? <a className="btn-secondary btn-sm shrink-0" href={proofUrl} target="_blank" rel="noreferrer"><Icon name="eye" className="h-4 w-4" /> Ouvrir le PDF</a> : null}
                    </div>
                  )
                ) : <div className="mt-1 text-slate-400">Aucune preuve envoyée</div>}
              </div>
              {inscription.validated_at ? (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600"><Icon name="clock" className="h-3.5 w-3.5" /> Dernier changement de statut</span><br />
                  {formatDatetime(inscription.validated_at)} par {inscription.validator_name || '—'}
                </div>
              ) : null}
            </div>
          </div>

          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="shield-check" /></span>Valider le paiement</h2>
            <dl className="mb-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Prix de la formation</dt><dd className="font-semibold text-brand-navy">{formatPrice(prix, devise)}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Type de paiement choisi</dt><dd className="font-medium text-slate-700">{(inscription.payment_type || 'total') === 'partiel' ? 'Partiel' : 'Totalité'}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Montant déclaré</dt><dd className="font-medium text-slate-700">{inscription.amount_declared !== null && inscription.amount_declared !== undefined ? formatPrice(inscription.amount_declared, devise) : '—'}</dd></div>
              {inscription.amount_received !== null && inscription.amount_received !== undefined ? (
                <>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-violet-50 px-2 py-1.5 ring-1 ring-inset ring-violet-200">
                    <dt className="font-medium text-violet-700">Montant déjà reçu</dt>
                    <dd className="font-semibold text-violet-700">{formatPrice(inscription.amount_received, devise)}</dd>
                  </div>
                  {Number(inscription.amount_received) < prix ? (
                    <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Reste à payer</dt><dd className="font-semibold text-red-600">{formatPrice(prix - Number(inscription.amount_received), devise)}</dd></div>
                  ) : null}
                </>
              ) : null}
            </dl>
            {inscription.statut === 'paiement_partiel' ? (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.target); post(`/api/admin/inscriptions/${id}/add-payment`, { amount: Number(fd.get('amount')), note: fd.get('note') }, 'Complément enregistré.'); }}>
                <div>
                  <label className="label" htmlFor="vp-amount">Montant de ce versement ({devise}) *</label>
                  <input className="input" id="vp-amount" type="number" name="amount" min="1" step="1" required placeholder={`Ex. ${Math.max(0, prix - Number(inscription.amount_received || 0))}`} />
                </div>
                <div>
                  <label className="label" htmlFor="vp-note">Note</label>
                  <input className="input" id="vp-note" type="text" name="note" maxLength="255" placeholder="Complément reçu" />
                </div>
                <button className="btn-primary w-full" type="submit"><Icon name="shield-check" className="h-4 w-4" /> Enregistrer le complément</button>
              </form>
            ) : (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); post(`/api/admin/inscriptions/${id}/validate-payment`, { amount_received: Number(new FormData(e.target).get('amount_received')) }, 'Paiement validé.'); }}>
                <div>
                  <label className="label" htmlFor="vp-amount">Montant reçu ({devise}) *</label>
                  <input className="input" id="vp-amount" type="number" name="amount_received" min="1" step="1" required defaultValue={inscription.amount_received ?? inscription.amount_declared ?? ''} />
                </div>
                <button className="btn-primary w-full" type="submit"><Icon name="shield-check" className="h-4 w-4" /> Vérifier et valider</button>
              </form>
            )}
            {inscription.statut === 'valide' ? (
              <button className="btn-secondary mt-3 w-full" type="button" onClick={async () => { const file = await apiDownload(`/api/admin/inscriptions/${id}/receipt`); downloadBlob(file.blob, file.filename || `recu-${id}.pdf`); }}>
                <Icon name="document-text" className="h-4 w-4" /> Télécharger le reçu PDF
              </button>
            ) : null}
            <p className="mt-3 flex items-start gap-2 text-xs text-slate-400">
              <Icon name="information-circle" className="h-4 w-4 shrink-0" />
              Montant reçu ≥ prix : statut « Validé » + mail de confirmation + reçu PDF. Montant inférieur : statut « Paiement partiel » + mail avec le lien de complément. Un versement complémentaire s&apos;additionne au montant déjà reçu.
            </p>
          </div>

          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="arrow-path" /></span>Changer le statut</h2>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); post(`/api/admin/inscriptions/${id}/status`, { statut: new FormData(e.target).get('statut') }, 'Statut mis à jour.'); }}>
              <select className="input" name="statut" defaultValue={inscription.statut}>
                {Object.entries(INSCRIPTION_STATUT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <button className="btn-primary w-full" type="submit"><Icon name="check" className="h-4 w-4" /> Mettre à jour</button>
            </form>
          </div>

          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="paper-airplane" /></span>Envois manuels</h2>
            {inscription.email ? (
              <div className="space-y-3">
                <button className="btn-secondary w-full" type="button" onClick={() => post(`/api/admin/inscriptions/${id}/send-mail`, { type: 'renvoi_confirmation' }, 'E-mail envoyé.')}><Icon name="arrow-path" className="h-4 w-4" /> Renvoyer la confirmation d&apos;inscription</button>
                {inscription.statut === 'paiement_partiel' ? (
                  <>
                    <button className="btn-secondary w-full" type="button" onClick={() => post(`/api/admin/inscriptions/${id}/send-mail`, { type: 'rappel_paiement' }, 'E-mail envoyé.')}><Icon name="banknotes" className="h-4 w-4" /> Envoyer le rappel de paiement (reste à payer)</button>
                    {data.whatsappUrl ? <a className="btn-secondary w-full" href={data.whatsappUrl} target="_blank" rel="noreferrer"><Icon name="phone" className="h-4 w-4" /> Relancer sur WhatsApp</a> : null}
                  </>
                ) : null}
              </div>
            ) : (
              <p className="flex items-start gap-2 text-sm text-slate-400"><Icon name="exclamation-triangle" className="h-4 w-4 shrink-0 text-amber-400" />Aucune adresse e-mail renseignée pour ce candidat : envoi impossible.</p>
            )}
          </div>

          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="banknotes" /></span>Historique des versements</h2>
            {(data.payments || []).length ? (
              <ul className="divide-y divide-slate-100">
                {data.payments.map((payment) => (
                  <li key={payment.id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-brand-navy">{formatPrice(payment.amount, devise)}</span>
                      <span className={`badge ${payment.statut === 'valide' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-amber-200'}`}>{payment.statut === 'valide' ? 'Validé' : 'En attente'}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{formatDatetime(payment.paid_at)}{payment.validator_name ? ` — ${payment.validator_name}` : ''}{payment.note ? ` — ${payment.note}` : ''}</div>
                    {payment.statut === 'en_attente' ? (
                      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); post(`/api/admin/inscriptions/${id}/payments/${payment.id}/validate`, { amount: Number(new FormData(e.target).get('amount')) }, 'Complément validé.'); }}>
                        <input className="input" type="number" name="amount" min="1" step="1" required defaultValue={payment.amount} />
                        <button className="btn-primary btn-sm shrink-0" type="submit">Valider</button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-400">Aucun versement historisé pour le moment.</p>}
          </div>

          {(data.mails || []).length ? (
            <div className="card">
              <h2 className="card-title"><span className="card-title-icon"><Icon name="envelope" /></span>E-mails envoyés</h2>
              <ul className="divide-y divide-slate-100">
                {data.mails.map((mail) => (
                  <li key={mail.id} className="flex items-center gap-3 py-2.5 text-sm">
                    {mail.status === 'sent' ? <Icon name="check-circle" className="h-5 w-5 shrink-0 text-emerald-500" /> : <Icon name="x-circle" className="h-5 w-5 shrink-0 text-red-500" />}
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-700">{mail.type}</div>
                      <div className="truncate text-xs text-slate-400">{mail.to_email}</div>
                    </div>
                    <span className="whitespace-nowrap text-xs text-slate-400">{formatDatetime(mail.sent_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
