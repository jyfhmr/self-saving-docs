<?php
declare(strict_types=1);

namespace App\Lib;

final class ResendClient
{
    public static function sendPasswordCode(string $to, string $code, int $ttlMinutes): void
    {
        $driver = (string) Config::get('resend.driver', 'resend');

        if ($driver === 'log') {
            Logger::info('Código de verificación generado (modo log)', [
                'email' => $to,
                'code' => $code,
                'ttl_minutes' => $ttlMinutes,
            ]);
            return;
        }

        $apiKey = trim((string) Config::get('resend.api_key', ''));
        $fromEmail = trim((string) Config::get('resend.from_email', ''));
        $fromName = trim((string) Config::get('resend.from_name', 'DoceDoce'));
        $appName = trim((string) Config::get('app.name', 'DoceDoce'));
        $safeAppName = htmlspecialchars($appName, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        if ($apiKey === '' || $fromEmail === '') {
            throw new ApiException(
                500,
                'EMAIL_NOT_CONFIGURED',
                'Faltan RESEND_API_KEY o RESEND_FROM_EMAIL en config.php.'
            );
        }

        $from = str_contains($fromEmail, '<')
            ? $fromEmail
            : ($fromName !== '' ? $fromName . ' <' . $fromEmail . '>' : $fromEmail);

        $safeCode = htmlspecialchars($code, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $safeTtl = (string) $ttlMinutes;

        $html = <<<HTML
<!doctype html>
<html lang="es">
<body style="margin:0;padding:0;background:#f8f5fb;font-family:Inter,Arial,sans-serif;color:#2f2438">
  <div style="max-width:520px;margin:0 auto;padding:32px 18px">
    <div style="background:#ffffff;border:1px solid #e4d8f0;border-radius:24px;padding:32px;box-shadow:0 18px 50px -30px rgba(61,43,77,.45)">
      <div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#7e5a9b;font-weight:700">{$safeAppName}</div>
      <h1 style="font-size:24px;line-height:1.25;margin:14px 0 10px;color:#3d2b4d">Tu código de verificación</h1>
      <p style="font-size:15px;line-height:1.6;color:#6b5b78;margin:0 0 22px">Usa este código para confirmar el cambio de contraseña. Caduca en {$safeTtl} minutos y solo se puede usar una vez.</p>
      <div style="background:#f1eaf7;border:1px solid #d6c7e8;border-radius:18px;padding:18px;text-align:center;font-size:38px;letter-spacing:.35em;font-weight:800;color:#684a80">{$safeCode}</div>
      <p style="font-size:13px;line-height:1.6;color:#6b5b78;margin:22px 0 0">Si no has solicitado este cambio, puedes ignorar el correo. Tu contraseña actual sigue siendo válida.</p>
    </div>
    <p style="text-align:center;font-size:12px;color:#9a78b3;margin:18px 0 0">{$safeAppName} · Tu espacio personal de archivos</p>
  </div>
</body>
</html>
HTML;

        $text = "Tu código de verificación de {$appName} es: {$code}. Caduca en {$ttlMinutes} minutos. Si no lo has solicitado, ignora este correo.";

        $payload = json_encode([
            'from' => $from,
            'to' => [$to],
            'subject' => 'Tu código de verificación · ' . $appName,
            'html' => $html,
            'text' => $text,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if ($payload === false) {
            throw new ApiException(500, 'EMAIL_ERROR', 'No se pudo preparar el correo.');
        }

        $ch = curl_init('https://api.resend.com/emails');
        if ($ch === false) {
            throw new ApiException(502, 'EMAIL_ERROR', 'No se pudo iniciar el envío del correo.');
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $apiKey,
                'Content-Type: application/json',
                'User-Agent: DoceDoce/1.0',
            ],
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $response = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        if ($errno !== 0) {
            Logger::error('Error cURL Resend', ['errno' => $errno, 'error' => $error]);
            throw new ApiException(502, 'EMAIL_ERROR', 'No se pudo conectar con Resend.');
        }

        if ($status < 200 || $status >= 300) {
            Logger::error('Resend rechazó el correo', [
                'status' => $status,
                'body' => substr(is_string($response) ? $response : '', 0, 500),
            ]);
            throw new ApiException(502, 'EMAIL_ERROR', 'Resend no pudo enviar el correo.');
        }
    }
}
