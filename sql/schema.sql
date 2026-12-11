-- ============================================================
-- Nube Lavanda · esquema inicial
-- MySQL 8.0+ / MariaDB 10.6+ · InnoDB · utf8mb4
--
-- IMPORTANTE:
--   · Selecciona la base de datos en phpMyAdmin antes de importar.
--   · No se incluye CREATE DATABASE/USE por el prefijo de Hostinger.
--   · CREATE TABLE IF NOT EXISTS: no borra datos si se reejecuta.
--   · Para reiniciar desde cero, elimina las tablas manualmente
--     en orden inverso (r2_operations, login_attempts, password_resets,
--     files, folders, users).
-- ============================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin','usuario') NOT NULL DEFAULT 'usuario',
  `quota_gb` INT UNSIGNED NOT NULL DEFAULT 100,
  `password_changed_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `folders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `parent_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `name` VARCHAR(120) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_folders_user_parent` (`user_id`, `parent_id`),
  KEY `idx_folders_parent` (`parent_id`),
  CONSTRAINT `fk_folders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_folders_parent` FOREIGN KEY (`parent_id`) REFERENCES `folders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `files` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `folder_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `title` VARCHAR(255) NULL DEFAULT NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(127) NOT NULL,
  `size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `r2_key` VARCHAR(255) NOT NULL,
  `status` ENUM('pending','ready') NOT NULL DEFAULT 'pending',
  `uploaded_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_files_r2_key` (`r2_key`),
  KEY `idx_files_user_folder_created` (`user_id`, `folder_id`, `created_at`, `id`),
  KEY `idx_files_user_created` (`user_id`, `created_at`, `id`),
  KEY `idx_files_folder` (`folder_id`),
  KEY `idx_files_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_files_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_files_folder` FOREIGN KEY (`folder_id`) REFERENCES `folders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `code_hash` CHAR(64) NOT NULL,
  `ip` VARCHAR(45) NOT NULL DEFAULT '',
  `expires_at` DATETIME NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `used` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_resets_user_created` (`user_id`, `created_at`),
  KEY `idx_resets_expires` (`expires_at`),
  CONSTRAINT `fk_resets_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `ip` VARCHAR(45) NOT NULL DEFAULT '',
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_login_email_created` (`email`, `created_at`),
  KEY `idx_login_ip_created` (`ip`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Registra operaciones clase A/B emitidas por PHP para estimar costes.
-- Sustituye a la tabla opcional upload_operations del enunciado.
CREATE TABLE IF NOT EXISTS `r2_operations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `operation` VARCHAR(32) NOT NULL,
  `op_class` ENUM('A','B') NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_r2_ops_user` (`user_id`),
  KEY `idx_r2_ops_class_created` (`op_class`, `created_at`),
  KEY `idx_r2_ops_created` (`created_at`),
  CONSTRAINT `fk_r2_ops_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Seed del administrador
-- Email: admin@tudominio.com
-- Contraseña temporal: NubeLavanda!2026
-- Hash bcrypt coste 12 (prefijo $2b$, compatible con PHP 8.3).
-- CAMBIAR LA CONTRASEÑA EN EL PRIMER LOGIN.
-- Si Resend aún no está configurado, usa api/scripts/set_password.php.
-- INSERT IGNORE evita sobrescribir la contraseña si se reimporta.
-- ============================================================
INSERT IGNORE INTO `users` (`email`, `password_hash`, `role`, `quota_gb`)
VALUES (
  'admin@tudominio.com',
  '$2b$12$QngucsdWVsPJ8FfKaNPaD.MFhErtcx48Q941q3Ns/2OBYgAu/GSvW',
  'admin',
  0
);

-- El usuario final no se siembra aquí: se crea desde /admin
-- (POST /api/admin/users) para no dejar una contraseña conocida en el repo.
