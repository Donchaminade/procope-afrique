import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiDownload, apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { INSCRIPTION_BADGES, INSCRIPTION_STATUT_LABELS } from '../../constants.js';
import WhatsAppPhone from '../../components/WhatsAppPhone.jsx';
import {
  buildWhatsAppUrl,
  formatDatetime,
  formatPrice,
  initials,
  ordinalFr,
  paymentConfirmWhatsAppText,
  trackingPageUrl,
} from '../../utils.js';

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
  const [proofUrls, setProofUrls] = useState({});
  const [lastValidated, setLastValidated] = useState(null);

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
    const extras = {};
    for (const payment of next.payments || []) {
      if (payment.kind === 'complement' && payment.id) {
        try {
          const file = await apiDownload(`/api/admin/inscriptions/${id}/proofs/${payment.id}`);
          extras[payment.id] = URL.createObjectURL(file.blob);
        } catch {
          extras[payment.id] = '';
        }
      }
    }
    setProofUrls(extras);
  }

  useEffect(() => { load(); }, [id]);
  useEffect(() => () => {
    if (proofUrl) URL.revokeObjectURL(proofUrl);
    Object.values(proofUrls).forEach((url) => { if (url) URL.revokeObjectURL(url); });
  }, [proofUrl, proofUrls]);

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
      if (res.amount_received !== undefined || path.includes('validate-payment') || path.includes('/validate')) {
        setLastValidated({
          amount: body?.amount_validated ?? body?.amount_received ?? null,
          at: Date.now(),
        });
      }
      load();
      return res;
    } catch (err) {
      flash.show('error', err.message);
      return null;
    }
  }

  return (
    <>
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span className="avatar h-12 w-12 bg-gradient-to-br from-brand-navy2 to-brand-blue text-base">{initials(inscription.full_name)}</span>
          <div className="min-w-0">
            <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="break-words">{inscription.full_name}</span>
              <span className={`badge ${INSCRIPTION_BADGES[inscription.statut]}`}>{INSCRIPTION_STATUT_LABELS[inscription.statut]}</span>
            </h1>
            <p className="page-lead">Inscrit le {formatDatetime(inscription.created_at)} — {inscription.formation_titre}</p>
          </div>
        </div>
        <div className="page-actions">
          <Link className="btn-ghost" to="/inscriptions"><Icon name="arrow-left" className="h-4 w-4" /> Retour à la liste</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="identification" /></span>Candidat</h2>
          <dl className="divide-y divide-slate-100">
            <InfoRow label="Référence"><span className="break-all rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs">{inscription.uuid}</span></InfoRow>
            <InfoRow label="Formation"><span className="font-semibold text-brand-navy">{inscription.formation_titre}</span></InfoRow>
            <InfoRow label="Sexe">{inscription.gender === 'M' ? 'Masculin' : inscription.gender === 'F' ? 'Féminin' : '—'}</InfoRow>
            <InfoRow label="Téléphone (WhatsApp)"><WhatsAppPhone phone={inscription.phone} showIcon /></InfoRow>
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
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); post(`/api/admin/inscriptions/${id}/validate-payment`, { amount_received: Number(new FormData(e.target).get('amount_received')) }, 'Paiement validé.'); }}>
              <div>
                <label className="label" htmlFor="vp-amount">Montant reçu ({devise}) *</label>
                <input className="input" id="vp-amount" type="number" name="amount_received" min="1" step="1" required defaultValue={inscription.amount_received ?? inscription.amount_declared ?? ''} />
              </div>
              <button className="btn-primary w-full" type="submit"><Icon name="shield-check" className="h-4 w-4" /> Vérifier et valider</button>
            </form>
            <p className="mt-3 flex items-start gap-2 text-xs text-slate-400">
              <Icon name="information-circle" className="h-4 w-4 shrink-0" />
              Montant reçu ≥ prix : statut « Validé » + mail de confirmation. Montant inférieur : statut « Paiement partiel » + mail avec le reste à payer.
            </p>
            {Number(inscription.amount_received) > 0 ? (
              <>
                <button
                  className="btn-secondary mt-3 w-full"
                  type="button"
                  onClick={async () => {
                    try {
                      const file = await apiDownload(`/api/admin/inscriptions/${id}/receipt`);
                      const url = URL.createObjectURL(file.blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = file.filename || `Recu-PROCOPE-${inscription.uuid}.pdf`;
                      link.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      flash.show('error', err.message);
                    }
                  }}
                >
                  <Icon name="download" className="h-4 w-4" /> Reçu PDF
                </button>
                <WhatsAppConfirmButton
                  inscription={inscription}
                  prix={prix}
                  devise={devise}
                  payments={data.payments || []}
                  lastValidated={lastValidated}
                  trackingUrl={data.tracking_url || trackingPageUrl(inscription.uuid)}
                />
              </>
            ) : null}
          </div>

          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="banknotes" /></span>Historique des paiements</h2>
            {(data.payments || []).length ? (
              <ul className="space-y-4">
                {(data.payments || []).map((payment) => {
                  const url = payment.kind === 'initial' ? proofUrl : proofUrls[payment.id];
                  const isImage = payment.proof_mime && String(payment.proof_mime).startsWith('image/');
                  return (
                    <li key={`${payment.kind}-${payment.id}`} className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-brand-navy">{payment.kind === 'initial' ? 'Premier dépôt' : 'Complément de paiement'}</div>
                        <span className={`badge ${payment.status === 'valide' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : payment.status === 'refuse' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-amber-50 text-amber-700 ring-amber-200'}`}>
                          {payment.status === 'valide' ? 'Validé' : payment.status === 'refuse' ? 'Refusé' : 'En attente'}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1 text-sm text-slate-600">
                        <div>Déposé le {formatDatetime(payment.created_at)}</div>
                        <div>Montant déclaré : {payment.amount_declared !== null && payment.amount_declared !== undefined ? formatPrice(payment.amount_declared, devise) : '—'}</div>
                        {payment.amount_validated !== null && payment.amount_validated !== undefined ? <div>Montant validé : {formatPrice(payment.amount_validated, devise)}</div> : null}
                        {payment.validated_at ? <div>Traité le {formatDatetime(payment.validated_at)}{payment.validator_name ? ` par ${payment.validator_name}` : ''}</div> : null}
                        {payment.note ? <div>Note : {payment.note}</div> : null}
                      </div>
                      {url ? (
                        isImage ? (
                          <a href={url} target="_blank" rel="noreferrer" className="mt-2 block w-fit overflow-hidden rounded-xl ring-1 ring-slate-200">
                            <img src={url} alt="Preuve de paiement" className="max-h-40 w-auto max-w-full object-contain" />
                          </a>
                        ) : (
                          <a className="btn-secondary btn-sm mt-2" href={url} target="_blank" rel="noreferrer"><Icon name="eye" className="h-4 w-4" /> Ouvrir la preuve</a>
                        )
                      ) : null}
                      {payment.kind === 'complement' && payment.status === 'en_attente' ? (
                        <form
                          className="mt-3 space-y-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            post(
                              `/api/admin/inscriptions/${id}/proofs/${payment.id}/validate`,
                              { amount_validated: Number(new FormData(e.target).get('amount_validated')) },
                              'Tranche validée.'
                            );
                          }}
                        >
                          <label className="label">Montant validé ({devise})</label>
                          <input className="input" type="number" name="amount_validated" min="1" step="1" required defaultValue={payment.amount_declared || ''} />
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <button className="btn-primary flex-1" type="submit">Valider cette tranche</button>
                            <button className="btn-danger flex-1" type="button" onClick={() => post(`/api/admin/inscriptions/${id}/proofs/${payment.id}/refuse`, {}, 'Preuve refusée.')}>Refuser</button>
                          </div>
                        </form>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Aucun paiement enregistré pour le moment.</p>
            )}
            {Number(inscription.amount_received) > 0 && prix - Number(inscription.amount_received) > 0 ? (
              <p className="mt-4 text-sm font-semibold text-red-600">Reste à payer : {formatPrice(prix - Number(inscription.amount_received), devise)}</p>
            ) : null}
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
                  <button className="btn-secondary w-full" type="button" onClick={() => post(`/api/admin/inscriptions/${id}/send-mail`, { type: 'rappel_paiement' }, 'E-mail envoyé.')}><Icon name="banknotes" className="h-4 w-4" /> Envoyer le rappel de paiement (reste à payer)</button>
                ) : null}
              </div>
            ) : (
              <p className="flex items-start gap-2 text-sm text-slate-400"><Icon name="exclamation-triangle" className="h-4 w-4 shrink-0 text-amber-400" />Aucune adresse e-mail renseignée pour ce candidat : envoi impossible.</p>
            )}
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

function WhatsAppConfirmButton({ inscription, prix, devise, payments, lastValidated, trackingUrl }) {
  const paid = Number(inscription.amount_received) || 0;
  const reste = Math.max(0, prix - paid);
  const validatedComplements = (payments || []).filter((item) => item.kind === 'complement' && item.status === 'valide');
  const installmentNumber = 1 + validatedComplements.length;
  const lastComplement = [...validatedComplements].reverse()[0];
  const installmentAmount = lastValidated?.amount
    || lastComplement?.amount_validated
    || inscription.amount_received;
  const text = paymentConfirmWhatsAppText({
    fullName: inscription.full_name,
    formation: inscription.formation_titre,
    installmentLabel: `votre ${ordinalFr(installmentNumber)} tranche`,
    amountPaid: formatPrice(installmentAmount, devise),
    totalPaid: formatPrice(paid, devise),
    reste: formatPrice(reste, devise),
    trackingUrl,
    complete: reste <= 0,
  });
  const href = buildWhatsAppUrl(inscription.phone, text);
  if (!href) return null;
  return (
    <a className="btn-secondary mt-4 w-full" href={href} target="_blank" rel="noopener noreferrer">
      <Icon name="phone" className="h-4 w-4" /> Envoyer confirmation sur WhatsApp
    </a>
  );
}
