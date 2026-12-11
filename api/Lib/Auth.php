<?php
declare(strict_types=1);

namespace App\Lib;

final class Auth
{
    private static ?array $cachedUser = null;

    public static function user(): array
    {
        if (self::$cachedUser !== null) {
            return self::$cachedUser;
        }

        $token = Request::bearerToken();
        if ($token === null) {
            throw new ApiException(401, 'UNAUTHORIZED', 'Debes iniciar sesión.');
        }

        $secret = (string) Config::get('jwt.secret', '');
        $payload = Jwt::decode($token, $secret);

        $issuer = (string) Config::get('jwt.issuer', '');
        if ($issuer !== '' && (string) ($payload['iss'] ?? '') !== $issuer) {
            throw new ApiException(401, 'INVALID_TOKEN', 'Token de sesión inválido.');
        }

        $userId = filter_var($payload['user_id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId <= 0) {
            throw new ApiException(401, 'INVALID_TOKEN', 'Token de sesión inválido.');
        }

        $user = Database::fetch(
            'SELECT id, email, role, quota_gb, password_changed_at, created_at FROM users WHERE id = ? LIMIT 1',
            [$userId]
        );

        if ($user === null) {
            throw new ApiException(401, 'UNAUTHORIZED', 'La cuenta no existe.');
        }

        if (!empty($user['password_changed_at'])) {
            $changedAt = strtotime((string) $user['password_changed_at'] . ' UTC');
            $issuedAt = (int) ($payload['iat'] ?? 0);

            if ($changedAt !== false && $issuedAt < ($changedAt - 60)) {
                throw new ApiException(401, 'TOKEN_EXPIRED', 'La contraseña cambió. Vuelve a iniciar sesión.');
            }
        }

        $user['id'] = (int) $user['id'];
        $user['quota_gb'] = (int) $user['quota_gb'];
        self::$cachedUser = $user;

        return $user;
    }

    public static function require(): array
    {
        return self::user();
    }

    public static function requireAdmin(): array
    {
        $user = self::user();
        if (($user['role'] ?? '') !== 'admin') {
            throw new ApiException(403, 'FORBIDDEN', 'No tienes permisos para esta acción.');
        }

        return $user;
    }

    public static function optionalUser(): ?array
    {
        try {
            return self::user();
        } catch (ApiException) {
            return null;
        }
    }
}
