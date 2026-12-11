<?php
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use App\Lib\R2Client;

$r2 = new R2Client();
if (!$r2->isConfigured()) {
    fwrite(STDERR, "R2 no configurado\n");
    exit(2);
}

$key = '__nube_lavanda_smoke_missing_' . bin2hex(random_bytes(6));

try {
    $meta = $r2->headObject($key);
    echo 'HEAD signature: ' . ($meta === null ? 'OK (404 esperado)' : 'inesperado (objeto encontrado)') . PHP_EOL;
} catch (Throwable $e) {
    fwrite(STDERR, 'HEAD signature FAIL: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}

$url = $r2->presignGet($key, 60);
$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2,
]);
curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
$errno = curl_errno($ch);
$error = curl_error($ch);
curl_close($ch);

if ($errno !== 0) {
    fwrite(STDERR, 'Presign GET cURL error: ' . $error . PHP_EOL);
    exit(1);
}

echo 'Presign GET HTTP status: ' . $status . PHP_EOL;
if ($status !== 404) {
    fwrite(STDERR, 'Presign GET FAIL: se esperaba 404 (firma válida con objeto inexistente).' . PHP_EOL);
    exit(1);
}

echo 'R2 SIGNATURE TESTS OK' . PHP_EOL;