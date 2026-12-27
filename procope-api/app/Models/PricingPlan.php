<?php

namespace App\Models;

use App\Core\Database;

final class PricingPlan
{
    public static function all(): array
    {
        return array_map([self::class, 'hydrate'], Database::run(
            'SELECT * FROM pricing_plans ORDER BY sort_order ASC, id ASC'
        )->fetchAll());
    }

    public static function activePublic(): array
    {
        return array_map([self::class, 'publicRow'], Database::run(
            'SELECT * FROM pricing_plans WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        )->fetchAll());
    }

    public static function find(int $id): ?array
    {
        $row = Database::run('SELECT * FROM pricing_plans WHERE id = ?', [$id])->fetch();
        return $row ? self::hydrate($row) : null;
    }

    public static function create(array $d): int
    {
        Database::run(
            'INSERT INTO pricing_plans
                (title, subtitle, badge, price, currency, billing_period, features,
                 cta_label, cta_url, is_featured, sort_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $d['title'], $d['subtitle'], $d['badge'], $d['price'], $d['currency'],
                $d['billing_period'], $d['features'], $d['cta_label'], $d['cta_url'],
                $d['is_featured'], $d['sort_order'], $d['is_active'],
            ]
        );
        return (int) Database::pdo()->lastInsertId();
    }

    public static function update(int $id, array $d): void
    {
        Database::run(
            'UPDATE pricing_plans
                SET title = ?, subtitle = ?, badge = ?, price = ?, currency = ?,
                    billing_period = ?, features = ?, cta_label = ?, cta_url = ?,
                    is_featured = ?, sort_order = ?, is_active = ?
              WHERE id = ?',
            [
                $d['title'], $d['subtitle'], $d['badge'], $d['price'], $d['currency'],
                $d['billing_period'], $d['features'], $d['cta_label'], $d['cta_url'],
                $d['is_featured'], $d['sort_order'], $d['is_active'], $id,
            ]
        );
    }

    public static function delete(int $id): void
    {
        Database::run('DELETE FROM pricing_plans WHERE id = ?', [$id]);
    }

    public static function toggle(int $id): void
    {
        Database::run(
            'UPDATE pricing_plans SET is_active = IF(is_active = 1, 0, 1) WHERE id = ?',
            [$id]
        );
    }

    public static function hydrate(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['is_featured'] = (int) $row['is_featured'];
        $row['is_active'] = (int) $row['is_active'];
        $row['sort_order'] = (int) $row['sort_order'];
        $row['features'] = self::decodeFeatures($row['features'] ?? null);
        return $row;
    }

    public static function publicRow(array $row): array
    {
        $row = self::hydrate($row);
        return [
            'id'             => $row['id'],
            'title'          => (string) $row['title'],
            'subtitle'       => (string) ($row['subtitle'] ?? ''),
            'badge'          => (string) ($row['badge'] ?? ''),
            'price'          => (string) $row['price'],
            'currency'       => (string) $row['currency'],
            'billing_period' => (string) ($row['billing_period'] ?? ''),
            'features'       => $row['features'],
            'cta_label'      => (string) $row['cta_label'],
            'cta_url'        => (string) ($row['cta_url'] ?? ''),
            'is_featured'    => (bool) $row['is_featured'],
            'sort_order'     => $row['sort_order'],
        ];
    }

    /** @return list<string> */
    public static function decodeFeatures(mixed $raw): array
    {
        if (is_array($raw)) {
            return array_values(array_filter(array_map('strval', $raw), static fn ($v) => trim($v) !== ''));
        }
        $text = trim((string) $raw);
        if ($text === '') {
            return [];
        }
        $json = json_decode($text, true);
        if (is_array($json)) {
            return array_values(array_filter(array_map('strval', $json), static fn ($v) => trim($v) !== ''));
        }
        return array_values(array_filter(array_map('trim', preg_split('/\r\n|\r|\n/', $text) ?: [])));
    }

    public static function encodeFeatures(array $features): string
    {
        $clean = [];
        foreach ($features as $item) {
            $line = trim((string) $item);
            if ($line !== '') {
                $clean[] = mb_substr($line, 0, 240);
            }
        }
        return json_encode(array_values($clean), JSON_UNESCAPED_UNICODE) ?: '[]';
    }
}
