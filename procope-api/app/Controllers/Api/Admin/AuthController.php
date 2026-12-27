<?php

namespace App\Controllers\Api\Admin;

use App\Core\Env;
use App\Core\Request;
use App\Core\Response;
use App\Models\User;
use App\Services\ApiToken;
use App\Services\Audit;
use App\Services\Auth;
use App\Services\Security;
use App\Support\JsonAdmin;

final class AuthController
{
    public function login(Request $request): void
    {
        $email = mb_strtolower($request->input('email', '') ?? '');
        $password = $request->raw('password');
        $ip = $request->ip();

        if ($minutes = Security::loginLockedFor($ip, $email)) {
            JsonAdmin::fail("Trop de tentatives. Compte temporairement bloqué, réessayez dans $minutes min.", 429);
        }

        $rootUsername = mb_strtolower(Env::get('ROOT_ADMIN_USERNAME', '') ?? '');
        $rootHash = Env::get('ROOT_ADMIN_PASSWORD_HASH', '') ?? '';
        if ($rootUsername !== '' && $rootHash !== '' && $email === $rootUsername) {
            $valid = password_verify($password, $rootHash);
            Security::recordLoginAttempt($ip, $email, $valid);
            if (!$valid) {
                JsonAdmin::fail('Identifiants invalides.', 401);
            }
            $user = [
                'id'        => 0,
                'email'     => $rootUsername,
                'name'      => 'Super admin (racine)',
                'role'      => 'super_admin',
                'is_active' => 1,
                'is_root'   => 1,
            ];
            Auth::setApiUser($user);
            Audit::log('login', 'user');
            Response::json([
                'token' => ApiToken::issue($user),
                'user'  => ApiToken::publicUser($user),
            ]);
        }

        $user = $email ? User::findByEmail($email) : null;
        $valid = $user
            && (int) $user['is_active'] === 1
            && password_verify($password, $user['password_hash']);

        Security::recordLoginAttempt($ip, $email, (bool) $valid);

        if (!$valid) {
            JsonAdmin::fail('Identifiants invalides.', 401);
        }

        User::touchLogin((int) $user['id']);
        $public = [
            'id'        => (int) $user['id'],
            'email'     => $user['email'],
            'name'      => $user['name'],
            'role'      => $user['role'],
            'is_active' => 1,
        ];
        Auth::setApiUser($public);
        Audit::log('login', 'user', (int) $user['id']);
        Response::json([
            'token' => ApiToken::issue($public),
            'user'  => ApiToken::publicUser($public),
        ]);
    }

    public function me(Request $request): void
    {
        $user = Auth::user();
        if (!$user) {
            JsonAdmin::fail('Authentification requise.', 401);
        }
        Response::json(['user' => ApiToken::publicUser($user)]);
    }

    public function logout(Request $request): void
    {
        $user = Auth::user();
        Audit::log('logout', 'user', !empty($user['id']) ? (int) $user['id'] : null);
        ApiToken::revoke($request->bearerToken());
        Auth::setApiUser(null);
        Response::json(['ok' => true, 'message' => 'Déconnexion réussie.']);
    }

    public function navCounts(Request $request): void
    {
        Response::json([
            'newMessages'          => \App\Models\ContactMessage::countNew(),
            'pendingTestimonials'  => \App\Models\Testimonial::countPending(),
            'pendingPaymentProofs' => (static function (): int {
                try {
                    return \App\Models\InscriptionPaymentProof::pendingCount();
                } catch (\Throwable) {
                    return 0;
                }
            })(),
        ]);
    }
}
