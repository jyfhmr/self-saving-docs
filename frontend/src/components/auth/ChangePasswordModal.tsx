import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError, api } from '../../lib/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const { success, error: toastError, info } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'code'>('request');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep('request');
    setCode('');
    setPassword('');
    setConfirm('');
    setError('');
    setLoading(false);
    setCooldown(0);
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (!user) return null;

  const requestCode = async () => {
    setLoading(true);
    setError('');

    try {
      await api.post('/auth/forgot-password', { email: user.email });
      setStep('code');
      setCooldown(60);
      info('Si el correo está registrado, recibirás un código en unos segundos.');
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'No se pudo enviar el código.');
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setError('');

    if (!/^\d{6}$/.test(code)) {
      setError('Introduce el código de 6 dígitos.');
      return;
    }
    if (password.length < 10) {
      setError('La nueva contraseña debe tener al menos 10 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/change-password', { code, new_password: password });
      success('Contraseña actualizada. Vuelve a iniciar sesión.');
      onClose();
      logout();
      navigate('/login', { replace: true });
    } catch (submitError) {
      const message = submitError instanceof ApiError ? submitError.message : 'No se pudo cambiar la contraseña.';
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
      title="Cambiar contraseña"
      description={step === 'request' ? 'Verifica tu identidad con un código enviado a tu correo.' : `Código enviado a ${user.email}`}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          {step === 'request' ? (
            <Button onClick={requestCode} loading={loading} icon={<Mail className="size-4" aria-hidden />}>
              Enviar código
            </Button>
          ) : (
            <Button onClick={submit} loading={loading} icon={<ShieldCheck className="size-4" aria-hidden />}>
              Actualizar contraseña
            </Button>
          )}
        </div>
      }
    >
      {step === 'request' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl bg-lavender-50 p-4 text-sm leading-6 text-muted">
            <KeyRound className="mt-0.5 size-5 shrink-0 text-lavender-600" aria-hidden />
            <p>
              Enviaremos un código temporal a <strong className="text-lavender-900">{user.email}</strong>. Después podrás
              elegir una contraseña nueva.
            </p>
          </div>
          {error ? (
            <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <Input
            label="Código de 6 dígitos"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
          />
          <Input
            label="Nueva contraseña"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint="Mínimo 10 caracteres y máximo 72 bytes."
          />
          <Input
            label="Repite la nueva contraseña"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          <div className="flex items-center justify-between gap-3 text-xs text-muted">
            <span>¿No recibiste el código?</span>
            <button
              type="button"
              onClick={requestCode}
              disabled={loading || cooldown > 0}
              className="font-semibold text-lavender-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar código'}
            </button>
          </div>
          {error ? (
            <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
