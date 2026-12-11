import { api } from './api';
import type { DownloadResponse, FileKind } from '../types';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  rtf: 'application/rtf',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  zip: 'application/zip',
};

export const ACCEPT_ATTRIBUTE =
  'image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods,.odp,.zip';

export function extensionOf(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? (parts.pop() ?? '').toLowerCase() : '';
}

export function inferMime(name: string): string {
  return MIME_BY_EXTENSION[extensionOf(name)] ?? 'application/octet-stream';
}

export function isAllowedFile(file: File): boolean {
  return Boolean(MIME_BY_EXTENSION[extensionOf(file.name)]) && file.size > 0 && file.size <= MAX_UPLOAD_BYTES;
}

export function isPreviewable(kind: FileKind): boolean {
  return kind === 'image' || kind === 'video' || kind === 'pdf';
}

export function fileKindLabel(kind: FileKind): string {
  switch (kind) {
    case 'image':
      return 'Imagen';
    case 'video':
      return 'Vídeo';
    case 'pdf':
      return 'PDF';
    default:
      return 'Documento';
  }
}

export async function getDownloadUrl(id: number, inline = false): Promise<DownloadResponse> {
  return api.get<DownloadResponse>(`/files/${id}/download${inline ? '?inline=1' : ''}`);
}

export function triggerDownload(url: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => anchor.remove(), 1000);
}

export async function downloadFile(id: number, fallbackName: string): Promise<void> {
  const data = await getDownloadUrl(id);
  triggerDownload(data.url, data.filename || fallbackName);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function downloadMany(
  ids: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ ok: number; failed: number }> {
  let ok = 0;
  let failed = 0;

  for (let index = 0; index < ids.length; index++) {
    try {
      const data = await getDownloadUrl(ids[index]);
      triggerDownload(data.url, data.filename);
      ok++;
    } catch {
      failed++;
    }
    onProgress?.(index + 1, ids.length);
    await sleep(350);
  }

  return { ok, failed };
}
