<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\IncubatedProject;
use App\Models\ProjectApplication;
use App\Models\ProjectImage;
use App\Services\Audit;
use App\Services\Mailer;
use App\Services\ProjectNotifier;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class ProjectsController
{
    public function index(Request $request): void
    {
        Response::json(IncubatedProject::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $project = IncubatedProject::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Projet introuvable.', 404);
        Response::json([
            'project'           => $project,
            'images'            => ProjectImage::allForProject((int) $project['id']),
            'recipients'        => count(ProjectNotifier::recipients()),
            'sourceApplication' => !empty($project['application_id'])
                ? ProjectApplication::find((int) $project['application_id'])
                : null,
        ]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        $id = IncubatedProject::create($data);
        $notice = $this->handleImageUploads($request, $id);
        Audit::log('project.create', 'incubated_project', $id, ['title' => $data['title']]);
        $announced = '';
        if ($data['is_published'] === 1 && Mailer::autoEnabled('projet_publie')) {
            $project = IncubatedProject::find($id);
            [$sent, $total] = ProjectNotifier::sendPublication($project);
            Audit::log('project.announce', 'incubated_project', $id, [
                'mode' => 'auto', 'destinataires' => $total, 'envoyes' => $sent,
            ]);
            if ($total > 0) {
                $announced = " Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total.";
            }
        }
        Response::json(['message' => 'Projet créé.' . $notice . $announced, 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        $project = IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
        $data = $this->validated($request, $id, $project);
        IncubatedProject::update($id, $data);
        Audit::log('project.update', 'incubated_project', $id, ['title' => $data['title']]);
        $notice = '';
        if ((int) $project['is_published'] !== 1 && $data['is_published'] === 1) {
            $notice = $this->autoAnnounce($id);
        }
        Response::json(['message' => 'Projet mis à jour.' . $notice]);
    }

    public function publish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $project = IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
        $publish = !(int) $project['is_published'];
        if ($publish && !$this->canPublish($project)) {
            JsonAdmin::fail('Impossible de publier : le dépôt source n\'est pas retenu (ou a été refusé).', 422);
        }
        IncubatedProject::setPublished($id, $publish);
        Audit::log($publish ? 'project.publish' : 'project.unpublish', 'incubated_project', $id, [
            'title' => $project['title'],
        ]);
        $notice = $publish ? $this->autoAnnounce($id) : '';
        Response::json(['message' => ($publish ? 'Projet publié.' : 'Projet dépublié.') . $notice]);
    }

    public function archive(Request $request): void
    {
        $id = (int) $request->params['id'];
        $project = IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
        if (!empty($project['archived_at'])) {
            JsonAdmin::fail('Ce projet est déjà archivé.', 422);
        }
        IncubatedProject::archive($id);
        Audit::log('project.archive', 'incubated_project', $id, ['title' => $project['title']]);
        Response::json(['message' => 'Projet archivé (et dépublié).']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $project = IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
        foreach (ProjectImage::allForProject($id) as $image) {
            Uploader::deleteProjetImage($image['path']);
        }
        IncubatedProject::delete($id);
        Audit::log('project.delete', 'incubated_project', $id, ['title' => $project['title']]);
        Response::json(['message' => 'Projet supprimé. Le dépôt source, s\'il existe, reste consultable.']);
    }

    public function announce(Request $request): void
    {
        $id = (int) $request->params['id'];
        $project = IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
        if (!(int) $project['is_published'] || !empty($project['archived_at'])) {
            JsonAdmin::fail('Impossible d\'annoncer un projet non publié.', 422);
        }
        [$sent, $total, $lastError] = ProjectNotifier::sendPublication($project, true);
        Audit::log('project.announce', 'incubated_project', $id, [
            'mode' => 'manuel', 'destinataires' => $total, 'envoyes' => $sent,
        ]);
        if ($total === 0) {
            JsonAdmin::fail('Aucun destinataire avec e-mail : aucune annonce envoyée.', 422);
        }
        if ($sent !== $total) {
            JsonAdmin::fail("Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '')
                . " sur $total. Dernière erreur : " . ($lastError ?? 'inconnue'), 502);
        }
        Response::json(['message' => "Annonce du projet envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . '.']);
    }

    public function uploadImages(Request $request): void
    {
        $id = (int) $request->params['id'];
        IncubatedProject::find($id) ?: JsonAdmin::fail('Projet introuvable.', 404);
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
        $image = ProjectImage::find($imageId);
        if (!$image || (int) $image['project_id'] !== $id) {
            JsonAdmin::fail('Affiche introuvable.', 404);
        }
        ProjectImage::setMain($id, $imageId);
        Audit::log('project.image_main', 'incubated_project', $id, ['image_id' => $imageId]);
        Response::json(['message' => 'Affiche principale mise à jour.']);
    }

    public function deleteImage(Request $request): void
    {
        $id = (int) $request->params['id'];
        $imageId = (int) $request->params['img'];
        $image = ProjectImage::find($imageId);
        if (!$image || (int) $image['project_id'] !== $id) {
            JsonAdmin::fail('Affiche introuvable.', 404);
        }
        ProjectImage::delete($imageId);
        Uploader::deleteProjetImage($image['path']);
        ProjectImage::ensureMain($id);
        Audit::log('project.image_delete', 'incubated_project', $id, ['image_id' => $imageId]);
        Response::json(['message' => 'Affiche supprimée.']);
    }

    private function handleImageUploads(Request $request, int $projectId): string
    {
        $files = $request->files('images');
        if (!$files) {
            return '';
        }
        $stored = 0;
        $errors = [];
        foreach ($files as $file) {
            try {
                $image = Uploader::storeProjetImage($file);
                ProjectImage::create($projectId, $image['path'], $image['mime']);
                $stored++;
            } catch (\RuntimeException $e) {
                $errors[] = ((string) ($file['name'] ?? 'fichier')) . ' : ' . $e->getMessage();
            }
        }
        ProjectImage::ensureMain($projectId);
        if ($stored > 0) {
            Audit::log('project.images_add', 'incubated_project', $projectId, ['ajoutees' => $stored]);
        }
        $notice = $stored > 0 ? " $stored affiche" . ($stored > 1 ? 's' : '') . ' ajoutée' . ($stored > 1 ? 's' : '') . '.' : '';
        if ($errors) {
            $notice .= ' Refusée(s) — ' . implode(' · ', $errors);
        }
        return $notice;
    }

    private function autoAnnounce(int $id): string
    {
        if (!Mailer::autoEnabled('projet_publie')) {
            return '';
        }
        $project = IncubatedProject::find($id);
        [$sent, $total] = ProjectNotifier::sendPublication($project);
        Audit::log('project.announce', 'incubated_project', $id, [
            'mode' => 'auto', 'destinataires' => $total, 'envoyes' => $sent,
        ]);
        return $total > 0 ? " Annonce envoyée à $sent destinataire" . ($sent > 1 ? 's' : '') . " sur $total." : '';
    }

    private function canPublish(array $project): bool
    {
        if (empty($project['application_id'])) {
            return true;
        }
        $application = ProjectApplication::find((int) $project['application_id']);
        return $application && $application['statut'] === 'retenue';
    }

    private function validated(Request $request, ?int $id = null, ?array $existing = null): array
    {
        $title = $request->input('title', '');
        if ($title === '') {
            JsonAdmin::fail('Le titre est obligatoire.', 422);
        }
        $stage = $request->input('stage', 'idee');
        if (!in_array($stage, IncubatedProject::STAGES, true)) {
            $stage = 'idee';
        }
        $yearRaw = trim((string) ($request->input('year', '') ?? ''));
        $year = null;
        if ($yearRaw !== '') {
            $year = (int) $yearRaw;
            if ($year < 1990 || $year > 2100) {
                JsonAdmin::fail('L\'année doit être comprise entre 1990 et 2100.', 422);
            }
        }
        $slug = JsonAdmin::slugify($request->input('slug', '') ?: $title, 'projet');
        $slugClash = IncubatedProject::findBySlug($slug);
        if ($slugClash && (int) $slugClash['id'] !== (int) $id) {
            $slug .= '-' . time();
        }
        $website = trim((string) ($request->input('website', '') ?? ''));
        if ($website !== '' && !preg_match('#^https?://#i', $website)) {
            $website = 'https://' . $website;
        }
        $data = [
            'title'        => mb_substr($title, 0, 200),
            'slug'         => mb_substr($slug, 0, 200),
            'pitch'        => $request->input('pitch') ?: null,
            'description'  => $request->input('description') ?: null,
            'sector'       => mb_substr($request->input('sector', '') ?? '', 0, 190) ?: null,
            'stage'        => $stage,
            'country'      => mb_substr($request->input('country', '') ?? '', 0, 120) ?: null,
            'year'         => $year,
            'website'      => mb_substr($website, 0, 255) ?: null,
            'socials'      => $request->input('socials') ?: null,
            'is_published' => $request->input('is_published') === '1' ? 1 : 0,
        ];
        if ($data['is_published'] === 1 && $existing && !$this->canPublish($existing)) {
            JsonAdmin::fail('Impossible de publier : le dépôt source n\'est pas retenu.', 422);
        }
        return $data;
    }
}
