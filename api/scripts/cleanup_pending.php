<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Este script solo se puede ejecutar por CLI.\n");
}

require dirname(__DIR__) . '/bootstrap.php';

use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Logger;
use App\Lib\Operations;
use App\Lib\R2Client;
use App\Lib\RateLimiter;

$ttl = max(3600, (int) Config::get('limits.pending_ttl', 86400));
$since = gmdate('Y-m-d H:i:s', time() - $ttl);

$pending = Database::fetchAll(
    "SELECT id, user_id, r2_key, size_bytes FROM files
     WHERE status = 'pending' AND created_at < ?",
    [$since]
);

$deleted = 0;
$failed = 0;
$r2 = new R2Client();

if ($pending !== [] && !$r2->isConfigured()) {
    fwrite(STDERR, "R2 no está configurado. No se han borrado pendientes para no dejar objetos huérfanos.\n");
    $failed = count($pending);
} else {
    foreach ($pending as $file) {
        try {
            $r2->deleteObject((string) $file['r2_key']);
            Database::execute('DELETE FROM files WHERE id = ? AND status = ?', [(int) $file['id'], 'pending']);
            Operations::record((int) $file['user_id'], 'DeleteObject', 'A', 1, (int) $file['size_bytes']);
            $deleted++;
        } catch (Throwable $e) {
            Logger::exception($e, ['context' => 'cleanup_pending', 'file_id' => (int) $file['id']]);
            $failed++;
        }
    }
}

RateLimiter::prune();

fwrite(STDOUT, json_encode([
    'pending_found' => count($pending),
    'deleted' => $deleted,
    'failed' => $failed,
    'pruned' => true,
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL);

exit($failed > 0 ? 1 : 0);
