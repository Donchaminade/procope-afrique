<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\Inscription;
use App\Models\MailLog;
use App\Services\Audit;
use App\Services\Auth;
use App\Services\Mailer;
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
        Response::json([
            'inscription' => $inscription,
            'mails'       => MailLog::forInscription((int) $inscription['id']),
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
                'inscription' => $inscription,
                'formation'   => $formation,
                'statut'      => $statut,
                'slots'       => $formation ? Formation::slots((int) $formation['id']) : [],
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
            ];
            $html = Mailer::template('payment', $mailData);
            $subject = Mailer::subjectFor('payment', $mailData, $statut === 'valide'
                ? 'Votre inscription est confirmée — ' . ($formation['titre'] ?? 'Formation PROCOPE')
                : 'Paiement partiel reçu — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            Mailer::send(
                $inscription['email'],
                $subject,
                $html,
                $statut === 'valide' ? 'paiement_confirme' : 'paiement_partiel',
                $id
            );
        }
        Response::json(['message' => $statut === 'valide'
            ? 'Paiement complet vérifié : inscription validée.'
            : 'Paiement partiel enregistré.']);
    }

    public function sendMail(Request $request): void
    {
        $id = (int) $request->params['id'];
        $inscription = Inscription::find($id) ?: JsonAdmin::fail('Inscription introuvable.', 404);
        $type = $request->input('type', '');
        if (!in_array($type, ['renvoi_confirmation', 'rappel_paiement'], true)) {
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
            ];
            $html = Mailer::template('confirmation', $mailData);
            $subject = Mailer::subjectFor('confirmation', $mailData,
                'Votre inscription — ' . ($formation['titre'] ?? 'Formation PROCOPE'));
            $label = 'Confirmation d\'inscription renvoyée';
        } else {
            if ($inscription['statut'] !== 'paiement_partiel') {
                JsonAdmin::fail('Le rappel de paiement est réservé aux inscriptions en statut « Paiement partiel ».', 422);
            }
            $received = (float) ($inscription['amount_received'] ?? $inscription['amount_declared'] ?? 0);
            $mailData = [
                'inscription'     => $inscription,
                'formation'       => $formation,
                'statut'          => 'paiement_partiel',
                'amount_received' => $received,
                'reste'           => max(0.0, $prix - $received),
                'slots'           => $slots,
            ];
            $html = Mailer::template('payment', $mailData);
            $subject = Mailer::subjectFor('payment', $mailData,
                'Rappel — reste à payer pour la formation ' . ($formation['titre'] ?? 'PROCOPE'));
            $label = 'Rappel de paiement envoyé';
        }
        $error = Mailer::sendNow($inscription['email'], $subject, $html, $type, $id);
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
