import { useEffect, useState } from 'react';
import { ApiError, api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { Folder } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function FolderModal({
  open,
  folder,
  parentId,
  parentName,
  onClose,
  onSaved,
}: {
  open: boolean;
  folder: Folder | null;
  parentId: number | null;
  parentName?: string;
  onClose: () => void;
  onSaved: (folder: Folder) => void;
}) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { success, error: toastError } = useToast();
  const isEdit = folder !== null;

  useEffect(() => {
    if (!open) return;
    setName(folder?.name ?? '');
    setError('');
  }, [open, folder]);

  const save = async () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('Escribe un nombre para la carpeta.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = isEdit
        ? await api.patch<{ folder: Folder }>(`/folders/${folder.id}`, { name: trimmed })
        : await api.post<{ folder: Folder }>('/folders', { name: trimmed, parent_id: parentId });

      success(isEdit ? 'Carpeta renombrada.' : 'Carpeta creada.');
      onSaved(response.folder);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof ApiError ? saveError.message : 'No se pudo guardar la carpeta.';
      setError(message);
      toastError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Renombrar carpeta' : 'Nueva carpeta'}
      description={
        isEdit
          ? 'Cambia el nombre de la carpeta sin mover su contenido.'
          : parentName
            ? `Se creará dentro de "${parentName}".`
            : 'Se creará en la raíz de tu nube.'
      }
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={save} loading={loading}>
            {isEdit ? 'Guardar nombre' : 'Crear carpeta'}
          </Button>
        </div>
      }
    >
      <Input
        label="Nombre de la carpeta"
        value={name}
        maxLength={120}
        onChange={(event) => setName(event.target.value)}
        placeholder="Por ejemplo: Viajes 2026"
        error={error}
        autoFocus
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void save();
          }
        }}
      />
    </Modal>
  );
}
