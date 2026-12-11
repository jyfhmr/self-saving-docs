# API de Nube Lavanda

Base: `/api`. Todas las respuestas son JSON. Las rutas protegidas requieren:

```http
Authorization: Bearer <JWT>
```

Formato de éxito:

```json
{ "ok": true, "data": { } }
```

Formato de error:

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Mensaje para el usuario",
    "details": { "field": "email" }
  }
}
```

## Autenticación

### POST `/auth/login`

Público.

```json
{ "email": "admin@tudominio.com", "password": "NubeLavanda!2026" }
```

Respuesta:

```json
{
  "token": "eyJ...",
  "expires_at": "2026-12-12T13:00:00+00:00",
  "user": {
    "id": 1,
    "email": "admin@tudominio.com",
    "role": "admin",
    "quota_gb": 0,
    "created_at": "2026-12-11T12:54:09+00:00",
    "usage": {
      "used_bytes": 0,
      "pending_bytes": 0,
      "quota_bytes": 0,
      "percent": 0
    }
  }
}
```

Errores: `INVALID_CREDENTIALS` (401), `TOO_MANY_ATTEMPTS` (429), `VALIDATION_ERROR` (400).

### GET `/auth/me`

Protegido. Devuelve el usuario y su cuota, igual que el objeto `user` del login. Se usa al recargar la SPA.

### POST `/auth/forgot-password`

Público. Sirve tanto para recuperar la contraseña como para pedir el código del cambio autenticado.

```json
{ "email": "usuario@correo.com" }
```

Siempre responde 200 con un mensaje genérico para no revelar si el correo existe. Con `resend.driver = 'log'` el código se escribe en el log local; en producción se envía por Resend.

### POST `/auth/reset-password`

Público.

```json
{
  "email": "usuario@correo.com",
  "code": "123456",
  "new_password": "UnaClaveSegura!2026"
}
```

Valida el código, actualiza la contraseña, invalida los JWT anteriores y consume todos los códigos del usuario.

### POST `/auth/change-password`

Protegido. Cambia la contraseña del usuario del JWT. El código se solicita antes con `/auth/forgot-password`.

```json
{ "code": "123456", "new_password": "UnaClaveSegura!2026" }
```

Tras el cambio, el JWT actual deja de ser válido. El frontend cierra la sesión.

## Carpetas

Todas las rutas de carpetas están aisladas por `user_id` del JWT.

### GET `/folders`

```json
{
  "items": [
    {
      "id": 2,
      "name": "Personal",
      "parent_id": null,
      "file_count": 3,
      "size_bytes": 12345,
      "created_at": "2026-12-11T13:00:00+00:00"
    }
  ]
}
```

`file_count` y `size_bytes` cuentan solo archivos `ready` de esa carpeta directa.

### POST `/folders`

```json
{ "name": "Viajes", "parent_id": null }
```

`parent_id` debe pertenecer al mismo usuario. No se permiten nombres duplicados en la misma ubicación. Devuelve 201 con `{ "folder": { ... } }`.

### PATCH `/folders/:id`

```json
{ "name": "Viajes 2026" }
```

### DELETE `/folders/:id`

Borra la carpeta, sus subcarpetas y todos sus archivos, incluidos los objetos de R2. Es irreversible. Respuesta:

```json
{ "deleted_folders": 2, "deleted_files": 5 }
```

Si falla el borrado de algún objeto de R2, responde 502 y no elimina la carpeta de la base de datos.

## Archivos

### GET `/files`

Query params:

| Parámetro | Tipo | Descripción |
|---|---|---|
| `folder_id` | int | Carpeta. Si se omite o está vacío, devuelve la raíz (`folder_id IS NULL`). |
| `search` | string | Busca en título y nombre original. Máximo 100 caracteres. |
| `date_from` | `YYYY-MM-DD` | Desde `created_at`, inclusive. |
| `date_to` | `YYYY-MM-DD` | Hasta `created_at`, inclusive. |
| `sort` | `recent` / `oldest` | Por defecto `recent`. |
| `page` | int | Por defecto 1. |
| `per_page` | int | Por defecto 30, máximo 60. |

Respuesta:

```json
{
  "items": [
    {
      "id": 3,
      "title": "Mi foto",
      "display_name": "Mi foto",
      "original_name": "foto.jpg",
      "mime_type": "image/jpeg",
      "size_bytes": 12345,
      "folder_id": 2,
      "kind": "image",
      "status": "ready",
      "preview_url": "https://...firmada...",
      "preview_expires_at": "2026-12-11T13:15:00+00:00",
      "created_at": "2026-12-11T13:00:00+00:00",
      "uploaded_at": "2026-12-11T13:00:05+00:00"
    }
  ],
  "page": 1,
  "per_page": 30,
  "total": 1,
  "has_more": false
}
```

`kind` es `image`, `video`, `pdf` o `document`. `preview_url` puede ser `null` si R2 no está configurado o el archivo aún no está listo.

### POST `/files/presign-upload`

```json
{
  "original_name": "foto.jpg",
  "mime_type": "image/jpeg",
  "size_bytes": 12345,
  "folder_id": 2
}
```

Respuesta:

```json
{
  "file_id": 3,
  "upload_url": "https://...",
  "method": "PUT",
  "headers": { "Content-Type": "image/jpeg" },
  "expires_at": "2026-12-11T15:00:00+00:00",
  "original_name": "foto.jpg"
}
```

El navegador debe hacer un `PUT` directo a `upload_url` con exactamente el `Content-Type` devuelto. No debe enviar el header `Authorization`: la firma va en la URL. Si la cuota no alcanza, responde 413 `QUOTA_EXCEEDED`.

### POST `/files`

Confirma la subida después del `PUT` a R2.

```json
{ "file_id": 3, "title": "Mi foto", "folder_id": 2 }
```

`title` y `folder_id` son opcionales. El servidor hace `HEAD` al objeto, valida el tamaño real, el MIME y la cuota, y marca el archivo como `ready`. Si el objeto no existe todavía, responde 409 `UPLOAD_NOT_FOUND`.

### PATCH `/files/:id`

```json
{ "title": "Nuevo título" }
```

Un título vacío se guarda como `null` y el frontend muestra el nombre original.

### DELETE `/files/:id`

Borra el objeto de R2 y la fila de la base de datos.

### POST `/files/bulk-delete`

```json
{ "ids": [3, 4, 5] }
```

Respuesta:

```json
{
  "deleted": [3, 4],
  "failed": [{ "id": 5, "message": "No se pudo eliminar de R2." }],
  "not_found": []
}
```

### POST `/files/bulk-move`

```json
{ "ids": [3, 4], "folder_id": 7 }
```

`folder_id: null` mueve a la raíz. Devuelve `{ "moved": 2 }`.

### GET `/files/:id/download`

Devuelve una URL firmada temporal. Añade `?inline=1` para vista previa en el navegador; sin él se fuerza `Content-Disposition: attachment`.

```json
{
  "url": "https://...",
  "expires_at": "2026-12-11T13:20:00+00:00",
  "filename": "Mi foto.jpg"
}
```

La URL de descarga caduca a los 5 minutos. La de vista previa del listado dura 15 minutos.

## Administración

Requieren rol `admin` en la base de datos. Un usuario final recibe 403.

### GET `/admin/stats`

```json
{
  "usage": {
    "used_bytes": 12345,
    "ready_bytes": 12345,
    "pending_bytes": 0,
    "quota_bytes": 100000000000,
    "percent": 0.01
  },
  "counts": { "files": 3, "folders": 2, "users": 1, "admins": 1 },
  "r2": {
    "month": "2026-12",
    "storage_gb": 0.000012345,
    "class_a_ops": 4,
    "class_b_ops": 3,
    "billable": { "storage_gb": 0, "class_a_ops": 0, "class_b_ops": 0 },
    "costs": {
      "storage_usd": 0,
      "class_a_usd": 0,
      "class_b_usd": 0,
      "egress_usd": 0,
      "gross_usd": 0.000000185,
      "net_usd": 0,
      "total_usd": 0,
      "free_tier_savings_usd": 0.000000185
    },
    "pricing": { },
    "formulas": [ ],
    "notes": [ ]
  }
}
```

### GET `/admin/users`

Devuelve todos los usuarios con `used_bytes`, `quota_bytes`, `percent`, `file_count` y `pending_count`.

### POST `/admin/users`

```json
{ "email": "usuario@correo.com", "quota_gb": 100, "password": "opcional" }
```

Si se omite `password`, se genera una temporal y se devuelve una sola vez en `temporary_password`. El rol siempre es `usuario`. Responde 409 si el correo existe.

### PATCH `/admin/users/:id`

```json
{ "quota_gb": 150, "reset_password": true }
```

- Solo se pueden gestionar cuentas `usuario`.
- No permite una cuota menor que el uso actual (`QUOTA_BELOW_USAGE`, 409).
- Si `reset_password` es `true`, genera una contraseña temporal, invalida JWT y códigos, y devuelve `temporary_password` una sola vez.

## Códigos de error

| HTTP | Código | Significado |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Datos inválidos. |
| 400 | `INVALID_JSON` | JSON mal formado. |
| 400 | `INVALID_CODE` | Código de email incorrecto o caducado. |
| 401 | `UNAUTHORIZED` | Falta el JWT. |
| 401 | `INVALID_TOKEN` | Firma o estructura inválida. |
| 401 | `TOKEN_EXPIRED` | JWT caducado o contraseña cambiada. |
| 401 | `INVALID_CREDENTIALS` | Login incorrecto. |
| 403 | `FORBIDDEN` | Sin permisos. |
| 404 | `NOT_FOUND` | Ruta o recurso inexistente. |
| 404 | `FILE_NOT_FOUND` / `FOLDER_NOT_FOUND` | Recurso de otro usuario o inexistente. |
| 409 | `FOLDER_EXISTS` / `EMAIL_EXISTS` | Conflicto de nombre o cuenta. |
| 409 | `UPLOAD_NOT_FOUND` | Se intentó confirmar una subida que no llegó a R2. |
| 409 | `QUOTA_BELOW_USAGE` | La cuota nueva es menor que el uso. |
| 413 | `QUOTA_EXCEEDED` / `FILE_TOO_LARGE` | Cuota o tamaño máximo superado. |
| 429 | `TOO_MANY_ATTEMPTS` | Rate limit de login. |
| 500 | `CONFIG_ERROR` / `DATABASE_ERROR` | Configuración o base de datos. |
| 500 | `STORAGE_NOT_CONFIGURED` | Faltan credenciales de R2. |
| 502 | `STORAGE_ERROR` / `EMAIL_ERROR` | Fallo de R2 o Resend. |

## Flujo de subida

```text
1. POST /files/presign-upload  -> PHP valida, reserva cuota y firma PUT
2. PUT upload_url              -> navegador -> R2 (progreso con XHR)
3. POST /files                 -> PHP hace HEAD, valida y guarda metadata ready
4. GET /files                  -> PHP firma URLs GET para miniaturas
5. GET /files/:id/download     -> PHP firma GET temporal con attachment
6. DELETE /files/:id           -> PHP borra en R2 y en MySQL
```

Los bytes de los archivos nunca pasan por PHP.
