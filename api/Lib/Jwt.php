<?php
declare(strict_types=1);

namespace App\Lib;

use JsonException;

final class Jwt
{
    public static function encode(array $payload, string $secret): string
    {
        $header = ['typ' => 'JWT', 'alg' => 'HS256'];

        try {
            $headerPart = self::base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR));
            $payloadPart = self::base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));
        } catch (JsonException) {
            throw new ApiException(500, 'JWT_ERROR', 'No se pudo generar el token.');
        }

        $signature = hash_hmac('sha256', $headerPart . '.' . $payloadPart, $secret, true);

        return $headerPart . '.' . $payloadPart . '.' . self::base64UrlEncode($signature);
    }

    public static function decode(string $token, string $secret): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw self::invalid();
        }

        [$headerPart, $payloadPart, $signaturePart] = $parts;

        try {
            $header = json_decode(self::base64UrlDecode($headerPart), true, 512, JSON_THROW_ON_ERROR);
            $payload = json_decode(self::base64UrlDecode($payloadPart), true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw self::invalid();
        }

        if (!is_array($header) || !is_array($payload)) {
            throw self::invalid();
        }

        if (($header['alg'] ?? null) !== 'HS256') {
            throw self::invalid();
        }

        if (isset($header['typ']) && $header['typ'] !== 'JWT') {
            throw self::invalid();
        }

        $expected = hash_hmac('sha256', $headerPart . '.' . $payloadPart, $secret, true);
        $provided = self::base64UrlDecode($signaturePart);

        if (!hash_equals($expected, $provided)) {
            throw self::invalid();
        }

        $now = time();

        if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] < ($now - 60)) {
            throw new ApiException(401, 'TOKEN_EXPIRED', 'La sesión ha caducado. Vuelve a iniciar sesión.');
        }

        if (isset($payload['iat']) && (!is_int($payload['iat']) || $payload['iat'] > ($now + 60))) {
            throw self::invalid();
        }

        if (isset($payload['nbf']) && (!is_int($payload['nbf']) || $payload['nbf'] > ($now + 60))) {
            throw self::invalid();
        }

        return $payload;
    }

    public static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }

        $decoded = base64_decode(strtr($data, '-_', '+/'), true);
        if ($decoded === false) {
            throw self::invalid();
        }

        return $decoded;
    }

    private static function invalid(): ApiException
    {
        return new ApiException(401, 'INVALID_TOKEN', 'Token de sesión inválido.');
    }
}
