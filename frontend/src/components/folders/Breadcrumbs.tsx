import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import type { Folder } from '../../types';
import { cn } from '../../lib/format';

export function Breadcrumbs({ folders, currentId }: { folders: Folder[]; currentId: number | null }) {
  const folderMap = new Map(folders.map((folder) => [folder.id, folder]));
  const chain: Folder[] = [];
  const seen = new Set<number>();
  let cursor = currentId;

  while (cursor !== null && folderMap.has(cursor) && !seen.has(cursor)) {
    const folder = folderMap.get(cursor);
    if (!folder) break;
    chain.unshift(folder);
    seen.add(folder.id);
    cursor = folder.parent_id;
  }

  return (
    <nav aria-label="Ruta de carpetas" className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto py-1 text-sm">
      <Link to="/home" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1 font-medium text-lavender-600 transition hover:bg-lavender-100">
        <Home className="size-3.5" aria-hidden /> Inicio
      </Link>
      {chain.map((folder, index) => {
        const isLast = index === chain.length - 1;
        return (
          <Fragment key={folder.id}>
            <ChevronRight className="size-3.5 shrink-0 text-lavender-300" aria-hidden />
            <Link
              to={`/home/carpeta/${folder.id}`}
              aria-current={isLast ? 'page' : undefined}
              className={cn(
                'max-w-[11rem] shrink-0 truncate rounded-lg px-1.5 py-1 transition hover:bg-lavender-100',
                isLast ? 'font-bold text-lavender-900' : 'font-medium text-lavender-600',
              )}
            >
              {folder.name}
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
