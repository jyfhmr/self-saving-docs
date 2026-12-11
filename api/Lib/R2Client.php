<?php
declare(strict_types=1);

namespace App\Lib;

use DateTimeImmutable;
use DateTimeZone;

final class R2Client
{
    private string $endpoint;
    private string $bucket;
    private string $accessKey;
    private string $secretKey;
    private string $region;

    public function __construct()
    {
        $endpoint = trim((string) Config::get('r2.endpoint', ''));
        $accountId = trim((string) Config::get('r2.account_id', ''));

        if ($endpoint === '' && $accountId !== '') {
            $endpoint = 'https://' . $accountId . '.r2.cloudflarestorage.com';
        }

        $this->endpoint = rtrim($endpoint, '/');
        $this->bucket = (string) Config::get('r2.bucket', '');
        $this->accessKey = (string) Config::get('r2.access_key', '');
        $this->secretKey = (string) Config::get('r2.secret_key', '');
        $this->region = (string) Config::get('r2.region', 'auto');
    }

    public function isConfigured(): bool
    {
        return $this->endpoint !== ''
            && $this->bucket !== ''
            && $this->accessKey !== ''
            && $this->secretKey !== '';
    }

    public function assertConfigured(): void
    {
        if (!$this->isConfigured()) {
            throw new ApiException(
                500,
                'STORAGE_NOT_CONFIGURED',
                'Faltan las credenciales de Cloudflare R2 en config.php.'
            );
        }

        $scheme = parse_url($this->endpoint, PHP_URL_SCHEME);
        if ($scheme !== 'https') {
            throw new ApiException(500, 'STORAGE_CONFIG_ERROR', 'R2_ENDPOINT debe usar https.');
        }
    }

    public function presignPut(string $key, string $contentType, ?int $ttl = null): string
    {
        $this->assertConfigured();
        $ttl = $ttl ?? (int) Config::get('r2.presign_put_ttl', 7200);

        return $this->presign(
            'PUT',
            $key,
            $ttl,
            [],
            ['content-type' => Util::normalizeMime($contentType)]
        );
    }

    public function presignGet(string $key, ?int $ttl = null, ?string $contentDisposition = null): string
    {
        $this->assertConfigured();
        $ttl = $ttl ?? (int) Config::get('r2.presign_get_ttl', 300);

        $query = [];
        if ($contentDisposition !== null && $contentDisposition !== '') {
            $query['response-content-disposition'] = $contentDisposition;
        }

        return $this->presign('GET', $key, $ttl, $query, []);
    }

    public function headObject(string $key): ?array
    {
        $this->assertConfigured();
        $response = $this->request('HEAD', $key);

        if ($response['status'] === 404) {
            return null;
        }

        if ($response['status'] < 200 || $response['status'] >= 300) {
            Logger::error('R2 HEAD falló', [
                'status' => $response['status'],
                'body' => substr($response['body'], 0, 500),
            ]);
            throw new ApiException(502, 'STORAGE_ERROR', 'No se pudo verificar el archivo en R2.');
        }

        $headers = $response['headers'];

        return [
            'size' => isset($headers['content-length']) ? (int) $headers['content-length'] : 0,
            'content_type' => Util::normalizeMime((string) ($headers['content-type'] ?? '')),
            'etag' => trim((string) ($headers['etag'] ?? ''), '"'),
        ];
    }

    public function deleteObject(string $key): void
    {
        $this->assertConfigured();
        $response = $this->request('DELETE', $key);

        if (in_array($response['status'], [200, 204, 404], true)) {
            return;
        }

        Logger::error('R2 DELETE falló', [
            'status' => $response['status'],
            'body' => substr($response['body'], 0, 500),
        ]);
        throw new ApiException(502, 'STORAGE_ERROR', 'No se pudo eliminar el archivo de R2.');
    }

    private function presign(
        string $method,
        string $key,
        int $ttl,
        array $queryOverrides,
        array $headersToSign,
    ): string {
        $ttl = max(1, min($ttl, 604800));
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $amzDate = $now->format('Ymd\THis\Z');
        $date = $now->format('Ymd');
        $host = $this->hostHeader();
        $canonicalUri = $this->canonicalUri($key);

        $headers = ['host' => $host];
        foreach ($headersToSign as $name => $value) {
            $headers[strtolower($name)] = trim((string) $value);
        }
        ksort($headers, SORT_STRING);

        $signedHeaderNames = implode(';', array_keys($headers));
        $canonicalHeaders = '';
        foreach ($headers as $name => $value) {
            $canonicalHeaders .= $name . ':' . preg_replace('/\s+/', ' ', $value) . "\n";
        }

        $query = array_merge([
            'X-Amz-Algorithm' => 'AWS4-HMAC-SHA256',
            'X-Amz-Credential' => $this->accessKey . '/' . $date . '/' . $this->region . '/s3/aws4_request',
            'X-Amz-Date' => $amzDate,
            'X-Amz-Expires' => (string) $ttl,
            'X-Amz-SignedHeaders' => $signedHeaderNames,
        ], $queryOverrides);
        ksort($query, SORT_STRING);
        $canonicalQuery = $this->canonicalQuery($query);

        $payloadHash = 'UNSIGNED-PAYLOAD';
        $canonicalRequest = $method . "\n"
            . $canonicalUri . "\n"
            . $canonicalQuery . "\n"
            . $canonicalHeaders . "\n"
            . $signedHeaderNames . "\n"
            . $payloadHash;

        $scope = $date . '/' . $this->region . '/s3/aws4_request';
        $stringToSign = "AWS4-HMAC-SHA256\n"
            . $amzDate . "\n"
            . $scope . "\n"
            . hash('sha256', $canonicalRequest);
        $signature = hash_hmac('sha256', $stringToSign, $this->signingKey($date));

        return $this->objectUrl($key) . '?' . $canonicalQuery . '&X-Amz-Signature=' . $signature;
    }

    private function request(string $method, string $key): array
    {
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $amzDate = $now->format('Ymd\THis\Z');
        $date = $now->format('Ymd');
        $host = $this->hostHeader();
        $canonicalUri = $this->canonicalUri($key);
        $payloadHash = hash('sha256', '');

        $canonicalHeaders = 'host:' . $host . "\n"
            . 'x-amz-content-sha256:' . $payloadHash . "\n"
            . 'x-amz-date:' . $amzDate . "\n";
        $signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
        $canonicalRequest = $method . "\n"
            . $canonicalUri . "\n"
            . "\n"
            . $canonicalHeaders . "\n"
            . $signedHeaders . "\n"
            . $payloadHash;
        $scope = $date . '/' . $this->region . '/s3/aws4_request';
        $stringToSign = "AWS4-HMAC-SHA256\n"
            . $amzDate . "\n"
            . $scope . "\n"
            . hash('sha256', $canonicalRequest);
        $signature = hash_hmac('sha256', $stringToSign, $this->signingKey($date));

        $authorization = 'AWS4-HMAC-SHA256 Credential=' . $this->accessKey . '/' . $scope
            . ', SignedHeaders=' . $signedHeaders
            . ', Signature=' . $signature;

        $responseHeaders = [];
        $ch = curl_init($this->objectUrl($key));
        if ($ch === false) {
            throw new ApiException(502, 'STORAGE_ERROR', 'No se pudo iniciar la petición a R2.');
        }

        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_NOBODY => $method === 'HEAD',
            CURLOPT_HTTPHEADER => [
                'Authorization: ' . $authorization,
                'x-amz-content-sha256: ' . $payloadHash,
                'x-amz-date: ' . $amzDate,
                'User-Agent: NubeLavanda/1.0',
            ],
            CURLOPT_TIMEOUT => 30,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$responseHeaders): int {
                $length = strlen($line);
                $trimmed = trim($line);

                if ($trimmed === '') {
                    return $length;
                }

                if (stripos($trimmed, 'HTTP/') === 0) {
                    $responseHeaders = [];
                    return $length;
                }

                $separator = strpos($line, ':');
                if ($separator !== false) {
                    $name = strtolower(trim(substr($line, 0, $separator)));
                    $value = trim(substr($line, $separator + 1));
                    $responseHeaders[$name] = $value;
                }

                return $length;
            },
        ]);

        $body = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        if ($errno !== 0) {
            Logger::error('Error cURL R2', ['errno' => $errno, 'error' => $error, 'method' => $method]);
            throw new ApiException(502, 'STORAGE_ERROR', 'No se pudo conectar con Cloudflare R2.');
        }

        return [
            'status' => $status,
            'headers' => $responseHeaders,
            'body' => is_string($body) ? $body : '',
        ];
    }

    private function objectUrl(string $key): string
    {
        return $this->endpoint . $this->canonicalUri($key);
    }

    private function canonicalUri(string $key): string
    {
        $bucket = rawurlencode($this->bucket);
        $segments = explode('/', ltrim($key, '/'));
        $encoded = array_map(static fn (string $segment): string => rawurlencode($segment), $segments);

        return '/' . $bucket . '/' . implode('/', $encoded);
    }

    private function hostHeader(): string
    {
        $host = (string) parse_url($this->endpoint, PHP_URL_HOST);
        $port = parse_url($this->endpoint, PHP_URL_PORT);

        if (is_int($port) && $port !== 443) {
            return $host . ':' . $port;
        }

        return $host;
    }

    private function canonicalQuery(array $query): string
    {
        $parts = [];
        foreach ($query as $key => $value) {
            $parts[] = rawurlencode((string) $key) . '=' . rawurlencode((string) $value);
        }

        return implode('&', $parts);
    }

    private function signingKey(string $date): string
    {
        $kDate = hash_hmac('sha256', $date, 'AWS4' . $this->secretKey, true);
        $kRegion = hash_hmac('sha256', $this->region, $kDate, true);
        $kService = hash_hmac('sha256', 's3', $kRegion, true);

        return hash_hmac('sha256', 'aws4_request', $kService, true);
    }
}
