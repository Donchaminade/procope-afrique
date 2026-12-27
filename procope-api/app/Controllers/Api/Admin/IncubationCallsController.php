<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\IncubationCall;
use App\Services\Audit;
use App\Support\JsonAdmin;

final class IncubationCallsController
{
    public function index(Request $request): void
    {
        Response::json(IncubationCall::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $call = IncubationCall::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Appel introuvable.', 404);
        Response::json(['call' => $call]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        $id = IncubationCall::create($data);
        Audit::log('incubation_call.create', 'incubation_call', $id, ['title' => $data['title']]);
        Response::json(['message' => 'Appel à incubation créé.', 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        IncubationCall::find($id) ?: JsonAdmin::fail('Appel introuvable.', 404);
        $data = $this->validated($request, $id);
        IncubationCall::update($id, $data);
        Audit::log('incubation_call.update', 'incubation_call', $id, ['title' => $data['title']]);
        Response::json(['message' => 'Appel mis à jour.']);
    }

    public function publish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $call = IncubationCall::find($id) ?: JsonAdmin::fail('Appel introuvable.', 404);
        $publish = !(int) $call['is_published'];
        IncubationCall::setPublished($id, $publish);
        Audit::log($publish ? 'incubation_call.publish' : 'incubation_call.unpublish', 'incubation_call', $id, [
            'title' => $call['title'],
        ]);
        Response::json(['message' => $publish ? 'Appel publié.' : 'Appel dépublié.']);
    }

    public function archive(Request $request): void
    {
        $id = (int) $request->params['id'];
        $call = IncubationCall::find($id) ?: JsonAdmin::fail('Appel introuvable.', 404);
        IncubationCall::archive($id);
        Audit::log('incubation_call.archive', 'incubation_call', $id, ['title' => $call['title']]);
        Response::json(['message' => 'Appel archivé et dépublié.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $call = IncubationCall::find($id) ?: JsonAdmin::fail('Appel introuvable.', 404);
        IncubationCall::delete($id);
        Audit::log('incubation_call.delete', 'incubation_call', $id, ['title' => $call['title']]);
        Response::json(['message' => 'Appel supprimé. Les dépôts liés deviennent spontanés.']);
    }

    private function validated(Request $request, ?int $id = null): array
    {
        $title = trim((string) ($request->input('title', '') ?? ''));
        if ($title === '') {
            JsonAdmin::fail('Le titre est obligatoire.', 422);
        }
        $opens = JsonAdmin::datetimeOrNull($request->input('opens_at', ''));
        $closes = JsonAdmin::datetimeOrNull($request->input('closes_at', ''));
        if (!$opens || !$closes) {
            JsonAdmin::fail('Indiquez les dates d\'ouverture et de clôture.', 422);
        }
        if (strtotime($closes) <= strtotime($opens)) {
            JsonAdmin::fail('La clôture doit être postérieure à l\'ouverture.', 422);
        }
        $slug = JsonAdmin::slugify($request->input('slug', '') ?: $title, 'appel');
        $existing = IncubationCall::findBySlug($slug);
        if ($existing && (int) $existing['id'] !== (int) $id) {
            $slug .= '-' . time();
        }
        return [
            'title'        => mb_substr($title, 0, 200),
            'slug'         => mb_substr($slug, 0, 200),
            'sector'       => mb_substr(trim((string) ($request->input('sector', '') ?? '')), 0, 190) ?: null,
            'description'  => $request->input('description') ?: null,
            'opens_at'     => $opens,
            'closes_at'    => $closes,
            'is_published' => $request->input('is_published') === '1' ? 1 : 0,
        ];
    }
}
