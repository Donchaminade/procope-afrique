<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\Inscription;
use App\Models\InscriptionPaymentProof;
use App\Models\MailLog;
use App\Services\Audit;
use App\Services\Auth;
use App\Services\InscriptionTracker;
use App\Services\Mailer;
use App\Services\PaymentSettings;
use App\Services\ReceiptPdf;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class InscriptionsController
{
    public function index(Request $request): void
    {
        $filters = $this->filters($request);
        $result = Inscription::search($filters, JsonAdmin::page($request->input('page', '1')));
        Response::json($result + ['formations' => Formation::allForFilter()]);
    }

    public function show(Request $request): void
    {
        $inscription = Inscription::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $prix = (float) $inscription['formation_prix'];
        $paid = (float) ($inscription['amount_received'] ?? 0);
        Response::json([
            'inscription' => $inscription,
            'mails'       => MailLog::forInscription((int) $inscription['id']),
            'payments'    => InscriptionTracker::adminProofs($inscription),
            'reste'       => max(0.0, $prix - $paid),
            'tracking_url'=> PaymentSettings::trackingUrl((string) $inscription['uuid']),
        ]);
    }

    public function updateStatus(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $statut = $request->input('statut', '');
        if (!in_array($statut, Inscription::STATUTS, true)) {
            JsonAdmin::fail('Statut invalide.', 422);
        }
        Inscription::updateStatus($id, $statut, (int) Auth::user()['id']);
        Audit::log('inscription.status', 'inscription', $id, [
            'from' => $inscription['statut'],
            'to'   => $statut,
        ]);
        $mailAllowed = $statut === 'valide'
            ? Mailer::autoEnabled('paiement_confirme')
            : ($statut === 'refuse' && Mailer::autoEnabled('statut_refuse'));
        if (in_array($statut, ['valide', 'refuse'], true) && $inscription['email'] && $mailAllowed) {
            $formation = Formation::find((int) $inscription['formation_id']);
            $mailData = [
                'inscription'  => $inscription,
                'formation'    => $formation,
                'statut'       => $statut,
                'slots'        => $formation ? Formation::slots((int) $formation['id']) : [],
                'tracking_url' => PaymentSettings::trackingUrl((string) $inscription['uuid']),
                'cta_label'    => $statut === 'valide' ? 'Suivre mon inscription' : 'Suivre mon inscription',
            ];
            $html = Mailer::template('status', $mailData);
            $subject = Mailer::subjectFor('status', $mailData, $statut === 'valide'
                ? 'Votre inscription est confirmée — ' . ($formation['titre'] ?? 'Formation PROCOPE')
                : 'Suite de votre inscription — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            Mailer::send($inscription['email'], $subject, $html, 'statut_' . $statut, $id);
        }
        Response::json(['message' => 'Statut mis à jour : ' . Inscription::STATUT_LABELS[$statut] . '.']);
    }

    public function validatePayment(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $prix = (float) $inscription['formation_prix'];
        $raw = str_replace([' ', ','], ['', '.'], $request->input('amount_received', '') ?? '');
        $amountReceived = is_numeric($raw) ? round((float) $raw, 2) : -1.0;
        if ($amountReceived <= 0) {
            JsonAdmin::fail('Montant reçu invalide : saisissez un montant supérieur à 0.', 422);
        }
        $statut = $amountReceived >= $prix ? 'valide' : 'paiement_partiel';
        Inscription::recordPayment($id, $amountReceived, $statut, (int) Auth::user()['id']);
        Audit::log('inscription.validate_payment', 'inscription', $id, [
            'from'            => $inscription['statut'],
            'to'              => $statut,
            'amount_received' => $amountReceived,
            'prix'            => $prix,
        ]);
        $mailAllowed = Mailer::autoEnabled($statut === 'valide' ? 'paiement_confirme' : 'paiement_partiel');
        if ($inscription['email'] && $mailAllowed) {
            $formation = Formation::find((int) $inscription['formation_id']);
            $mailData = [
                'inscription'     => $inscription,
                'formation'       => $formation,
                'statut'          => $statut,
                'amount_received' => $amountReceived,
                'reste'           => max(0.0, $prix - $amountReceived),
                'slots'           => $formation ? Formation::slots((int) $formation['id']) : [],
                'tracking_url'    => PaymentSettings::trackingUrl((string) $inscription['uuid']),
                'cta_label'       => $statut === 'valide' ? 'Suivre mon inscription' : 'Compléter mon paiement',
            ];
            $html = Mailer::template('payment', $mailData);
            $subject = Mailer::subjectFor('payment', $mailData, $statut === 'valide'
                ? 'Votre inscription est confirmée — ' . ($formation['titre'] ?? 'Formation PROCOPE')
                : 'Paiement partiel reçu — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            $fresh = Inscription::find($id) ?: $inscription;
            Mailer::send(
                $inscription['email'],
                $subject,
                $html,
                $statut === 'valide' ? 'paiement_confirme' : 'paiement_partiel',
                $id,
                ReceiptPdf::mailAttachments($fresh)
            );
        }
        Response::json(['message' => $statut === 'valide'
            ? 'Paiement complet vérifié : inscription validée.'
            : 'Paiement partiel enregistré.']);
    }

    /** GET /api/admin/inscriptions/{id}/receipt — reçu PDF si un paiement a été validé. */
    public function receipt(Request $request): void
    {
        $inscription = Inscription::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Inscription introuvable.', 404);
        if (!ReceiptPdf::canIssue($inscription)) {
            JsonAdmin::fail('Aucun paiement validé : le reçu n\'est pas encore disponible.', 409);
        }
        ReceiptPdf::stream($inscription, 'attachment');
    }

    public function sendMail(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $type = $request->input('type', '');
        if (!in_array($type, ['renvoi_confirmation', 'rappel_paiement', 'payment'], true)) {
            JsonAdmin::fail("Type d'envoi invalide.", 422);
        }
        if (!$inscription['email']) {
            JsonAdmin::fail("Impossible d'envoyer : aucune adresse e-mail renseignée pour ce candidat.", 422);
        }
        $formation = Formation::find((int) $inscription['formation_id']);
        $slots = $formation ? Formation::slots((int) $formation['id']) : [];
        $prix = (float) $inscription['formation_prix'];
        if ($type === 'renvoi_confirmation') {
            $mailData = [
                'full_name'       => $inscription['full_name'],
                'formation'       => $formation ?: ['titre' => $inscription['formation_titre'], 'prix' => $prix],
                'slots'           => $slots,
                'has_proof'       => (bool) $inscription['payment_proof_path'],
                'payment_type'    => $inscription['payment_type'] ?? 'total',
                'amount_declared' => $inscription['amount_declared'] !== null ? (float) $inscription['amount_declared'] : null,
                'reference'       => (string) $inscription['uuid'],
                'tracking_url'    => PaymentSettings::trackingUrl((string) $inscription['uuid']),
                'cta_label'       => (($inscription['payment_type'] ?? 'total') === 'partiel')
                    ? 'Compléter mon paiement' : 'Suivre mon inscription',
            ];
            $html = Mailer::template('confirmation', $mailData);
            $subject = Mailer::subjectFor('confirmation', $mailData,
                'Votre inscription — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            $label = 'Confirmation d\'inscription renvoyée';
            $error = Mailer::sendNow($inscription['email'], $subject, $html, $type, $id);
        } else {
            if ($type === 'rappel_paiement' && $inscription['statut'] !== 'paiement_partiel') {
                JsonAdmin::fail('Le rappel de paiement est réservé aux inscriptions en statut « Paiement partiel ».', 422);
            }
            if ($type === 'payment' && (float) ($inscription['amount_received'] ?? 0) <= 0) {
                JsonAdmin::fail('Aucun paiement validé : impossible de renvoyer le reçu.', 422);
            }
            $received = (float) ($inscription['amount_received'] ?? $inscription['amount_declared'] ?? 0);
            $statutMail = ((float) ($inscription['amount_received'] ?? 0) >= $prix) ? 'valide' : 'paiement_partiel';
            $mailData = [
                'inscription'     => $inscription,
                'formation'       => $formation,
                'statut'          => $statutMail,
                'amount_received' => $received,
                'reste'           => max(0.0, $prix - $received),
                'slots'           => $slots,
                'tracking_url'    => PaymentSettings::trackingUrl((string) $inscription['uuid']),
                'cta_label'       => $statutMail === 'valide' ? 'Suivre mon inscription' : 'Compléter mon paiement',
            ];
            $html = Mailer::template('payment', $mailData);
            $subject = Mailer::subjectFor('payment', $mailData, $type === 'rappel_paiement'
                ? 'Rappel — reste à payer pour la formation ' . ($formation['titre'] ?? 'PROCOPE')
                : ($statutMail === 'valide'
                    ? 'Votre reçu de paiement — ' . ($formation['titre'] ?? 'Formation PROCOPE')
                    : 'Paiement partiel reçu — ' . ($formation['titre'] ?? 'Formation PROCOPE')));
            $label = $type === 'rappel_paiement' ? 'Rappel de paiement envoyé' : 'E-mail de paiement renvoyé';
            $error = Mailer::sendNow(
                $inscription['email'],
                $subject,
                $html,
                $type,
                $id,
                ReceiptPdf::mailAttachments($inscription)
            );
        }
        Audit::log('inscription.send_mail', 'inscription', $id, [
            'type' => $type,
            'to'   => $inscription['email'],
            'sent' => $error === null,
        ]);
        if ($error !== null) {
            JsonAdmin::fail("Échec de l'envoi : " . $error, 502);
        }
        Response::json(['message' => $label . ' à ' . $inscription['email'] . '.']);
    }

    public function complementaryProof(Request $request): void
    {
        $inscription = Inscription::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $proof = InscriptionPaymentProof::find((int) $request->params['proof'])
            ?: JsonAdmin::fail('Preuve introuvable.', 404);
        if ((int) $proof['inscription_id'] !== (int) $inscription['id']) {
            JsonAdmin::fail('Preuve introuvable.', 404);
        }
        $path = Uploader::proofFullPath((string) $proof['proof_path']);
        if (!is_file($path)) {
            JsonAdmin::fail('Fichier de preuve introuvable sur le serveur.', 404);
        }
        header('Content-Type: ' . ($proof['proof_mime'] ?: 'application/octet-stream'));
        header('Content-Length: ' . (string) filesize($path));
        header('Content-Disposition: inline; filename="preuve-complement-' . (int) $proof['id']
            . '.' . pathinfo($path, PATHINFO_EXTENSION) . '"');
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        readfile($path);
        exit;
    }

    public function validateComplement(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $proof = InscriptionPaymentProof::find((int) $request->params['proof'])
            ?: JsonAdmin::fail('Preuve introuvable.', 404);
        if ((int) $proof['inscription_id'] !== $id) {
            JsonAdmin::fail('Preuve introuvable.', 404);
        }
        if (($proof['status'] ?? '') !== 'en_attente') {
            JsonAdmin::fail('Cette preuve a déjà été traitée.', 422);
        }

        $prix = (float) $inscription['formation_prix'];
        $raw = str_replace([' ', ','], ['', '.'], $request->input('amount_validated', '') ?? '');
        $tranche = is_numeric($raw) ? round((float) $raw, 2) : (float) $proof['amount_declared'];
        if ($tranche <= 0) {
            JsonAdmin::fail('Montant validé invalide.', 422);
        }

        $already = (float) ($inscription['amount_received'] ?? 0);
        $total = round($already + $tranche, 2);
        $statut = $total >= $prix ? 'valide' : 'paiement_partiel';
        InscriptionPaymentProof::markValidated((int) $proof['id'], $tranche, (int) Auth::user()['id']);
        Inscription::recordPayment($id, $total, $statut, (int) Auth::user()['id']);
        Audit::log('inscription.validate_complement', 'inscription', $id, [
            'proof_id'         => (int) $proof['id'],
            'amount_validated' => $tranche,
            'amount_received'  => $total,
            'to'               => $statut,
        ]);

        $mailAllowed = Mailer::autoEnabled($statut === 'valide' ? 'paiement_confirme' : 'paiement_partiel');
        if ($inscription['email'] && $mailAllowed) {
            $formation = Formation::find((int) $inscription['formation_id']);
            $mailData = [
                'inscription'     => $inscription,
                'formation'       => $formation,
                'statut'          => $statut,
                'amount_received' => $total,
                'reste'           => max(0.0, $prix - $total),
                'slots'           => $formation ? Formation::slots((int) $formation['id']) : [],
                'tracking_url'    => PaymentSettings::trackingUrl((string) $inscription['uuid']),
                'cta_label'       => $statut === 'valide' ? 'Suivre mon inscription' : 'Compléter mon paiement',
            ];
            $html = Mailer::template('payment', $mailData);
            $subject = Mailer::subjectFor('payment', $mailData, $statut === 'valide'
                ? 'Votre inscription est confirmée — ' . ($formation['titre'] ?? 'Formation PROCOPE')
                : 'Paiement partiel reçu — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            $fresh = Inscription::find($id) ?: $inscription;
            Mailer::send(
                $inscription['email'],
                $subject,
                $html,
                $statut === 'valide' ? 'paiement_confirme' : 'paiement_partiel',
                $id,
                ReceiptPdf::mailAttachments($fresh)
            );
        }

        Response::json([
            'message' => $statut === 'valide'
                ? 'Tranche validée : paiement complet, inscription validée.'
                : 'Tranche validée. Un reste à payer demeure.',
            'amount_received' => $total,
            'reste'           => max(0.0, $prix - $total),
            'statut'          => $statut,
        ]);
    }

    public function refuseComplement(Request $request): void
    {
        $id = (int) $request->params['id'];
        Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $proof = InscriptionPaymentProof::find((int) $request->params['proof'])
            ?: JsonAdmin::fail('Preuve introuvable.', 404);
        if ((int) $proof['inscription_id'] !== $id) {
            JsonAdmin::fail('Preuve introuvable.', 404);
        }
        if (($proof['status'] ?? '') !== 'en_attente') {
            JsonAdmin::fail('Cette preuve a déjà été traitée.', 422);
        }
        InscriptionPaymentProof::markRefused((int) $proof['id'], (int) Auth::user()['id']);
        Audit::log('inscription.refuse_complement', 'inscription', $id, ['proof_id' => (int) $proof['id']]);
        Response::json(['message' => 'Preuve complémentaire refusée.']);
    }

    public function whatsappReminded(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $force = in_array((string) ($request->input('force') ?? '0'), ['1', 'true'], true);
        $last = $inscription['last_whatsapp_reminder_at'] ?? null;
        if (!$force && Inscription::remindedToday($last)) {
            JsonAdmin::fail('Ce participant a déjà été relancé aujourd\'hui.', 409);
        }
        Inscription::markWhatsappReminded($id);
        $fresh = Inscription::find($id) ?: $inscription;
        Audit::log('inscription.whatsapp_reminded', 'inscription', $id, [
            'force' => $force,
        ]);
        Response::json([
            'message' => 'Relance WhatsApp enregistrée.',
            'last_whatsapp_reminder_at' => $fresh['last_whatsapp_reminder_at'] ?? date('Y-m-d H:i:s'),
            'reminded_today' => true,
        ]);
    }

    private function filters(Request $request): array
    {
        return [
            'formation_id' => (int) ($request->input('formation_id', '') ?? 0) ?: null,
            'statut'       => $request->input('statut', '') ?: null,
            'q'            => $request->input('q', '') ?: null,
            'from'         => $request->input('from', '') ?: null,
            'to'           => $request->input('to', '') ?: null,
        ];
    }
}
