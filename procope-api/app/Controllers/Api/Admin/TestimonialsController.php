<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Testimonial;
use App\Services\Audit;
use App\Services\Uploader;
use App\Support\JsonAdmin;

final class TestimonialsController
{
    public function index(Request $request): void
    {
        $filters = [
            'statut' => $request->input('statut', '') ?: null,
            'source' => $request->input('source', '') ?: null,
            'q'      => $request->input('q', '') ?: null,
        ];
        Response::json(Testimonial::search($filters, JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $row = Testimonial::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Témoignage introuvable.', 404);
        Response::json(['testimonial' => $row]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request, true);
        $photo = $this->handlePhoto($request);
        if ($photo) {
            $data['photo_path'] = $photo['path'];
            $data['photo_mime'] = $photo['mime'];
        }
        $id = Testimonial::create($data);
        Audit::log('testimonial.create', 'testimonial', $id, [
            'author' => $data['author_name'],
            'statut' => $data['statut'],
        ]);
        Response::json([
            'message' => $data['statut'] === 'publie'
                ? 'Témoignage créé et publié sur le site.'
                : 'Témoignage enregistré.',
            'id' => $id,
        ], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        $row = Testimonial::find($id) ?: JsonAdmin::fail('Témoignage introuvable.', 404);
        $data = $this->validated($request, false);
        if ($data['statut'] === 'publie' && !empty($row['published_at'])) {
            $data['published_at'] = $row['published_at'];
        }
        $data['photo_path'] = $row['photo_path'];
        $data['photo_mime'] = $row['photo_mime'];
        if ($request->input('remove_photo') === '1' && $row['photo_path']) {
            Uploader::deleteTemoignage($row['photo_path']);
            $data['photo_path'] = null;
            $data['photo_mime'] = null;
        }
        $photo = $this->handlePhoto($request);
        if ($photo) {
            if ($row['photo_path']) {
                Uploader::deleteTemoignage($row['photo_path']);
            }
            $data['photo_path'] = $photo['path'];
            $data['photo_mime'] = $photo['mime'];
        }
        Testimonial::update($id, $data);
        Audit::log('testimonial.update', 'testimonial', $id, [
            'author' => $data['author_name'],
            'statut' => $data['statut'],
        ]);
        Response::json(['message' => 'Témoignage mis à jour.']);
    }

    public function publish(Request $request): void
    {
        $id = (int) $request->params['id'];
        $row = Testimonial::find($id) ?: JsonAdmin::fail('Témoignage introuvable.', 404);
        Testimonial::setStatut($id, 'publie', $row['published_at'] ?: date('Y-m-d H:i:s'));
        Audit::log('testimonial.publish', 'testimonial', $id, [
            'from'   => $row['statut'],
            'author' => $row['author_name'],
        ]);
        Response::json(['message' => 'Témoignage de ' . $row['author_name'] . ' publié sur le site.']);
    }

    public function refuse(Request $request): void
    {
        $id = (int) $request->params['id'];
        $row = Testimonial::find($id) ?: JsonAdmin::fail('Témoignage introuvable.', 404);
        Testimonial::setStatut($id, 'refuse', null);
        Audit::log('testimonial.refuse', 'testimonial', $id, [
            'from'   => $row['statut'],
            'author' => $row['author_name'],
        ]);
        Response::json(['message' => 'Témoignage de ' . $row['author_name'] . ' refusé.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $row = Testimonial::find($id) ?: JsonAdmin::fail('Témoignage introuvable.', 404);
        Uploader::deleteTemoignage($row['photo_path'] ?? null);
        Testimonial::delete($id);
        Audit::log('testimonial.delete', 'testimonial', $id, ['author' => $row['author_name']]);
        Response::json(['message' => 'Témoignage de ' . $row['author_name'] . ' supprimé.']);
    }

    private function validated(Request $request, bool $isCreate): array
    {
        $name = trim((string) ($request->input('author_name', '') ?? ''));
        $email = mb_strtolower(trim((string) ($request->input('author_email', '') ?? '')));
        $role = trim((string) ($request->input('role_title', '') ?? ''));
        $quote = trim((string) ($request->input('quote', '') ?? ''));
        $statut = (string) ($request->input('statut', '') ?? '');
        if (mb_strlen($name) < 2) {
            JsonAdmin::fail('Le nom est obligatoire (2 caractères minimum).', 422);
        }
        if (mb_strlen($quote) < 20) {
            JsonAdmin::fail('Le témoignage est trop court (20 caractères minimum).', 422);
        }
        if (mb_strlen($quote) > 2000) {
            JsonAdmin::fail('Le témoignage est trop long (2000 caractères maximum).', 422);
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            JsonAdmin::fail('Adresse e-mail invalide.', 422);
        }
        if ($statut === '' || !in_array($statut, Testimonial::STATUTS, true)) {
            $statut = $isCreate ? 'publie' : 'en_attente';
        }
        return [
            'author_name'  => mb_substr($name, 0, 150),
            'author_email' => $email !== '' ? mb_substr($email, 0, 190) : null,
            'role_title'   => $role !== '' ? mb_substr($role, 0, 190) : null,
            'quote'        => $quote,
            'source'       => $isCreate ? 'admin' : 'public',
            'statut'       => $statut,
            'published_at' => $statut === 'publie' ? date('Y-m-d H:i:s') : null,
        ];
    }

    private function handlePhoto(Request $request): ?array
    {
        $file = $request->file('photo');
        if (!$file) {
            return null;
        }
        try {
            return Uploader::storeTemoignage($file);
        } catch (\RuntimeException $e) {
            JsonAdmin::fail($e->getMessage(), 422);
        }
    }
}
