import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FolderOpen, FolderX, Inbox, RefreshCw, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useFiles } from '../hooks/useFiles';
import { useFolders } from '../hooks/useFolders';
import { useUploadQueue } from '../hooks/useUploadQueue';
import { ApiError, api } from '../lib/api';
import { ACCEPT_ATTRIBUTE, downloadFile, downloadMany } from '../lib/files';
import type { FileItem, Folder, SortOrder } from '../types';
import { Breadcrumbs } from '../components/folders/Breadcrumbs';
import { FolderModal } from '../components/folders/FolderModal';
import { FolderSection } from '../components/folders/FolderSection';
import { FiltersBar } from '../components/filters/FiltersBar';
import { FileGrid, FileGridSkeleton } from '../components/files/FileGrid';
import { FilePreviewModal } from '../components/files/FilePreviewModal';
import { RenameFileModal } from '../components/files/RenameFileModal';
import { MoveFolderModal } from '../components/files/MoveFolderModal';
import { BulkActionBar } from '../components/files/BulkActionBar';
import { UploadDropzone } from '../components/upload/UploadDropzone';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

export function HomePage() {
  const { folderId: folderIdParam } = useParams();
  const parsedFolderId = Number(folderIdParam);
  const folderId = Number.isInteger(parsedFolderId) && parsedFolderId > 0 ? parsedFolderId : null;
  const invalidFolderParam = Boolean(folderIdParam) && folderId === null;

  const { user, refreshUser } = useAuth();
  const { success, error: toastError, info } = useToast();
  const { enqueue } = useUploadQueue();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [dateFrom, setDateFrom] = useState(searchParams.get('from') ?? '');
  const [dateTo, setDateTo] = useState(searchParams.get('to') ?? '');
  const [sort, setSort] = useState<SortOrder>(searchParams.get('sort') === 'oldest' ? 'oldest' : 'recent');
  const debouncedSearch = useDebouncedValue(search, 300);

  const foldersQuery = useFolders();
  const filesQuery = useFiles({ folderId, search: debouncedSearch, dateFrom, dateTo, sort });

  const folders = foldersQuery.data ?? [];
  const currentFolder = folderId !== null ? folders.find((folder) => folder.id === folderId) ?? null : null;
  const visibleFolders = useMemo(
    () => folders.filter((folder) => folder.parent_id === folderId),
    [folders, folderId],
  );
  const files = useMemo(() => filesQuery.data?.pages.flatMap((page) => page.items) ?? [], [filesQuery.data]);
  const total = filesQuery.data?.pages[0]?.total ?? 0;

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [renameFile, setRenameFile] = useState<FileItem | null>(null);
  const [fileToDelete, setFileToDelete] = useState<FileItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveBusy, setMoveBusy] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [folderDeleteBusy, setFolderDeleteBusy] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const emptyUploadRef = useRef<HTMLInputElement>(null);

  const hasFilters = debouncedSearch.trim() !== '' || dateFrom !== '' || dateTo !== '' || sort !== 'recent';

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch.trim() !== '') next.set('search', debouncedSearch.trim());
    if (dateFrom) next.set('from', dateFrom);
    if (dateTo) next.set('to', dateTo);
    if (sort !== 'recent') next.set('sort', sort);
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, dateFrom, dateTo, sort, setSearchParams]);

  useEffect(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setPreviewOpen(false);
    setPreviewFile(null);
  }, [folderId, debouncedSearch, dateFrom, dateTo, sort]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !filesQuery.hasNextPage || filesQuery.isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void filesQuery.fetchNextPage();
      },
      { rootMargin: '600px 0px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filesQuery.hasNextPage, filesQuery.isFetchingNextPage, filesQuery.fetchNextPage]);

  const toggleSelect = (id: number) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSelectionMode(true);
  };

  const handleLongPress = (file: FileItem) => {
    setSelectionMode(true);
    setSelectedIds((current) => new Set(current).add(file.id));
  };

  const toggleSelectionMode = () => {
    setSelectionMode((value) => {
      if (value) setSelectedIds(new Set());
      return !value;
    });
  };

  const openPreview = (file: FileItem) => {
    setPreviewFile(file);
    setPreviewOpen(true);
  };

  const handleDownload = async (file: FileItem) => {
    try {
      info(`Preparando descarga de "${file.display_name}"…`);
      await downloadFile(file.id, file.display_name);
    } catch (downloadError) {
      toastError(downloadError instanceof ApiError ? downloadError.message : 'No se pudo descargar el archivo.');
    }
  };

  const handleDownloadSelected = async () => {
    if (selectedIds.size === 0) return;
    info(`Preparando ${selectedIds.size} descarga(s)…`);
    const result = await downloadMany(Array.from(selectedIds));
    if (result.failed > 0) toastError(`${result.failed} descarga(s) fallaron.`);
    if (result.ok > 0) success(`${result.ok} descarga(s) iniciadas.`);
  };

  const handleDeleteFile = async () => {
    if (!fileToDelete) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/files/${fileToDelete.id}`);
      success('Archivo eliminado.');
      setFileToDelete(null);
      setPreviewOpen(false);
      setPreviewFile(null);
      await queryClient.invalidateQueries({ queryKey: ['files'] });
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      try { await refreshUser(); } catch { }
      setSelectedIds((current) => {
        const next = new Set(current);
        next.delete(fileToDelete.id);
        return next;
      });
    } catch (deleteError) {
      toastError(deleteError instanceof ApiError ? deleteError.message : 'No se pudo eliminar el archivo.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setDeleteBusy(true);
    try {
      const response = await api.post<{ deleted: number[]; failed: unknown[]; not_found: number[] }>('/files/bulk-delete', {
        ids: Array.from(selectedIds),
      });
      success(`${response.deleted.length} archivo(s) eliminados.`);
      if (response.failed.length > 0) toastError(`${response.failed.length} archivo(s) no se pudieron eliminar.`);
      setSelectedIds(new Set());
      setSelectionMode(false);
      setBulkDeleteOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['files'] });
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      try { await refreshUser(); } catch { }
    } catch (deleteError) {
      toastError(deleteError instanceof ApiError ? deleteError.message : 'No se pudieron eliminar los archivos.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleMove = async (targetFolderId: number | null) => {
    if (selectedIds.size === 0) return;
    setMoveBusy(true);
    try {
      await api.post('/files/bulk-move', { ids: Array.from(selectedIds), folder_id: targetFolderId });
      success('Archivos movidos.');
      setMoveOpen(false);
      setSelectedIds(new Set());
      setSelectionMode(false);
      await queryClient.invalidateQueries({ queryKey: ['files'] });
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
    } catch (moveError) {
      toastError(moveError instanceof ApiError ? moveError.message : 'No se pudieron mover los archivos.');
    } finally {
      setMoveBusy(false);
    }
  };

  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderModalOpen(true);
  };

  const openRenameFolder = (folder: Folder) => {
    setEditingFolder(folder);
    setFolderModalOpen(true);
  };

  const isCurrentFolderInside = (folderIdToCheck: number | null): boolean => {
    if (folderIdToCheck === null || folderId === null) return false;
    if (folderIdToCheck === folderId) return true;

    const map = new Map(folders.map((folder) => [folder.id, folder]));
    let cursor: number | null = folderId;
    const seen = new Set<number>();

    while (cursor !== null && map.has(cursor) && !seen.has(cursor)) {
      if (cursor === folderIdToCheck) return true;
      seen.add(cursor);
      cursor = map.get(cursor)?.parent_id ?? null;
    }

    return false;
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    setFolderDeleteBusy(true);
    try {
      await api.delete(`/folders/${folderToDelete.id}`);
      success('Carpeta eliminada con todo su contenido.');
      const shouldLeave = isCurrentFolderInside(folderToDelete.id);
      setFolderToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      await queryClient.invalidateQueries({ queryKey: ['files'] });
      try { await refreshUser(); } catch { }
      if (shouldLeave) navigate('/home', { replace: true });
    } catch (deleteError) {
      toastError(deleteError instanceof ApiError ? deleteError.message : 'No se pudo eliminar la carpeta.');
    } finally {
      setFolderDeleteBusy(false);
    }
  };
  const resetFilters = () => {
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setSort('recent');
  };

  const pageTitle = currentFolder
    ? currentFolder.name
    : user
      ? `Hola, ${user.email.split('@')[0]}`
      : 'Tus archivos';

  const folderLabel = currentFolder?.name ?? 'Inicio';

  if (invalidFolderParam || (folderId !== null && !foldersQuery.isLoading && foldersQuery.data && !currentFolder)) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16">
        <EmptyState
          icon={<FolderX className="size-8" aria-hidden />}
          title="Carpeta no encontrada"
          description="Puede que se haya eliminado o que el enlace no sea correcto."
          action={
            <Link to="/home">
              <Button>Volver al inicio</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (folderId !== null && foldersQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-7xl px-3 pb-32 pt-6 sm:px-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-3 h-9 w-64" />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
        <div className="mt-8">
          <FileGridSkeleton />
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-3 pb-36 pt-4 sm:px-6 sm:pt-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <Breadcrumbs folders={folders} currentId={folderId} />
            <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-lavender-900 sm:text-3xl">
              {pageTitle}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {total} {total === 1 ? 'archivo' : 'archivos'}
              {currentFolder ? ` en ${currentFolder.name}` : ' en tu nube'}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={openCreateFolder}
            icon={<FolderOpen className="size-4" aria-hidden />}
          >
            Nueva carpeta
          </Button>
        </div>

        {foldersQuery.isError ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-danger">
            <span>No se pudieron cargar las carpetas.</span>
            <Button variant="secondary" size="sm" onClick={() => void foldersQuery.refetch()} icon={<RefreshCw className="size-3.5" aria-hidden />}>
              Reintentar
            </Button>
          </div>
        ) : (
          <FolderSection
            folders={visibleFolders}
            onCreate={openCreateFolder}
            onOpen={(folder) => navigate(`/home/carpeta/${folder.id}`)}
            onRename={openRenameFolder}
            onDelete={setFolderToDelete}
          />
        )}

        <FiltersBar
          search={search}
          onSearchChange={setSearch}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDatesChange={(from, to) => {
            setDateFrom(from);
            setDateTo(to);
          }}
          sort={sort}
          onSortChange={setSort}
          selectionMode={selectionMode}
          onToggleSelection={toggleSelectionMode}
          resultCount={total}
        />

        <UploadDropzone folderLabel={folderLabel} onFiles={(uploadFiles) => enqueue(uploadFiles, folderId)}>
          {filesQuery.isLoading ? (
            <FileGridSkeleton count={8} />
          ) : filesQuery.isError ? (
            <div className="flex flex-col items-center justify-center rounded-4xl border border-rose-200 bg-rose-50 px-6 py-14 text-center">
              <p className="text-sm font-semibold text-danger">No se pudieron cargar los archivos.</p>
              <p className="mt-1 text-xs text-muted">Revisa la conexión e inténtalo de nuevo.</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => void filesQuery.refetch()} icon={<RefreshCw className="size-3.5" aria-hidden />}>
                Reintentar
              </Button>
            </div>
          ) : files.length === 0 ? (
            <EmptyState
              icon={<Inbox className="size-8" aria-hidden />}
              title={hasFilters ? 'Sin resultados' : 'Tu nube está esperando archivos'}
              description={
                hasFilters
                  ? 'Prueba con otra búsqueda o limpia los filtros para ver todo el contenido.'
                  : 'Sube fotos, vídeos o documentos y organízalos en carpetas. Todo queda privado en tu espacio.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={resetFilters}>
                    Limpiar filtros
                  </Button>
                ) : (
                  <>
                    <input
                      ref={emptyUploadRef}
                      type="file"
                      multiple
                      accept={ACCEPT_ATTRIBUTE}
                      className="sr-only"
                      onChange={(event) => {
                        const selected = Array.from(event.target.files ?? []);
                        if (selected.length > 0) enqueue(selected, folderId);
                        event.target.value = '';
                      }}
                      aria-hidden
                      tabIndex={-1}
                    />
                    <Button onClick={() => emptyUploadRef.current?.click()} icon={<UploadCloud className="size-4" aria-hidden />}>
                      Subir mis primeros archivos
                    </Button>
                  </>
                )
              }
            />
          ) : (
            <>
              <FileGrid
                files={files}
                selectedIds={selectedIds}
                selectionMode={selectionMode}
                onOpen={openPreview}
                onToggleSelect={toggleSelect}
                onLongPress={handleLongPress}
              />

              {filesQuery.hasNextPage ? <div ref={sentinelRef} className="h-10" aria-hidden /> : null}

              {filesQuery.isFetchingNextPage ? (
                <div className="mt-4">
                  <FileGridSkeleton count={3} />
                </div>
              ) : null}

              {filesQuery.hasNextPage && !filesQuery.isFetchingNextPage ? (
                <div className="mt-6 text-center">
                  <Button variant="secondary" onClick={() => void filesQuery.fetchNextPage()}>
                    Cargar más archivos
                  </Button>
                </div>
              ) : null}

              {!filesQuery.hasNextPage && files.length > 0 ? (
                <p className="mt-6 text-center text-xs text-muted">Has llegado al final de esta carpeta.</p>
              ) : null}
            </>
          )}
        </UploadDropzone>
      </main>

      <FilePreviewModal
        file={previewFile}
        files={files}
        open={previewOpen && Boolean(previewFile)}
        onClose={() => setPreviewOpen(false)}
        onNavigate={setPreviewFile}
        onRename={(file) => {
          setPreviewOpen(false);
          setRenameFile(file);
        }}
        onDelete={(file) => {
          setPreviewOpen(false);
          setFileToDelete(file);
        }}
        onDownload={(file) => void handleDownload(file)}
      />

      <RenameFileModal
        open={Boolean(renameFile)}
        file={renameFile}
        onClose={() => setRenameFile(null)}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['files'] });
          setRenameFile(null);
        }}
      />

      <MoveFolderModal
        open={moveOpen}
        folders={folders}
        selectedCount={selectedIds.size}
        currentFolderId={folderId}
        loading={moveBusy}
        onClose={() => setMoveOpen(false)}
        onMove={handleMove}
      />

      <FolderModal
        open={folderModalOpen}
        folder={editingFolder}
        parentId={folderId}
        parentName={currentFolder?.name}
        onClose={() => setFolderModalOpen(false)}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['folders'] });
          setFolderModalOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(fileToDelete)}
        title="Eliminar archivo"
        message={
          <>
            Se eliminará <strong className="text-ink">{fileToDelete?.display_name}</strong> de tu nube. Esta acción no se
            puede deshacer.
          </>
        }
        confirmLabel="Eliminar"
        loading={deleteBusy}
        onCancel={() => !deleteBusy && setFileToDelete(null)}
        onConfirm={() => void handleDeleteFile()}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title="Eliminar archivos seleccionados"
        message={`Se eliminarán ${selectedIds.size} archivo(s) de forma permanente. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar seleccionados"
        loading={deleteBusy}
        onCancel={() => !deleteBusy && setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />

      <ConfirmDialog
        open={Boolean(folderToDelete)}
        title="Eliminar carpeta"
        message={
          <>
            Se eliminará <strong className="text-ink">{folderToDelete?.name}</strong>, sus subcarpetas y todos los archivos
            que contenga. Esta acción no se puede deshacer.
          </>
        }
        confirmLabel="Eliminar carpeta"
        loading={folderDeleteBusy}
        onCancel={() => !folderDeleteBusy && setFolderToDelete(null)}
        onConfirm={() => void handleDeleteFolder()}
      />

      <BulkActionBar
        count={selectedIds.size}
        busy={deleteBusy || moveBusy}
        onClear={() => {
          setSelectedIds(new Set());
          setSelectionMode(false);
        }}
        onDownload={() => void handleDownloadSelected()}
        onMove={() => setMoveOpen(true)}
        onDelete={() => setBulkDeleteOpen(true)}
      />
    </>
  );
}
