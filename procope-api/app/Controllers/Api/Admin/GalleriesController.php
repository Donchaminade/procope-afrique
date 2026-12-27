<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\FormationGallery;
use App\Models\FormationGalleryImage;
use App\Services\Audit;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class GalleriesController
{
    public function index(Request $request): void
    {
        Response::json(FormationGallery::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $gallery = FormationGallery::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Album introuvable.', 404);
        Response::json([
            'gallery'    => $gallery,
            'images'     => FormationGalleryImage::allForGallery((int) $gallery['id']),
            'formations' => Formation::allForGallerySelect(),
        ]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        if ($data['kind'] === FormationGallery::KIND_AFFICHE && !$request->files('images')) {
            JsonAdmin::fail('L\'image principale de l\'affiche est obligatoire.', 422);
        }
        $id = FormationGallery::create($data);
        $notice = $this->handleImageUploads($request, $id);
        if ($data['kind'] === FormationGallery::KIND_AFFICHE && !FormationGalleryImage::allForGallery($id)) {
            FormationGallery::delete($id);
            JsonAdmin::fail('L\'image principale de l\'affiche est obligatoire.', 422);
        }
        Audit::log('gallery.create', 'formation_gallery', $id, [
            'title' => $data['title'],
            'year'  => $data['year'],
            'kind'  => $data['kind'],
        ]);
        $label = $data['kind'] === FormationGallery::KIND_AFFICHE ? 'Affiche créée.' : 'Album créé.';
        Response::json(['message' => $label . $notice, 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        FormationGallery::find($id) ?: JsonAdmin::fail('Album introuvable.', 404);
        $data = $this->validated($request);
        FormationGallery::update($id, $data);
        Audit::log('gallery.update', 'formation_gallery', $id, [
            'title' => $data['title'],
            'year'  => $data['year'],
        ]);
        Response::json(['message' => $data['kind'] === FormationGallery::KIND_AFFICHE ? 'Affiche mise à jour.' : 'Album mis à jour.']);
    }

    public function uploadImages(Request $request): void
    {
        $id = (int) $request->params['id'];
        FormationGallery::find($id) ?: JsonAdmin::fail('Album introuvable.', 404);
        $notice = $this->handleImageUploads($request, $id);
        if ($notice === '') {
            JsonAdmin::fail('Aucun fichier sélectionné.', 422);
        }
        if (str_contains($notice, 'Refusée')) {
            JsonAdmin::fail(trim($notice), 422);
        }
        Response::json(['message' => trim($notice)]);
    }

    public function deleteImage(Request $request): void
    {
        $id = (int) $request->params['id'];
        $imageId = (int) $request->params['img'];
        $gallery = FormationGallery::find($id) ?: JsonAdmin::fail('Album introuvable.', 404);
        $image = FormationGalleryImage::find($imageId);
        if (!$image || (int) $image['gallery_id'] !== $id) {
            JsonAdmin::fail('Photo introuvable.', 404);
        }
        $remaining = FormationGalleryImage::allForGallery($id);
        if (($gallery['kind'] ?? '') === FormationGallery::KIND_AFFICHE && count($remaining) <= 1) {
            JsonAdmin::fail('Une affiche doit garder au moins une image principale.', 422);
        }
        FormationGalleryImage::delete($imageId);
        Uploader::deleteGalerieImage($image['path']);
        Audit::log('gallery.image_delete', 'formation_gallery', $id, ['image_id' => $imageId]);
        Response::json(['message' => 'Photo supprimée.']);
    }

    public function moveUp(Request $request): void
    {
        $this->move($request, -1);
    }

    public function moveDown(Request $request): void
    {
        $this->move($request, 1);
    }

    public function publish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $gallery = FormationGallery::find($id) ?: JsonAdmin::fail('Album introuvable.', 404);
        $publish = !(int) $gallery['is_published'];
        FormationGallery::setPublished($id, $publish);
        Audit::log($publish ? 'gallery.publish' : 'gallery.unpublish', 'formation_gallery', $id, [
            'title' => $gallery['title'],
        ]);
        Response::json(['message' => $publish ? 'Album publié sur le site.' : 'Album dépublié.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $gallery = FormationGallery::find($id) ?: JsonAdmin::fail('Album introuvable.', 404);
        foreach (FormationGalleryImage::allForGallery($id) as $image) {
            Uploader::deleteGalerieImage($image['path']);
        }
        FormationGallery::delete($id);
        Audit::log('gallery.delete', 'formation_gallery', $id, ['title' => $gallery['title']]);
        Response::json(['message' => 'Album supprimé.']);
    }

    private function move(Request $request, int $direction): void
    {
        $id = (int) $request->params['id'];
        $imageId = (int) $request->params['img'];
        $image = FormationGalleryImage::find($imageId);
        if (!$image || (int) $image['gallery_id'] !== $id) {
            JsonAdmin::fail('Photo introuvable.', 404);
        }
        FormationGalleryImage::move($id, $imageId, $direction);
        Audit::log('gallery.image_reorder', 'formation_gallery', $id, [
            'image_id'  => $imageId,
            'direction' => $direction < 0 ? 'up' : 'down',
        ]);
        Response::json(['message' => 'Ordre mis à jour.']);
    }

    private function handleImageUploads(Request $request, int $galleryId): string
    {
        $files = $request->files('images');
        if (!$files) {
            return '';
        }
        $stored = 0;
        $errors = [];
        foreach ($files as $file) {
            try {
                $image = Uploader::storeGalerieImage($file);
                FormationGalleryImage::create($galleryId, $image['path'], $image['mime']);
                $stored++;
            } catch (\RuntimeException $e) {
                $errors[] = ((string) ($file['name'] ?? 'fichier')) . ' : ' . $e->getMessage();
            }
        }
        if ($stored > 0) {
            Audit::log('gallery.images_add', 'formation_gallery', $galleryId, ['ajoutees' => $stored]);
        }
        $notice = $stored > 0
            ? " $stored photo" . ($stored > 1 ? 's' : '') . ' ajoutée' . ($stored > 1 ? 's' : '') . '.'
            : '';
        if ($errors) {
            $notice .= ' Refusée(s) — ' . implode(' · ', $errors);
        }
        return $notice;
    }

    private function validated(Request $request): array
    {
        $kind = FormationGallery::normalizeKind($request->input('kind', FormationGallery::KIND_PHOTOS));
        $formationIdRaw = trim((string) ($request->input('formation_id', '') ?? ''));
        $formationId = $formationIdRaw !== '' ? (int) $formationIdRaw : null;
        $formation = null;
        if ($formationId) {
            $formation = Formation::find($formationId);
            if (!$formation) {
                JsonAdmin::fail('La formation sélectionnée est introuvable.', 422);
            }
        }
        $title = trim((string) ($request->input('title', '') ?? ''));
        if ($title === '' && $formation) {
            $title = (string) $formation['titre'];
        }
        if ($title === '') {
            JsonAdmin::fail($kind === FormationGallery::KIND_AFFICHE
                ? 'Le titre de l\'affiche est obligatoire (ou choisissez une formation).'
                : 'Le titre de l\'album est obligatoire (ou choisissez une formation).', 422);
        }
        $yearRaw = trim((string) ($request->input('year', '') ?? ''));
        $year = $yearRaw !== '' ? (int) $yearRaw : 0;
        if ($year < 1990 && $formation) {
            $hint = $this->yearMonthFromFormation($formation);
            $year = $hint['year'] ?? $year;
        }
        if ($year < 1990 || $year > 2100) {
            JsonAdmin::fail('L\'année est obligatoire (entre 1990 et 2100).', 422);
        }
        $monthRaw = trim((string) ($request->input('month', '') ?? ''));
        $month = $monthRaw !== '' ? (int) $monthRaw : null;
        if ($month === null && $formation) {
            $hint = $this->yearMonthFromFormation($formation);
            $month = $hint['month'] ?? null;
        }
        if ($month !== null && ($month < 1 || $month > 12)) {
            JsonAdmin::fail('Le mois doit être compris entre 1 et 12.', 422);
        }
        $description = trim((string) ($request->input('description', '') ?? ''));
        return [
            'formation_id' => $formationId,
            'title'        => mb_substr($title, 0, 200),
            'year'         => $year,
            'month'        => $month,
            'description'  => $description !== '' ? $description : null,
            'kind'         => $kind,
            'is_published' => $request->input('is_published') === '1' ? 1 : 0,
        ];
    }

    private function yearMonthFromFormation(array $formation): array
    {
        $slots = Formation::slots((int) $formation['id']);
        $first = $slots[0]['starts_at'] ?? null;
        if (!$first) {
            return ['year' => null, 'month' => null];
        }
        $ts = strtotime((string) $first);
        if ($ts === false) {
            return ['year' => null, 'month' => null];
        }
        return ['year' => (int) date('Y', $ts), 'month' => (int) date('n', $ts)];
    }
}
