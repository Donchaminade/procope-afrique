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

final class DashboardController
{
    public function index(Request $request): void
    {
        $active = Formation::active();
        $activeId = $active ? (int) $active['id'] : null;
        $latest = Inscription::search([], 1, 8);
        $stats = Inscription::countByStatut($activeId);

        $caActive = $activeId ? Inscription::revenueForFormation($activeId) : 0.0;
        $potentielActive = $active
            ? ($stats['valide'] + $stats['paiement_partiel']) * (float) $active['prix']
            : 0.0;

        $placesRestantes = null;
        if ($active && $active['places_max'] !== null) {
            $taken = Formation::countInscriptions(
                $activeId,
                ['preinscrit', 'preuve_recue', 'valide', 'paiement_partiel']
            );
            $placesRestantes = max(0, (int) $active['places_max'] - $taken);
        }

        Response::json([
            'stats'            => $stats,
            'perDay'           => Inscription::countPerDay(14, $activeId),
            'byGender'         => Inscription::countByGender($activeId),
            'active'           => $active,
            'activeSlots'      => $active ? Formation::slots($activeId) : [],
            'latest'           => $latest['rows'],
            'caTotal'          => Inscription::totalRevenue(),
            'caActive'         => $caActive,
            'resteAEncaisser'  => max(0.0, $potentielActive - $caActive),
            'archivedCount'    => Formation::countArchived(),
            'placesRestantes'  => $placesRestantes,
            'offresPubliees'   => JobOffer::countPublishedOpen(),
            'dossiersTotal'    => JobApplication::countAll(),
            'soonestOffer'     => JobOffer::soonestClosing(),
            'candidatsRetenus' => JobApplication::countWithStatut('retenue'),
            'projetsPublies'   => IncubatedProject::countPublished(),
            'appelsOuverts'    => IncubationCall::countOpenPublished(),
            'depotsTotal'      => ProjectApplication::countAll(),
            'depotsRetenus'    => ProjectApplication::countWithStatut('retenue'),
        ]);
    }
}
