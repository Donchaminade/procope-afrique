<?php

namespace App\Services;

use App\Models\Formation;
use App\Models\Inscription;
use App\Models\Setting;

/**
 * Relances automatiques de solde (paiements partiels).
 * Respecte mail_enabled, le toggle auto_rappel_paiement_partiel,
 * le plafond de relances et un verrou anti-doublon.
 */
final class PaymentReminderNotifier
{
    private const LOCK_KEY = 'payment_reminder_lock';
    private const LOCK_TTL_SECONDS = 300;

    /**
     * @return array<int, array{id:int, name:string, sent:bool}>
     */
    public static function processDueReminders(bool $force = false): array
    {
        if (!$force && !Mailer::autoEnabled('rappel_paiement_partiel')) {
            return [];
        }
        if (!self::acquireLock()) {
            return [];
        }

        $processed = [];
        try {
            $settings = PaymentLedger::reminderSettings();
            foreach (Inscription::partialWithEmail() as $inscription) {
                if (!$force && !PaymentLedger::reminderDue($inscription, $settings)) {
                    continue;
                }
                if ((int) ($inscription['payment_reminder_count'] ?? 0) >= $settings['max']) {
                    continue;
                }
                Inscription::markPaymentReminderSent((int) $inscription['id']);
                $sent = self::sendReminder($inscription, $force);
                $processed[] = [
                    'id'   => (int) $inscription['id'],
                    'name' => (string) $inscription['full_name'],
                    'sent' => $sent,
                ];
                Audit::log('inscription.payment_reminder', 'inscription', (int) $inscription['id'], [
                    'mode'  => $force ? 'manuel' : 'auto',
                    'count' => (int) $inscription['payment_reminder_count'] + 1,
                    'sent'  => $sent,
                ]);
            }
        } finally {
            self::releaseLock();
        }
        return $processed;
    }

    public static function sendReminder(array $inscription, bool $force = false): bool
    {
        $id = (int) $inscription['id'];
        PaymentLedger::ensureComplementToken($id);
        $fresh = Inscription::find($id) ?: $inscription;
        $formation = Formation::find((int) $fresh['formation_id']);
        $prix = (float) ($fresh['formation_prix'] ?? $formation['prix'] ?? 0);
        $received = (float) ($fresh['amount_received'] ?? 0);
        $mailData = [
            'inscription'     => $fresh,
            'formation'       => $formation ?: [
                'titre' => $fresh['formation_titre'] ?? '',
                'prix'  => $prix,
                'lieu'  => $fresh['formation_lieu'] ?? '',
                'contact_phone' => $fresh['formation_contact'] ?? '',
            ],
            'amount_received' => $received,
            'reste'           => max(0.0, $prix - $received),
            'complement_url'  => PaymentLedger::complementUrl($fresh),
            'slots'           => $formation ? Formation::slots((int) $formation['id']) : [],
        ];
        $html = Mailer::template('rappel_paiement_partiel', $mailData);
        $subject = Mailer::subjectFor(
            'rappel_paiement_partiel',
            $mailData,
            'Rappel — solde de votre inscription — ' . ($formation['titre'] ?? 'Formation PROCOPE')
        );

        if ($force) {
            return Mailer::sendNow($fresh['email'], $subject, $html, 'rappel_paiement_partiel', $id) === null;
        }
        return Mailer::send($fresh['email'], $subject, $html, 'rappel_paiement_partiel', $id);
    }

    private static function acquireLock(): bool
    {
        $current = (int) (Setting::get(self::LOCK_KEY, '0') ?? 0);
        if ($current > time() - self::LOCK_TTL_SECONDS) {
            return false;
        }
        Setting::set(self::LOCK_KEY, (string) time());
        return true;
    }

    private static function releaseLock(): void
    {
        Setting::set(self::LOCK_KEY, '0');
    }
}
