<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Lib\ApiException;
use App\Lib\Auth;
use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Operations;
use App\Lib\Pricing;
use App\Lib\Request;
use App\Lib\Response;
use App\Lib\Util;
use App\Lib\Validator;
use PDOException;

final class AdminController
{
    public function stats(): never
    {
        Auth::requireAdmin();
        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));

        $usageRow = Database::fetch(
            "SELECT
                COALESCE(SUM(f.size_bytes), 0) AS used_bytes,
                COALESCE(SUM(CASE WHEN f.status = 'ready' THEN f.size_bytes ELSE 0 END), 0) AS ready_bytes,
                COALESCE(SUM(CASE WHEN f.status = 'pending' THEN f.size_bytes ELSE 0 END), 0) AS pending_bytes
             FROM files f
             INNER JOIN users u ON u.id = f.user_id
             WHERE u.role = 'usuario'"
        );

        $quotaRow = Database::fetch("SELECT COALESCE(SUM(quota_gb), 0) AS quota_gb FROM users WHERE role = 'usuario'");
        $usersRow = Database::fetch("SELECT COUNT(*) AS total FROM users WHERE role = 'usuario'");
        $adminsRow = Database::fetch("SELECT COUNT(*) AS total FROM users WHERE role = 'admin'");
        $foldersRow = Database::fetch(
            "SELECT COUNT(*) AS total FROM folders f INNER JOIN users u ON u.id = f.user_id WHERE u.role = 'usuario'"
        );
        $filesRow = Database::fetch(
            "SELECT COUNT(*) AS total FROM files f INNER JOIN users u ON u.id = f.user_id
             WHERE u.role = 'usuario' AND f.status = 'ready'"
        );

        $usedBytes = (int) ($usageRow['used_bytes'] ?? 0);
        $quotaBytes = (int) ($quotaRow['quota_gb'] ?? 0) * $bytesPerGb;
        $percent = $quotaBytes > 0 ? round(($usedBytes / $quotaBytes) * 100, 2) : 0.0;

        $monthStart = gmdate('Y-m-01 00:00:00');
        $nextMonth = gmdate('Y-m-d H:i:s', strtotime(gmdate('Y-m-01') . ' UTC +1 month'));
        $opsRows = Database::fetchAll(
            "SELECT op_class, COALESCE(SUM(quantity), 0) AS total
             FROM r2_operations
             WHERE created_at >= ? AND created_at < ?
             GROUP BY op_class",
            [$monthStart, $nextMonth]
        );

        $classA = 0;
        $classB = 0;
        foreach ($opsRows as $row) {
            if (($row['op_class'] ?? '') === 'A') {
                $classA = (int) $row['total'];
            } elseif (($row['op_class'] ?? '') === 'B') {
                $classB = (int) $row['total'];
            }
        }

        $estimate = Pricing::estimate($usedBytes, $classA, $classB);
        $estimate['month'] = gmdate('Y-m');

        Response::ok([
            'usage' => [
                'used_bytes' => $usedBytes,
                'ready_bytes' => (int) ($usageRow['ready_bytes'] ?? 0),
                'pending_bytes' => (int) ($usageRow['pending_bytes'] ?? 0),
                'quota_bytes' => $quotaBytes,
                'percent' => $percent,
            ],
            'counts' => [
                'files' => (int) ($filesRow['total'] ?? 0),
                'folders' => (int) ($foldersRow['total'] ?? 0),
                'users' => (int) ($usersRow['total'] ?? 0),
                'admins' => (int) ($adminsRow['total'] ?? 0),
            ],
            'r2' => $estimate,
        ]);
    }

    public function users(): never
    {
        Auth::requireAdmin();
        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));

        $rows = Database::fetchAll(
            "SELECT u.id, u.email, u.role, u.quota_gb, u.created_at,
                    COALESCE(SUM(f.size_bytes), 0) AS used_bytes,
                    COALESCE(SUM(CASE WHEN f.status = 'ready' THEN 1 ELSE 0 END), 0) AS file_count,
                    COALESCE(SUM(CASE WHEN f.status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count
             FROM users u
             LEFT JOIN files f ON f.user_id = u.id
             GROUP BY u.id, u.email, u.role, u.quota_gb, u.created_at
             ORDER BY u.role DESC, u.created_at ASC"
        );

        $items = array_map(static function (array $row) use ($bytesPerGb): array {
            $quotaGb = (int) $row['quota_gb'];
            $quotaBytes = $quotaGb * $bytesPerGb;
            $usedBytes = (int) $row['used_bytes'];
            $percent = $quotaBytes > 0 ? round(($usedBytes / $quotaBytes) * 100, 2) : 0.0;

            return [
                'id' => (int) $row['id'],
                'email' => (string) $row['email'],
                'role' => (string) $row['role'],
                'quota_gb' => $quotaGb,
                'quota_bytes' => $quotaBytes,
                'used_bytes' => $usedBytes,
                'percent' => $percent,
                'file_count' => (int) $row['file_count'],
                'pending_count' => (int) $row['pending_count'],
                'created_at' => Util::isoDate((string) $row['created_at']),
            ];
        }, $rows);

        Response::ok(['items' => $items]);
    }

    public function createUser(): never
    {
        Auth::requireAdmin();
        $body = Request::body();
        $email = Validator::email($body);
        $quotaGb = (int) (Validator::int($body, 'quota_gb', 1, 10000, false) ?? 100);
        $providedPassword = isset($body['password']) && is_string($body['password']) && trim($body['password']) !== '';
        $password = $providedPassword ? Validator::password($body, 'password') : Util::randomPassword(14);

        $existing = Database::fetch('SELECT id FROM users WHERE email = ? LIMIT 1', [$email]);
        if ($existing !== null) {
            throw new ApiException(409, 'EMAIL_EXISTS', 'Ya existe una cuenta con ese correo.');
        }

        $cost = max(10, min(14, (int) Config::get('security.bcrypt_cost', 12)));
        $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => $cost]);
        if (!is_string($hash) || $hash === '') {
            throw new ApiException(500, 'PASSWORD_ERROR', 'No se pudo generar la contraseña.');
        }

        try {
            $id = Database::insert(
                "INSERT INTO users (email, password_hash, role, quota_gb) VALUES (?, ?, 'usuario', ?)",
                [$email, $hash, $quotaGb]
            );
        } catch (PDOException) {
            throw new ApiException(409, 'EMAIL_EXISTS', 'Ya existe una cuenta con ese correo.');
        }

        $created = Database::fetch(
            'SELECT id, email, role, quota_gb, created_at FROM users WHERE id = ? LIMIT 1',
            [$id]
        );

        Response::ok([
            'user' => $this->mapAdminUser($created ?? [], 0, 0, 0),
            'temporary_password' => $providedPassword ? null : $password,
        ], 201);
    }

    public function updateUser(string $id): never
    {
        Auth::requireAdmin();
        $userId = $this->validId($id);
        $target = Database::fetch(
            'SELECT id, email, role, quota_gb, created_at FROM users WHERE id = ? LIMIT 1',
            [$userId]
        );

        if ($target === null) {
            throw new ApiException(404, 'USER_NOT_FOUND', 'El usuario no existe.');
        }

        if (($target['role'] ?? '') !== 'usuario') {
            throw new ApiException(403, 'FORBIDDEN', 'Solo se pueden gestionar cuentas de usuario final.');
        }

        $body = Request::body();
        $quotaGb = array_key_exists('quota_gb', $body)
            ? (int) Validator::int($body, 'quota_gb', 1, 10000)
            : (int) $target['quota_gb'];
        $resetPassword = Validator::bool($body, 'reset_password', false);

        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));
        $quotaBytes = $quotaGb * $bytesPerGb;
        $usageRow = Database::fetch(
            "SELECT COALESCE(SUM(size_bytes), 0) AS used FROM files
             WHERE user_id = ? AND status IN ('pending', 'ready')",
            [$userId]
        );
        $usedBytes = (int) ($usageRow['used'] ?? 0);

        if ($quotaBytes < $usedBytes) {
            throw new ApiException(
                409,
                'QUOTA_BELOW_USAGE',
                'La nueva cuota es menor que el espacio que el usuario ya está usando.'
            );
        }

        $temporaryPassword = null;
        $newHash = null;
        if ($resetPassword) {
            $temporaryPassword = Util::randomPassword(14);
            $cost = max(10, min(14, (int) Config::get('security.bcrypt_cost', 12)));
            $newHash = password_hash($temporaryPassword, PASSWORD_BCRYPT, ['cost' => $cost]);
            if (!is_string($newHash) || $newHash === '') {
                throw new ApiException(500, 'PASSWORD_ERROR', 'No se pudo generar la contraseña temporal.');
            }
        }

        Database::transaction(static function () use ($userId, $quotaGb, $newHash): void {
            Database::execute('UPDATE users SET quota_gb = ? WHERE id = ?', [$quotaGb, $userId]);

            if ($newHash !== null) {
                Database::execute(
                    'UPDATE users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP() WHERE id = ?',
                    [$newHash, $userId]
                );
                Database::execute('UPDATE password_resets SET used = 1 WHERE user_id = ?', [$userId]);
            }
        });

        $updated = Database::fetch(
            'SELECT id, email, role, quota_gb, created_at FROM users WHERE id = ? LIMIT 1',
            [$userId]
        );

        $fileCountRow = Database::fetch(
            "SELECT COUNT(*) AS total FROM files WHERE user_id = ? AND status = 'ready'",
            [$userId]
        );
        $pendingCountRow = Database::fetch(
            "SELECT COUNT(*) AS total FROM files WHERE user_id = ? AND status = 'pending'",
            [$userId]
        );

        Response::ok([
            'user' => $this->mapAdminUser(
                $updated ?? [],
                $usedBytes,
                (int) ($fileCountRow['total'] ?? 0),
                (int) ($pendingCountRow['total'] ?? 0)
            ),
            'temporary_password' => $temporaryPassword,
        ]);
    }

    private function mapAdminUser(array $row, int $usedBytes, int $fileCount, int $pendingCount): array
    {
        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));
        $quotaGb = (int) ($row['quota_gb'] ?? 0);
        $quotaBytes = $quotaGb * $bytesPerGb;
        $percent = $quotaBytes > 0 ? round(($usedBytes / $quotaBytes) * 100, 2) : 0.0;

        return [
            'id' => (int) ($row['id'] ?? 0),
            'email' => (string) ($row['email'] ?? ''),
            'role' => (string) ($row['role'] ?? 'usuario'),
            'quota_gb' => $quotaGb,
            'quota_bytes' => $quotaBytes,
            'used_bytes' => $usedBytes,
            'percent' => $percent,
            'file_count' => $fileCount,
            'pending_count' => $pendingCount,
            'created_at' => Util::isoDate(isset($row['created_at']) ? (string) $row['created_at'] : null),
        ];
    }

    private function validId(string $id): int
    {
        $value = filter_var($id, FILTER_VALIDATE_INT);
        if ($value === false || (int) $value <= 0) {
            throw new ApiException(400, 'VALIDATION_ERROR', 'Identificador no válido.');
        }

        return (int) $value;
    }
}
