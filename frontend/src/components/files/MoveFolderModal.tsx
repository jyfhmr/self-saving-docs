import { useEffect, useState } from 'react';
import { Folder as FolderIcon, Home } from 'lucide-react';
import type { Folder } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

function flattenFolders(folders: Folder[], parentId: number | null = null, depth = 0): Array<{ folder: Folder; depth: number }> {
  return folders
    .filter((folder) => folder.parent_id === parentId)
    .flatMap((folder) => [
      { folder, depth },
      ...flattenFolders(folders, folder.id, depth + 1),
    ]);
}

export function MoveFolderModal({
  open,
  folders,
  selectedCount,
  currentFolderId,
  loading = false,
  onClose,
  onMove,
}: {
  open: boolean;
  folders: Folder[];
  selectedCount: number;
  currentFolderId: number | null;
  loading?: boolean;
  onClose: () => void;
  onMove: (folderId: number | null) => void;
}) {
  const [target, setTarget] = useState<number | null>(null);
  const rows = flattenFolders(folders);

  useEffect(() => {
    if (open) setTarget(null);
  }, [open]);

  const optionClass = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
      active
        ? 'border-lavender-500 bg-lavender-50 text-lavender-900'
        : 'border-transparent text-ink hover:border-lavender-200 hover:bg-lavender-50/60'
    }`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mover archivos"
      description={`${selectedCount} archivo(s) seleccionado(s). Elige la carpeta de destino.`}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={() => onMove(target)} loading={loading}>
            Mover aquí
          </Button>
        </div>
      }
    >
      <div className="space-y-1" role="radiogroup" aria-label="Carpeta de destino">
        <label className={optionClass(target === null)}>
          <input
            type="radio"
            name="target-folder"
            className="sr-only"
            checked={target === null}
            onChange={() => setTarget(null)}
          />
          <Home className="size-4 shrink-0 text-lavender-600" aria-hidden />
          <span className="font-medium">Inicio (sin carpeta)</span>
        </label>

        {rows.map(({ folder, depth }) => {
          const disabled = folder.id === currentFolderId;
          return (
            <label
              key={folder.id}
              className={`${optionClass(target === folder.id)} ${disabled ? 'cursor-not-allowed opacity-45' : ''}`}
              style={{ paddingLeft: `${12 + depth * 18}px` }}
            >
              <input
                type="radio"
                name="target-folder"
                className="sr-only"
                checked={target === folder.id}
                disabled={disabled}
                onChange={() => setTarget(folder.id)}
              />
              <FolderIcon className="size-4 shrink-0 text-lavender-500" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{folder.name}</span>
              {disabled ? <span className="text-[11px] text-muted">Actual</span> : null}
            </label>
          );
        })}

        {rows.length === 0 ? (
          <p className="rounded-xl bg-lavender-50 px-4 py-3 text-sm text-muted">
            Todavía no tienes carpetas. Puedes crear una desde la pantalla principal.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
