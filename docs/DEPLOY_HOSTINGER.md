# Despliegue en Hostinger

Guía para publicar DoceDoce en un plan de hosting compartido de Hostinger. **No se ejecuta Node.js ni Composer en el servidor.**

## 0. Antes de empezar

Necesitas:

- Un dominio o subdominio con SSL activo.
- PHP 8.3 o superior.
- Una base de datos MySQL y un usuario con permisos sobre ella.
- Un bucket privado de Cloudflare R2 y un token S3 con permisos de lectura y escritura.
- Una cuenta de Resend con un dominio verificado.
- Node.js 22.12+ y npm solo en tu ordenador para compilar el frontend.

## 1. Dominio y SSL

1. En hPanel, abre **Sitios web** y selecciona tu dominio.
2. Activa **SSL** y espera a que el certificado esté emitido.
3. Comprueba que `https://tudominio.com` carga correctamente.

## 2. PHP

1. Ve a **Avanzado → Configuración de PHP**.
2. Selecciona **PHP 8.3** (o la versión estable más reciente disponible).
3. Comprueba que están activas estas extensiones:
   - `pdo_mysql`
   - `curl`
   - `openssl`
   - `mbstring`
   - `fileinfo`
   - `json`
4. No necesitas `composer` ni `node`.

## 3. Base de datos

1. En hPanel, abre **Bases de datos → Administrar bases de datos**.
2. Crea una base de datos y un usuario. Anota:
   - Host (normalmente `localhost`)
   - Nombre completo de la base (Hostinger añade un prefijo)
   - Usuario
   - Contraseña
3. Abre **phpMyAdmin**, selecciona la base de datos e importa `sql/schema.sql`.
   - El archivo no incluye `CREATE DATABASE` ni `USE`; por eso debes seleccionar la base antes de importar.
4. Comprueba que existen las tablas `users`, `folders`, `files`, `password_resets`, `login_attempts` y `r2_operations`.
5. El esquema crea el administrador:
   - Email: `admin@tudominio.com`
   - Contraseña temporal: `DoceDoce!2026`
   - Cámbiala en el primer acceso.

## 4. Cloudflare R2

### Bucket

1. En el panel de Cloudflare, crea un bucket nuevo, por ejemplo `docedoce-prod`.
2. Déjalo **privado**. No actives acceso público ni `r2.dev`.
3. Anota el **Account ID** y el endpoint S3:

   ```text
   https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   ```

### Token

4. Crea un token de API de R2 con permisos **Object Read & Write** limitado a ese bucket.
5. Anota `Access Key ID` y `Secret Access Key`.

### CORS

6. En el bucket, abre **Settings → CORS Policy** y añade:

```json
[
  {
    "AllowedOrigins": [
      "https://tudominio.com",
      "https://www.tudominio.com",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:4173",
      "http://127.0.0.1:4173"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type", "range"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

Sustituye los orígenes por los de tu dominio. Sin esta configuración, el `PUT` del navegador fallará aunque la firma sea válida.

## 5. Resend

1. En Resend, verifica tu dominio añadiendo los registros DNS que indique.
2. Crea una API key con permiso de envío.
3. Define el remitente, por ejemplo `DoceDoce <hola@tudominio.com>`.
4. En local puedes usar `resend.driver = 'log'` para no enviar correos reales; en producción usa `resend`.

## 6. Configuración

Copia `config.example.php` a `config.php`. Rellena:

| Clave | Descripción |
|---|---|
| `app.env` | `production` en Hostinger. |
| `db.host`, `db.port`, `db.name`, `db.user`, `db.pass` | Datos de Hostinger. |
| `jwt.secret` | Cadena aleatoria de al menos 32 caracteres. |
| `r2.account_id` | Account ID de Cloudflare. |
| `r2.access_key` / `r2.secret_key` | Credenciales del token R2. |
| `r2.bucket` | Bucket nuevo. |
| `r2.endpoint` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. |
| `r2.public_url` | Puede quedarse vacío; el bucket es privado. |
| `resend.api_key` | API key de Resend. |
| `resend.from_email` | Remitente verificado. |
| `resend.driver` | `resend` en producción. |

Genera el JWT:

```bash
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

No subas `config.php` a `public_html` ni a un repositorio. La forma recomendada es colocarlo un nivel por encima de `public_html`:

```text
/home/uXXXX/domains/tudominio.com/
├─ config.php
└─ public_html/
   ├─ index.html
   ├─ assets/
   └─ api/
```

El `bootstrap.php` busca `config.php` en `public_html/api/../../config.php` (es decir, en la raíz del dominio) y después en la raíz local del proyecto. También admite la variable de entorno `APP_CONFIG_PATH`.

Si tu plan no permite escribir fuera de `public_html`, sube `config.php` a `public_html/api/config.php`; el `.htaccess` de la API bloquea el acceso web directo. Esa segunda opción es menos segura.

## 7. Compilar el frontend

En tu ordenador:

```bash
cd frontend
npm ci
npm run build
```

Se genera `frontend/dist/` con `index.html`, `assets/` y el favicon. No subas `node_modules`, `src` ni `package-lock.json` al servidor.

## 8. Subir archivos

| Origen local | Destino en Hostinger |
|---|---|
| `frontend/dist/*` | `public_html/` |
| `.htaccess` | `public_html/.htaccess` |
| `api/` completo | `public_html/api/` |
| `config.php` | `/home/uXXXX/domains/tudominio.com/config.php` |
| `sql/schema.sql` | Solo phpMyAdmin; no se sube |
| `docs/`, `frontend/src`, `node_modules` | No se suben |

Puedes usar el **Administrador de archivos** de hPanel o FTP/SFTP. Conserva la estructura de `api/Lib`, `api/Controllers` y `api/scripts`.

### Permisos

- Directorios: `755`.
- Archivos: `644`.
- `config.php`: `600` o `640` si tu plan lo permite.
- `api/logs`: escribible por PHP; `775` suele funcionar.

## 9. .htaccess

Hay dos archivos con responsabilidades distintas:

- `public_html/.htaccess`: sirve la SPA y excluye `/api/`.
- `public_html/api/.htaccess`: front controller de PHP, preserva `Authorization` en CGI/FastCGI y bloquea `Lib/`, `Controllers/`, `scripts/`, `tests/`, `logs/`, `bootstrap.php`, `config.php` y `dev-router.php`.

No cambies `RewriteBase /api/` salvo que despliegues la API en otra ruta.

### Despliegue en subcarpeta (`/docedoce/`)

Si la app está en `public_html/docedoce/`, la URL pública será `https://tudominio.com/docedoce/`. Ajusta:

- `frontend/vite.config.ts`: `base: mode === 'production' ? '/docedoce/' : '/'`.
- `frontend/src/App.tsx`: `<BrowserRouter basename="/docedoce">`.
- `frontend/src/lib/api.ts`: base de API `/docedoce/api` (o déjala derivarse de `import.meta.env.BASE_URL`).
- `public_html/docedoce/.htaccess`: `RewriteBase /docedoce/`.
- `public_html/docedoce/api/.htaccess`: `RewriteBase /docedoce/api/`.
- `config.php`: dentro de `public_html/docedoce/` (bloqueado por `<Files "config.php">`) o en la raíz del dominio, junto a `DO_NOT_UPLOAD_HERE`; `Config.php` busca también `dirname($libDir, 4) . '/config.php'`.

## 10. Primer acceso

1. Abre `https://tudominio.com/login`.
2. Entra con `admin@tudominio.com` / `DoceDoce!2026`.
3. Cambia la contraseña desde el menú de cuenta.
   - Si Resend no está listo, usa el script CLI:

     ```bash
     php /home/uXXXX/domains/tudominio.com/public_html/api/scripts/set_password.php admin@tudominio.com "NuevaClaveSegura"
     ```

4. Entra en `/admin` y crea la cuenta del usuario final con su correo real y una cuota de 100 GB.
5. Guarda la contraseña temporal que se muestra una sola vez y compártela por un canal seguro.

## 11. Cron de limpieza

El script `api/scripts/cleanup_pending.php` elimina subidas abandonadas de más de 24 h y poda datos antiguos.

En hPanel, abre **Avanzado → Cron Jobs** y crea una tarea diaria. Ejemplo (ajusta la ruta del binario PHP que indique Hostinger):

```bash
/usr/bin/php /home/uXXXX/domains/tudominio.com/public_html/api/scripts/cleanup_pending.php
```

El script solo funciona por CLI; si se abre por web devuelve 403.

## 12. Smoke test de producción

1. Login de admin y de usuario final.
2. Comprobar que el usuario no puede abrir `/admin` ni ver carpetas del admin.
3. Subir una imagen, un vídeo y un PDF pequeños.
4. Ver el progreso, la miniatura, la vista previa y la descarga.
5. Renombrar, mover a una carpeta, borrar y comprobar que la cuota baja.
6. Crear una subcarpeta y borrarla; comprobar que desaparecen sus archivos.
7. Pedir un código de recuperación y recibirlo por email.
8. Revisar `/admin`: uso, archivos, carpetas, usuarios y coste estimado.
9. Probar desde el móvil: 2 columnas, long-press, FAB y modales.
10. Revisar `api/logs` si algo falla.

## 13. Problemas frecuentes

### 500 `CONFIG_ERROR`

PHP no encuentra `config.php` o faltan claves. Revisa la ruta de `config.php`, que `APP_CONFIG_PATH` sea correcto y que `JWT_SECRET` tenga al menos 32 caracteres.

### 401 en todas las rutas protegidas

Hostinger puede estar perdiendo el header `Authorization`. El `.htaccess` de la API incluye la regla `E=HTTP_AUTHORIZATION`. Si usas un subdominio o un proxy, revisa que Apache/LiteSpeed aplique el `.htaccess`.

### El `PUT` a R2 falla con error CORS

Revisa la política CORS del bucket: debe permitir `PUT`, `GET` y `HEAD` desde el dominio exacto y permitir el header `content-type`. La URL prefirmada no necesita `Authorization`.

### 403 SignatureDoesNotMatch en R2

Comprueba que usas el endpoint S3 (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`), no un dominio público `r2.dev`, y que las credenciales pertenecen al bucket. El reloj del servidor debe estar sincronizado.

### 413 al subir

El archivo supera 2 GiB o la cuota. El límite de `upload_max_filesize` de PHP no aplica porque los bytes van directos a R2; solo pasa JSON pequeño por PHP.

### 502 `EMAIL_ERROR`

La API key de Resend no es válida, el remitente no está verificado o el dominio no tiene los DNS correctos. Revisa `api/logs`.

### 404 al recargar una ruta de React

Falta el `.htaccess` raíz o `mod_rewrite` no está activo. La regla debe excluir `/api/` y redirigir el resto a `index.html`.

### Los archivos no se ven

Comprueba que el bucket es privado, que el token tiene permisos de lectura/escritura y que `r2.bucket` coincide. El listado funciona sin R2, pero las miniaturas y descargas devuelven `preview_url: null` o 500 `STORAGE_NOT_CONFIGURED`.

## 14. Actualizaciones

1. `npm run build` en local.
2. Sube el nuevo `index.html` y `assets/` con nombres hasheados.
3. Sube solo los archivos PHP modificados.
4. No borres `config.php`.
5. Si cambia el esquema, aplica la migración SQL correspondiente antes de desplegar el código.

Vite genera nombres de assets con hash, así que los archivos antiguos pueden quedarse un tiempo; puedes limpiarlos después.

## 15. Backups

- Activa los backups de Hostinger.
- R2 es durable, pero no sustituye un backup lógico de la base de datos.
- Exporta periódicamente `users`, `folders` y `files` con phpMyAdmin o `mysqldump`.
- Guarda `config.php` en un lugar seguro; no lo incluyas en el ZIP público del proyecto.
