import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Pencil, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatBytes, formatDate } from '../../lib/format';
import type { DownloadResponse, FileItem } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Spinner } from '../ui/Spinner';

export function FilePreviewModal({
  file,
  files,
  open,
  onClose,
  onNavigate,
  onRename,
  onDelete,
  onDownload,
}: {
  file: FileItem | null;
  files: FileItem[];
  open: boolean;
  onClose: () => void;
  onNavigate: (file: FileItem) => void;
  onRename: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const currentIndex = file ? files.findIndex((item) => item.id === file.id) : -1;
  const previous = currentIndex > 0 ? files[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < files.length - 1 ? files[currentIndex + 1] : null;

  useEffect(() => {
    if (!open || !file) return;

    setUrl(file.preview_url);
    setError('');

    if (file.kind === 'document') {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    api
      .get<DownloadResponse>(`/files/${file.id}/download?inline=1`)
      .then((response) => {
        if (!cancelled) setUrl(response.url);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(requestError instanceof ApiError ? requestError.message : 'No se pudo cargar la vista previa.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, file?.id, file?.preview_url, file?.kind, reloadKey]);

  useEffect(() => {
    if (!open || !file) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && previous) onNavigate(previous);
      if (event.key === 'ArrowRight' && next) onNavigate(next);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, file, previous, next, onNavigate]);

  if (!file) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={file.display_name}
      description={`${file.kind === 'image' ? 'Imagen' : file.kind === 'video' ? 'Vídeo' : file.kind === 'pdf' ? 'PDF' : 'Documento'} · ${formatBytes(file.size_bytes)} · ${formatDate(file.created_at)}`}
      size="full"
      bodyClassName="bg-lavender-50/70"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => previous && onNavigate(previous)} disabled={!previous} icon={<ChevronLeft className="size-4" aria-hidden />}>
            Anterior
          </Button>
          <Button variant="secondary" size="sm" onClick={() => next && onNavigate(next)} disabled={!next} icon={<ChevronRight className="size-4" aria-hidden />}>
            Siguiente
          </Button>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => onRename(file)} icon={<Pencil className="size-3.5" aria-hidden />}>
            Renombrar
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onDownload(file)} icon={<Download className="size-3.5" aria-hidden />}>
            Descargar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onDelete(file)} icon={<Trash2 className="size-3.5 text-danger" aria-hidden />}>
            Eliminar
          </Button>
        </div>
      </div>

      <div className="flex min-h-[45dvh] items-center justify-center overflow-hidden rounded-3xl border border-lavender-200 bg-white sm:min-h-[60dvh]">
        {loading ? (
          <div className="flex flex-col items-center gap-3 text-muted">
            <Spinner className="text-lavender-600" label="Cargando vista previa" />
            <p className="text-sm">Preparando vista previa…</p>
          </div>
        ) : error ? (
          <div className="px-6 text-center">
            <p className="text-sm font-medium text-danger" role="alert">{error}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setReloadKey((value) => value + 1)}>
              Reintentar
            </Button>
          </div>
        ) : file.kind === 'document' ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <div className="flex size-20 items-center justify-center rounded-3xl bg-lavender-100 text-lavender-600">
              <FileText className="size-9" aria-hidden />
            </div>
            <p className="mt-4 text-base font-semibold text-lavender-900">Vista previa no disponible</p>
            <p className="mt-1 max-w-sm text-sm text-muted">Descarga el documento para abrirlo con la aplicación adecuada.</p>
            <Button className="mt-4" onClick={() => onDownload(file)} icon={<Download className="size-4" aria-hidden />}>
              Descargar documento
            </Button>
          </div>
        ) : file.kind === 'image' ? (
          url ? <img src={url} alt={file.display_name} className="max-h-[75dvh] max-w-full object-contain" onError={() => setError('No se pudo cargar la imagen.')} /> : <p className="text-sm text-muted">No se pudo cargar la imagen.</p>
        ) : file.kind === 'video' ? (
          url ? <video src={url} controls playsInline className="max-h-[75dvh] w-full bg-black" /> : <p className="text-sm text-muted">No se pudo cargar el vídeo.</p>
        ) : url ? (
          <iframe src={url} title={file.display_name} className="h-[75dvh] w-full border-0 bg-white" />
        ) : (
          <p className="text-sm text-muted">No se pudo cargar el PDF.</p>
        )}
      </div>
    </Modal>
  );
}
