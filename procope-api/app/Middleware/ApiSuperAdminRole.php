<?php

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;
use App\Services\Auth;

final class ApiSuperAdminRole
{
    public function handle(Request $request): void
    {
        if (!Auth::isAtLeast('super_admin')) {
            Response::json(['error' => 'Droits insuffisants (rôle super admin requis).'], 403);
        }
    }
}
