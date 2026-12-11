<?php
declare(strict_types=1);

namespace App\Lib;

use Throwable;

final class Operations
{
    public static function record(
        ?int $userId,
        string $operation,
        string $class,
        int $quantity = 1,
        int $bytes = 0,
    ): void {
        if (!in_array($class, ['A', 'B'], true)) {
            return;
        }

        try {
            Database::execute(
                'INSERT INTO r2_operations (user_id, operation, op_class, quantity, bytes)
                 VALUES (?, ?, ?, ?, ?)',
                [$userId, $operation, $class, max(1, $quantity), max(0, $bytes)]
            );
        } catch (Throwable $e) {
            Logger::exception($e, ['context' => 'r2_operation_record', 'operation' => $operation]);
        }
    }
}
