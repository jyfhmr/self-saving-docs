<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Este script solo se puede ejecutar por CLI.\n");
}

require dirname(__DIR__) . '/bootstrap.php';

use App\Lib\ApiException;
use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Validator;

if ($argc < 3) {
    fwrite(STDERR, "Uso: php set_password.php email@ejemplo.com 'NuevaContraseñaSegura'\n");
    exit(1);
}

$email = strtolower(trim((string) $argv[1]));
$password = (string) $argv[2];

if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    fwrite(STDERR, "El correo no es válido.\n");
    exit(1);
}

try {
    Validator::password(['password' => $password]);
} catch (ApiException $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}

$user = Database::fetch('SELECT id, email FROM users WHERE email = ? LIMIT 1', [$email]);
if ($user === null) {
    fwrite(STDERR, "No existe ningún usuario con ese correo.\n");
    exit(1);
}

$cost = max(10, min(14, (int) Config::get('security.bcrypt_cost', 12)));
$hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => $cost]);
if (!is_string($hash) || $hash === '') {
    fwrite(STDERR, "No se pudo generar el hash.\n");
    exit(1);
}

Database::execute(
    'UPDATE users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP() WHERE id = ?',
    [$hash, (int) $user['id']]
);
Database::execute('UPDATE password_resets SET used = 1 WHERE user_id = ?', [(int) $user['id']]);

fwrite(STDOUT, "Contraseña actualizada para {$email}.\n");
