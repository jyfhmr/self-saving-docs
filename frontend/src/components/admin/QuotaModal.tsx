import { useEffect, useState } from 'react';
import { ApiError, api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatBytes } from '../../lib/format';
import type { AdminUser } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function QuotaModal({
  open,
  user,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}) {
  const [quota, setQuota] = useState('100');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (!open || !user) return;
    setQuota(String(user.quota_gb));
    setError('');
  }, [open, user]);

  if (!user) return null;

  const save = async () => {
    const value = Number(quota);
    if (!Number.isInteger(value) || value < 1 || value > 10000) {
      setError('La cuota debe ser un número entero entre 1 y 10.000 GB.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await api.patch<{ user: AdminUser }>(`/admin/users/${user.id}`, { quota_gb: value });
      success('Cuota actualizada.');
      onSaved(response.user);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof ApiError ? saveError.message : 'No se pudo actualizar la cuota.';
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
      title="Cambiar cuota"
      description={user.email}
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={save} loading={loading}>
            Guardar cuota
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-lavender-50 px-4 py-3 text-sm text-muted">
          Uso actual: <strong className="text-lavender-900">{formatBytes(user.used_bytes)}</strong> de{' '}
          {formatBytes(user.quota_bytes)}.
        </div>
        <Input
          label="Nueva cuota (GB)"
          type="number"
          min={1}
          max={10000}
          step={1}
          value={quota}
          onChange={(event) => setQuota(event.target.value)}
          hint="No puede ser menor que el espacio ya utilizado."
          autoFocus
        />
        {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">{error}</p> : null}
      </div>
    </Modal>
  );
}
