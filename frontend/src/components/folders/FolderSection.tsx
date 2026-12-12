import type { Folder } from '../../types';
import { FolderCard } from './FolderCard';

export function FolderSection({
  folders,
  onOpen,
  onRename,
  onDelete,
}: {
  folders: Folder[];
  onOpen: (folder: Folder) => void;
  onRename: (folder: Folder) => void;
  onDelete: (folder: Folder) => void;
}) {
  return (
    <section aria-labelledby="folders-heading" className="mb-6">
      <div className="mb-3 flex items-baseline gap-2">
        <h2 id="folders-heading" className="text-base font-bold text-lavender-900 sm:text-lg">
          Carpetas
        </h2>
        <span className="text-xs font-medium text-muted">{folders.length}</span>
      </div>

      {folders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-lavender-300 bg-white/60 px-4 py-3 text-sm text-muted">
          Aún no hay carpetas en esta ubicación.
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