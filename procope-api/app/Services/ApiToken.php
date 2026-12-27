<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Env;
use App\Models\User;

/** Jetons Bearer pour la console admin JSON. */
final class ApiToken
{
    private const TTL_SECONDS = 60 * 60 * 24 * 7;

    public static function issue(array $user): string
    {
        self::ensureTable();
        $plain = bin2hex(random_bytes(32));
        Database::run(
            'INSERT INTO admin_api_tokens (user_id, is_root, token_hash, expires_at, created_at)
             VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND), NOW())',
            [
                (int) ($user['id'] ?? 0),
                !empty($user['is_root']) ? 1 : 0,
                hash('sha256', $plain),
                self::TTL_SECONDS,
            ]
        );
        return $plain;
    }

    public static function userFromToken(string $token): ?array
    {
        if ($token === '') {
            return null;
        }
        self::ensureTable();
        self::purgeExpired();
        $row = Database::run(
            'SELECT user_id, is_root FROM admin_api_tokens
              WHERE token_hash = ? AND expires_at > NOW() LIMIT 1',
            [hash('sha256', $token)]
        )->fetch();
        if (!$row) {
            return null;
        }
        if ((int) $row['is_root'] === 1) {
            return [
                'id'        => 0,
                'email'     => Env::get('ROOT_ADMIN_USERNAME', 'root') ?? 'root',
                'name'      => 'Super admin (racine)',
                'role'      => 'super_admin',
                'is_active' => 1,
                'is_root'   => 1,
            ];
        }
        $user = User::find((int) $row['user_id']);
        if (!$user || !(int) $user['is_active']) {
            return null;
        }
        return [
            'id'        => (int) $user['id'],
            'email'     => $user['email'],
            'name'      => $user['name'],
            'role'      => $user['role'],
            'is_active' => (int) $user['is_active'],
        ];
    }

    public static function revoke(string $token): void
    {
        if ($token === '') {
            return;
        }
        self::ensureTable();
        Database::run('DELETE FROM admin_api_tokens WHERE token_hash = ?', [hash('sha256', $token)]);
    }

    public static function publicUser(array $user): array
    {
        return [
            'id'    => (int) ($user['id'] ?? 0),
            'email' => (string) ($user['email'] ?? ''),
            'name'  => (string) ($user['name'] ?? ''),
            'role'  => (string) ($user['role'] ?? ''),
        ];
    }

    private static function ensureTable(): void
    {
        Database::pdo()->exec(
            'CREATE TABLE IF NOT EXISTS admin_api_tokens (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                user_id INT UNSIGNED NOT NULL DEFAULT 0,
                is_root TINYINT(1) NOT NULL DEFAULT 0,
                token_hash CHAR(64) NOT NULL,
                expires_at DATETIME NOT NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uq_admin_api_tokens_hash (token_hash),
                KEY idx_admin_api_tokens_expires (expires_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
        );
    }

    private static function purgeExpired(): void
    {
        if (random_int(1, 20) === 1) {
            Database::run('DELETE FROM admin_api_tokens WHERE expires_at <= NOW()');
        }
    }
}
