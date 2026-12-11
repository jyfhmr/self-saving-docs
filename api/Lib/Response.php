<?php
declare(strict_types=1);

namespace App\Lib;

final class Response
{
    public static function ok(mixed $data = null, int $status = 200): never
    {
        self::json(['ok' => true, 'data' => $data], $status);
    }

    public static function error(
        int $status,
        string $code,
        string $message,
        array $details = [],
    ): never {
        self::json([
            'ok' => false,
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => $details,
            ],
        ], $status);
    }

    public static function json(mixed $payload, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, max-age=0');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');

        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            http_response_code(500);
            echo '{"ok":false,"error":{"code":"JSON_ERROR","message":"No se pudo serializar la respuesta."}}';
            exit;
        }

        echo $json;
        exit;
    }

    public static function noContent(): never
    {
        http_response_code(204);
        header('Cache-Control: no-store, max-age=0');
        exit;
    }
}
