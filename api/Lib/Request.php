<?php
declare(strict_types=1);

namespace App\Lib;

use JsonException;

final class Request
{
    private static ?array $jsonBody = null;

    public static function method(): string
    {
        return strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    }

    public static function path(): string
    {
        $uriPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
        $uriPath = is_string($uriPath) && $uriPath !== '' ? $uriPath : '/';

        $script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
        $base = dirname($script);
        if ($base === '/' || $base === '.' || $base === '\\') {
            $base = '';
        }

        if ($base !== '' && str_starts_with($uriPath, $base)) {
            $uriPath = substr($uriPath, strlen($base));
        }

        $path = '/' . trim($uriPath, '/');
        $path = preg_replace('#/+#', '/', $path) ?: '/';

        if ($path === '/api') {
            $path = '/';
        } elseif (str_starts_with($path, '/api/')) {
            $path = substr($path, 4);
        }

        return $path === '/' ? '/' : rtrim($path, '/');
    }

    public static function query(string $key, mixed $default = null): mixed
    {
        return $_GET[$key] ?? $default;
    }

    public static function body(): array
    {
        if (self::$jsonBody !== null) {
            return self::$jsonBody;
        }

        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentLength > 1_048_576) {
            throw new ApiException(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo de la petición es demasiado grande.');
        }

        $raw = file_get_contents('php://input');
        if (is_string($raw) && strlen($raw) > 1_048_576) {
            throw new ApiException(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo de la petición es demasiado grande.');
        }
        if ($raw === false || trim($raw) === '') {
            self::$jsonBody = $_POST ?: [];
            return self::$jsonBody;
        }

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new ApiException(400, 'INVALID_JSON', 'El cuerpo de la petición no es JSON válido.');
        }

        if (!is_array($decoded)) {
            throw new ApiException(400, 'INVALID_JSON', 'El cuerpo de la petición debe ser un objeto JSON.');
        }

        self::$jsonBody = $decoded;

        return $decoded;
    }

    public static function header(string $name): ?string
    {
        $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        if (isset($_SERVER[$serverKey]) && is_string($_SERVER[$serverKey])) {
            return $_SERVER[$serverKey];
        }

        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $key => $value) {
                    if (strcasecmp((string) $key, $name) === 0 && is_string($value)) {
                        return $value;
                    }
                }
            }
        }

        if (strcasecmp($name, 'Authorization') === 0 && isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
            return (string) $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
        }

        return null;
    }

    public static function bearerToken(): ?string
    {
        $header = self::header('Authorization');
        if ($header === null) {
            return null;
        }

        if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches) !== 1) {
            return null;
        }

        $token = trim($matches[1]);

        return $token !== '' ? $token : null;
    }

    public static function ip(): string
    {
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        return $ip !== '' ? $ip : '0.0.0.0';
    }
}
