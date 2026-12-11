import { useEffect, useState } from 'react';
import { ApiError, api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { FileItem } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function RenameFileModal({
  open,
  file,
  onClose,
  onSaved,
}: {
  open: boolean;
  file: FileItem | null;
  onClose: () => void;
  onSaved: (updated: FileItem) => void;
}) {
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (!open || !file) return;
    setTitle(file.title ?? '');
    setError('');
  }, [open, file]);

  if (!file) return null;

  const save = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.patch<{ file: FileItem }>(`/files/${file.id}`, { title: title.trim() });
      success('Título actualizado.');
      onSaved(response.file);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof ApiError ? saveError.message : 'No se pudo actualizar el título.';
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
      title="Renombrar archivo"
      description={`Nombre original: ${file.original_name}`}
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={save} loading={loading}>
            Guardar título
          </Button>
        </div>
      }
    >
      <Input
        label="Título"
        value={title}
        maxLength={255}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={file.original_name}
        hint="Si lo dejas vacío, se mostrará el nombre original del archivo."
        error={error}
        autoFocus
      />
    </Modal>
  );
}
