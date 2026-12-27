<?php

namespace App\Services;

use App\Core\Env;
use App\Models\Formation;
use App\Models\Inscription;
use App\Models\InscriptionPayment;
use App\Models\Setting;

/**
 * Cumul des versements, jetons de complément, liens WhatsApp et trésorerie.
 */
final class PaymentLedger
{
    public const TOKEN_TTL_DAYS = 90;

    public static function remaining(array $inscription): float
    {
        $prix = (float) ($inscription['formation_prix'] ?? 0);
        $received = (float) ($inscription['amount_received'] ?? 0);
        return max(0.0, round($prix - $received, 2));
    }

    public static function firstName(string $fullName): string
    {
        $parts = preg_split('/\s+/', trim($fullName)) ?: [];
        return $parts[0] ?? $fullName;
    }

    public static function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }
        if (strlen($digits) === 8) {
            $digits = '228' . $digits;
        }
        if (str_starts_with($digits, '0') && strlen($digits) === 9) {
            $digits = '228' . substr($digits, 1);
        }
        return $digits;
    }

    public static function complementUrl(array $inscription): ?string
    {
        $token = (string) ($inscription['complement_token'] ?? '');
        if ($token === '') {
            return null;
        }
        $site = rtrim((string) Env::get('SITE_URL', 'https://procopeafrique.org'), '/');
        return $site . '/complement-paiement.html?token=' . rawurlencode($token);
    }

    public static function receiptPublicUrl(array $inscription): ?string
    {
        $token = (string) ($inscription['complement_token'] ?? '');
        if ($token === '') {
            return null;
        }
        $api = rtrim((string) Env::get('APP_URL', ''), '/');
        if ($api === '') {
            return null;
        }
        return $api . '/api/inscriptions/complement/' . rawurlencode($token) . '/receipt';
    }

    public static function whatsappUrl(array $inscription): ?string
    {
        $phone = self::normalizePhone((string) ($inscription['phone'] ?? ''));
        if ($phone === '') {
            return null;
        }
        $devise = (($inscription['formation_devise'] ?? 'XOF') === 'XOF')
            ? 'F CFA'
            : (string) $inscription['formation_devise'];
        $paid = format_price($inscription['amount_received'] ?? 0, $devise);
        $reste = format_price(self::remaining($inscription), $devise);
        $link = self::complementUrl($inscription) ?: '';
        $text = 'Bonjour ' . self::firstName((string) $inscription['full_name']) . ",\n\n"
            . 'Votre inscription à la formation « ' . ($inscription['formation_titre'] ?? 'PROCOPE') . " » n'est pas encore soldée.\n"
            . 'Montant déjà payé : ' . $paid . "\n"
            . 'Reste à payer : ' . $reste . "\n";
        if ($link !== '') {
            $text .= "\nVous pouvez déposer votre preuve de complément ici :\n" . $link . "\n";
        }
        $text .= "\nMerci,\nL'équipe PROCOPE Afrique";

        return 'https://wa.me/' . $phone . '?text=' . rawurlencode($text);
    }

    /** Crée ou renouvelle le jeton de complément d'une inscription. */
    public static function ensureComplementToken(int $inscriptionId): string
    {
        $row = Inscription::find($inscriptionId);
        if (!$row) {
            throw new \RuntimeException('Inscription introuvable');
        }
        $token = (string) ($row['complement_token'] ?? '');
        $expires = (string) ($row['complement_token_expires_at'] ?? '');
        if ($token !== '' && $expires !== '' && strtotime($expires) > time()) {
            return $token;
        }
        $token = bin2hex(random_bytes(32));
        $expiresAt = date('Y-m-d H:i:s', time() + self::TOKEN_TTL_DAYS * 86400);
        Inscription::saveComplementToken($inscriptionId, $token, $expiresAt);
        return $token;
    }

    public static function findByToken(string $token): ?array
    {
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
            return null;
        }
        return Inscription::findByComplementToken($token);
    }

    public static function tokenIsUsable(?array $inscription): bool
    {
        if (!$inscription) {
            return false;
        }
        $expires = (string) ($inscription['complement_token_expires_at'] ?? '');
        return $expires !== '' && strtotime($expires) > time();
    }

    /**
     * Enregistre un versement validé et met à jour amount_received + statut.
     * $mode = set (premier encaissement) | add (complément).
     *
     * @return array{amount_received:float, statut:string, reste:float}
     */
    public static function recordValidatedPayment(
        array $inscription,
        float $amount,
        int $userId,
        string $mode = 'set',
        ?string $method = null,
        ?string $note = null,
        ?array $proof = null
    ): array {
        $id = (int) $inscription['id'];
        $prix = (float) $inscription['formation_prix'];
        $current = (float) ($inscription['amount_received'] ?? 0);
        $total = $mode === 'add' ? round($current + $amount, 2) : round($amount, 2);
        $statut = $total >= $prix ? 'valide' : 'paiement_partiel';

        InscriptionPayment::create([
            'inscription_id' => $id,
            'amount'         => $amount,
            'method'         => $method ?: ($inscription['payment_method'] ?? null),
            'proof_path'     => $proof['path'] ?? ($mode === 'set' ? ($inscription['payment_proof_path'] ?? null) : null),
            'proof_mime'     => $proof['mime'] ?? ($mode === 'set' ? ($inscription['payment_proof_mime'] ?? null) : null),
            'proof_name'     => $proof['original'] ?? ($mode === 'set' ? ($inscription['payment_proof_name'] ?? null) : null),
            'validated_by'   => $userId > 0 ? $userId : null,
            'note'           => $note,
            'statut'         => 'valide',
        ]);

        Inscription::recordPayment($id, $total, $statut, $userId);
        self::ensureComplementToken($id);

        return [
            'amount_received' => $total,
            'statut'          => $statut,
            'reste'           => max(0.0, $prix - $total),
        ];
    }

    /**
     * Valide une tranche en attente (preuve de complément déposée en ligne).
     *
     * @return array{amount_received:float, statut:string, reste:float}
     */
    public static function validatePending(array $inscription, array $payment, float $amount, int $userId, ?string $note = null): array
    {
        InscriptionPayment::markValidated((int) $payment['id'], $amount, $userId, $note);
        $history = InscriptionPayment::sumValidated((int) $inscription['id']);
        $previous = (float) ($inscription['amount_received'] ?? 0);
        // Si l'historique est incomplet (montant déjà reçu sans ligne), on additionne.
        $sum = max($history, round($previous + $amount, 2));
        $prix = (float) $inscription['formation_prix'];
        $statut = $sum >= $prix ? 'valide' : 'paiement_partiel';
        Inscription::recordPayment((int) $inscription['id'], $sum, $statut, $userId);
        self::ensureComplementToken((int) $inscription['id']);
        return [
            'amount_received' => $sum,
            'statut'          => $statut,
            'reste'           => max(0.0, $prix - $sum),
        ];
    }

    /** Recalcule amount_received à partir des tranches validées. */
    public static function syncReceivedFromHistory(int $inscriptionId): float
    {
        return InscriptionPayment::sumValidated($inscriptionId);
    }

    /**
     * Reprend un montant déjà reçu (données antérieures à l'historique)
     * sous forme d'une première tranche validée.
     */
    public static function backfillHistory(array $inscription): void
    {
        $id = (int) $inscription['id'];
        if (InscriptionPayment::forInscription($id)) {
            return;
        }
        $received = (float) ($inscription['amount_received'] ?? 0);
        if ($received <= 0) {
            return;
        }
        InscriptionPayment::create([
            'inscription_id' => $id,
            'amount'         => $received,
            'method'         => $inscription['payment_method'] ?? null,
            'proof_path'     => $inscription['payment_proof_path'] ?? null,
            'proof_mime'     => $inscription['payment_proof_mime'] ?? null,
            'proof_name'     => $inscription['payment_proof_name'] ?? null,
            'validated_by'   => $inscription['validated_by'] ?? null,
            'note'           => 'Versement initial repris dans l\'historique',
            'statut'         => 'valide',
            'paid_at'        => $inscription['validated_at'] ?? $inscription['created_at'] ?? date('Y-m-d H:i:s'),
        ]);
    }

    /**
     * Totaux de trésorerie globaux + ventilation par formation.
     * Attendu = prix × inscriptions soldées ou en paiement partiel.
     */
    public static function treasury(): array
    {
        $rows = Inscription::treasuryRows();
        $attendu = 0.0;
        $encaisse = 0.0;
        $reste = 0.0;
        $byFormation = [];

        foreach ($rows as $row) {
            $fid = (int) $row['formation_id'];
            if (!isset($byFormation[$fid])) {
                $byFormation[$fid] = [
                    'formation_id'      => $fid,
                    'titre'             => $row['formation_titre'],
                    'prix'              => (float) $row['formation_prix'],
                    'devise'            => $row['formation_devise'] ?? 'XOF',
                    'soldes'            => 0,
                    'partiels'          => 0,
                    'attendu'           => 0.0,
                    'encaisse'          => 0.0,
                    'reste'             => 0.0,
                ];
            }
            $prix = (float) $row['formation_prix'];
            $received = (float) ($row['amount_received'] ?? 0);
            $lineAttendu = in_array($row['statut'], ['valide', 'paiement_partiel'], true) ? $prix : 0.0;
            $lineReste = $row['statut'] === 'paiement_partiel' ? max(0.0, $prix - $received) : 0.0;
            if ($row['statut'] === 'valide' && $received < $prix) {
                $lineReste = max(0.0, $prix - $received);
            }

            $attendu += $lineAttendu;
            $encaisse += $received;
            $reste += $lineReste;

            $byFormation[$fid]['attendu'] += $lineAttendu;
            $byFormation[$fid]['encaisse'] += $received;
            $byFormation[$fid]['reste'] += $lineReste;
            if ($row['statut'] === 'valide') {
                $byFormation[$fid]['soldes']++;
            }
            if ($row['statut'] === 'paiement_partiel') {
                $byFormation[$fid]['partiels']++;
            }
        }

        return [
            'attendu'      => round($attendu, 2),
            'encaisse'     => round($encaisse, 2),
            'reste'        => round($reste, 2),
            'formations'   => array_values($byFormation),
        ];
    }

    public static function reminderSettings(): array
    {
        return [
            'j1'     => max(1, (int) (Setting::get('rappel_paiement_j1', '3') ?? 3)),
            'j2'     => max(1, (int) (Setting::get('rappel_paiement_j2', '7') ?? 7)),
            'avant'  => max(0, (int) (Setting::get('rappel_paiement_avant', '3') ?? 3)),
            'max'    => max(1, (int) (Setting::get('rappel_paiement_max', '3') ?? 3)),
        ];
    }

    /**
     * Une inscription en paiement partiel est-elle due pour une relance ?
     * Relance 1 à J+j1, relance 2 à J+j2, relances suivantes à J-avant
     * avant le début de la formation, dans la limite du plafond.
     */
    public static function reminderDue(array $inscription, ?array $settings = null, ?int $now = null): bool
    {
        $settings ??= self::reminderSettings();
        $now ??= time();
        if (($inscription['statut'] ?? '') !== 'paiement_partiel') {
            return false;
        }
        if (empty($inscription['email'])) {
            return false;
        }
        $count = (int) ($inscription['payment_reminder_count'] ?? 0);
        if ($count >= $settings['max']) {
            return false;
        }

        $anchor = strtotime((string) ($inscription['validated_at'] ?? $inscription['created_at'] ?? 'now')) ?: $now;
        $daysSince = (int) floor(($now - $anchor) / 86400);

        if ($count === 0) {
            return $daysSince >= $settings['j1'];
        }
        if ($count === 1) {
            return $daysSince >= $settings['j2'];
        }

        $start = self::formationStartTs((int) $inscription['formation_id']);
        if ($start === null) {
            return false;
        }
        $daysUntil = (int) floor(($start - $now) / 86400);
        return $daysUntil <= $settings['avant'] && $daysUntil >= 0;
    }

    public static function formationStartTs(int $formationId): ?int
    {
        $slots = Formation::slots($formationId);
        if (!$slots) {
            return null;
        }
        $ts = strtotime((string) $slots[0]['starts_at']);
        return $ts ?: null;
    }
}
