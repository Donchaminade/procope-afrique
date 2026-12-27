<?php

namespace App\Services;

use App\Models\Inscription;
use App\Models\InscriptionPaymentProof;

/** Payload public de suivi (sans données sensibles inutiles). */
final class InscriptionTracker
{
    public static function publicMatch(array $row): array
    {
        return [
            'reference'  => (string) $row['uuid'],
            'full_name'  => (string) $row['full_name'],
            'formation'  => (string) ($row['formation_titre'] ?? ''),
            'statut'     => (string) $row['statut'],
            'created_at' => (string) $row['created_at'],
        ];
    }

    public static function publicDetail(array $row): array
    {
        $prix = (float) ($row['formation_prix'] ?? 0);
        $paid = (float) ($row['amount_received'] ?? 0);
        $reste = max(0.0, $prix - $paid);
        $devise = (($row['formation_devise'] ?? 'XOF') === 'XOF') ? 'F CFA' : (string) $row['formation_devise'];

        return [
            'reference'       => (string) $row['uuid'],
            'full_name'       => (string) $row['full_name'],
            'formation'       => (string) ($row['formation_titre'] ?? ''),
            'statut'          => (string) $row['statut'],
            'statut_label'    => Inscription::STATUT_LABELS[$row['statut']] ?? $row['statut'],
            'prix'            => $prix,
            'amount_paid'     => $paid,
            'reste'           => $reste,
            'devise'          => $devise,
            'payment_state'   => Inscription::paymentState($row),
            'history'         => self::history($row),
            'can_submit_proof'=> ($row['statut'] ?? '') !== 'refuse',
            'receipt_available'=> $paid > 0,
            'tracking_url'    => PaymentSettings::trackingUrl((string) $row['uuid']),
        ];
    }

    /** @return list<array<string, mixed>> */
    public static function history(array $row): array
    {
        $history = [];
        if (!empty($row['payment_proof_path']) || $row['amount_declared'] !== null) {
            $validated = $row['amount_received'] !== null && $row['amount_received'] !== '';
            $history[] = [
                'kind'             => 'initial',
                'label'            => 'Premier dépôt',
                'amount_declared'  => $row['amount_declared'] !== null ? (float) $row['amount_declared'] : null,
                'amount_validated' => $validated ? (float) $row['amount_received'] : null,
                'status'           => $validated
                    ? (((float) $row['amount_received'] >= (float) $row['formation_prix']) ? 'valide' : 'valide')
                    : (($row['statut'] ?? '') === 'refuse' ? 'refuse' : 'en_attente'),
                'created_at'       => (string) $row['created_at'],
                'validated_at'     => $row['validated_at'] ?? null,
            ];
        }

        try {
            foreach (InscriptionPaymentProof::forInscription((int) $row['id']) as $proof) {
                $history[] = [
                    'kind'             => 'complement',
                    'label'            => 'Complément de paiement',
                    'amount_declared'  => (float) $proof['amount_declared'],
                    'amount_validated' => $proof['amount_validated'] !== null ? (float) $proof['amount_validated'] : null,
                    'status'           => (string) $proof['status'],
                    'note'             => $proof['note'] ?: null,
                    'created_at'       => (string) $proof['created_at'],
                    'validated_at'     => $proof['validated_at'] ?? null,
                ];
            }
        } catch (\Throwable) {
            // Table absente tant que la migration n'est pas jouée.
        }

        return $history;
    }

    public static function adminProofs(array $inscription): array
    {
        $items = [];
        if (!empty($inscription['payment_proof_path'])) {
            $items[] = [
                'id'               => 0,
                'kind'             => 'initial',
                'amount_declared'  => $inscription['amount_declared'] !== null ? (float) $inscription['amount_declared'] : null,
                'amount_validated' => $inscription['amount_received'] !== null ? (float) $inscription['amount_received'] : null,
                'status'           => $inscription['amount_received'] !== null ? 'valide' : 'en_attente',
                'note'             => null,
                'proof_mime'       => $inscription['payment_proof_mime'] ?? null,
                'proof_name'       => $inscription['payment_proof_name'] ?? null,
                'created_at'       => $inscription['created_at'],
                'validated_at'     => $inscription['validated_at'] ?? null,
                'validator_name'   => $inscription['validator_name'] ?? null,
            ];
        }
        try {
            foreach (InscriptionPaymentProof::forInscription((int) $inscription['id']) as $proof) {
                $items[] = [
                    'id'               => (int) $proof['id'],
                    'kind'             => 'complement',
                    'amount_declared'  => (float) $proof['amount_declared'],
                    'amount_validated' => $proof['amount_validated'] !== null ? (float) $proof['amount_validated'] : null,
                    'status'           => (string) $proof['status'],
                    'note'             => $proof['note'] ?: null,
                    'proof_mime'       => $proof['proof_mime'],
                    'proof_name'       => $proof['proof_name'],
                    'created_at'       => $proof['created_at'],
                    'validated_at'     => $proof['validated_at'],
                    'validator_name'   => $proof['validator_name'] ?? null,
                ];
            }
        } catch (\Throwable) {
        }
        return $items;
    }
}
