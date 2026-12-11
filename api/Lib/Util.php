<?php
declare(strict_types=1);

namespace App\Lib;

use DateTimeImmutable;
use DateTimeZone;

final class Util
{
    public static function uuidV4(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }

    public static function sanitizeFilename(string $name, string $fallback = 'archivo'): string
    {
        $name = trim($name);
        $name = str_replace(["\0", "\r", "\n", '\\', '/'], '_', $name);
        $name = preg_replace('/\.{2,}/', '.', $name) ?? $name;
        $name = preg_replace('/[^A-Za-z0-9._-]+/u', '_', $name) ?? $name;
        $name = trim($name, '._- ');

        if ($name === '') {
            $name = $fallback;
        }

        $extension = pathinfo($name, PATHINFO_EXTENSION);
        $base = pathinfo($name, PATHINFO_FILENAME);
        $base = substr($base !== '' ? $base : $fallback, 0, 80);

        if ($extension !== '') {
            return $base . '.' . substr($extension, 0, 12);
        }

        return $base;
    }

    public static function extension(string $name): string
    {
        return strtolower((string) pathinfo($name, PATHINFO_EXTENSION));
    }

    public static function normalizeMime(string $mime): string
    {
        $mime = strtolower(trim(explode(';', $mime)[0] ?? ''));

        return $mime;
    }

    public static function fileKind(string $mime, string $name): string
    {
        $mime = self::normalizeMime($mime);
        $extension = self::extension($name);

        if (str_starts_with($mime, 'image/') || in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'heif'], true)) {
            return 'image';
        }

        if (str_starts_with($mime, 'video/') || in_array($extension, ['mp4', 'webm', 'mov', 'mkv', 'avi'], true)) {
            return 'video';
        }

        if ($mime === 'application/pdf' || $extension === 'pdf') {
            return 'pdf';
        }

        return 'document';
    }

    public static function contentDisposition(string $filename, bool $inline): string
    {
        $filename = str_replace(["\r", "\n"], '', trim($filename));
        if ($filename === '') {
            $filename = 'archivo';
        }

        $ascii = preg_replace('/[^\x20-\x7E]/', '_', $filename) ?? 'archivo';
        $ascii = str_replace(['"', '\\'], '_', $ascii);
        $encoded = rawurlencode($filename);

        return sprintf(
            "%s; filename=\"%s\"; filename*=UTF-8''%s",
            $inline ? 'inline' : 'attachment',
            $ascii,
            $encoded
        );
    }

    public static function isoDate(?string $sqlDate): ?string
    {
        if ($sqlDate === null || $sqlDate === '') {
            return null;
        }

        $date = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $sqlDate, new DateTimeZone('UTC'));
        if ($date === false) {
            return null;
        }

        return $date->format('c');
    }

    public static function randomPassword(int $length = 14): string
    {
        $upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        $lower = 'abcdefghijkmnopqrstuvwxyz';
        $digits = '23456789';
        $symbols = '!@#$%&*';
        $all = $upper . $lower . $digits . $symbols;

        $chars = [
            $upper[random_int(0, strlen($upper) - 1)],
            $lower[random_int(0, strlen($lower) - 1)],
            $digits[random_int(0, strlen($digits) - 1)],
            $symbols[random_int(0, strlen($symbols) - 1)],
        ];

        for ($i = count($chars); $i < $length; $i++) {
            $chars[] = $all[random_int(0, strlen($all) - 1)];
        }

        for ($i = count($chars) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            [$chars[$i], $chars[$j]] = [$chars[$j], $chars[$i]];
        }

        return implode('', array_slice($chars, 0, $length));
    }

    public static function likeEscape(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }

    public static function intOrNull(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        $filtered = filter_var($value, FILTER_VALIDATE_INT);

        return $filtered === false ? null : (int) $filtered;
    }
}
