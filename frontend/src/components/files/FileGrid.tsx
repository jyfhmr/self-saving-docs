import { ImageOff } from 'lucide-react';
import type { FileItem } from '../../types';
import { FileCard } from './FileCard';
import { Skeleton } from '../ui/Skeleton';

export function FileGrid({
  files,
  selectedIds,
  selectionMode,
  onOpen,
  onToggleSelect,
  onLongPress,
}: {
  files: FileItem[];
  selectedIds: Set<number>;
  selectionMode: boolean;
  onOpen: (file: FileItem) => void;
  onToggleSelect: (id: number) => void;
  onLongPress: (file: FileItem) => void;
}) {
  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-4xl border border-dashed border-lavender-300 bg-white/60 px-6 py-16 text-center">
        <ImageOff className="size-10 text-lavender-400" aria-hidden />
        <p className="mt-4 text-base font-semibold text-lavender-900">No hay archivos que mostrar</p>
        <p className="mt-1 max-w-sm text-sm leading-6 text-muted">
          Sube una foto, un vídeo o un documento para empezar.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {files.map((file) => (
        <FileCard
          key={file.id}
          file={file}
          selected={selectedIds.has(file.id)}
          selectionMode={selectionMode}
          onOpen={() => onOpen(file)}
          onToggleSelect={() => onToggleSelect(file.id)}
          onLongPress={() => onLongPress(file)}
        />
      ))}
    </div>
  );
}

export function FileGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} className="aspect-[4/5] w-full sm:aspect-square" />
      ))}
    </div>
  );
}
