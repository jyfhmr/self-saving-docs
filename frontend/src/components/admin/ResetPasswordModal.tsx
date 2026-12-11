import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { ApiError, api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { AdminUser } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ResetPasswordModal({
  open,
  user,
  onClose,
  onDone,
}: {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onDone: (temporaryPassword: string | null) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { success, error: toastError } = useToast();

  if (!user) return null;

  const reset = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.patch<{ user: AdminUser; temporary_password: string | null }>(`/admin/users/${user.id}`, {
        reset_password: true,
      });
      success('Contraseña restablecida.');
      onDone(response.temporary_password);
      onClose();
    } catch (resetError) {
      const message = resetError instanceof ApiError ? resetError.message : 'No se pudo restablecer la contraseña.';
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
      title="Resetear contraseña"
      description={user.email}
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={reset} loading={loading} icon={<KeyRound className="size-4" aria-hidden />}>
            Generar nueva contraseña
          </Button>
        </div>
      }
    >
      <p className="text-sm leading-6 text-muted">
        Se generará una contraseña temporal nueva y se cerrarán las sesiones abiertas de este usuario. La contraseña se
        mostrará una sola vez para que puedas compartirla.
      </p>
      {error ? <p className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">{error}</p> : null}
    </Modal>
  );
}
