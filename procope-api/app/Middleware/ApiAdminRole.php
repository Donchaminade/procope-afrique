<?php

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;
use App\Services\Auth;

final class ApiAdminRole
{
    public function handle(Request $request): void
    {
        if (!Auth::isAtLeast('admin')) {
            Response::json(['error' => 'Droits insuffisants (rôle admin requis).'], 403);
        }
    }
}
