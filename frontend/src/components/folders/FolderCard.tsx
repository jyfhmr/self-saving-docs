import { Folder as FolderIcon, Pencil, Trash2 } from 'lucide-react';
import type { Folder } from '../../types';
import { formatBytes, plural } from '../../lib/format';

export function FolderCard({
  folder,
  onOpen,
  onRename,
  onDelete,
}: {
  folder: Folder;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative flex w-full flex-col rounded-3xl border border-lavender-200/80 bg-white p-3.5 text-left shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-lavender-300 hover:shadow-soft">
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 z-0 rounded-3xl focus-visible:outline-none"
        aria-label={`Abrir carpeta ${folder.name}`}
      />

      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-2">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-lavender-200 to-lavender-400 text-white shadow-sm">
          <FolderIcon className="size-5" aria-hidden />
        </span>
      </div>

      <div className="pointer-events-none relative z-10 mt-3">
        <p className="line-clamp-2 text-sm font-bold leading-5 text-lavender-900">{folder.name}</p>
        <p className="mt-1 text-[11px] text-muted">
          {folder.file_count} {plural(folder.file_count, 'archivo', 'archivos')}
          {folder.size_bytes > 0 ? ` · ${formatBytes(folder.size_bytes)}` : ''}
        </p>
      </div>

      <div className="absolute right-2 top-2 z-20 flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <button
          type="button"
          onClick={onRename}
          className="rounded-lg bg-white/90 p-1.5 text-lavender-600 shadow-sm transition hover:bg-lavender-100"
          aria-label={`Renombrar carpeta ${folder.name}`}
        >
          <Pencil className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg bg-white/90 p-1.5 text-danger shadow-sm transition hover:bg-rose-50"
          aria-label={`Eliminar carpeta ${folder.name}`}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
