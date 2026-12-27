<?php

namespace App\Models;

use App\Core\Database;

final class InscriptionPaymentProof
{
    public const STATUTS = ['en_attente', 'valide', 'refuse'];

    public const STATUT_LABELS = [
        'en_attente' => 'En attente',
        'valide'     => 'Validé',
        'refuse'     => 'Refusé',
    ];

    public static function forInscription(int $inscriptionId): array
    {
        return Database::run(
            'SELECT p.*, u.name AS validator_name
               FROM inscription_payment_proofs p
               LEFT JOIN users u ON u.id = p.validated_by
              WHERE p.inscription_id = ?
              ORDER BY p.created_at ASC, p.id ASC',
            [$inscriptionId]
        )->fetchAll();
    }

    public static function find(int $id): ?array
    {
        return Database::run(
            'SELECT p.*, u.name AS validator_name
               FROM inscription_payment_proofs p
               LEFT JOIN users u ON u.id = p.validated_by
              WHERE p.id = ?',
            [$id]
        )->fetch() ?: null;
    }

    public static function create(array $d): int
    {
        Database::run(
            'INSERT INTO inscription_payment_proofs
                (inscription_id, amount_declared, note, proof_path, proof_mime, proof_name, status)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $d['inscription_id'],
                $d['amount_declared'],
                $d['note'],
                $d['proof_path'],
                $d['proof_mime'],
                $d['proof_name'],
                $d['status'] ?? 'en_attente',
            ]
        );
        return (int) Database::pdo()->lastInsertId();
    }

    public static function markValidated(int $id, float $amount, int $userId): void
    {
        Database::run(
            'UPDATE inscription_payment_proofs
                SET status = ?, amount_validated = ?, validated_at = NOW(), validated_by = ?
              WHERE id = ?',
            ['valide', $amount, $userId > 0 ? $userId : null, $id]
        );
    }

    public static function markRefused(int $id, int $userId): void
    {
        Database::run(
            'UPDATE inscription_payment_proofs
                SET status = ?, validated_at = NOW(), validated_by = ?
              WHERE id = ?',
            ['refuse', $userId > 0 ? $userId : null, $id]
        );
    }

    public static function pendingCount(): int
    {
        return (int) Database::run(
            "SELECT COUNT(*) FROM inscription_payment_proofs WHERE status = 'en_attente'"
        )->fetchColumn();
    }
}
