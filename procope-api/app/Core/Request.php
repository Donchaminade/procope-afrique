<?php

namespace App\Core;

final class Request
{
    public string $method;
    public string $path;
    /** Paramètres extraits du pattern de route ({id}, ...) */
    public array $params = [];
    /** @var array<string, mixed> */
    private array $jsonBody = [];
    private bool $jsonParsed = false;

    public function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        // Support sous-dossier : retire le chemin du script si présent
        $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
        if ($base !== '' && str_starts_with($uri, $base)) {
            $uri = substr($uri, strlen($base)) ?: '/';
        }
        $this->path = '/' . trim($uri, '/');
    }

    /** @return array<string, mixed> */
    public function json(): array
    {
        if ($this->jsonParsed) {
            return $this->jsonBody;
        }
        $this->jsonParsed = true;
        $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''));
        if (!str_contains($contentType, 'application/json')) {
            return $this->jsonBody;
        }
        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        $this->jsonBody = is_array($decoded) ? $decoded : [];
        return $this->jsonBody;
    }

    public function bearerToken(): string
    {
        $header = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if ($header === '' && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            $header = (string) ($headers['Authorization'] ?? $headers['authorization'] ?? '');
        }
        if (preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
            return $m[1];
        }
        return '';
    }

    public function input(string $key, ?string $default = null): ?string
    {
        if (array_key_exists($key, $_POST)) {
            $value = $_POST[$key];
            return is_string($value) ? trim($value) : $default;
        }
        $json = $this->json();
        if (array_key_exists($key, $json)) {
            return $this->stringify($json[$key], $default);
        }
        $value = $_GET[$key] ?? $default;
        return is_string($value) ? trim($value) : $default;
    }

    /** Valeur brute (mot de passe) : pas de trim. */
    public function raw(string $key, string $default = ''): string
    {
        if (array_key_exists($key, $_POST) && is_string($_POST[$key])) {
            return $_POST[$key];
        }
        $json = $this->json();
        if (array_key_exists($key, $json) && (is_string($json[$key]) || is_numeric($json[$key]))) {
            return (string) $json[$key];
        }
        return $default;
    }

    /** Valeur tableau (checkboxes multiples). */
    public function inputArray(string $key): array
    {
        if (isset($_POST[$key]) && is_array($_POST[$key])) {
            return $_POST[$key];
        }
        $json = $this->json();
        if (isset($json[$key]) && is_array($json[$key])) {
            return $json[$key];
        }
        $value = $_GET[$key] ?? [];
        return is_array($value) ? $value : [];
    }

    private function stringify(mixed $value, ?string $default): ?string
    {
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }
        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }
        if (is_string($value)) {
            return trim($value);
        }
        return $default;
    }

    public function file(string $key): ?array
    {
        $file = $_FILES[$key] ?? null;
        if (!$file || ($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            return null;
        }
        return $file;
    }

    /**
     * Fichiers multiples (input name="key[]") : normalise la structure
     * $_FILES de PHP en liste de tableaux fichier simples, en ignorant
     * les entrées vides (UPLOAD_ERR_NO_FILE).
     */
    public function files(string $key): array
    {
        $batch = $_FILES[$key] ?? null;
        if (!$batch || !is_array($batch['name'] ?? null)) {
            $single = $this->file($key);
            return $single ? [$single] : [];
        }
        $files = [];
        foreach (array_keys($batch['name']) as $i) {
            if (($batch['error'][$i] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
                continue;
            }
            $files[] = [
                'name'     => $batch['name'][$i],
                'type'     => $batch['type'][$i] ?? '',
                'tmp_name' => $batch['tmp_name'][$i] ?? '',
                'error'    => $batch['error'][$i] ?? UPLOAD_ERR_NO_FILE,
                'size'     => $batch['size'][$i] ?? 0,
            ];
        }
        return $files;
    }

    public function ip(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    public function userAgent(): string
    {
        return mb_substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 250);
    }

    public function origin(): ?string
    {
        return $_SERVER['HTTP_ORIGIN'] ?? null;
    }
}
