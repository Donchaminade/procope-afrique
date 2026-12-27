<?php
/**
 * Applique database/upgrade-015.sql (idempotent).
 * Usage local : php bin/apply-upgrade-015.php
 * Production  : importer upgrade-015.sql dans phpMyAdmin.
 */
declare(strict_types=1);

$root = dirname(__DIR__);
if (is_file($root . '/vendor/autoload.php')) {
    require $root . '/vendor/autoload.php';
} else {
    spl_autoload_register(function (string $class) use ($root): void {
        if (str_starts_with($class, 'App\\')) {
            $file = $root . '/app/' . str_replace('\\', '/', substr($class, 4)) . '.php';
            if (is_file($file)) {
                require $file;
            }
        }
    });
}
require $root . '/app/helpers.php';
App\Core\Env::load($root . '/.env');

$host = App\Core\Env::get('DB_HOST', '127.0.0.1');
$port = App\Core\Env::get('DB_PORT', '3306');
$name = App\Core\Env::get('DB_NAME', 'procope_test');
$user = App\Core\Env::get('DB_USER', 'root');
$pass = App\Core\Env::get('DB_PASS', '');

$pdo = new PDO(
    sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name),
    (string) $user,
    (string) $pass,
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$sql = file_get_contents(__DIR__ . '/../database/upgrade-015.sql');
$pdo->exec($sql);
echo "OK   : upgrade-015 (paiement, tarifications, preuves complémentaires, relance WhatsApp)\n";
