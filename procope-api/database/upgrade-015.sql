-- =====================================================================
-- UPGRADE 015 — Suivi des paiements, tarifications, relances WhatsApp
-- Base cible : u878418868_procope (procope.grosbit.com)
-- Idempotent : relançable sans erreur (CREATE IF NOT EXISTS + colonnes
-- ajoutées seulement si absentes).
-- phpMyAdmin : coller tout le fichier puis Exécuter.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- Moyens de paiement affichés aux participants
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_accounts (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    label           VARCHAR(120) NOT NULL COMMENT 'Ex. Mixx by Yas / TMoney, Flooz, virement',
    account_number  VARCHAR(190) NOT NULL COMMENT 'Numéro ou compte',
    holder_name     VARCHAR(190) NOT NULL DEFAULT '' COMMENT 'Nom du titulaire',
    is_active       TINYINT(1) NOT NULL DEFAULT 1,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_pa_active_sort (is_active, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Offres / tarifications de la page Nos services
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pricing_plans (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title           VARCHAR(190) NOT NULL,
    subtitle        VARCHAR(255) NULL,
    badge           VARCHAR(80) NULL COMMENT 'Ex. Populaire, Recommandé',
    price           VARCHAR(80) NOT NULL COMMENT 'Montant ou texte libre',
    currency        VARCHAR(20) NOT NULL DEFAULT 'FCFA',
    billing_period  VARCHAR(80) NULL COMMENT 'Ex. / projet, / mois, paiement unique',
    features        TEXT NULL COMMENT 'JSON : liste des avantages inclus',
    cta_label       VARCHAR(120) NOT NULL DEFAULT 'Demander un devis',
    cta_url         VARCHAR(500) NULL,
    is_featured     TINYINT(1) NOT NULL DEFAULT 0,
    sort_order      INT NOT NULL DEFAULT 0,
    is_active       TINYINT(1) NOT NULL DEFAULT 1,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_pp_active_sort (is_active, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Preuves de paiement complémentaires (tranches suivantes)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inscription_payment_proofs (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    inscription_id    INT UNSIGNED NOT NULL,
    amount_declared   DECIMAL(12,2) NOT NULL,
    amount_validated  DECIMAL(12,2) NULL,
    note              VARCHAR(500) NULL,
    proof_path        VARCHAR(255) NOT NULL,
    proof_mime        VARCHAR(100) NOT NULL,
    proof_name        VARCHAR(190) NULL,
    status            ENUM('en_attente', 'valide', 'refuse') NOT NULL DEFAULT 'en_attente',
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    validated_at      DATETIME NULL,
    validated_by      INT UNSIGNED NULL,
    KEY idx_ipp_inscription (inscription_id, status, created_at),
    CONSTRAINT fk_ipp_inscription FOREIGN KEY (inscription_id)
        REFERENCES inscriptions (id) ON DELETE CASCADE,
    CONSTRAINT fk_ipp_validator FOREIGN KEY (validated_by)
        REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Relance WhatsApp : horodatage de la dernière relance (anti-doublon jour)
-- ---------------------------------------------------------------------
SET @col_exists := (
    SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'inscriptions'
       AND COLUMN_NAME = 'last_whatsapp_reminder_at'
);
SET @sql := IF(
    @col_exists = 0,
    'ALTER TABLE inscriptions ADD COLUMN last_whatsapp_reminder_at DATETIME NULL COMMENT ''Dernière relance WhatsApp'' AFTER validated_at',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- Réglages publics de paiement (n''écrase pas une valeur déjà saisie)
-- ---------------------------------------------------------------------
INSERT INTO settings (skey, svalue) VALUES
    ('payment_instructions', 'Effectuez le dépôt sur l''un des comptes indiqués, puis joignez obligatoirement le reçu ou la capture. Conservez votre référence d''inscription pour suivre votre dossier et déposer un complément si besoin.'),
    ('payment_tracking_url', 'https://www.procopeafrique.org/suivi-paiement.html')
ON DUPLICATE KEY UPDATE skey = skey;
