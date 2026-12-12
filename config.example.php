<?php
declare(strict_types=1);

// ============================================================
// DoceDoce · configuración de ejemplo
// Copia este archivo a config.php y rellena los valores reales.
// NUNCA subas config.php a un repositorio público ni a public_html.
// TODO: rellenar con credenciales reales.
// ============================================================

return [
    'app' => [
        'env' => 'production', // 'local' para desarrollo; 'production' en Hostinger
        'name' => 'DoceDoce',
        'timezone' => 'UTC',
        'log_path' => '', // Vacío = api/logs
    ],

    'db' => [
        'host' => '', // Hostinger suele usar localhost
        'port' => 3306,
        'name' => '', // Nombre completo con prefijo de Hostinger
        'user' => '',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],

    'jwt' => [
        'secret' => '', // Genera 32+ bytes aleatorios: bin2hex(random_bytes(32))
        'issuer' => 'docedoce',
        'ttl' => 86400, // 24 horas
    ],

    // OJO: access_key = Access Key ID (32 hex); secret_key = Secret Access Key (64 hex).
    // No pongas aquí el token cfat_... de la API de Cloudflare.
    'r2' => [
        'account_id' => '', // ID de cuenta de Cloudflare
        'access_key' => '', // Access Key ID (32 hex). NO el token cfat_
        'secret_key' => '', // Secret Access Key (64 hex)
        'bucket' => '', // Bucket nuevo y privado
        'endpoint' => '', // https://<account_id>.r2.cloudflarestorage.com
        'public_url' => '', // Opcional; no se usa con bucket privado
        'region' => 'auto',
        'presign_put_ttl' => 7200, // 2 h para archivos grandes
        'presign_get_ttl' => 300, // 5 min para descargas
        'preview_ttl' => 900, // 15 min para miniaturas
    ],

    'resend' => [
        'api_key' => '',
        'from_email' => '', // Debe ser un dominio verificado en Resend
        'from_name' => 'DoceDoce',
        'driver' => 'resend', // 'log' para desarrollo sin enviar correos
    ],

    'limits' => [
        'max_upload_bytes' => 2 * 1024 * 1024 * 1024, // 2 GiB
        'pending_ttl' => 86400,
        'allowed_mime' => [
            'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif',
            'video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska',
            'application/pdf', 'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'text/plain', 'text/csv', 'application/rtf',
            'application/vnd.oasis.opendocument.text',
            'application/vnd.oasis.opendocument.spreadsheet',
            'application/vnd.oasis.opendocument.presentation',
            'application/zip',
        ],
        'mime_by_extension' => [
            'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
            'webp' => 'image/webp', 'gif' => 'image/gif', 'avif' => 'image/avif',
            'heic' => 'image/heic', 'heif' => 'image/heif',
            'mp4' => 'video/mp4', 'webm' => 'video/webm', 'mov' => 'video/quicktime',
            'mkv' => 'video/x-matroska',
            'pdf' => 'application/pdf', 'doc' => 'application/msword',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls' => 'application/vnd.ms-excel',
            'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'ppt' => 'application/vnd.ms-powerpoint',
            'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'txt' => 'text/plain', 'csv' => 'text/csv', 'rtf' => 'application/rtf',
            'odt' => 'application/vnd.oasis.opendocument.text',
            'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
            'odp' => 'application/vnd.oasis.opendocument.presentation',
            'zip' => 'application/zip',
        ],
    ],

    'security' => [
        'bcrypt_cost' => 12,
        'login_max_attempts' => 5,
        'login_window_minutes' => 15,
        'reset_code_ttl_minutes' => 10,
        'reset_max_attempts' => 5,
        'reset_max_per_15_minutes' => 3,
    ],

    'pricing' => [
        'bytes_per_gb' => 1_000_000_000,
        'storage_per_gb_month' => 0.015,
        'class_a_per_million' => 4.50,
        'class_b_per_million' => 0.36,
        'free_storage_gb' => 10,
        'free_class_a' => 1_000_000,
        'free_class_b' => 10_000_000,
        'egress' => 0.0,
    ],
];
