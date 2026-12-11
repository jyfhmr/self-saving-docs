import { Download, FolderInput, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';

export function BulkActionBar({
  count,
  busy = false,
  onClear,
  onDownload,
  onMove,
  onDelete,
}: {
  count: number;
  busy?: boolean;
  onClear: () => void;
  onDownload: () => void;
  onMove: () => void;
  onDelete: () => void;
}) {
  if (count === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 80 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 80 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-3xl sm:bottom-6 sm:inset-x-6"
      role="toolbar"
      aria-label="Acciones sobre archivos seleccionados"
    >
      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-lavender-200 bg-white/95 p-2.5 shadow-soft backdrop-blur">
        <div className="flex items-center gap-2 pl-1.5 pr-1">
          <span className="flex size-8 items-center justify-center rounded-full bg-lavender-600 text-xs font-bold text-white">
            {count}
          </span>
          <span className="text-sm font-semibold text-lavender-900">seleccionado(s)</span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={onDownload} disabled={busy} icon={<Download className="size-4" aria-hidden />}>
            Descargar
          </Button>
          <Button variant="ghost" size="sm" onClick={onMove} disabled={busy} icon={<FolderInput className="size-4" aria-hidden />}>
            Mover
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete} disabled={busy} icon={<Trash2 className="size-4 text-danger" aria-hidden />}>
            Borrar
          </Button>
          <Button variant="secondary" size="sm" onClick={onClear} disabled={busy} icon={<X className="size-4" aria-hidden />}>
            Cancelar
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
