<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Setting;
use App\Services\Audit;
use App\Services\Mailer;
use App\Support\JsonAdmin;

final class SettingsController
{
    public function index(Request $request): void
    {
        $values = [];
        foreach (Setting::SETTINGS_FORM_KEYS as $key) {
            $values[$key] = Setting::get($key, '');
        }
        Response::json(['values' => $values]);
    }

    public function update(Request $request): void
    {
        $notifyRaw = (string) ($request->input('mail_notify') ?? '');
        $notifyList = Mailer::parseNotifyList($notifyRaw);
        $tokens = array_values(array_filter(array_map('trim', preg_split('/[,;]+/', $notifyRaw) ?: [])));
        if ($tokens !== [] && $notifyList === []) {
            JsonAdmin::fail('Aucune adresse e-mail valide pour les alertes internes. Séparez-les par des virgules.', 422);
        }

        foreach (Setting::SETTINGS_FORM_KEYS as $key) {
            if ($key === 'mail_notify') {
                Setting::set($key, implode(',', $notifyList));
                continue;
            }
            Setting::set($key, $request->input($key) ?? '');
        }
        Audit::log('settings.update', 'settings');
        Response::json(['message' => 'Réglages enregistrés.']);
    }
}
