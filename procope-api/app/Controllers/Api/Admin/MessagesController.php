<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\ContactMessage;
use App\Models\ContactReply;
use App\Services\Audit;
use App\Services\Auth;
use App\Services\HtmlSanitizer;
use App\Services\Mailer;
use App\Support\JsonAdmin;

final class MessagesController
{
    public function index(Request $request): void
    {
        $filters = [
            'statut' => $request->input('statut', '') ?: null,
            'q'      => $request->input('q', '') ?: null,
        ];
        Response::json(ContactMessage::search($filters, JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $message = ContactMessage::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Message introuvable.', 404);
        if ($message['statut'] === 'nouveau') {
            ContactMessage::updateStatus((int) $message['id'], 'lu');
            $message['statut'] = 'lu';
        }
        Response::json([
            'message' => $message,
            'replies' => ContactReply::allForMessage((int) $message['id']),
        ]);
    }

    public function updateStatus(Request $request): void
    {
        $id = (int) $request->params['id'];
        $message = ContactMessage::find($id) ?: JsonAdmin::fail('Message introuvable.', 404);
        $statut = $request->input('statut', '');
        if (!in_array($statut, ContactMessage::STATUTS, true)) {
            JsonAdmin::fail('Statut invalide.', 422);
        }
        ContactMessage::updateStatus($id, $statut);
        Audit::log('contact_message.status', 'contact_message', $id, [
            'from' => $message['statut'],
            'to'   => $statut,
        ]);
        Response::json(['message' => 'Statut du message mis à jour : ' . ContactMessage::STATUT_LABELS[$statut] . '.']);
    }

    public function reply(Request $request): void
    {
        $id = (int) $request->params['id'];
        $message = ContactMessage::find($id) ?: JsonAdmin::fail('Message introuvable.', 404);
        $to = trim((string) ($message['email'] ?? ''));
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            JsonAdmin::fail('Impossible de répondre : ce message n\'a pas d\'adresse e-mail valide.', 422);
        }
        $subject = trim((string) ($request->input('subject', '') ?? ''));
        if ($subject === '') {
            $orig = trim((string) ($message['subject'] ?? ''));
            $subject = $orig !== '' ? 'Re: ' . $orig : 'Re: votre message à PROCOPE Afrique';
        }
        $subject = mb_substr(strip_tags($subject), 0, 255);
        $body = (string) ($request->input('body', '') ?? '');
        if ($body !== strip_tags($body)) {
            $body = HtmlSanitizer::clean($body);
        } else {
            $body = nl2br(e($body));
        }
        if (trim(strip_tags($body)) === '') {
            JsonAdmin::fail('Le contenu de la réponse ne peut pas être vide.', 422);
        }
        $html = Mailer::template('message_reply', [
            'name'       => $message['name'],
            'reply_html' => $body,
        ]);
        $error = Mailer::sendNow($to, $subject, $html, 'message_reply', null);
        if ($error !== null) {
            JsonAdmin::fail('Échec de l\'envoi : ' . $error, 502);
        }
        $user = Auth::user();
        ContactReply::create([
            'message_id' => $id,
            'subject'    => $subject,
            'body'       => $body,
            'user_id'    => !empty($user['id']) ? (int) $user['id'] : null,
        ]);
        if ($message['statut'] !== 'traite') {
            ContactMessage::updateStatus($id, 'traite');
        }
        Audit::log('contact_message.reply', 'contact_message', $id, [
            'to'      => $to,
            'subject' => $subject,
        ]);
        Response::json(['message' => 'Réponse envoyée à ' . $to . '.']);
    }

    public function previewReply(Request $request): void
    {
        $id = (int) $request->params['id'];
        $message = ContactMessage::find($id) ?: JsonAdmin::fail('Message introuvable.', 404);
        $body = (string) ($request->input('body', '') ?? '');
        if ($body !== strip_tags($body)) {
            $body = HtmlSanitizer::clean($body);
        } else {
            $body = nl2br(e($body));
        }
        if (trim(strip_tags($body)) === '') {
            $body = '<p style="color:#94a3b8;">(Saisissez le contenu de la réponse pour voir l\'aperçu.)</p>';
        }
        $html = Mailer::template('message_reply', [
            'name'       => $message['name'],
            'reply_html' => $body,
        ]);
        header('Content-Type: text/html; charset=utf-8');
        echo $html;
        exit;
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $message = ContactMessage::find($id) ?: JsonAdmin::fail('Message introuvable.', 404);
        ContactMessage::delete($id);
        Audit::log('contact_message.delete', 'contact_message', $id, ['name' => $message['name']]);
        Response::json(['message' => 'Message de ' . $message['name'] . ' supprimé.']);
    }

    public function deleteBatch(Request $request): void
    {
        $ids = array_values(array_unique(array_filter(
            array_map('intval', $request->inputArray('ids')),
            static fn (int $id): bool => $id > 0
        )));
        if (!$ids) {
            JsonAdmin::fail('Aucun message sélectionné.', 422);
        }
        $deleted = ContactMessage::deleteMany($ids);
        Audit::log('contact_message.delete_batch', 'contact_message', null, [
            'ids'     => $ids,
            'deleted' => $deleted,
        ]);
        Response::json(['message' => $deleted . ' message' . ($deleted > 1 ? 's' : '') . ' supprimé' . ($deleted > 1 ? 's' : '') . '.']);
    }
}
