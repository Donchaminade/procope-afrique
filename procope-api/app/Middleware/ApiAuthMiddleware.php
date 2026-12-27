<?php

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;
use App\Services\ApiToken;
use App\Services\Auth;

final class ApiAuthMiddleware
{
    public function handle(Request $request): void
    {
        $user = ApiToken::userFromToken($request->bearerToken());
        if ($user === null) {
            Response::json(['error' => 'Authentification requise.'], 401);
        }
        Auth::setApiUser($user);
    }
}
