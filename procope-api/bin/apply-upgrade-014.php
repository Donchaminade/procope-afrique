<?php
// Applique database/upgrade-014.sql (idempotent)
$pdo = new PDO('mysql:host=127.0.0.1;port=3306;dbname=procope_test;charset=utf8mb4', 'root', '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);

$hasColumn = static function (PDO $pdo, string $table, string $column): bool {
    $st = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
    );
    $st->execute([$table, $column]);
    return (int) $st->fetchColumn() > 0;
};

$hasIndex = static function (PDO $pdo, string $table, string $index): bool {
    $st = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.STATISTICS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?'
    );
    $st->execute([$table, $index]);
    return (int) $st->fetchColumn() > 0;
};

$hasTable = static function (PDO $pdo, string $table): bool {
    $st = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.TABLES
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?'
    );
    $st->execute([$table]);
    return (int) $st->fetchColumn() > 0;
};

$columns = [
    'payment_reminder_count' => "ADD COLUMN payment_reminder_count INT UNSIGNED NOT NULL DEFAULT 0
        COMMENT 'Nombre de relances automatiques de solde déjà envoyées' AFTER amount_received",
    'last_payment_reminder_at' => "ADD COLUMN last_payment_reminder_at DATETIME NULL
        COMMENT 'Date de la dernière relance automatique de solde' AFTER payment_reminder_count",
    'complement_token' => "ADD COLUMN complement_token CHAR(64) NULL
        COMMENT 'Jeton unique pour le dépôt public de preuve de complément' AFTER last_payment_reminder_at",
    'complement_token_expires_at' => "ADD COLUMN complement_token_expires_at DATETIME NULL
        COMMENT 'Expiration du jeton de complément' AFTER complement_token",
];

foreach ($columns as $name => $ddl) {
    if (!$hasColumn($pdo, 'inscriptions', $name)) {
        $pdo->exec('ALTER TABLE inscriptions ' . $ddl);
        echo "OK   : inscriptions.$name\n";
    } else {
        echo "SKIP : inscriptions.$name\n";
    }
}

if (!$hasIndex($pdo, 'inscriptions', 'uq_insc_complement_token')) {
    $pdo->exec('ALTER TABLE inscriptions ADD UNIQUE KEY uq_insc_complement_token (complement_token)');
    echo "OK   : uq_insc_complement_token\n";
} else {
    echo "SKIP : uq_insc_complement_token\n";
}

if (!$hasTable($pdo, 'inscription_payments')) {
    $pdo->exec(
        "CREATE TABLE inscription_payments (
            id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            inscription_id  INT UNSIGNED NOT NULL,
            amount          DECIMAL(12,2) NOT NULL,
            method          ENUM('mobile_money', 'ecobank', 'autre') NULL,
            proof_path      VARCHAR(255) NULL,
            proof_mime      VARCHAR(100) NULL,
            proof_name      VARCHAR(190) NULL,
            paid_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            validated_by    INT UNSIGNED NULL,
            note            VARCHAR(255) NULL,
            statut          ENUM('en_attente', 'valide') NOT NULL DEFAULT 'valide',
            created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY idx_ip_insc (inscription_id, statut),
            CONSTRAINT fk_ip_inscription FOREIGN KEY (inscription_id)
                REFERENCES inscriptions (id) ON DELETE CASCADE,
            CONSTRAINT fk_ip_validator FOREIGN KEY (validated_by)
                REFERENCES users (id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    echo "OK   : table inscription_payments\n";
} else {
    echo "SKIP : table inscription_payments\n";
}

$defaults = [
    'auto_rappel_paiement_partiel' => '0',
    'rappel_paiement_j1'           => '3',
    'rappel_paiement_j2'           => '7',
    'rappel_paiement_avant'        => '3',
    'rappel_paiement_max'          => '3',
];
$insert = $pdo->prepare('INSERT INTO settings (skey, svalue) VALUES (?, ?) ON DUPLICATE KEY UPDATE skey = skey');
foreach ($defaults as $key => $value) {
    $insert->execute([$key, $value]);
    echo "OK   : setting $key\n";
}

echo "\nDESCRIBE inscriptions (colonnes paiement) :\n";
foreach ($pdo->query('DESCRIBE inscriptions')->fetchAll(PDO::FETCH_ASSOC) as $col) {
    if (in_array($col['Field'], [
        'amount_received', 'payment_reminder_count', 'last_payment_reminder_at',
        'complement_token', 'complement_token_expires_at',
    ], true)) {
        echo '  ' . $col['Field'] . ' — ' . $col['Type'] . "\n";
    }
}
