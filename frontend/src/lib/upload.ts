import { ApiError, api } from './api';
import type { FileItem, PresignResponse } from '../types';
import { MAX_UPLOAD_BYTES, inferMime } from './files';

export type UploadStage = 'presigning' | 'uploading' | 'confirming';

export interface UploadCallbacks {
  onProgress?: (percent: number) => void;
  onStage?: (stage: UploadStage) => void;
  signal?: AbortSignal;
}

export async function uploadFile(
  file: File,
  folderId: number | null,
  callbacks: UploadCallbacks = {},
): Promise<FileItem> {
  if (file.size <= 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'El archivo está vacío.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'El archivo supera el límite de 2 GiB.');
  }

  if (callbacks.signal?.aborted) {
    throw new DOMException('Subida cancelada', 'AbortError');
  }

  callbacks.onStage?.('presigning');
  callbacks.onProgress?.(0);

  const mime = file.type || inferMime(file.name);
  const presign = await api.post<PresignResponse>('/files/presign-upload', {
    original_name: file.name,
    mime_type: mime,
    size_bytes: file.size,
    folder_id: folderId,
  });

  callbacks.onStage?.('uploading');
  await uploadToR2(presign, file, callbacks);

  if (callbacks.signal?.aborted) {
    throw new DOMException('Subida cancelada', 'AbortError');
  }

  callbacks.onStage?.('confirming');
  const confirmed = await api.post<{ file: FileItem }>('/files', { file_id: presign.file_id });
  callbacks.onProgress?.(100);

  return confirmed.file;
}

function uploadToR2(
  presign: PresignResponse,
  file: File,
  callbacks: UploadCallbacks,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const signal = callbacks.signal;

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => {
      xhr.abort();
    };

    xhr.open('PUT', presign.upload_url, true);
    xhr.withCredentials = false;

    Object.entries(presign.headers).forEach(([name, value]) => {
      xhr.setRequestHeader(name, value);
    });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        callbacks.onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      reject(
        new ApiError(
          xhr.status || 500,
          'UPLOAD_FAILED',
          xhr.status === 0
            ? 'No se pudo conectar con R2. Revisa el CORS del bucket.'
            : `R2 rechazó la subida (HTTP ${xhr.status}).`,
        ),
      );
    };

    xhr.onerror = () => {
      cleanup();
      reject(new ApiError(0, 'UPLOAD_NETWORK_ERROR', 'Error de red al subir el archivo a R2. Revisa el CORS del bucket.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException('Subida cancelada', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Subida cancelada', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', handleAbort);
    }

    xhr.send(file);
  });
}
