<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\JobApplication;
use App\Models\JobOffer;
use App\Models\JobOfferImage;
use App\Services\Audit;
use App\Services\JobNotifier;
use App\Services\Mailer;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class JobOffersController
{
    public function index(Request $request): void
    {
        Response::json(JobOffer::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $offer = JobOffer::find((int) $request->params['id']) ?: JsonAdmin::fail('Offre introuvable.', 404);
        Response::json([
            'offer'      => $offer,
            'images'     => JobOfferImage::allForOffer((int) $offer['id']),
            'recipients' => count(JobNotifier::recipients()),
        ]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        $id = JobOffer::create($data);
        $notice = $this->handleImageUploads($request, $id);
        Audit::log('job_offer.create', 'job_offer', $id, ['title' => $data['title']]);
        $announced = '';
        if ($data['is_published'] === 1 && Mailer::autoEnabled('offre_publiee')) {
            $offer = JobOffer::find($id);
            [$sent, $total] = JobNotifier::sendPublication($offer);
            Audit::log('job_offer.announce', 'job_offer', $id, [
                'mode' => 'auto', 'destinataires' => $total, 'envoyes' => $sent,
            ]);
            if ($total > 0) {
                $announced = " Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total.";
            }
        }
        Response::json(['message' => 'Offre créée.' . $notice . $announced, 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        $offer = JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        $data = $this->validated($request, $id);
        JobOffer::update($id, $data);
        Audit::log('job_offer.update', 'job_offer', $id, ['title' => $data['title']]);
        $notice = '';
        $wasPublished = (int) $offer['is_published'] === 1;
        $nowPublished = $data['is_published'] === 1;
        if (!$wasPublished && $nowPublished) {
            $notice = $this->autoAnnounce($id);
        } elseif ($wasPublished && $nowPublished
            && strtotime($data['closes_at']) > strtotime((string) $offer['closes_at'])) {
            $notice = $this->handleProlongation($id, $data['closes_at']);
        }
        Response::json(['message' => 'Offre mise à jour.' . $notice]);
    }

    public function publish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $offer = JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        $publish = !(int) $offer['is_published'];
        JobOffer::setPublished($id, $publish);
        Audit::log($publish ? 'job_offer.publish' : 'job_offer.unpublish', 'job_offer', $id, [
            'title' => $offer['title'],
        ]);
        $notice = $publish ? $this->autoAnnounce($id) : '';
        Response::json(['message' => ($publish ? 'Offre publiée.' : 'Offre dépubliée.') . $notice]);
    }

    public function archive(Request $request): void
    {
        $id = (int) $request->params['id'];
        $offer = JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        if (!empty($offer['archived_at'])) {
            JsonAdmin::fail('Cette offre est déjà archivée.', 422);
        }
        JobOffer::archive($id);
        Audit::log('job_offer.archive', 'job_offer', $id, ['title' => $offer['title']]);
        Response::json(['message' => 'Offre archivée (et dépubliée).']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $offer = JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        foreach (JobApplication::allForOffer($id) as $application) {
            Uploader::deleteCv($application['cv_path'] ?? null);
        }
        foreach (JobOfferImage::allForOffer($id) as $image) {
            Uploader::deleteOffreImage($image['path']);
        }
        JobOffer::delete($id);
        Audit::log('job_offer.delete', 'job_offer', $id, ['title' => $offer['title']]);
        Response::json(['message' => 'Offre supprimée (candidatures et CV associés inclus).']);
    }

    public function announce(Request $request): void
    {
        $id = (int) $request->params['id'];
        $offer = JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        if (!(int) $offer['is_published']) {
            JsonAdmin::fail('Impossible d\'annoncer une offre non publiée.', 422);
        }
        [$sent, $total, $lastError] = JobNotifier::sendPublication($offer, true);
        Audit::log('job_offer.announce', 'job_offer', $id, [
            'mode' => 'manuel', 'destinataires' => $total, 'envoyes' => $sent,
        ]);
        if ($total === 0) {
            JsonAdmin::fail('Aucun destinataire avec e-mail : aucune annonce envoyée.', 422);
        }
        if ($sent !== $total) {
            JsonAdmin::fail("Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '')
                . " sur $total. Dernière erreur : " . ($lastError ?? 'inconnue'), 502);
        }
        Response::json(['message' => "Annonce de l'offre envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . '.']);
    }

    public function runReminders(Request $request): void
    {
        $processed = JobNotifier::processDueReminders(true);
        if (!$processed) {
            Response::json(['message' => 'Aucun rappel dû : aucune offre publiée n\'arrive à échéance dans les '
                . JobOffer::REMINDER_DAYS . ' prochains jours (ou les rappels ont déjà été envoyés).']);
        }
        $parts = [];
        foreach ($processed as $title => [$sent, $total]) {
            $parts[] = "« $title » : $sent/$total";
        }
        Response::json(['message' => count($processed) . ' rappel' . (count($processed) > 1 ? 's' : '')
            . ' traité' . (count($processed) > 1 ? 's' : '') . ' — ' . implode(' · ', $parts) . '.']);
    }

    public function uploadImages(Request $request): void
    {
        $id = (int) $request->params['id'];
        JobOffer::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        $notice = $this->handleImageUploads($request, $id);
        if ($notice === '') {
            JsonAdmin::fail('Aucun fichier sélectionné.', 422);
        }
        Response::json(['message' => trim($notice)]);
    }

    public function setMainImage(Request $request): void
    {
        $id = (int) $request->params['id'];
        $imageId = (int) $request->params['img'];
        $image = JobOfferImage::find($imageId);
        if (!$image || (int) $image['offer_id'] !== $id) {
            JsonAdmin::fail('Affiche introuvable.', 404);
        }
        JobOfferImage::setMain($id, $imageId);
        Audit::log('job_offer.image_main', 'job_offer', $id, ['image_id' => $imageId]);
        Response::json(['message' => 'Affiche principale mise à jour.']);
    }

    public function deleteImage(Request $request): void
    {
        $id = (int) $request->params['id'];
        $imageId = (int) $request->params['img'];
        $image = JobOfferImage::find($imageId);
        if (!$image || (int) $image['offer_id'] !== $id) {
            JsonAdmin::fail('Affiche introuvable.', 404);
        }
        JobOfferImage::delete($imageId);
        Uploader::deleteOffreImage($image['path']);
        JobOfferImage::ensureMain($id);
        Audit::log('job_offer.image_delete', 'job_offer', $id, ['image_id' => $imageId]);
        Response::json(['message' => 'Affiche supprimée.']);
    }

    private function handleImageUploads(Request $request, int $offerId): string
    {
        $files = $request->files('images');
        if (!$files) {
            return '';
        }
        $stored = 0;
        $errors = [];
        foreach ($files as $file) {
            try {
                $image = Uploader::storeOffreImage($file);
                JobOfferImage::create($offerId, $image['path'], $image['mime']);
                $stored++;
            } catch (\RuntimeException $e) {
                $errors[] = ((string) ($file['name'] ?? 'fichier')) . ' : ' . $e->getMessage();
            }
        }
        JobOfferImage::ensureMain($offerId);
        if ($stored > 0) {
            Audit::log('job_offer.images_add', 'job_offer', $offerId, ['ajoutees' => $stored]);
        }
        $notice = $stored > 0 ? " $stored affiche" . ($stored > 1 ? 's' : '') . ' ajoutée' . ($stored > 1 ? 's' : '') . '.' : '';
        if ($errors) {
            $notice .= ' Refusée(s) — ' . implode(' · ', $errors);
        }
        return $notice;
    }

    private function autoAnnounce(int $id): string
    {
        if (!Mailer::autoEnabled('offre_publiee')) {
            return '';
        }
        $offer = JobOffer::find($id);
        [$sent, $total] = JobNotifier::sendPublication($offer);
        Audit::log('job_offer.announce', 'job_offer', $id, [
            'mode' => 'auto', 'destinataires' => $total, 'envoyes' => $sent,
        ]);
        return $total > 0 ? " Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total." : '';
    }

    private function handleProlongation(int $id, string $newClosesAt): string
    {
        if (strtotime($newClosesAt) > time() + JobOffer::REMINDER_DAYS * 86400) {
            JobOffer::resetReminder($id);
        }
        if (!Mailer::autoEnabled('offre_prolongee')) {
            return '';
        }
        $offer = JobOffer::find($id);
        [$sent, $total] = JobNotifier::sendProlongation($offer);
        Audit::log('job_offer.prolong', 'job_offer', $id, [
            'mode' => 'auto', 'closes_at' => $newClosesAt, 'destinataires' => $total, 'envoyes' => $sent,
        ]);
        return $total > 0 ? " E-mail « offre prolongée » envoyé à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total." : '';
    }

    private function validated(Request $request, ?int $id = null): array
    {
        $title = $request->input('title', '');
        if ($title === '') {
            JsonAdmin::fail('Le titre est obligatoire.', 422);
        }
        $closesAt = JsonAdmin::datetimeOrNull($request->input('closes_at'));
        if (!$closesAt) {
            JsonAdmin::fail('La date de clôture est obligatoire.', 422);
        }
        $contractType = $request->input('contract_type', 'Autre');
        if (!in_array($contractType, JobOffer::CONTRACT_TYPES, true)) {
            $contractType = 'Autre';
        }
        $slug = JsonAdmin::slugify($request->input('slug', '') ?: $title, 'offre');
        $existing = JobOffer::findBySlug($slug);
        if ($existing && (int) $existing['id'] !== (int) $id) {
            $slug .= '-' . time();
        }
        return [
            'title'         => mb_substr($title, 0, 200),
            'slug'          => mb_substr($slug, 0, 200),
            'description'   => $request->input('description') ?: null,
            'location'      => mb_substr($request->input('location', '') ?? '', 0, 255) ?: null,
            'contract_type' => $contractType,
            'salary'        => mb_substr($request->input('salary', '') ?? '', 0, 100) ?: null,
            'closes_at'     => $closesAt,
            'is_published'  => $request->input('is_published') === '1' ? 1 : 0,
        ];
    }
}
