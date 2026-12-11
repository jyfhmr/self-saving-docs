<?php
declare(strict_types=1);

namespace App\Lib;

use Throwable;

final class Logger
{
    private static string $path = '';

    public static function init(string $path): void
    {
        self::$path = rtrim($path, '/\\');

        if (self::$path === '') {
            return;
        }

        if (!is_dir(self::$path)) {
            @mkdir(self::$path, 0775, true);
        }
    }

    public static function info(string $message, array $context = []): void
    {
        self::write('info', $message, $context);
    }

    public static function error(string $message, array $context = []): void
    {
        self::write('error', $message, $context);
    }

    private static function write(string $level, string $message, array $context): void
    {
        $line = json_encode([
            'timestamp' => gmdate('c'),
            'level' => $level,
            'message' => $message,
            'context' => $context,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if ($line === false) {
            return;
        }

        if (self::$path !== '' && is_dir(self::$path)) {
            $file = self::$path . '/app-' . gmdate('Y-m-d') . '.log';
            if (@file_put_contents($file, $line . PHP_EOL, FILE_APPEND | LOCK_EX) !== false) {
                return;
            }
        }

        error_log($line);
    }

    public static function exception(Throwable $e, array $context = []): void
    {
        self::error($e->getMessage(), array_merge($context, [
            'exception' => get_class($e),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
        ]));
    }
}
