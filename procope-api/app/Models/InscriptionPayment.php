<?php

namespace App\Models;

use App\Core\Database;

final class InscriptionPayment
{
    public const STATUTS = ['en_attente', 'valide'];

    public static function forInscription(int $inscriptionId): array
    {
        return Database::run(
            'SELECT p.*, u.name AS validator_name
               FROM inscription_payments p
               LEFT JOIN users u ON u.id = p.validated_by
              WHERE p.inscription_id = ?
              ORDER BY p.paid_at ASC, p.id ASC',
            [$inscriptionId]
        )->fetchAll();
    }

    public static function find(int $id): ?array
    {
        return Database::run(
            'SELECT * FROM inscription_payments WHERE id = ?',
            [$id]
        )->fetch() ?: null;
    }

    public static function pendingForInscription(int $inscriptionId): array
    {
        return Database::run(
            "SELECT * FROM inscription_payments
              WHERE inscription_id = ? AND statut = 'en_attente'
              ORDER BY created_at ASC",
            [$inscriptionId]
        )->fetchAll();
    }

    public static function create(array $d): int
    {
        Database::run(
            'INSERT INTO inscription_payments
                (inscription_id, amount, method, proof_path, proof_mime, proof_name,
                 paid_at, validated_by, note, statut)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $d['inscription_id'],
                $d['amount'],
                $d['method'] ?? null,
                $d['proof_path'] ?? null,
                $d['proof_mime'] ?? null,
                $d['proof_name'] ?? null,
                $d['paid_at'] ?? date('Y-m-d H:i:s'),
                $d['validated_by'] ?? null,
                $d['note'] ?? null,
                $d['statut'] ?? 'valide',
            ]
        );
        return (int) Database::pdo()->lastInsertId();
    }

    public static function markValidated(int $id, float $amount, int $userId, ?string $note = null): void
    {
        Database::run(
            "UPDATE inscription_payments
                SET amount = ?, statut = 'valide', validated_by = ?, note = COALESCE(?, note), paid_at = NOW()
              WHERE id = ?",
            [$amount, $userId > 0 ? $userId : null, $note, $id]
        );
    }

    public static function sumValidated(int $inscriptionId): float
    {
        return (float) Database::run(
            "SELECT COALESCE(SUM(amount), 0) FROM inscription_payments
              WHERE inscription_id = ? AND statut = 'valide'",
            [$inscriptionId]
        )->fetchColumn();
    }
}
