import { useEffect, useState } from 'react';
import { ApiError, api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { AdminUser } from '../../types';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function UserFormModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (user: AdminUser, temporaryPassword: string | null) => void;
}) {
  const [email, setEmail] = useState('');
  const [quota, setQuota] = useState('100');
  const [generate, setGenerate] = useState(true);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (!open) return;
    setEmail('');
    setQuota('100');
    setGenerate(true);
    setPassword('');
    setError('');
  }, [open]);

  const save = async () => {
    setError('');

    if (!email.trim()) {
      setError('Introduce el correo del usuario.');
      return;
    }
    const quotaValue = Number(quota);
    if (!Number.isInteger(quotaValue) || quotaValue < 1 || quotaValue > 10000) {
      setError('La cuota debe ser un número entero entre 1 y 10.000 GB.');
      return;
    }
    if (!generate && password.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const body: Record<string, unknown> = { email: email.trim(), quota_gb: quotaValue };
      if (!generate) body.password = password;

      const response = await api.post<{ user: AdminUser; temporary_password: string | null }>('/admin/users', body);
      success('Usuario creado.');
      onCreated(response.user, response.temporary_password);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof ApiError ? saveError.message : 'No se pudo crear el usuario.';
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
      title="Crear usuario"
      description="El registro no es público. Crea aquí la cuenta de la persona que usará la nube."
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={save} loading={loading}>
            Crear usuario
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Input
          label="Correo electrónico"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="usuario@correo.com"
          autoFocus
        />
        <Input
          label="Cuota (GB)"
          type="number"
          min={1}
          max={10000}
          step={1}
          value={quota}
          onChange={(event) => setQuota(event.target.value)}
          hint="Puedes cambiarla más adelante desde este panel."
        />
        <div className="rounded-2xl border border-lavender-200 bg-lavender-50/50 p-3.5">
          <Checkbox
            checked={generate}
            onChange={setGenerate}
            label="Generar contraseña temporal automáticamente"
          />
          {!generate ? (
            <div className="mt-3">
              <Input
                label="Contraseña inicial"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                hint="Mínimo 10 caracteres. Compártela por un canal seguro."
              />
            </div>
          ) : (
            <p className="mt-2 text-xs leading-5 text-muted">
              La contraseña se mostrará una sola vez al crear la cuenta.
            </p>
          )}
        </div>
        {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">{error}</p> : null}
      </div>
    </Modal>
  );
}
