# Seguridad de Nube Lavanda

Resumen de las decisiones tomadas y checklist para producción.

## Aislamiento por usuario

- Todas las consultas de carpetas, archivos, cuota y operaciones filtran por `user_id` extraído del JWT, nunca por un ID enviado por el cliente.
- Los endpoints de administración comprueban el rol en la base de datos, no solo en el token.
- Si un usuario intenta acceder a una carpeta o archivo de otro, se devuelve 404 para no revelar existencia.
- Las claves de R2 incluyen el ID del usuario y un UUID; el bucket es privado.

## Autenticación

- Contraseñas con `password_hash` / `password_verify` y bcrypt coste 12.
- JWT HS256 firmado con `hash_hmac` y comparado con `hash_equals`. Se valida `alg`, `exp`, `iat`, `nbf`, emisor y usuario en base de datos.
- Expiración de 24 h. El token se guarda en `localStorage` por requisito del proyecto.
- `password_changed_at` invalida los JWT emitidos antes de un cambio o reset de contraseña.
- Rate limit de login por email/IP: 5 fallos en 15 minutos.
- Login genérico para no revelar si el correo existe; se ejecuta un hash ficticio para reducir diferencias de tiempo.

## Códigos de email

- Código de 6 dígitos generado con `random_int`.
- Se guarda solo `hash_hmac('sha256', user_id|code, JWT_SECRET)`.
- Caducidad de 10 minutos, máximo 5 intentos, máximo 3 solicitudes por 15 minutos y usuario/IP.
- Al usarlo se invalida y se cierran los códigos anteriores.
- `forgot-password` responde siempre 200 con un mensaje genérico.
- En desarrollo se puede usar `resend.driver = 'log'`; **nunca** en producción, porque el código quedaría en un archivo.

## Subidas y archivos

- El navegador sube directo a R2 con una URL prefirmada `PUT`; PHP no recibe los bytes.
- El `Content-Type` se firma y el cliente debe enviarlo exactamente.
- `POST /files` hace `HEAD` al objeto real, valida tamaño y MIME, y reserva/valida cuota.
- Lista blanca de extensiones y MIME; SVG y HTML no están permitidos.
- Nombres de archivo saneados para las claves de R2; el nombre original se conserva en MySQL.
- Las descargas usan URLs firmadas de 5 minutos con `Content-Disposition` seguro.
- Borrado en R2 antes de borrar la fila de MySQL. Si R2 falla, no se elimina metadata.
- Subidas pendientes de más de 24 h se limpian con cron.

## Red y cabeceras

- Bucket R2 privado; no se usa `R2_PUBLIC_URL`.
- CORS de R2 limitado a los dominios del proyecto y a los métodos/headers necesarios.
- La API se sirve en el mismo dominio que la SPA; no se abre CORS de la API.
- `.htaccess` bloquea listados de directorios y acceso a `Lib/`, `Controllers/`, `scripts/`, `tests/`, `logs/`, `bootstrap.php`, `config.php` y `dev-router.php`.
- `config.php` se guarda fuera de `public_html`.
- CSP, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` en `public_html/.htaccess`.
- API con `Cache-Control: no-store`.

## Secretos

- No se versiona `config.php`; `.gitignore` lo excluye.
- `config.example.php` contiene solo valores vacíos y TODOs.
- No se imprimen credenciales en logs ni en respuestas.
- Rota `JWT_SECRET` si sospechas que se ha filtrado; invalida todas las sesiones.
- Rota las claves de R2 y Resend si se filtran.

## Limitaciones conocidas

- JWT en `localStorage` es vulnerable a XSS. Mitigación: CSP estricta, sin HTML dinámico, TTL corto y logout ante 401. Una cookie `HttpOnly` sería más segura, pero el requisito era `localStorage`.
- No hay 2FA en la aplicación.
- No hay papelera: los borrados son definitivos.
- Las URLs firmadas son portadoras: cualquiera que las tenga puede usarlas hasta que caduquen. No se registran en logs.
- La estimación de costes es aproximada; Cloudflare factura con redondeo y promedio mensual.
- No se implementa multipart para archivos de más de 2 GiB.

## Checklist antes de publicar

- [ ] `config.php` fuera de `public_html` y con permisos restrictivos.
- [ ] `JWT_SECRET` aleatorio de 32+ bytes.
- [ ] Contraseña del admin cambiada.
- [ ] Bucket R2 privado y CORS limitado al dominio.
- [ ] Token R2 con permisos solo sobre el bucket.
- [ ] Dominio de Resend verificado y `resend.driver = 'resend'`.
- [ ] HTTPS activo.
- [ ] `public_html/.htaccess` y `public_html/api/.htaccess` subidos.
- [ ] `/api/Lib`, `/api/Controllers`, `/api/scripts` y `/api/tests` no accesibles por web.
- [ ] Cron de limpieza activo.
- [ ] Backups de Hostinger activos.
- [ ] Smoke test de subida, descarga, borrado, cuota y email.
- [ ] `api/logs` sin códigos ni tokens.
