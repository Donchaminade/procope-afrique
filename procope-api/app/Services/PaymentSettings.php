<?php

namespace App\Services;

use App\Core\Env;
use App\Models\PaymentAccount;
use App\Models\Setting;

final class PaymentSettings
{
    public const DEFAULT_TRACKING_URL = 'https://www.procopeafrique.org/suivi-paiement.html';

    public const DEFAULT_INSTRUCTIONS = 'Effectuez le dépôt sur l\'un des comptes indiqués, puis joignez obligatoirement le reçu ou la capture. Conservez votre référence d\'inscription pour suivre votre dossier et déposer un complément si besoin.';

    public static function trackingBaseUrl(): string
    {
        $url = trim((string) Setting::get('payment_tracking_url', self::DEFAULT_TRACKING_URL));
        if ($url === '') {
            $site = rtrim((string) Env::get('SITE_URL', 'https://www.procopeafrique.org'), '/');
            $url = $site . '/suivi-paiement.html';
        }
        return $url;
    }

    public static function trackingUrl(?string $reference = null): string
    {
        $base = self::trackingBaseUrl();
        if ($reference === null || $reference === '') {
            return $base;
        }
        $sep = str_contains($base, '?') ? '&' : '?';
        return $base . $sep . 'ref=' . rawurlencode($reference);
    }

    public static function instructions(): string
    {
        $text = trim((string) Setting::get('payment_instructions', self::DEFAULT_INSTRUCTIONS));
        return $text !== '' ? $text : self::DEFAULT_INSTRUCTIONS;
    }

    public static function publicPayload(): array
    {
        $accounts = [];
        try {
            $accounts = array_map(
                static fn (array $row): array => PaymentAccount::publicRow($row),
                PaymentAccount::active()
            );
        } catch (\Throwable) {
            $accounts = [];
        }

        return [
            'instructions'  => self::instructions(),
            'tracking_url'  => self::trackingBaseUrl(),
            'accounts'      => $accounts,
        ];
    }

    public static function adminPayload(): array
    {
        $accounts = [];
        try {
            $accounts = PaymentAccount::all();
        } catch (\Throwable) {
            $accounts = [];
        }

        return [
            'instructions' => self::instructions(),
            'tracking_url' => self::trackingBaseUrl(),
            'accounts'     => $accounts,
        ];
    }
}
