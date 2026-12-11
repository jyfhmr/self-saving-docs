<?php
declare(strict_types=1);

namespace App\Lib;

use DateTimeImmutable;

final class Validator
{
    public static function string(
        array $data,
        string $key,
        int $min = 1,
        int $max = 255,
        bool $required = true,
    ): ?string {
        $value = $data[$key] ?? null;

        if ($value === null) {
            if ($required) {
                self::fail($key, 'Este campo es obligatorio.');
            }

            return null;
        }

        if (!is_string($value)) {
            self::fail($key, 'Debe ser texto.');
        }

        $value = trim($value);
        $length = self::length($value);

        if ($length < $min) {
            self::fail($key, $min === 1 ? 'Este campo es obligatorio.' : 'Debe tener al menos ' . $min . ' caracteres.');
        }

        if ($length > $max) {
            self::fail($key, 'No puede superar los ' . $max . ' caracteres.');
        }

        return $value;
    }

    public static function email(array $data, string $key = 'email'): string
    {
        $email = self::string($data, $key, 3, 190);
        $email = strtolower((string) $email);

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            self::fail($key, 'Introduce un correo válido.');
        }

        return $email;
    }

    public static function int(
        array $data,
        string $key,
        int $min = PHP_INT_MIN,
        int $max = PHP_INT_MAX,
        bool $required = true,
    ): ?int {
        $value = $data[$key] ?? null;

        if ($value === null || $value === '') {
            if ($required) {
                self::fail($key, 'Este campo es obligatorio.');
            }

            return null;
        }

        $filtered = filter_var($value, FILTER_VALIDATE_INT);
        if ($filtered === false) {
            self::fail($key, 'Debe ser un número entero.');
        }

        $filtered = (int) $filtered;
        if ($filtered < $min || $filtered > $max) {
            self::fail($key, 'Debe estar entre ' . $min . ' y ' . $max . '.');
        }

        return $filtered;
    }

    public static function nullableInt(array $data, string $key): ?int
    {
        $value = $data[$key] ?? null;

        if ($value === null || $value === '') {
            return null;
        }

        $filtered = filter_var($value, FILTER_VALIDATE_INT);
        if ($filtered === false || (int) $filtered <= 0) {
            self::fail($key, 'Debe ser un identificador válido.');
        }

        return (int) $filtered;
    }

    public static function bool(array $data, string $key, bool $default = false): bool
    {
        $value = $data[$key] ?? null;

        if ($value === null || $value === '') {
            return $default;
        }

        if (is_bool($value)) {
            return $value;
        }

        if ($value === 1 || $value === '1' || $value === 'true') {
            return true;
        }

        if ($value === 0 || $value === '0' || $value === 'false') {
            return false;
        }

        self::fail($key, 'Debe ser verdadero o falso.');
    }

    public static function date(array $data, string $key, bool $required = false): ?string
    {
        $value = $data[$key] ?? null;

        if ($value === null || $value === '') {
            if ($required) {
                self::fail($key, 'Este campo es obligatorio.');
            }

            return null;
        }

        if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            self::fail($key, 'Usa el formato YYYY-MM-DD.');
        }

        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if ($date === false || $date->format('Y-m-d') !== $value) {
            self::fail($key, 'La fecha no es válida.');
        }

        return $value;
    }

    public static function enum(array $data, string $key, array $allowed, string $default): string
    {
        $value = $data[$key] ?? null;
        if ($value === null || $value === '') {
            return $default;
        }

        if (!is_string($value) || !in_array($value, $allowed, true)) {
            self::fail($key, 'Valor no permitido.');
        }

        return $value;
    }

    public static function intArray(array $data, string $key, int $maxItems = 200): array
    {
        $value = $data[$key] ?? null;

        if (!is_array($value) || $value === []) {
            self::fail($key, 'Debes seleccionar al menos un elemento.');
        }

        if (count($value) > $maxItems) {
            self::fail($key, 'No puedes operar sobre más de ' . $maxItems . ' elementos a la vez.');
        }

        $ids = [];
        foreach ($value as $item) {
            $filtered = filter_var($item, FILTER_VALIDATE_INT);
            if ($filtered === false || (int) $filtered <= 0) {
                self::fail($key, 'La lista contiene un identificador inválido.');
            }
            $ids[] = (int) $filtered;
        }

        $ids = array_values(array_unique($ids));
        if ($ids === []) {
            self::fail($key, 'Debes seleccionar al menos un elemento.');
        }

        return $ids;
    }

    public static function password(array $data, string $key = 'password'): string
    {
        $value = $data[$key] ?? null;

        if (!is_string($value)) {
            self::fail($key, 'La contraseña es obligatoria.');
        }

        if (strlen($value) < 10) {
            self::fail($key, 'La contraseña debe tener al menos 10 caracteres.');
        }

        if (strlen($value) > 72) {
            self::fail($key, 'La contraseña no puede superar los 72 bytes.');
        }

        if (preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            self::fail($key, 'La contraseña contiene caracteres no permitidos.');
        }

        return $value;
    }

    public static function name(array $data, string $key = 'name', int $max = 120): string
    {
        $value = self::string($data, $key, 1, $max);
        $value = (string) $value;

        if ($value === '.' || $value === '..' || str_contains($value, '/') || str_contains($value, '\\')) {
            self::fail($key, 'El nombre contiene caracteres no permitidos.');
        }

        if (preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            self::fail($key, 'El nombre contiene caracteres no permitidos.');
        }

        return $value;
    }

    public static function title(array $data): ?string
    {
        $value = self::string($data, 'title', 0, 255, false);

        return $value === null || $value === '' ? null : $value;
    }

    private static function length(string $value): int
    {
        return function_exists('mb_strlen') ? mb_strlen($value) : strlen($value);
    }

    private static function fail(string $key, string $message): never
    {
        throw new ApiException(400, 'VALIDATION_ERROR', $message, ['field' => $key]);
    }
}
