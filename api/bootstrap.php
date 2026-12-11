<?php
declare(strict_types=1);

use App\Lib\Config;
use App\Lib\Logger;

define('APP_ROOT', dirname(__DIR__));
define('API_ROOT', __DIR__);

date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $path = API_ROOT . '/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($path)) {
        require_once $path;
    }
});

try {
    $config = Config::load();
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'ok' => false,
        'error' => [
            'code' => 'CONFIG_ERROR',
            'message' => $e->getMessage(),
        ],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$logPath = (string) ($config['app']['log_path'] ?? '');
Logger::init($logPath !== '' ? $logPath : API_ROOT . '/logs');
