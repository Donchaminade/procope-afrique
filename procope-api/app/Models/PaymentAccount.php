<?php

namespace App\Models;

use App\Core\Database;

final class PaymentAccount
{
    public static function all(): array
    {
        return Database::run(
            'SELECT * FROM payment_accounts ORDER BY sort_order ASC, id ASC'
        )->fetchAll();
    }

    public static function active(): array
    {
        return Database::run(
            'SELECT * FROM payment_accounts WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        )->fetchAll();
    }

    public static function find(int $id): ?array
    {
        return Database::run('SELECT * FROM payment_accounts WHERE id = ?', [$id])->fetch() ?: null;
    }

    public static function create(array $d): int
    {
        Database::run(
            'INSERT INTO payment_accounts (label, account_number, holder_name, is_active, sort_order)
             VALUES (?, ?, ?, ?, ?)',
            [
                $d['label'],
                $d['account_number'],
                $d['holder_name'],
                $d['is_active'],
                $d['sort_order'],
            ]
        );
        return (int) Database::pdo()->lastInsertId();
    }

    public static function update(int $id, array $d): void
    {
        Database::run(
            'UPDATE payment_accounts
                SET label = ?, account_number = ?, holder_name = ?, is_active = ?, sort_order = ?
              WHERE id = ?',
            [
                $d['label'],
                $d['account_number'],
                $d['holder_name'],
                $d['is_active'],
                $d['sort_order'],
                $id,
            ]
        );
    }

    public static function delete(int $id): void
    {
        Database::run('DELETE FROM payment_accounts WHERE id = ?', [$id]);
    }

    public static function publicRow(array $row): array
    {
        return [
            'id'             => (int) $row['id'],
            'label'          => (string) $row['label'],
            'account_number' => (string) $row['account_number'],
            'holder_name'    => (string) $row['holder_name'],
        ];
    }
}
