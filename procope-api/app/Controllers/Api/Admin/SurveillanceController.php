<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\JsonAdmin;

final class SurveillanceController
{
    public function index(Request $request): void
    {
        $filters = [
            'user_id' => (int) ($request->input('user_id', '') ?? 0) ?: null,
            'action'  => $request->input('action', '') ?: null,
            'from'    => $request->input('from', '') ?: null,
            'to'      => $request->input('to', '') ?: null,
        ];
        $result = AuditLog::search($filters, JsonAdmin::page($request->input('page', '1')));
        Response::json($result + [
            'users'   => User::all(),
            'actions' => AuditLog::actions(),
        ]);
    }
}
