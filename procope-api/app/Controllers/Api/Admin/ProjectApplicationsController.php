<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\AuditLog;
use App\Models\IncubationCall;
use App\Models\IncubatedProject;
use App\Models\ProjectApplication;
use App\Models\ProjectImage;
use App\Services\Audit;
use App\Services\Mailer;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class ProjectApplicationsController
{
    public function indexAll(Request $request): void
    {
        Response::json(ProjectApplication::search($this->filters($request), JsonAdmin::page($request->input('page', '1'))) + [
            'calls' => IncubationCall::allForFilter(),
        ]);
    }

    public function show(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = ProjectApplication::find($id) ?: JsonAdmin::fail('Dépôt introuvable.', 404);
        if ($application['statut'] === 'nouvelle') {
            ProjectApplication::updateStatus($id, 'en_examen');
            Audit::log('project_application.status', 'project_application', $id, [
                'from' => 'nouvelle',
                'to'   => 'en_examen',
                'mode' => 'auto (première ouverture)',
            ]);
            $application['statut'] = 'en_examen';
        }
        Response::json([
            'application' => $application,
            'history'     => AuditLog::forEntity('project_application', $id, ['project_application.status']),
        ]);
    }

    public function fichierMeta(Request $request): void
    {
        $application = ProjectApplication::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Dépôt introuvable.', 404);
        if (!$application['file_path']) {
            JsonAdmin::fail('Aucun pitch deck joint à ce dépôt.', 404);
        }
        Response::json(['application' => $application]);
    }

    public function updateStatus(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = ProjectApplication::find($id) ?: JsonAdmin::fail('Dépôt introuvable.', 404);
        $statut = $request->input('statut', '');
        if (!in_array($statut, ProjectApplication::STATUTS, true)) {
            JsonAdmin::fail('Statut invalide.', 422);
        }
        if ($statut === $application['statut']) {
            Response::json(['message' => 'Statut inchangé : le dépôt est déjà « '
                . ProjectApplication::STATUT_LABELS[$statut] . ' ».']);
        }
        ProjectApplication::updateStatus($id, $statut);
        Audit::log('project_application.status', 'project_application', $id, [
            'from' => $application['statut'],
            'to'   => $statut,
        ]);
        $notice = $this->sendStatusMail($application, $statut);
        Response::json(['message' => 'Statut mis à jour : ' . ProjectApplication::STATUT_LABELS[$statut] . '.' . $notice]);
    }

    public function preparePublish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = ProjectApplication::find($id) ?: JsonAdmin::fail('Dépôt introuvable.', 404);
        if ($application['statut'] !== 'retenue') {
            JsonAdmin::fail('Seuls les dépôts retenus peuvent être publiés sur le site.', 422);
        }
        $existing = IncubatedProject::findByApplicationId($id);
        if ($existing) {
            Response::json([
                'message' => 'Fiche déjà préparée : complétez-la puis publiez.',
                'id'      => (int) $existing['id'],
            ]);
        }
        $title = trim((string) ($application['project_name'] ?: $application['full_name']));
        $slug = JsonAdmin::slugify($title, 'projet');
        if (IncubatedProject::findBySlug($slug)) {
            $slug .= '-' . $id;
        }
        $projectId = IncubatedProject::create([
            'application_id' => $id,
            'title'          => mb_substr($title, 0, 200),
            'slug'           => mb_substr($slug, 0, 200),
            'pitch'          => $application['pitch'],
            'description'    => $application['message'] ?: $application['pitch'],
            'sector'         => $application['sector'],
            'stage'          => 'idee',
            'country'        => 'Togo',
            'year'           => (int) date('Y'),
            'website'        => null,
            'socials'        => null,
            'is_published'   => 0,
        ]);
        ProjectApplication::linkProject($id, $projectId);
        Audit::log('project.create_from_depot', 'incubated_project', $projectId, [
            'application_id' => $id,
            'title'          => $title,
        ]);
        Response::json([
            'message' => 'Fiche préremplie à partir du dépôt. Complétez les infos et les affiches, puis publiez.',
            'id'      => $projectId,
        ]);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = ProjectApplication::find($id) ?: JsonAdmin::fail('Dépôt introuvable.', 404);
        $linked = IncubatedProject::findByApplicationId($id);
        if ($linked) {
            foreach (ProjectImage::allForProject((int) $linked['id']) as $image) {
                Uploader::deleteProjetImage($image['path']);
            }
            IncubatedProject::delete((int) $linked['id']);
        }
        if (!empty($application['file_path'])) {
            Uploader::deletePitch($application['file_path']);
        }
        ProjectApplication::delete($id);
        Audit::log('project_application.delete', 'project_application', $id, [
            'name' => $application['full_name'],
            'linked_project' => $linked['id'] ?? null,
        ]);
        Response::json(['message' => 'Dépôt supprimé' . ($linked ? ' ainsi que la fiche publique liée.' : '.')]);
    }

    private function sendStatusMail(array $application, string $statut): string
    {
        $template = match ($statut) {
            'retenue' => 'depot_retenu',
            'refusee' => 'depot_refuse',
            default   => null,
        };
        if ($template === null || !$application['email'] || !Mailer::autoEnabled($template)) {
            return '';
        }
        $call = !empty($application['call_id'])
            ? IncubationCall::find((int) $application['call_id'])
            : null;
        $mailData = [
            'full_name'    => $application['full_name'],
            'project_name' => $application['project_name'] ?? '',
            'call_title'   => $call['title'] ?? '',
            'project'      => $call,
        ];
        $html = Mailer::template($template, $mailData);
        $subject = Mailer::subjectFor($template, $mailData, $statut === 'retenue'
            ? 'Votre dépôt est retenu — PROCOPE Afrique'
            : 'Suite de votre dépôt — PROCOPE Afrique');
        $sent = Mailer::send($application['email'], $subject, $html, $template, null);
        return $sent ? ' E-mail envoyé au porteur.' : '';
    }

    private function statutFilter(Request $request): ?string
    {
        $statut = (string) ($request->input('statut', '') ?? '');
        return in_array($statut, ProjectApplication::STATUTS, true) ? $statut : null;
    }

    private function filters(Request $request): array
    {
        $raw = $request->input('call_id', '');
        $callId = null;
        if ($raw !== null && $raw !== '') {
            $callId = (int) $raw;
        }
        return array_filter([
            'call_id' => $callId,
            'statut'  => $this->statutFilter($request),
        ], static fn ($v) => $v !== null && $v !== '');
    }
}
