import { useEffect, useState } from 'react';
import { File, FileText, Image as ImageIcon, Video } from 'lucide-react';
import { useLongPress } from '../../hooks/useLongPress';
import { cn, formatBytes, formatDate } from '../../lib/format';
import { extensionOf, fileKindLabel } from '../../lib/files';
import type { FileItem } from '../../types';
import { Checkbox } from '../ui/Checkbox';

export function FileCard({
  file,
  selected,
  selectionMode,
  onOpen,
  onToggleSelect,
  onLongPress,
}: {
  file: FileItem;
  selected: boolean;
  selectionMode: boolean;
  onOpen: () => void;
  onToggleSelect: () => void;
  onLongPress: () => void;
}) {
  const [imageError, setImageError] = useState(false);
  const longPress = useLongPress(onLongPress);

  useEffect(() => {
    setImageError(false);
  }, [file.id, file.preview_url]);

  const handleClick = () => {
    if (longPress.wasLongPress.current) {
      longPress.wasLongPress.current = false;
      return;
    }

    if (selectionMode) {
      onToggleSelect();
      return;
    }

    onOpen();
  };

  const extension = extensionOf(file.original_name).toUpperCase() || fileKindLabel(file.kind);
  const showImage = file.kind === 'image' && file.preview_url && !imageError;

  return (
    <div
      className={cn(
        'group relative aspect-[4/5] select-none overflow-hidden rounded-3xl border bg-white text-left shadow-card transition duration-200 sm:aspect-square',
        selected
          ? 'border-lavender-600 ring-2 ring-lavender-300'
          : 'border-lavender-200/80 hover:-translate-y-0.5 hover:border-lavender-300 hover:shadow-soft',
      )}
      title={file.display_name}
    >
      {showImage ? (
        <img
          src={file.preview_url ?? ''}
          alt={file.display_name}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-lavender-100 via-lavender-50 to-lavender-200/70">
          <div className="flex flex-col items-center gap-3 text-lavender-600">
            <span className="flex size-16 items-center justify-center rounded-3xl bg-white/80 shadow-sm">
              {file.kind === 'video' ? (
                <Video className="size-7" aria-hidden />
              ) : file.kind === 'pdf' ? (
                <FileText className="size-7" aria-hidden />
              ) : file.kind === 'image' ? (
                <ImageIcon className="size-7" aria-hidden />
              ) : (
                <File className="size-7" aria-hidden />
              )}
            </span>
            <span className="rounded-full bg-white/75 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-lavender-700">
              {extension}
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleClick}
        onPointerDown={longPress.onPointerDown}
        onPointerMove={longPress.onPointerMove}
        onPointerUp={longPress.onPointerUp}
        onPointerLeave={longPress.onPointerLeave}
        onPointerCancel={longPress.onPointerCancel}
        onContextMenu={longPress.onContextMenu}
        aria-label={`${selectionMode ? 'Seleccionar' : 'Abrir'} ${file.display_name}`}
        aria-pressed={selected}
        className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-none"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink/85 via-ink/40 to-transparent px-3 pb-3 pt-12 text-white">
        <p className="line-clamp-2 text-sm font-semibold leading-5 drop-shadow-sm">{file.display_name}</p>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-white/75">
          <span>{formatBytes(file.size_bytes)}</span>
          <span>{formatDate(file.created_at)}</span>
        </div>
      </div>

      <div
        className={cn(
          'absolute left-2.5 top-2.5 z-30 rounded-lg bg-white/90 p-1 shadow-sm backdrop-blur transition',
          selectionMode || selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
        )}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <Checkbox checked={selected} onChange={onToggleSelect} label={`Seleccionar ${file.display_name}`} />
      </div>
    </div>
  );
}