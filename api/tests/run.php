<?php
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use App\Lib\ApiException;
use App\Lib\Config;
use App\Lib\Jwt;
use App\Lib\Pricing;
use App\Lib\Util;

$passed = 0;
$failed = 0;

function check(string $name, bool $condition): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "[PASS] {$name}" . PHP_EOL;
        return;
    }

    $failed++;
    echo "[FAIL] {$name}" . PHP_EOL;
}

$secret = (string) Config::get('jwt.secret');
$now = time();
$token = Jwt::encode([
    'user_id' => 42,
    'role' => 'usuario',
    'iat' => $now,
    'exp' => $now + 300,
    'iss' => 'nube-lavanda',
], $secret);

$payload = Jwt::decode($token, $secret);
check('JWT roundtrip', ($payload['user_id'] ?? null) === 42);

$tampered = substr($token, 0, -2) . 'aa';
try {
    Jwt::decode($tampered, $secret);
    check('JWT tampered rejected', false);
} catch (ApiException) {
    check('JWT tampered rejected', true);
}

$expired = Jwt::encode(['user_id' => 42, 'iat' => $now - 7200, 'exp' => $now - 3600], $secret);
try {
    Jwt::decode($expired, $secret);
    check('JWT expired rejected', false);
} catch (ApiException) {
    check('JWT expired rejected', true);
}

$pricing = Pricing::estimate(12_000_000_000, 1_500_000, 20_000_000);
check('Pricing storage billable', abs($pricing['billable']['storage_gb'] - 2.0) < 0.001);
check('Pricing class A billable', $pricing['billable']['class_a_ops'] === 500_000);
check('Pricing class B billable', $pricing['billable']['class_b_ops'] === 10_000_000);
check('Pricing total estimate', abs($pricing['costs']['total_usd'] - 5.88) < 0.01);

$sanitized = Util::sanitizeFilename('../../mi foto.jpg');
check('Filename sanitization', !str_contains($sanitized, '..') && !str_contains($sanitized, '/') && str_ends_with($sanitized, '.jpg'));
check('File kind image', Util::fileKind('image/jpeg', 'foto.jpg') === 'image');
check('File kind pdf', Util::fileKind('application/pdf', 'informe.pdf') === 'pdf');
check('File kind document', Util::fileKind('text/plain', 'notas.txt') === 'document');
check('Content disposition attachment', str_starts_with(Util::contentDisposition('mi foto.jpg', false), 'attachment;'));
check('Content disposition inline', str_starts_with(Util::contentDisposition('informe.pdf', true), 'inline;'));

$random = Util::randomPassword(14);
check('Random password length', strlen($random) === 14);
check('Random password complexity', preg_match('/[A-Z]/', $random) === 1 && preg_match('/[a-z]/', $random) === 1 && preg_match('/[0-9]/', $random) === 1);

echo PHP_EOL . "Resultado: {$passed} pasadas, {$failed} fallidas" . PHP_EOL;
exit($failed > 0 ? 1 : 0);