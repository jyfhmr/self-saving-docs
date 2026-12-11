<?php
declare(strict_types=1);

namespace App\Lib;

use DateTimeImmutable;
use DateTimeZone;
use Throwable;

final class RateLimiter
{
    public static function assertLoginAllowed(string $email, string $ip): void
    {
        $max = max(1, (int) Config::get('security.login_max_attempts', 5));
        $minutes = max(1, (int) Config::get('security.login_window_minutes', 15));
        $since = gmdate('Y-m-d H:i:s', time() - ($minutes * 60));

        $row = Database::fetch(
            'SELECT COUNT(*) AS attempts FROM login_attempts
             WHERE success = 0 AND created_at >= ? AND (email = ? OR ip = ?)',
            [$since, $email, $ip]
        );

        if ((int) ($row['attempts'] ?? 0) >= $max) {
            throw new ApiException(
                429,
                'TOO_MANY_ATTEMPTS',
                'Demasiados intentos. Espera unos minutos antes de volver a probar.'
            );
        }
    }

    public static function recordLogin(string $email, string $ip, bool $success): void
    {
        try {
            Database::execute(
                'INSERT INTO login_attempts (email, ip, success) VALUES (?, ?, ?)',
                [$email, $ip, $success ? 1 : 0]
            );
        } catch (Throwable $e) {
            Logger::exception($e, ['context' => 'login_attempt_record']);
        }
    }

    public static function canRequestReset(int $userId, string $ip): bool
    {
        $max = max(1, (int) Config::get('security.reset_max_per_15_minutes', 3));
        $since = gmdate('Y-m-d H:i:s', time() - (15 * 60));

        $row = Database::fetch(
            'SELECT COUNT(*) AS attempts FROM password_resets
             WHERE created_at >= ? AND (user_id = ? OR ip = ?)',
            [$since, $userId, $ip]
        );

        return (int) ($row['attempts'] ?? 0) < $max;
    }

    public static function prune(): void
    {
        $loginSince = gmdate('Y-m-d H:i:s', time() - (30 * 24 * 60 * 60));
        $resetSince = gmdate('Y-m-d H:i:s', time() - (7 * 24 * 60 * 60));
        $opsSince = gmdate('Y-m-d H:i:s', time() - (730 * 24 * 60 * 60));

        Database::execute('DELETE FROM login_attempts WHERE created_at < ?', [$loginSince]);
        Database::execute('DELETE FROM password_resets WHERE created_at < ?', [$resetSince]);
        Database::execute('DELETE FROM r2_operations WHERE created_at < ?', [$opsSince]);
    }
}
