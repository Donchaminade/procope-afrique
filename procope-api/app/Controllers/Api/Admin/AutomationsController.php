<?php

namespace App\Controllers\Api\Admin;

use App\Controllers\Admin\AutomationsController as HtmlAutomations;
use App\Core\Env;
use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\IncubatedProject;
use App\Models\JobOffer;
use App\Models\MailLog;
use App\Models\MailTemplate;
use App\Models\Setting;
use App\Services\Audit;
use App\Services\Auth;
use App\Services\HtmlSanitizer;
use App\Services\Mailer;
use App\Support\JsonAdmin;

final class AutomationsController
{
    public function index(Request $request): void
    {
        $toggles = [];
        foreach (array_keys(HtmlAutomations::AUTO_MAILS) as $key) {
            $default = in_array($key, Mailer::OFF_BY_DEFAULT, true) ? '0' : '1';
            $toggles[$key] = in_array(
                strtolower((string) Setting::get('auto_' . $key, $default)),
                ['1', 'true', 'on', 'yes'],
                true
            );
        }
        $logFilters = [
            'status' => (string) ($request->input('log_status', '') ?? ''),
            'type'   => (string) ($request->input('log_type', '') ?? ''),
        ];
        Response::json([
            'mailEnabled'    => Mailer::enabled(),
            'smtpConfigured' => Mailer::smtpConfigured(),
            'smtpHost'       => (string) Env::get('SMTP_HOST', ''),
            'autoMails'      => HtmlAutomations::AUTO_MAILS,
            'toggles'        => $toggles,
            'templates'      => HtmlAutomations::TEMPLATES,
            'overrides'      => MailTemplate::allByName(),
            'defaults'       => HtmlAutomations::templateDefaults(),
            'formations'     => Formation::all(),
            'offers'         => JobOffer::published(),
            'projects'       => IncubatedProject::published(),
            'logs'           => MailLog::paginate($logFilters, JsonAdmin::page($request->input('page', '1'))),
            'logTypes'       => MailLog::types(),
            'logTypeLabels'  => HtmlAutomations::LOG_TYPE_LABELS,
            'logsTotal'      => MailLog::countAll(),
        ]);
    }

    public function update(Request $request): void
    {
        $key = (string) ($request->input('key', '') ?? '');
        if ($key === '') {
            JsonAdmin::fail('Réglage manquant.', 422);
        }
        $allowed = array_merge(
            ['mail_enabled'],
            array_map(static fn (string $k): string => 'auto_' . $k, array_keys(HtmlAutomations::AUTO_MAILS))
        );
        if (!in_array($key, $allowed, true)) {
            JsonAdmin::fail('Réglage inconnu.', 400);
        }
        $raw = $request->input('value');
        $value = in_array($raw, ['1', 'true', 'on', 'yes'], true) ? '1' : '0';
        Setting::set($key, $value);
        Audit::log('automations.update', 'settings', null, ['key' => $key, 'value' => $value]);
        $label = $key === 'mail_enabled'
            ? "Envoi d'e-mails (interrupteur général)"
            : (HtmlAutomations::AUTO_MAILS[substr($key, 5)]['label'] ?? $key);
        Response::json(['message' => '« ' . $label . ' » ' . ($value === '1' ? 'activé.' : 'désactivé.')]);
    }

    public function purgeFailedLogs(Request $request): void
    {
        $type = (string) ($request->input('log_type', '') ?? '');
        $deleted = MailLog::deleteFailed($type !== '' ? $type : null);
        Audit::log('automations.logs_purge_failed', 'settings', null, [
            'type'    => $type !== '' ? $type : 'tous',
            'deleted' => $deleted,
        ]);
        Response::json(['message' => $deleted . ' entrée' . ($deleted > 1 ? 's' : '') . ' supprimée' . ($deleted > 1 ? 's' : '') . '.']);
    }

    public function showTemplate(Request $request): void
    {
        $name = $this->templateName($request);
        $override = MailTemplate::find($name);
        $defaults = HtmlAutomations::templateDefaults()[$name];
        Response::json([
            'name'      => $name,
            'meta'      => HtmlAutomations::TEMPLATES[$name],
            'subject'   => ($override['subject'] ?? '') !== '' ? $override['subject'] : $defaults['subject'],
            'body'      => trim((string) ($override['body'] ?? '')) !== '' ? $override['body'] : $defaults['body'],
            'variables' => $defaults['variables'],
            'isCustom'  => $override !== null,
        ]);
    }

    public function saveTemplate(Request $request): void
    {
        $name = $this->templateName($request);
        $subject = strip_tags((string) ($request->input('subject', '') ?? ''));
        $body = (string) ($request->input('body', '') ?? '');
        if ($body !== strip_tags($body)) {
            $body = HtmlSanitizer::clean($body);
        }
        if (trim($body) === '') {
            JsonAdmin::fail('Le corps du modèle ne peut pas être vide.', 422);
        }
        MailTemplate::save($name, mb_substr($subject, 0, 255), $body);
        Audit::log('automations.template_save', 'settings', null, ['template' => $name]);
        Response::json(['message' => 'Modèle « ' . HtmlAutomations::TEMPLATES[$name]['label'] . ' » personnalisé et enregistré.']);
    }

    public function resetTemplate(Request $request): void
    {
        $name = $this->templateName($request);
        $existed = MailTemplate::reset($name);
        Audit::log('automations.template_reset', 'settings', null, ['template' => $name, 'existed' => $existed]);
        Response::json(['message' => $existed
            ? 'Modèle « ' . HtmlAutomations::TEMPLATES[$name]['label'] . ' » réinitialisé : le rendu par défaut est de nouveau utilisé.'
            : 'Ce modèle utilisait déjà le rendu par défaut.']);
    }

    public function testMail(Request $request): void
    {
        $to = mb_strtolower($request->input('test_email', '') ?? '');
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            JsonAdmin::fail('Adresse e-mail invalide : saisissez une adresse valide pour le test.', 422);
        }
        $mailData = ['sent_by' => Auth::user()['name'] ?? 'Admin'];
        $html = Mailer::template('test', $mailData);
        $subject = Mailer::subjectFor('test', $mailData, 'E-mail de test — PROCOPE Admin');
        $error = Mailer::sendNow($to, $subject, $html, 'test', null);
        Audit::log('automations.test_mail', 'settings', null, ['to' => $to, 'sent' => $error === null]);
        if ($error !== null) {
            JsonAdmin::fail("Échec de l'envoi du test : " . $error, 502);
        }
        Response::json(['message' => 'E-mail de test envoyé à ' . $to . '. Vérifiez la boîte de réception.']);
    }

    private function templateName(Request $request): string
    {
        $name = (string) ($request->params['name'] ?? '');
        if (!array_key_exists($name, HtmlAutomations::TEMPLATES)) {
            JsonAdmin::fail('Modèle introuvable.', 404);
        }
        return $name;
    }
}
