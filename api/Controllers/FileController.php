<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Lib\ApiException;
use App\Lib\Auth;
use App\Lib\Config;
use App\Lib\Database;
use App\Lib\Logger;
use App\Lib\Operations;
use App\Lib\R2Client;
use App\Lib\Request;
use App\Lib\Response;
use App\Lib\Util;
use App\Lib\Validator;
use Throwable;

final class FileController
{
    public function index(): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];

        $folderRaw = Request::query('folder_id', null);
        $folderId = null;
        if ($folderRaw !== null && $folderRaw !== '' && $folderRaw !== 'root') {
            $filtered = filter_var($folderRaw, FILTER_VALIDATE_INT);
            if ($filtered === false || (int) $filtered <= 0) {
                throw new ApiException(400, 'VALIDATION_ERROR', 'folder_id no es válido.', ['field' => 'folder_id']);
            }
            $folderId = (int) $filtered;
            $this->assertFolder($folderId, $userId);
        }

        $search = trim((string) Request::query('search', ''));
        if (mb_strlen($search) > 100) {
            throw new ApiException(400, 'VALIDATION_ERROR', 'La búsqueda no puede superar los 100 caracteres.');
        }

        $dateFrom = Validator::date($_GET, 'date_from');
        $dateTo = Validator::date($_GET, 'date_to');
        if ($dateFrom !== null && $dateTo !== null && $dateFrom > $dateTo) {
            throw new ApiException(400, 'VALIDATION_ERROR', 'La fecha inicial no puede ser posterior a la final.');
        }

        $sort = Validator::enum($_GET, 'sort', ['recent', 'oldest'], 'recent');
        $page = max(1, (int) (Util::intOrNull(Request::query('page')) ?? 1));
        $perPage = max(1, min(60, (int) (Util::intOrNull(Request::query('per_page')) ?? 30)));
        $offset = ($page - 1) * $perPage;

        $where = ["user_id = ?", "status = 'ready'"];
        $params = [$userId];

        if ($folderId === null) {
            $where[] = 'folder_id IS NULL';
        } else {
            $where[] = 'folder_id = ?';
            $params[] = $folderId;
        }

        if ($search !== '') {
            $where[] = "(title LIKE ? ESCAPE '!' OR original_name LIKE ? ESCAPE '!')";
            $like = '%' . Util::likeEscape($search) . '%';
            $params[] = $like;
            $params[] = $like;
        }

        if ($dateFrom !== null) {
            $where[] = 'created_at >= ?';
            $params[] = $dateFrom . ' 00:00:00';
        }

        if ($dateTo !== null) {
            $where[] = 'created_at < ?';
            $params[] = gmdate('Y-m-d H:i:s', strtotime($dateTo . ' UTC') + 86400);
        }

        $whereSql = implode(' AND ', $where);
        $countRow = Database::fetch("SELECT COUNT(*) AS total FROM files WHERE $whereSql", $params);
        $total = (int) ($countRow['total'] ?? 0);

        $order = $sort === 'oldest' ? 'ASC' : 'DESC';
        $rows = Database::fetchAll(
            "SELECT id, folder_id, title, original_name, mime_type, size_bytes, r2_key, status, uploaded_at, created_at
             FROM files WHERE $whereSql ORDER BY created_at $order, id $order LIMIT $perPage OFFSET $offset",
            $params
        );

        $r2 = new R2Client();
        $items = array_map(fn (array $row): array => $this->mapFile($row, $r2), $rows);

        Response::ok([
            'items' => $items,
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'has_more' => ($offset + count($items)) < $total,
        ]);
    }

    public function presignUpload(): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $body = Request::body();

        $originalName = (string) Validator::string($body, 'original_name', 1, 255);
        $maxUpload = max(1, (int) Config::get('limits.max_upload_bytes', 2 * 1024 * 1024 * 1024));
        $size = (int) Validator::int($body, 'size_bytes', 1, $maxUpload);
        $folderId = Validator::nullableInt($body, 'folder_id');
        $this->assertFolder($folderId, $userId);

        $declaredMime = isset($body['mime_type']) && is_string($body['mime_type']) ? $body['mime_type'] : '';
        $mime = $this->resolveMime($originalName, $declaredMime);

        $r2 = new R2Client();
        if (!$r2->isConfigured()) {
            throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'Faltan las credenciales de R2 en config.php.');
        }

        $key = sprintf(
            'u%d/%s/%s/%s-%s',
            $userId,
            gmdate('Y'),
            gmdate('m'),
            Util::uuidV4(),
            Util::sanitizeFilename($originalName)
        );

        if (strlen($key) > 255) {
            $key = substr($key, 0, 255);
        }

        $uploadUrl = $r2->presignPut($key, $mime);
        $ttl = (int) Config::get('r2.presign_put_ttl', 7200);

        $fileId = Database::transaction(function () use ($userId, $folderId, $originalName, $mime, $size, $key, $user): int {
            Database::fetch('SELECT id FROM users WHERE id = ? FOR UPDATE', [$userId]);

            $used = $this->usageBytes($userId);
            $quota = $this->quotaBytes((int) $user['quota_gb']);
            if ($quota <= 0 || $used + $size > $quota) {
                throw new ApiException(
                    413,
                    'QUOTA_EXCEEDED',
                    'No hay espacio suficiente en tu cuota para este archivo.'
                );
            }

            return Database::insert(
                "INSERT INTO files (user_id, folder_id, original_name, mime_type, size_bytes, r2_key, status)
                 VALUES (?, ?, ?, ?, ?, ?, 'pending')",
                [$userId, $folderId, $originalName, $mime, $size, $key]
            );
        });

        Response::ok([
            'file_id' => $fileId,
            'upload_url' => $uploadUrl,
            'method' => 'PUT',
            'headers' => ['Content-Type' => $mime],
            'expires_at' => gmdate('c', time() + max(1, $ttl)),
            'original_name' => $originalName,
        ], 201);
    }

    public function confirm(): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $body = Request::body();
        $fileId = (int) Validator::int($body, 'file_id', 1);

        $file = $this->findFile($fileId, $userId);
        if ($file === null) {
            throw new ApiException(404, 'FILE_NOT_FOUND', 'El archivo no existe.');
        }

        $r2 = new R2Client();
        if (!$r2->isConfigured()) {
            throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'Faltan las credenciales de R2 en config.php.');
        }

        if ($file['status'] === 'ready') {
            Response::ok(['file' => $this->mapFile($file, $r2)]);
        }

        $meta = $r2->headObject((string) $file['r2_key']);
        if ($meta === null) {
            throw new ApiException(409, 'UPLOAD_NOT_FOUND', 'La subida no se ha completado en R2. Reinténtala.');
        }

        $actualSize = (int) $meta['size'];
        $maxUpload = max(1, (int) Config::get('limits.max_upload_bytes', 2 * 1024 * 1024 * 1024));
        if ($actualSize > $maxUpload) {
            $this->discardPending($r2, $file, $userId);
            throw new ApiException(413, 'FILE_TOO_LARGE', 'El archivo supera el tamaño máximo permitido.');
        }

        $mime = Util::normalizeMime((string) $meta['content_type']);
        if ($mime === '' || $mime === 'application/octet-stream') {
            $mime = (string) $file['mime_type'];
        }
        if (!in_array($mime, $this->allowedMimeList(), true)) {
            $this->discardPending($r2, $file, $userId);
            throw new ApiException(400, 'UNSUPPORTED_TYPE', 'El tipo de archivo no está permitido.');
        }

        $title = array_key_exists('title', $body) ? Validator::title($body) : $file['title'];
        $folderId = array_key_exists('folder_id', $body)
            ? Validator::nullableInt($body, 'folder_id')
            : ($file['folder_id'] !== null ? (int) $file['folder_id'] : null);
        $this->assertFolder($folderId, $userId);

        $declaredSize = (int) $file['size_bytes'];
        $extraBytes = max(0, $actualSize - $declaredSize);

        Database::transaction(function () use ($userId, $fileId, $actualSize, $mime, $title, $folderId, $extraBytes, $user): void {
            Database::fetch('SELECT id FROM users WHERE id = ? FOR UPDATE', [$userId]);

            if ($extraBytes > 0) {
                $used = $this->usageBytes($userId);
                $quota = $this->quotaBytes((int) $user['quota_gb']);
                if ($quota <= 0 || $used + $extraBytes > $quota) {
                    throw new ApiException(413, 'QUOTA_EXCEEDED', 'El archivo real supera la cuota disponible.');
                }
            }

            Database::execute(
                "UPDATE files
                 SET size_bytes = ?, mime_type = ?, title = ?, folder_id = ?, status = 'ready', uploaded_at = UTC_TIMESTAMP()
                 WHERE id = ? AND user_id = ? AND status = 'pending'",
                [$actualSize, $mime, $title, $folderId, $fileId, $userId]
            );
        });

        Operations::record($userId, 'PutObject', 'A', 1, $actualSize);
        Operations::record($userId, 'HeadObject', 'B', 1, $actualSize);

        $confirmed = $this->findFile($fileId, $userId);
        if ($confirmed === null) {
            throw new ApiException(500, 'FILE_NOT_FOUND', 'No se pudo confirmar el archivo.');
        }

        Response::ok(['file' => $this->mapFile($confirmed, $r2)]);
    }
    public function update(string $id): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $fileId = $this->validId($id);
        $file = $this->findFile($fileId, $userId);

        if ($file === null) {
            throw new ApiException(404, 'FILE_NOT_FOUND', 'El archivo no existe.');
        }

        $body = Request::body();
        $title = Validator::title($body);

        Database::execute('UPDATE files SET title = ? WHERE id = ? AND user_id = ?', [$title, $fileId, $userId]);
        $file['title'] = $title;

        Response::ok(['file' => $this->mapFile($file, new R2Client())]);
    }

    public function delete(string $id): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $fileId = $this->validId($id);
        $file = $this->findFile($fileId, $userId);

        if ($file === null) {
            throw new ApiException(404, 'FILE_NOT_FOUND', 'El archivo no existe.');
        }

        $r2 = new R2Client();
        if (!$r2->isConfigured()) {
            throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'Faltan las credenciales de R2 en config.php.');
        }

        $r2->deleteObject((string) $file['r2_key']);
        Database::execute('DELETE FROM files WHERE id = ? AND user_id = ?', [$fileId, $userId]);
        Operations::record($userId, 'DeleteObject', 'A', 1, (int) $file['size_bytes']);

        Response::ok(['deleted' => true]);
    }

    public function bulkDelete(): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $body = Request::body();
        $ids = Validator::intArray($body, 'ids');
        $placeholders = Database::placeholders(count($ids));

        $rows = Database::fetchAll(
            "SELECT id, r2_key, size_bytes FROM files WHERE user_id = ? AND id IN ($placeholders)",
            array_merge([$userId], $ids)
        );

        $byId = [];
        foreach ($rows as $row) {
            $byId[(int) $row['id']] = $row;
        }

        $r2 = new R2Client();
        if ($rows !== [] && !$r2->isConfigured()) {
            throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'Faltan las credenciales de R2 en config.php.');
        }

        $deleted = [];
        $failed = [];
        $notFound = [];

        foreach ($ids as $id) {
            if (!isset($byId[$id])) {
                $notFound[] = $id;
                continue;
            }

            $row = $byId[$id];
            try {
                if ($r2->isConfigured()) {
                    $r2->deleteObject((string) $row['r2_key']);
                }
                $deleted[] = $id;
                Operations::record($userId, 'DeleteObject', 'A', 1, (int) $row['size_bytes']);
            } catch (Throwable $e) {
                Logger::exception($e, ['context' => 'bulk_delete_file', 'file_id' => $id]);
                $failed[] = ['id' => $id, 'message' => 'No se pudo eliminar de R2.'];
            }
        }

        if ($deleted !== []) {
            $deletePlaceholders = Database::placeholders(count($deleted));
            Database::execute(
                "DELETE FROM files WHERE user_id = ? AND id IN ($deletePlaceholders)",
                array_merge([$userId], $deleted)
            );
        }

        Response::ok([
            'deleted' => $deleted,
            'failed' => $failed,
            'not_found' => $notFound,
        ]);
    }

    public function bulkMove(): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $body = Request::body();
        $ids = Validator::intArray($body, 'ids');
        $folderId = Validator::nullableInt($body, 'folder_id');
        $this->assertFolder($folderId, $userId);

        $placeholders = Database::placeholders(count($ids));
        $moved = Database::execute(
            "UPDATE files SET folder_id = ? WHERE user_id = ? AND id IN ($placeholders)",
            array_merge([$folderId, $userId], $ids)
        );

        Response::ok(['moved' => $moved]);
    }

    public function download(string $id): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $fileId = $this->validId($id);
        $file = $this->findFile($fileId, $userId);

        if ($file === null || $file['status'] !== 'ready') {
            throw new ApiException(404, 'FILE_NOT_FOUND', 'El archivo no existe.');
        }

        $r2 = new R2Client();
        if (!$r2->isConfigured()) {
            throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'Faltan las credenciales de R2 en config.php.');
        }

        $inline = in_array((string) Request::query('inline', '0'), ['1', 'true'], true);
        $filename = (string) ($file['title'] !== null && $file['title'] !== '' ? $file['title'] : $file['original_name']);
        $ttl = max(60, (int) Config::get('r2.presign_get_ttl', 300));
        $disposition = Util::contentDisposition($filename, $inline);
        $url = $r2->presignGet((string) $file['r2_key'], $ttl, $disposition);

        Operations::record($userId, 'GetObject', 'B', 1, (int) $file['size_bytes']);

        Response::ok([
            'url' => $url,
            'expires_at' => gmdate('c', time() + $ttl),
            'filename' => $filename,
        ]);
    }
    private function mapFile(array $row, R2Client $r2): array
    {
        $title = $row['title'] !== null && $row['title'] !== '' ? (string) $row['title'] : null;
        $originalName = (string) $row['original_name'];
        $previewUrl = null;
        $previewExpires = null;

        if (($row['status'] ?? 'ready') === 'ready' && $r2->isConfigured()) {
            try {
                $ttl = max(60, (int) Config::get('r2.preview_ttl', 900));
                $previewUrl = $r2->presignGet((string) $row['r2_key'], $ttl);
                $previewExpires = gmdate('c', time() + $ttl);
            } catch (Throwable $e) {
                Logger::exception($e, ['context' => 'preview_url', 'file_id' => (int) $row['id']]);
            }
        }

        return [
            'id' => (int) $row['id'],
            'title' => $title,
            'display_name' => $title ?? $originalName,
            'original_name' => $originalName,
            'mime_type' => (string) $row['mime_type'],
            'size_bytes' => (int) $row['size_bytes'],
            'folder_id' => $row['folder_id'] !== null ? (int) $row['folder_id'] : null,
            'kind' => Util::fileKind((string) $row['mime_type'], $originalName),
            'status' => (string) $row['status'],
            'preview_url' => $previewUrl,
            'preview_expires_at' => $previewExpires,
            'created_at' => Util::isoDate((string) $row['created_at']),
            'uploaded_at' => Util::isoDate($row['uploaded_at'] !== null ? (string) $row['uploaded_at'] : null),
        ];
    }

    private function findFile(int $fileId, int $userId): ?array
    {
        return Database::fetch(
            'SELECT id, user_id, folder_id, title, original_name, mime_type, size_bytes, r2_key, status, uploaded_at, created_at
             FROM files WHERE id = ? AND user_id = ? LIMIT 1',
            [$fileId, $userId]
        );
    }

    private function assertFolder(?int $folderId, int $userId): void
    {
        if ($folderId === null) {
            return;
        }

        $folder = Database::fetch(
            'SELECT id FROM folders WHERE id = ? AND user_id = ? LIMIT 1',
            [$folderId, $userId]
        );

        if ($folder === null) {
            throw new ApiException(404, 'FOLDER_NOT_FOUND', 'La carpeta no existe.');
        }
    }

    private function usageBytes(int $userId): int
    {
        $row = Database::fetch(
            "SELECT COALESCE(SUM(size_bytes), 0) AS used FROM files
             WHERE user_id = ? AND status IN ('pending', 'ready')",
            [$userId]
        );

        return (int) ($row['used'] ?? 0);
    }

    private function quotaBytes(int $quotaGb): int
    {
        $bytesPerGb = max(1, (int) Config::get('pricing.bytes_per_gb', 1_000_000_000));

        return max(0, $quotaGb) * $bytesPerGb;
    }

    private function resolveMime(string $name, string $declaredMime): string
    {
        $extension = Util::extension($name);
        $map = $this->mimeByExtension();

        if (!isset($map[$extension])) {
            throw new ApiException(400, 'UNSUPPORTED_TYPE', 'La extensión del archivo no está permitida.', ['field' => 'original_name']);
        }

        $mime = Util::normalizeMime($declaredMime);
        if ($mime === '' || $mime === 'application/octet-stream') {
            $mime = $map[$extension];
        }

        if (!in_array($mime, $this->allowedMimeList(), true)) {
            throw new ApiException(400, 'UNSUPPORTED_TYPE', 'El tipo de archivo no está permitido.', ['field' => 'mime_type']);
        }

        return $mime;
    }

    private function allowedMimeList(): array
    {
        $allowed = Config::get('limits.allowed_mime', []);
        if (is_array($allowed) && $allowed !== []) {
            return array_values(array_filter($allowed, 'is_string'));
        }

        return [
            'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif',
            'video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska',
            'application/pdf', 'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'text/plain', 'text/csv', 'application/rtf',
            'application/vnd.oasis.opendocument.text',
            'application/vnd.oasis.opendocument.spreadsheet',
            'application/vnd.oasis.opendocument.presentation',
            'application/zip',
        ];
    }

    private function mimeByExtension(): array
    {
        $map = Config::get('limits.mime_by_extension', []);
        if (is_array($map) && $map !== []) {
            return $map;
        }

        return [
            'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
            'webp' => 'image/webp', 'gif' => 'image/gif', 'avif' => 'image/avif',
            'heic' => 'image/heic', 'heif' => 'image/heif',
            'mp4' => 'video/mp4', 'webm' => 'video/webm', 'mov' => 'video/quicktime',
            'mkv' => 'video/x-matroska',
            'pdf' => 'application/pdf', 'doc' => 'application/msword',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls' => 'application/vnd.ms-excel',
            'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'ppt' => 'application/vnd.ms-powerpoint',
            'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'txt' => 'text/plain', 'csv' => 'text/csv', 'rtf' => 'application/rtf',
            'odt' => 'application/vnd.oasis.opendocument.text',
            'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
            'odp' => 'application/vnd.oasis.opendocument.presentation',
            'zip' => 'application/zip',
        ];
    }

    private function discardPending(R2Client $r2, array $file, int $userId): void
    {
        try {
            $r2->deleteObject((string) $file['r2_key']);
            Operations::record($userId, 'DeleteObject', 'A', 1, (int) $file['size_bytes']);
        } catch (Throwable $e) {
            Logger::exception($e, ['context' => 'discard_pending', 'file_id' => (int) $file['id']]);
        }

        Database::execute("DELETE FROM files WHERE id = ? AND user_id = ? AND status = 'pending'", [(int) $file['id'], $userId]);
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
