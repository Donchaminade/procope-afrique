<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\IncubationCall;
use App\Models\IncubatedProject;
use App\Models\Inscription;
use App\Models\JobApplication;
use App\Models\JobOffer;
use App\Models\ProjectApplication;
use App\Services\Audit;
use App\Support\JsonAdmin;

final class ArchivesController
{
    public function index(Request $request): void
    {
        $result = Formation::archivedPaginate(JsonAdmin::page($request->input('page', '1')));
        foreach ($result['rows'] as &$row) {
            $row['slots'] = Formation::slots((int) $row['id']);
        }
        unset($row);
        Response::json($result + [
            'archivedOffers'   => JobOffer::archived(),
            'archivedProjects' => IncubatedProject::archived(),
            'archivedCalls'    => IncubationCall::archived(),
        ]);
    }

    public function show(Request $request): void
    {
        $formation = Formation::find((int) $request->params['id']);
        if (!$formation || empty($formation['archived_at'])) {
            JsonAdmin::fail('Formation archivée introuvable.', 404);
        }
        Response::json([
            'formation'    => $formation,
            'slots'        => Formation::slots((int) $formation['id']),
            'inscriptions' => Inscription::allFiltered(['formation_id' => (int) $formation['id']]),
        ]);
    }

    public function restore(Request $request): void
    {
        $id = (int) $request->params['id'];
        $formation = Formation::find($id);
        if (!$formation || empty($formation['archived_at'])) {
            JsonAdmin::fail('Formation archivée introuvable.', 404);
        }
        Formation::unarchive($id);
        Audit::log('formation.unarchive', 'formation', $id, ['titre' => $formation['titre']]);
        Response::json(['message' => 'Formation restaurée. Elle réapparaît dans la liste des formations (inscriptions fermées).']);
    }

    public function showOffer(Request $request): void
    {
        $offer = $this->archivedOffer($request);
        Response::json([
            'offer'        => $offer,
            'applications' => JobApplication::allForOffer((int) $offer['id']),
        ]);
    }

    public function restoreOffer(Request $request): void
    {
        $offer = $this->archivedOffer($request);
        JobOffer::unarchive((int) $offer['id']);
        Audit::log('job_offer.unarchive', 'job_offer', (int) $offer['id'], ['title' => $offer['title']]);
        Response::json(['message' => 'Offre restaurée. Elle réapparaît dans la liste des offres (non publiée).']);
    }

    public function showProject(Request $request): void
    {
        $project = $this->archivedProject($request);
        Response::json([
            'project'      => $project,
            'applications' => ProjectApplication::allForProject((int) $project['id']),
        ]);
    }

    public function restoreProject(Request $request): void
    {
        $project = $this->archivedProject($request);
        IncubatedProject::unarchive((int) $project['id']);
        Audit::log('project.unarchive', 'incubated_project', (int) $project['id'], ['title' => $project['title']]);
        Response::json(['message' => 'Projet restauré. Il réapparaît dans la liste des projets (non publié).']);
    }

    public function restoreCall(Request $request): void
    {
        $call = IncubationCall::find((int) $request->params['id']);
        if (!$call || empty($call['archived_at'])) {
            JsonAdmin::fail('Appel archivé introuvable.', 404);
        }
        IncubationCall::unarchive((int) $call['id']);
        Audit::log('incubation_call.unarchive', 'incubation_call', (int) $call['id'], [
            'title' => $call['title'],
        ]);
        Response::json(['message' => 'Appel restauré. Il réapparaît dans la liste (non publié).']);
    }

    private function archivedOffer(Request $request): array
    {
        $offer = JobOffer::find((int) $request->params['id']);
        if (!$offer || empty($offer['archived_at'])) {
            JsonAdmin::fail('Offre archivée introuvable.', 404);
        }
        return $offer;
    }

    private function archivedProject(Request $request): array
    {
        $project = IncubatedProject::find((int) $request->params['id']);
        if (!$project || empty($project['archived_at'])) {
            JsonAdmin::fail('Projet archivé introuvable.', 404);
        }
        return $project;
    }
}
