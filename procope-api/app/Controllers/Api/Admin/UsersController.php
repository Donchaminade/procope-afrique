<?php

namespace App\Controllers\Api\Admin;

use App\Core\Request;
use App\Core\Response;
use App\Models\User;
use App\Services\Audit;
use App\Services\Auth;
use App\Support\JsonAdmin;

final class UsersController
{
    public function index(Request $request): void
    {
        Response::json(User::paginate(JsonAdmin::page($request->input('page', '1'))));
    }

    public function show(Request $request): void
    {
        $user = User::find((int) $request->params['id']) ?: JsonAdmin::fail('Utilisateur introuvable.', 404);
        unset($user['password_hash']);
        Response::json(['user' => $user]);
    }

    public function store(Request $request): void
    {
        [$email, $name, $role, $password, $error] = $this->validated($request, true);
        if ($error) {
            JsonAdmin::fail($error, 422);
        }
        if (User::findByEmail($email)) {
            JsonAdmin::fail('Un utilisateur avec cet email existe déjà.', 409);
        }
        $id = User::create($email, password_hash($password, PASSWORD_ARGON2ID), $name, $role);
        Audit::log('user.create', 'user', $id, ['email' => $email, 'role' => $role]);
        Response::json(['message' => 'Utilisateur créé.', 'id' => $id], 201);
    }

    public function update(Request $request): void
    {
        $id = (int) $request->params['id'];
        $user = User::find($id) ?: JsonAdmin::fail('Utilisateur introuvable.', 404);
        [$email, $name, $role, $password, $error] = $this->validated($request, false);
        if ($error) {
            JsonAdmin::fail($error, 422);
        }

        $isActive = in_array($request->input('is_active'), ['1', 'true', 'on'], true)
            || $request->input('is_active') === null && (int) $user['is_active'] === 1;
        if ($request->input('is_active') === '0' || $request->input('is_active') === 'false') {
            $isActive = false;
        }

        if ($user['role'] === 'super_admin' && (int) $user['is_active'] === 1
            && ($role !== 'super_admin' || !$isActive)
            && User::countActiveSuperAdmins() <= 1) {
            JsonAdmin::fail('Impossible : il doit rester au moins un super admin actif.', 422);
        }

        $hash = $password !== '' ? password_hash($password, PASSWORD_ARGON2ID) : null;
        User::update($id, $email, $name, $role, $isActive, $hash);
        Audit::log('user.update', 'user', $id, ['email' => $email, 'role' => $role, 'active' => $isActive]);
        Response::json(['message' => 'Utilisateur mis à jour.']);
    }

    public function destroy(Request $request): void
    {
        $id = (int) $request->params['id'];
        $user = User::find($id) ?: JsonAdmin::fail('Utilisateur introuvable.', 404);
        if ($id === (int) Auth::user()['id']) {
            JsonAdmin::fail('Vous ne pouvez pas désactiver votre propre compte.', 422);
        }
        if ($user['role'] === 'super_admin' && (int) $user['is_active'] === 1
            && User::countActiveSuperAdmins() <= 1) {
            JsonAdmin::fail('Impossible : il doit rester au moins un super admin actif.', 422);
        }
        User::deactivate($id);
        Audit::log('user.deactivate', 'user', $id, ['email' => $user['email']]);
        Response::json(['message' => 'Utilisateur désactivé.']);
    }

    /** @return array{0:string,1:string,2:string,3:string,4:?string} */
    private function validated(Request $request, bool $passwordRequired): array
    {
        $email = mb_strtolower($request->input('email', '') ?? '');
        $name = $request->input('name', '') ?? '';
        $role = $request->input('role', 'operator') ?? 'operator';
        $password = $request->raw('password');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return [$email, $name, $role, $password, 'Email invalide.'];
        }
        if ($name === '') {
            return [$email, $name, $role, $password, 'Le nom est obligatoire.'];
        }
        if (!in_array($role, User::ROLES, true)) {
            return [$email, $name, $role, $password, 'Rôle invalide.'];
        }
        if (($passwordRequired || $password !== '') && strlen($password) < 10) {
            return [$email, $name, $role, $password, 'Mot de passe trop court (min 10 caractères).'];
        }
        return [$email, mb_substr($name, 0, 150), $role, $password, null];
    }
}
