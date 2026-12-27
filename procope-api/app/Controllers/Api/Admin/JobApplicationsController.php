<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\AuditLog;
use App\Models\JobApplication;
use App\Models\JobOffer;
use App\Services\Audit;
use App\Services\JobNotifier;
use App\Services\Mailer;
use App\Support\JsonAdmin;

final class JobApplicationsController
{
    public function index(Request $request): void
    {
        $offer = JobOffer::find((int) $request->params['id']) ?: JsonAdmin::fail('Offre introuvable.', 404);
        $statut = $this->statutFilter($request);
        Response::json(JobApplication::paginateForOffer(
            (int) $offer['id'],
            JsonAdmin::page($request->input('page', '1')),
            $statut
        ) + ['offer' => $offer, 'statut' => $statut]);
    }

    public function indexAll(Request $request): void
    {
        $filters = $this->filters($request);
        Response::json(JobApplication::search($filters, JsonAdmin::page($request->input('page', '1'))) + [
            'offers' => JobOffer::allForFilter(),
        ]);
    }

    public function show(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = JobApplication::find($id) ?: JsonAdmin::fail('Candidature introuvable.', 404);
        if ($application['statut'] === 'nouvelle') {
            JobApplication::updateStatus($id, 'en_examen');
            Audit::log('job_application.status', 'job_application', $id, [
                'from' => 'nouvelle',
                'to'   => 'en_examen',
                'mode' => 'auto (première ouverture)',
            ]);
            $application['statut'] = 'en_examen';
        }
        Response::json([
            'application' => $application,
            'history'     => AuditLog::forEntity('job_application', $id, ['job_application.status']),
        ]);
    }

    public function cvMeta(Request $request): void
    {
        $application = JobApplication::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Candidature introuvable.', 404);
        if (!$application['cv_path']) {
            JsonAdmin::fail('Aucun CV joint à cette candidature.', 404);
        }
        Response::json(['application' => $application]);
    }

    public function updateStatus(Request $request): void
    {
        $id = (int) $request->params['id'];
        $application = JobApplication::find($id) ?: JsonAdmin::fail('Candidature introuvable.', 404);
        $statut = $request->input('statut', '');
        if (!in_array($statut, JobApplication::STATUTS, true)) {
            JsonAdmin::fail('Statut invalide.', 422);
        }
        if ($statut === $application['statut']) {
            Response::json(['message' => 'Statut inchangé : la candidature est déjà « '
                . JobApplication::STATUT_LABELS[$statut] . ' ».']);
        }
        JobApplication::updateStatus($id, $statut);
        Audit::log('job_application.status', 'job_application', $id, [
            'from' => $application['statut'],
            'to'   => $statut,
        ]);
        $notice = $this->sendStatusMail($application, $statut);
        Response::json(['message' => 'Statut mis à jour : ' . JobApplication::STATUT_LABELS[$statut] . '.' . $notice]);
    }

    private function sendStatusMail(array $application, string $statut): string
    {
        $template = match ($statut) {
            'retenue' => 'candidature_retenue',
            'refusee' => 'candidature_refusee',
            default   => null,
        };
        if ($template === null || !$application['email'] || !Mailer::autoEnabled($template)) {
            return '';
        }
        $offer = JobOffer::find((int) $application['offer_id']);
        if (!$offer) {
            return '';
        }
        $mailData = [
            'full_name' => $application['full_name'],
            'offer'     => $offer,
            'cta_url'   => JobNotifier::offerUrl($offer),
        ];
        $html = Mailer::template($template, $mailData);
        $subject = Mailer::subjectFor($template, $mailData, $statut === 'retenue'
            ? 'Votre candidature est retenue — ' . $offer['title']
            : 'Suite de votre candidature — ' . $offer['title']);
        $sent = Mailer::send($application['email'], $subject, $html, $template, null);
        return $sent ? ' E-mail envoyé au candidat.' : '';
    }

    private function statutFilter(Request $request): ?string
    {
        $statut = (string) ($request->input('statut', '') ?? '');
        return in_array($statut, JobApplication::STATUTS, true) ? $statut : null;
    }

    private function filters(Request $request): array
    {
        return array_filter([
            'offer_id' => (int) ($request->input('offer_id', '0') ?? 0) ?: null,
            'statut'   => $this->statutFilter($request),
        ]);
    }
}
