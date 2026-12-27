<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\Formation;
use App\Models\Inscription;
use App\Support\JsonAdmin;

final class PaymentsFollowupController
{
    public function index(Request $request): void
    {
        $filter = (string) ($request->input('filter', 'all') ?? 'all');
        if (!in_array($filter, ['all', 'partial', 'paid', 'unpaid'], true)) {
            $filter = 'all';
        }
        $result = Inscription::paymentFollowup([
            'filter'       => $filter,
            'formation_id' => (int) ($request->input('formation_id', '') ?? 0) ?: null,
            'q'            => $request->input('q', '') ?: null,
        ], JsonAdmin::page($request->input('page', '1')));

        Response::json($result + ['formations' => Formation::allForFilter()]);
    }
}
