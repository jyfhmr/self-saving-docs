<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Lib\ApiException;
use App\Lib\Auth;
use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Jwt;
use App\Lib\Logger;
use App\Lib\RateLimiter;
use App\Lib\Request;
use App\Lib\ResendClient;
use App\Lib\Response;
use App\Lib\Util;
use App\Lib\Validator;
use Throwable;

final class AuthController
{
    private const DUMMY_HASH = '$2b$12$QngucsdWVsPJ8FfKaNPaD.MFhErtcx48Q941q3Ns/2OBYgAu/GSvW';

    public function login(): never
    {
        $body = Request::body();
        $email = Validator::email($body);
        $password = Validator::string($body, 'password', 1, 72);
        $ip = Request::ip();

        RateLimiter::assertLoginAllowed($email, $ip);

        $user = Database::fetch(
            'SELECT id, email, password_hash, role, quota_gb, created_at FROM users WHERE email = ? LIMIT 1',
            [$email]
        );

        if ($user === null) {
            password_verify((string) $password, self::DUMMY_HASH);
            RateLimiter::recordLogin($email, $ip, false);
            throw new ApiException(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
        }

        $hash = (string) ($user['password_hash'] ?? '');
        if ($hash === '' || !password_verify((string) $password, $hash)) {
            RateLimiter::recordLogin($email, $ip, false);
            throw new ApiException(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
        }

        RateLimiter::recordLogin($email, $ip, true);

        $ttl = max(300, (int) Config::get('jwt.ttl', 86400));
        $now = time();
        $token = Jwt::encode([
            'user_id' => (int) $user['id'],
            'role' => (string) $user['role'],
            'iat' => $now,
            'exp' => $now + $ttl,
            'iss' => (string) Config::get('jwt.issuer', 'nube-lavanda'),
        ], (string) Config::get('jwt.secret', ''));

        Response::ok([
            'token' => $token,
            'expires_at' => gmdate('c', $now + $ttl),
            'user' => $this->publicUser($user),
        ]);
    }

    public function me(): never
    {
        $user = Auth::require();

        Response::ok($this->publicUser($user));
    }

    public function forgotPassword(): never
    {
        $body = Request::body();
        $email = Validator::email($body);
        $ip = Request::ip();
        $generic = ['message' => 'Si el correo está registrado, recibirás un código de verificación en unos segundos.'];

        $user = Database::fetch(
            'SELECT id, email FROM users WHERE email = ? LIMIT 1',
            [$email]
        );

        if ($user === null) {
            Response::ok($generic);
        }

        $userId = (int) $user['id'];

        if (!RateLimiter::canRequestReset($userId, $ip)) {
            Response::ok($generic);
        }

        $ttl = max(5, (int) Config::get('security.reset_code_ttl_minutes', 10));
        $code = (string) random_int(100000, 999999);

        try {
            Database::execute('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0', [$userId]);
            Database::execute(
                'INSERT INTO password_resets (user_id, code_hash, ip, expires_at)
                 VALUES (?, ?, ?, ?)',
                [
                    $userId,
                    $this->codeHash($userId, $code),
                    $ip,
                    gmdate('Y-m-d H:i:s', time() + ($ttl * 60)),
                ]
            );

            ResendClient::sendPasswordCode((string) $user['email'], $code, $ttl);
        } catch (Throwable $e) {
            Logger::exception($e, ['context' => 'forgot_password', 'email' => $email]);
        }

        Response::ok($generic);
    }

    public function resetPassword(): never
    {
        $body = Request::body();
        $email = Validator::email($body);
        $code = $this->code($body);
        $newPassword = Validator::password($body, 'new_password');

        $user = Database::fetch(
            'SELECT id, email FROM users WHERE email = ? LIMIT 1',
            [$email]
        );

        if ($user === null) {
            throw $this->invalidCode();
        }

        $this->consumeCode((int) $user['id'], $code, $newPassword);

        Response::ok(['message' => 'Contraseña actualizada. Ya puedes iniciar sesión.']);
    }

    public function changePassword(): never
    {
        $user = Auth::require();
        $body = Request::body();
        $code = $this->code($body);
        $newPassword = Validator::password($body, 'new_password');

        $this->consumeCode((int) $user['id'], $code, $newPassword);

        Response::ok(['message' => 'Contraseña actualizada. Vuelve a iniciar sesión.']);
    }

    private function consumeCode(int $userId, string $code, string $newPassword): void
    {
        $maxAttempts = max(1, (int) Config::get('security.reset_max_attempts', 5));
        $reset = Database::fetch(
            'SELECT id, code_hash, attempts FROM password_resets
             WHERE user_id = ? AND used = 0 AND expires_at >= UTC_TIMESTAMP()
             ORDER BY id DESC LIMIT 1',
            [$userId]
        );

        if ($reset === null) {
            throw $this->invalidCode();
        }

        if ((int) $reset['attempts'] >= $maxAttempts) {
            Database::execute('UPDATE password_resets SET used = 1 WHERE id = ?', [(int) $reset['id']]);
            throw $this->invalidCode();
        }

        if (!hash_equals((string) $reset['code_hash'], $this->codeHash($userId, $code))) {
            $attempts = (int) $reset['attempts'] + 1;
            Database::execute(
                'UPDATE password_resets SET attempts = ?, used = ? WHERE id = ?',
                [$attempts, $attempts >= $maxAttempts ? 1 : 0, (int) $reset['id']]
            );
            throw $this->invalidCode();
        }

        $cost = max(10, min(14, (int) Config::get('security.bcrypt_cost', 12)));
        $hash = password_hash($newPassword, PASSWORD_BCRYPT, ['cost' => $cost]);
        if (!is_string($hash) || $hash === '') {
            throw new ApiException(500, 'PASSWORD_ERROR', 'No se pudo actualizar la contraseña.');
        }

        Database::transaction(static function () use ($userId, $reset, $hash): void {
            $consumed = Database::execute(
                'UPDATE password_resets SET used = 1 WHERE id = ? AND used = 0',
                [(int) $reset['id']]
            );

            if ($consumed !== 1) {
                throw new ApiException(400, 'INVALID_CODE', 'El código ya no es válido. Solicita uno nuevo.');
            }

            Database::execute(
                'UPDATE users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP() WHERE id = ?',
                [$hash, $userId]
            );
            Database::execute('UPDATE password_resets SET used = 1 WHERE user_id = ?', [$userId]);
        });
    }

    private function code(array $body): string
    {
        $code = Validator::string($body, 'code', 6, 6);
        if ($code === null || preg_match('/^\d{6}$/', $code) !== 1) {
            throw new ApiException(400, 'VALIDATION_ERROR', 'El código debe tener 6 dígitos.', ['field' => 'code']);
        }

        return $code;
    }

    private function codeHash(int $userId, string $code): string
    {
        return hash_hmac(
            'sha256',
            $userId . '|' . $code,
            (string) Config::get('jwt.secret', '')
        );
    }

    private function invalidCode(): ApiException
    {
        return new ApiException(400, 'INVALID_CODE', 'El código no es válido o ha caducado. Solicita uno nuevo.');
    }

    private function publicUser(array $user): array
    {
        $userId = (int) $user['id'];
        $quotaGb = (int) $user['quota_gb'];
        $usage = $this->usage($userId, $quotaGb);

        return [
            'id' => $userId,
            'email' => (string) $user['email'],
            'role' => (string) $user['role'],
            'quota_gb' => $quotaGb,
            'created_at' => Util::isoDate(isset($user['created_at']) ? (string) $user['created_at'] : null),
            'usage' => $usage,
        ];
    }

    private function usage(int $userId, int $quotaGb): array
    {
        $row = Database::fetch(
            "SELECT
                COALESCE(SUM(size_bytes), 0) AS used_bytes,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN size_bytes ELSE 0 END), 0) AS pending_bytes
             FROM files WHERE user_id = ? AND status IN ('pending', 'ready')",
            [$userId]
        );

        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));
        $quotaBytes = max(0, $quotaGb) * $bytesPerGb;
        $used = (int) ($row['used_bytes'] ?? 0);
        $percent = $quotaBytes > 0 ? round(($used / $quotaBytes) * 100, 2) : 0.0;

        return [
            'used_bytes' => $used,
            'pending_bytes' => (int) ($row['pending_bytes'] ?? 0),
            'quota_bytes' => $quotaBytes,
            'percent' => $percent,
        ];
    }
}

