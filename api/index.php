<?php
declare(strict_types=1);


use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\FileController;
use App\Controllers\FolderController;
use App\Lib\ApiException;
use App\Lib\Auth;
use App\Lib\Config;
use App\Lib\Logger;
use App\Lib\Request;
use App\Lib\Response;

require __DIR__ . '/bootstrap.php';


set_exception_handler(static function (Throwable $e): void {
    if ($e instanceof ApiException) {
        if ($e->status >= 500) {
            Logger::exception($e, ['code' => $e->errorCode]);
        }
        Response::error($e->status, $e->errorCode, $e->getMessage(), $e->details);
    }

    Logger::exception($e);
    $message = Config::isLocal() ? $e->getMessage() : 'Error interno del servidor.';
    Response::error(500, 'INTERNAL_ERROR', $message);
});

if (Request::method() === 'OPTIONS') {
    Response::noContent();
}

$routes = [
    ['POST', '/auth/login', AuthController::class, 'login', false, false],
    ['POST', '/auth/forgot-password', AuthController::class, 'forgotPassword', false, false],
    ['POST', '/auth/reset-password', AuthController::class, 'resetPassword', false, false],
    ['GET', '/auth/me', AuthController::class, 'me', true, false],
    ['POST', '/auth/change-password', AuthController::class, 'changePassword', true, false],

    ['GET', '/folders', FolderController::class, 'index', true, false],
    ['POST', '/folders', FolderController::class, 'create', true, false],
    ['PATCH', '/folders/{id}', FolderController::class, 'update', true, false],
    ['DELETE', '/folders/{id}', FolderController::class, 'delete', true, false],

    ['GET', '/files', FileController::class, 'index', true, false],
    ['POST', '/files/presign-upload', FileController::class, 'presignUpload', true, false],
    ['POST', '/files/bulk-delete', FileController::class, 'bulkDelete', true, false],
    ['POST', '/files/bulk-move', FileController::class, 'bulkMove', true, false],
    ['POST', '/files', FileController::class, 'confirm', true, false],
    ['PATCH', '/files/{id}', FileController::class, 'update', true, false],
    ['DELETE', '/files/{id}', FileController::class, 'delete', true, false],
    ['GET', '/files/{id}/download', FileController::class, 'download', true, false],

    ['GET', '/admin/stats', AdminController::class, 'stats', true, true],
    ['GET', '/admin/users', AdminController::class, 'users', true, true],
    ['POST', '/admin/users', AdminController::class, 'createUser', true, true],
    ['PATCH', '/admin/users/{id}', AdminController::class, 'updateUser', true, true],
];

$method = Request::method();
$path = Request::path();
$pathMatched = false;

foreach ($routes as $route) {
    [$routeMethod, $pattern, $controllerClass, $action, $requiresAuth, $requiresAdmin] = $route;
    $regex = '#^' . preg_replace('/\{id\}/', '([0-9]+)', $pattern) . '$#';

    if (preg_match($regex, $path, $matches) !== 1) {
        continue;
    }

    $pathMatched = true;
    if ($routeMethod !== $method) {
        continue;
    }

    if ($requiresAdmin) {
        Auth::requireAdmin();
    } elseif ($requiresAuth) {
        Auth::require();
    }

    $params = array_slice($matches, 1);
    $controller = new $controllerClass();
    $controller->{$action}(...$params);

    Response::error(500, 'INTERNAL_ERROR', 'La petición no produjo respuesta.');
}

if ($pathMatched) {
    Response::error(405, 'METHOD_NOT_ALLOWED', 'Método HTTP no permitido para esta ruta.');
}

Response::error(404, 'NOT_FOUND', 'Ruta no encontrada.');
