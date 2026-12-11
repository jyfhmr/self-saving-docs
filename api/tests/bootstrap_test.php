<?php
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Jwt;
use App\Lib\R2Client;

echo 'DB: ' . Config::get('db.name') . PHP_EOL;
echo 'R2 configured: ' . ((new R2Client())->isConfigured() ? 'yes' : 'no') . PHP_EOL;
echo 'Resend driver: ' . Config::get('resend.driver') . PHP_EOL;

$user = Database::fetch('SELECT email, password_hash FROM users WHERE email = ?', ['admin@tudominio.com']);
echo 'User: ' . ($user['email'] ?? 'none') . PHP_EOL;
echo 'Password verify: ' . (password_verify('NubeLavanda!2026', $user['password_hash'] ?? '') ? 'ok' : 'FAIL') . PHP_EOL;

$token = Jwt::encode(['user_id' => 1, 'role' => 'admin', 'iat' => time(), 'exp' => time() + 60, 'iss' => 'nube-lavanda'], (string) Config::get('jwt.secret'));
$payload = Jwt::decode($token, (string) Config::get('jwt.secret'));
echo 'JWT: ' . (($payload['user_id'] ?? null) === 1 ? 'ok' : 'FAIL') . PHP_EOL;