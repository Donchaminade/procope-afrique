<?php

namespace App\Controllers\Api\Admin;

use App\Core\Env;
use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\Inscription;
use App\Models\JobApplication;
use App\Models\ProjectApplication;
use App\Services\Audit;
use App\Services\Mailer;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class FormationsController
{
    public function index(Request $request): void
    {
        Response::json(Formation::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function options(Request $request): void
    {
        Response::json(['formations' => Formation::allForGallerySelect()]);
    }

    public function show(Request $request): void
    {
        $formation = Formation::find((int) $request->params['id']) ?: JsonAdmin::fail('Formation introuvable.', 404);
        Response::json([
            'formation'        => $formation,
            'slots'            => Formation::slots((int) $formation['id']),
            'pastParticipants' => empty($formation['archived_at'])
                ? count(self::announcementRecipients((int) $formation['id']))
                : 0,
        ]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        $id = Formation::create($data);
        Formation::replaceSlots($id, $this->slotsFromRequest($request));
        $this->handleAffiche($request, $id, null);
        Audit::log('formation.create', 'formation', $id, ['titre' => $data['titre']]);

        $announced = '';
        if ($data['inscriptions_ouvertes'] === 1 && Mailer::autoEnabled('nouvelle_formation')) {
            [$sent, $total] = $this->sendAnnouncement($id, false);
            if ($total > 0) {
                $announced = " Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total.";
            }
        }
        Response::json(['message' => 'Formation créée.' . $announced, 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id) ?: JsonAdmin::fail('Formation introuvable.', 404);
        $data = $this->validated($request);
        Formation::update($id, $data);
        Formation::replaceSlots($id, $this->slotsFromRequest($request));
        $this->handleAffiche($request, $id, $formation['affiche_path'] ?? null);
        Audit::log('formation.update', 'formation', $id, ['titre' => $data['titre']]);
        Response::json(['message' => 'Formation mise à jour.']);
    }

    public function toggle(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id) ?: JsonAdmin::fail('Formation introuvable.', 404);
        $open = !(int) $formation['inscriptions_ouvertes'];
        Formation::setOpen($id, $open);
        Audit::log($open ? 'formation.open' : 'formation.close', 'formation', $id);
        Response::json(['message' => $open ? 'Inscriptions ouvertes.' : 'Inscriptions fermées.']);
    }

    public function archive(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id) ?: JsonAdmin::fail('Formation introuvable.', 404);
        if (!empty($formation['archived_at'])) {
            JsonAdmin::fail('Cette formation est déjà archivée.', 422);
        }
        Formation::archive($id);
        Audit::log('formation.archive', 'formation', $id, ['titre' => $formation['titre']]);
        Response::json(['message' => 'Formation archivée. Retrouvez-la dans la page Archives.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id) ?: JsonAdmin::fail('Formation introuvable.', 404);
        if (Formation::countInscriptions($id) > 0) {
            JsonAdmin::fail('Impossible de supprimer : des inscriptions existent pour cette formation. Fermez-la plutôt.', 422);
        }
        Formation::delete($id);
        Uploader::deleteAffiche($formation['affiche_path'] ?? null);
        Audit::log('formation.delete', 'formation', $id, ['titre' => $formation['titre']]);
        Response::json(['message' => 'Formation supprimée.']);
    }

    public function announce(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id) ?: JsonAdmin::fail('Formation introuvable.', 404);
        if (!empty($formation['archived_at'])) {
            JsonAdmin::fail('Impossible d\'annoncer une formation archivée.', 422);
        }
        [$sent, $total, $lastError] = $this->sendAnnouncement($id, true);
        if ($total === 0) {
            JsonAdmin::fail('Aucun destinataire avec e-mail (anciens participants ou candidats) : aucune annonce envoyée.', 422);
        }
        if ($sent === $total) {
            Response::json(['message' => "Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . '.']);
        }
        JsonAdmin::fail("Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '')
            . " sur $total. Dernière erreur : " . ($lastError ?? 'inconnue'), 502);
    }

    private static function announcementRecipients(int $excludeFormationId): array
    {
        $emails = array_merge(
            Inscription::pastParticipantEmails($excludeFormationId),
            JobApplication::allEmails(),
            ProjectApplication::allEmails()
        );
        $emails = array_values(array_unique(array_map('mb_strtolower', $emails)));
        sort($emails);
        return $emails;
    }

    private function sendAnnouncement(int $formationId, bool $force): array
    {
        $formation = Formation::find($formationId);
        if (!$formation) {
            return [0, 0, null];
        }
        $recipients = self::announcementRecipients($formationId);
        if (!$recipients) {
            return [0, 0, null];
        }
        $afficheUrl = null;
        if (!empty($formation['affiche_path'])) {
            $afficheUrl = rtrim((string) Env::get('APP_URL', ''), '/')
                . '/uploads/affiches/' . rawurlencode($formation['affiche_path']);
        }
        $mailData = [
            'formation'   => $formation,
            'slots'       => Formation::slots($formationId),
            'affiche_url' => $afficheUrl,
            'cta_url'     => rtrim((string) Env::get('SITE_URL', 'https://procopeafrique.org'), '/')
                . '/candidature.html#former',
        ];
        $html = Mailer::template('annonce', $mailData);
        $subject = Mailer::subjectFor('annonce', $mailData, 'Nouvelle formation PROCOPE — ' . $formation['titre']);
        $sent = 0;
        $lastError = null;
        foreach ($recipients as $to) {
            if ($force) {
                $error = Mailer::sendNow($to, $subject, $html, 'annonce_formation', null);
                if ($error === null) {
                    $sent++;
                } else {
                    $lastError = $error;
                }
            } elseif (Mailer::send($to, $subject, $html, 'annonce_formation', null)) {
                $sent++;
            }
        }
        Audit::log('formation.announce', 'formation', $formationId, [
            'mode'          => $force ? 'manuel' : 'auto',
            'destinataires' => count($recipients),
            'envoyes'       => $sent,
        ]);
        return [$sent, count($recipients), $lastError];
    }

    private function handleAffiche(Request $request, int $id, ?string $oldPath): void
    {
        $file = $request->file('affiche');
        if (!$file) {
            return;
        }
        try {
            $affiche = Uploader::storeAffiche($file);
        } catch (\RuntimeException $e) {
            JsonAdmin::fail('Formation enregistrée, mais affiche refusée : ' . $e->getMessage(), 422);
        }
        Formation::setAffiche($id, $affiche['path'], $affiche['mime']);
        Uploader::deleteAffiche($oldPath);
    }

    private function validated(Request $request): array
    {
        $titre = $request->input('titre', '');
        if ($titre === '') {
            JsonAdmin::fail('Le titre est obligatoire.', 422);
        }
        $slug = $request->input('slug', '') ?: JsonAdmin::slugify($titre, 'formation');
        $placesMax = $request->input('places_max', '');
        $prix = (float) str_replace([' ', ','], ['', '.'], $request->input('prix', '0') ?? '0');
        return [
            'titre'                 => mb_substr($titre, 0, 200),
            'slug'                  => mb_substr(JsonAdmin::slugify($slug, 'formation'), 0, 200),
            'intro'                 => $request->input('intro') ?: null,
            'programme'             => $request->input('programme') ?: null,
            'prix'                  => max(0, $prix),
            'devise'                => $request->input('devise', 'XOF') ?: 'XOF',
            'lieu'                  => $request->input('lieu') ?: null,
            'places_max'            => $placesMax !== '' && $placesMax !== null ? max(1, (int) $placesMax) : null,
            'inscriptions_ouvertes' => $request->input('inscriptions_ouvertes') === '1' ? 1 : 0,
            'ouverte_du'            => JsonAdmin::datetimeOrNull($request->input('ouverte_du')),
            'ouverte_au'            => JsonAdmin::datetimeOrNull($request->input('ouverte_au')),
            'message_fermeture'     => $request->input('message_fermeture') ?: null,
            'contact_phone'         => $request->input('contact_phone') ?: null,
        ];
    }

    private function slotsFromRequest(Request $request): array
    {
        $labels = $request->inputArray('slot_label');
        $starts = $request->inputArray('slot_start');
        $ends   = $request->inputArray('slot_end');
        $slots = [];
        foreach ($labels as $index => $label) {
            $label = trim((string) $label);
            $start = JsonAdmin::datetimeOrNull($starts[$index] ?? null);
            $end   = JsonAdmin::datetimeOrNull($ends[$index] ?? null);
            if ($label === '' || !$start || !$end) {
                continue;
            }
            $slots[] = ['label' => mb_substr($label, 0, 150), 'starts_at' => $start, 'ends_at' => $end];
        }
        return $slots;
    }
}
