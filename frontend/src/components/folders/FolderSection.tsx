import { FolderPlus } from 'lucide-react';
import type { Folder } from '../../types';
import { Button } from '../ui/Button';
import { FolderCard } from './FolderCard';

export function FolderSection({
  folders,
  onCreate,
  onOpen,
  onRename,
  onDelete,
}: {
  folders: Folder[];
  onCreate: () => void;
  onOpen: (folder: Folder) => void;
  onRename: (folder: Folder) => void;
  onDelete: (folder: Folder) => void;
}) {
  return (
    <section aria-labelledby="folders-heading" className="mb-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h2 id="folders-heading" className="text-base font-bold text-lavender-900 sm:text-lg">
            Carpetas
          </h2>
          <span className="text-xs font-medium text-muted">{folders.length}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={onCreate} icon={<FolderPlus className="size-4" aria-hidden />}>
          Nueva carpeta
        </Button>
      </div>

      {folders.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-lavender-300 bg-white/60 px-4 py-3 text-sm text-muted">
          <span>Aún no hay carpetas en esta ubicación.</span>
          <button type="button" onClick={onCreate} className="font-semibold text-lavender-700 underline-offset-2 hover:underline">
            Crear la primera
          </button>
        </div>
      ) : (
        <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 md:grid-cols-3 lg:grid-cols-4">
          {folders.map((folder) => (
            <div key={folder.id} className="w-40 shrink-0 snap-start sm:w-auto">
              <FolderCard
                folder={folder}
                onOpen={() => onOpen(folder)}
                onRename={() => onRename(folder)}
                onDelete={() => onDelete(folder)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
