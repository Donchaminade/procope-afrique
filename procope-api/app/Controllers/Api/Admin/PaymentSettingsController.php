<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\PaymentAccount;
use App\Models\Setting;
use App\Services\Audit;
use App\Services\PaymentSettings;
use App\Support\JsonAdmin;

final class PaymentSettingsController
{
    public function index(Request $request): void
    {
        Response::json(PaymentSettings::adminPayload());
    }

    public function update(Request $request): void
    {
        $instructions = trim((string) ($request->input('instructions') ?? $request->input('payment_instructions') ?? ''));
        $trackingUrl = trim((string) ($request->input('tracking_url') ?? $request->input('payment_tracking_url') ?? ''));
        if ($trackingUrl === '') {
            $trackingUrl = PaymentSettings::DEFAULT_TRACKING_URL;
        }
        if (!preg_match('#^https?://#i', $trackingUrl)) {
            JsonAdmin::fail('L\'URL de suivi doit commencer par http:// ou https://.', 422);
        }

        Setting::set('payment_instructions', $instructions !== '' ? $instructions : PaymentSettings::DEFAULT_INSTRUCTIONS);
        Setting::set('payment_tracking_url', $trackingUrl);

        $json = $request->json();
        $methods = $json['accounts'] ?? $json['methods'] ?? null;
        if (is_array($methods)) {
            $this->syncAccounts($methods);
        }

        Audit::log('payment_settings.update', 'settings');
        Response::json([
            'message' => 'Informations de paiement enregistrées.',
        ] + PaymentSettings::adminPayload());
    }

    /** @param list<mixed> $methods */
    private function syncAccounts(array $methods): void
    {
        $kept = [];
        $order = 0;
        foreach ($methods as $item) {
            if (!is_array($item)) {
                continue;
            }
            $label = trim((string) ($item['label'] ?? ''));
            $number = trim((string) ($item['account_number'] ?? $item['number'] ?? ''));
            if ($label === '' || $number === '') {
                continue;
            }
            $data = [
                'label'          => mb_substr($label, 0, 120),
                'account_number' => mb_substr($number, 0, 190),
                'holder_name'    => mb_substr(trim((string) ($item['holder_name'] ?? '')), 0, 190),
                'is_active'      => !empty($item['is_active']) && (string) $item['is_active'] !== '0' ? 1 : 0,
                'sort_order'     => isset($item['sort_order']) ? (int) $item['sort_order'] : $order,
            ];
            $id = (int) ($item['id'] ?? 0);
            if ($id > 0 && PaymentAccount::find($id)) {
                PaymentAccount::update($id, $data);
                $kept[] = $id;
            } else {
                $kept[] = PaymentAccount::create($data);
            }
            $order++;
        }

        foreach (PaymentAccount::all() as $row) {
            if (!in_array((int) $row['id'], $kept, true)) {
                PaymentAccount::delete((int) $row['id']);
            }
        }
    }
}
