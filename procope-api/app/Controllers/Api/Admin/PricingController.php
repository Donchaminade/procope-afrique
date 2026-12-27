<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\PricingPlan;
use App\Services\Audit;
use App\Support\JsonAdmin;

final class PricingController
{
    public function index(Request $request): void
    {
        Response::json(['rows' => PricingPlan::all()]);
    }

    public function show(Request $request): void
    {
        $row = PricingPlan::find((int) $request->params['id'])
            ?: JsonAdmin::fail('Offre introuvable.', 404);
        Response::json(['plan' => $row]);
    }

    public function store(Request $request): void
    {
        $data = $this->validated($request);
        $id = PricingPlan::create($data);
        Audit::log('pricing.create', 'pricing_plan', $id, ['title' => $data['title']]);
        Response::json(['message' => 'Offre créée.', 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        PricingPlan::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        $data = $this->validated($request);
        PricingPlan::update($id, $data);
        Audit::log('pricing.update', 'pricing_plan', $id, ['title' => $data['title']]);
        Response::json(['message' => 'Offre mise à jour.']);
    }

    public function toggle(Request $request): void
    {
        $id = (int) $request->params['id'];
        $row = PricingPlan::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        PricingPlan::toggle($id);
        Audit::log('pricing.toggle', 'pricing_plan', $id);
        $active = !(int) $row['is_active'];
        Response::json(['message' => $active ? 'Offre activée.' : 'Offre désactivée.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        PricingPlan::find($id) ?: JsonAdmin::fail('Offre introuvable.', 404);
        PricingPlan::delete($id);
        Audit::log('pricing.delete', 'pricing_plan', $id);
        Response::json(['message' => 'Offre supprimée.']);
    }

    private function validated(Request $request): array
    {
        $title = trim((string) ($request->input('title') ?? ''));
        $price = trim((string) ($request->input('price') ?? ''));
        if (mb_strlen($title) < 2) {
            JsonAdmin::fail('Le nom de l\'offre est obligatoire.', 422);
        }
        if ($price === '') {
            JsonAdmin::fail('Le prix est obligatoire.', 422);
        }

        $json = $request->json();
        $features = [];
        if (isset($json['features']) && is_array($json['features'])) {
            $features = $json['features'];
        } else {
            $raw = (string) ($request->input('features') ?? '');
            $features = preg_split('/\r\n|\r|\n/', $raw) ?: [];
        }

        $ctaUrl = trim((string) ($request->input('cta_url') ?? ''));
        if ($ctaUrl !== '' && !preg_match('#^(https?://|mailto:|tel:|/)#i', $ctaUrl) && !str_starts_with($ctaUrl, 'contact.html')) {
            if (!str_contains($ctaUrl, '.html') && !str_starts_with($ctaUrl, 'wa.me')) {
                JsonAdmin::fail('Le lien du bouton doit être une URL, un chemin du site ou un lien WhatsApp.', 422);
            }
        }

        return [
            'title'          => mb_substr($title, 0, 190),
            'subtitle'       => mb_substr(trim((string) ($request->input('subtitle') ?? '')), 0, 255) ?: null,
            'badge'          => mb_substr(trim((string) ($request->input('badge') ?? '')), 0, 80) ?: null,
            'price'          => mb_substr($price, 0, 80),
            'currency'       => mb_substr(trim((string) ($request->input('currency') ?? 'FCFA')) ?: 'FCFA', 0, 20),
            'billing_period' => mb_substr(trim((string) ($request->input('billing_period') ?? '')), 0, 80) ?: null,
            'features'       => PricingPlan::encodeFeatures($features),
            'cta_label'      => mb_substr(trim((string) ($request->input('cta_label') ?? 'Demander un devis')) ?: 'Demander un devis', 0, 120),
            'cta_url'        => $ctaUrl !== '' ? mb_substr($ctaUrl, 0, 500) : null,
            'is_featured'    => in_array((string) ($request->input('is_featured') ?? '0'), ['1', 'true', 'on'], true) ? 1 : 0,
            'sort_order'     => (int) ($request->input('sort_order') ?? '0'),
            'is_active'      => in_array((string) ($request->input('is_active') ?? '1'), ['1', 'true', 'on', ''], true) ? 1 : 0,
        ];
    }
}
