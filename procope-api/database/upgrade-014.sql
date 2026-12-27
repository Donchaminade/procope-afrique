-- =====================================================================
-- UPGRADE 014 — Paiements partiels : relances, complément, historique
-- Appliquer : php bin/apply-upgrade-014.php (idempotent)
-- =====================================================================

ALTER TABLE inscriptions
    ADD COLUMN payment_reminder_count INT UNSIGNED NOT NULL DEFAULT 0
        COMMENT 'Nombre de relances automatiques de solde déjà envoyées'
        AFTER amount_received,
    ADD COLUMN last_payment_reminder_at DATETIME NULL
        COMMENT 'Date de la dernière relance automatique de solde'
        AFTER payment_reminder_count,
    ADD COLUMN complement_token CHAR(64) NULL
        COMMENT 'Jeton unique pour le dépôt public de preuve de complément'
        AFTER last_payment_reminder_at,
    ADD COLUMN complement_token_expires_at DATETIME NULL
        COMMENT 'Expiration du jeton de complément'
        AFTER complement_token;

ALTER TABLE inscriptions
    ADD UNIQUE KEY uq_insc_complement_token (complement_token);

CREATE TABLE IF NOT EXISTS inscription_payments (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO settings (skey, svalue) VALUES
    ('auto_rappel_paiement_partiel', '0'),
    ('rappel_paiement_j1', '3'),
    ('rappel_paiement_j2', '7'),
    ('rappel_paiement_avant', '3'),
    ('rappel_paiement_max', '3')
ON DUPLICATE KEY UPDATE skey = skey;
