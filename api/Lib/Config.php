<?php
declare(strict_types=1);

namespace App\Lib;

use RuntimeException;

final class Config
{
    private static ?array $data = null;

    public static function load(): array
    {
        if (self::$data !== null) {
            return self::$data;
        }

        $libDir = __DIR__;
        $candidates = [];

        $envPath = getenv('APP_CONFIG_PATH');
        if (is_string($envPath) && $envPath !== '') {
            $candidates[] = $envPath;
        }

        // Producción en la raíz del dominio (fuera de public_html).
        // También cubre despliegues en subcarpeta, p. ej. public_html/docedoce/api/Lib.
        $candidates[] = dirname($libDir, 4) . '/config.php';
        // Producción en public_html (un nivel por encima de la app).
        $candidates[] = dirname($libDir, 3) . '/config.php';
        // Desarrollo o app en subcarpeta: raíz de la app.
        $candidates[] = dirname($libDir, 2) . '/config.php';
        // Fallback: api/config.php (debe estar bloqueado por .htaccess).
        $candidates[] = dirname($libDir) . '/config.php';

        foreach ($candidates as $path) {
            if (!is_file($path)) {
                continue;
            }

            $data = require $path;
            if (!is_array($data)) {
                throw new RuntimeException('config.php debe devolver un array de configuración.');
            }

            self::validate($data);
            self::$data = $data;

            return $data;
        }

        throw new RuntimeException(
            'No se encontró config.php. Copia config.example.php a config.php y rellena las credenciales.'
        );
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $data = self::load();
        $segments = explode('.', $key);
        $value = $data;

        foreach ($segments as $segment) {
            if (!is_array($value) || !array_key_exists($segment, $value)) {
                return $default;
            }
            $value = $value[$segment];
        }

        return $value;
    }

    public static function all(): array
    {
        return self::load();
    }

    public static function isLocal(): bool
    {
        return self::get('app.env', 'production') === 'local';
    }

    private static function validate(array $data): void
    {
        $required = [
            'db.host',
            'db.name',
            'db.user',
            'jwt.secret',
        ];

        foreach ($required as $key) {
            $segments = explode('.', $key);
            $value = $data;
            foreach ($segments as $segment) {
                $value = is_array($value) ? ($value[$segment] ?? null) : null;
            }
            if (!is_string($value) || trim($value) === '') {
                throw new RuntimeException(
                    'Falta configurar "' . $key . '" en config.php. Revisa config.example.php.'
                );
            }
        }

        $secret = (string) ($data['jwt']['secret'] ?? '');
        if (strlen($secret) < 32) {
            throw new RuntimeException('JWT_SECRET debe tener al menos 32 caracteres aleatorios.');
        }
    }
}
