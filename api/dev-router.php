<?php
declare(strict_types=1);

// Router para el servidor embebido:
// php -S 127.0.0.1:8000 -t api api/dev-router.php
$_SERVER['SCRIPT_NAME'] = '/api/index.php';

require __DIR__ . '/index.php';
