<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Lib\ApiException;
use App\Lib\Auth;
use App\Lib\Database;
use App\Lib\Logger;
use App\Lib\Operations;
use App\Lib\R2Client;
use App\Lib\Request;
use App\Lib\Response;
use App\Lib\Util;
use App\Lib\Validator;
use Throwable;

final class FolderController
{
    public function index(): never
    {
        $user = Auth::require();

        $rows = Database::fetchAll(
            "SELECT f.id, f.name, f.parent_id, f.created_at,
                    COUNT(fi.id) AS file_count,
                    COALESCE(SUM(fi.size_bytes), 0) AS size_bytes
             FROM folders f
             LEFT JOIN files fi ON fi.folder_id = f.id AND fi.status = 'ready'
             WHERE f.user_id = ?
             GROUP BY f.id, f.name, f.parent_id, f.created_at
             ORDER BY f.name ASC",
            [(int) $user['id']]
        );

        $items = array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'parent_id' => $row['parent_id'] !== null ? (int) $row['parent_id'] : null,
                'file_count' => (int) $row['file_count'],
                'size_bytes' => (int) $row['size_bytes'],
                'created_at' => Util::isoDate((string) $row['created_at']),
            ];
        }, $rows);

        Response::ok(['items' => $items]);
    }

    public function create(): never
    {
        $user = Auth::require();
        $body = Request::body();
        $name = Validator::name($body);
        $parentId = Validator::nullableInt($body, 'parent_id');
        $userId = (int) $user['id'];

        $this->assertParent($parentId, $userId);
        $this->assertUniqueName($userId, $parentId, $name);

        $id = Database::insert(
            'INSERT INTO folders (user_id, parent_id, name) VALUES (?, ?, ?)',
            [$userId, $parentId, $name]
        );

        Response::ok([
            'folder' => [
                'id' => $id,
                'name' => $name,
                'parent_id' => $parentId,
                'file_count' => 0,
                'size_bytes' => 0,
                'created_at' => gmdate('c'),
            ],
        ], 201);
    }

    public function update(string $id): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $folderId = $this->validId($id);
        $folder = $this->findFolder($folderId, $userId);
        $body = Request::body();
        $name = Validator::name($body);

        $parentId = $folder['parent_id'] !== null ? (int) $folder['parent_id'] : null;
        $this->assertUniqueName($userId, $parentId, $name, $folderId);

        Database::execute('UPDATE folders SET name = ? WHERE id = ? AND user_id = ?', [$name, $folderId, $userId]);

        Response::ok([
            'folder' => [
                'id' => $folderId,
                'name' => $name,
                'parent_id' => $parentId,
                'created_at' => Util::isoDate((string) $folder['created_at']),
            ],
        ]);
    }

    public function delete(string $id): never
    {
        $user = Auth::require();
        $userId = (int) $user['id'];
        $folderId = $this->validId($id);
        $this->findFolder($folderId, $userId);

        $folderIds = $this->descendantIds($folderId, $userId);
        $placeholders = Database::placeholders(count($folderIds));
        $files = Database::fetchAll(
            "SELECT id, r2_key, size_bytes FROM files
             WHERE user_id = ? AND folder_id IN ($placeholders)",
            array_merge([$userId], $folderIds)
        );

        $failures = [];
        if ($files !== []) {
            $r2 = new R2Client();
            if (!$r2->isConfigured()) {
                throw new ApiException(500, 'STORAGE_NOT_CONFIGURED', 'No se puede borrar la carpeta: R2 no está configurado.');
            }

            foreach ($files as $file) {
                try {
                    $r2->deleteObject((string) $file['r2_key']);
                    Operations::record($userId, 'DeleteObject', 'A', 1, (int) $file['size_bytes']);
                } catch (Throwable $e) {
                    $failures[] = (int) $file['id'];
                    Logger::exception($e, ['context' => 'folder_delete_file', 'file_id' => (int) $file['id']]);
                }
            }
        }

        if ($failures !== []) {
            throw new ApiException(
                502,
                'STORAGE_ERROR',
                'No se pudieron borrar todos los archivos de R2. La carpeta no se ha eliminado.',
                ['failed_file_ids' => $failures]
            );
        }

        Database::execute('DELETE FROM folders WHERE id = ? AND user_id = ?', [$folderId, $userId]);

        Response::ok([
            'deleted_folders' => count($folderIds),
            'deleted_files' => count($files),
        ]);
    }

    private function findFolder(int $folderId, int $userId): array
    {
        $folder = Database::fetch(
            'SELECT id, name, parent_id, created_at FROM folders WHERE id = ? AND user_id = ? LIMIT 1',
            [$folderId, $userId]
        );

        if ($folder === null) {
            throw new ApiException(404, 'FOLDER_NOT_FOUND', 'La carpeta no existe.');
        }

        return $folder;
    }

    private function assertParent(?int $parentId, int $userId): void
    {
        if ($parentId === null) {
            return;
        }

        $parent = Database::fetch(
            'SELECT id FROM folders WHERE id = ? AND user_id = ? LIMIT 1',
            [$parentId, $userId]
        );

        if ($parent === null) {
            throw new ApiException(404, 'FOLDER_NOT_FOUND', 'La carpeta padre no existe.');
        }
    }

    private function assertUniqueName(int $userId, ?int $parentId, string $name, ?int $exceptId = null): void
    {
        $sql = 'SELECT id FROM folders WHERE user_id = ? AND parent_id <=> ? AND name = ?';
        $params = [$userId, $parentId, $name];

        if ($exceptId !== null) {
            $sql .= ' AND id <> ?';
            $params[] = $exceptId;
        }

        $sql .= ' LIMIT 1';
        $existing = Database::fetch($sql, $params);

        if ($existing !== null) {
            throw new ApiException(409, 'FOLDER_EXISTS', 'Ya existe una carpeta con ese nombre en esta ubicación.');
        }
    }

    private function descendantIds(int $rootId, int $userId): array
    {
        $ids = [$rootId];
        $queue = [$rootId];

        while ($queue !== []) {
            $current = array_shift($queue);
            $children = Database::fetchAll(
                'SELECT id FROM folders WHERE user_id = ? AND parent_id = ?',
                [$userId, $current]
            );

            foreach ($children as $child) {
                $childId = (int) $child['id'];
                if (!in_array($childId, $ids, true)) {
                    $ids[] = $childId;
                    $queue[] = $childId;
                }
            }
        }

        return $ids;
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

