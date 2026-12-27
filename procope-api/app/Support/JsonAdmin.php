<?php

namespace App\Support;

use App\Core\Response;

final class JsonAdmin
{
    public static function fail(string $message, int $status = 400): never
    {
        Response::json(['error' => $message], $status);
    }

    public static function page(?string $value): int
    {
        return max(1, (int) ($value ?? 1));
    }

    public static function datetimeOrNull(?string $value): ?string
    {
        if (!$value) {
            return null;
        }
        $ts = strtotime(str_replace('T', ' ', $value));
        return $ts ? date('Y-m-d H:i:s', $ts) : null;
    }

    public static function slugify(string $text, string $fallback): string
    {
        $text = mb_strtolower(trim($text));
        $text = (string) iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        $text = preg_replace('/[^a-z0-9]+/', '-', $text);
        return trim((string) $text, '-') ?: $fallback . '-' . time();
    }
}
