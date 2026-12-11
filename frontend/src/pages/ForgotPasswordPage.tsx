import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { FullPageSpinner } from '../components/ui/Spinner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { AuthShell } from '../components/auth/AuthShell';

export function ForgotPasswordPage() {
  const { user, loading } = useAuth();
  const [step, setStep] = useState<'email' | 'code' | 'success'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (loading) return <FullPageSpinner label="Comprobando sesión" />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;

  const requestCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Introduce tu correo electrónico.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setStep('code');
      setCooldown(60);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'No se pudo enviar el código.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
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

    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        email: email.trim(),
        code,
        new_password: password,
      });
      setStep('success');
    } catch (resetError) {
      setError(resetError instanceof ApiError ? resetError.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'success') {
    return (
      <AuthShell title="Contraseña actualizada" subtitle="Ya puedes entrar con tu nueva contraseña.">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-8" aria-hidden />
          </div>
          <p className="mt-4 text-sm leading-6 text-muted">
            Por seguridad, todas las sesiones anteriores han quedado cerradas.
          </p>
          <Link to="/login" className="mt-6 w-full">
            <Button fullWidth size="lg">Volver al inicio de sesión</Button>
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={step === 'email' ? 'Recuperar acceso' : 'Introduce el código'}
      subtitle={
        step === 'email'
          ? 'Te enviaremos un código de 6 dígitos al correo de tu cuenta.'
          : `Hemos enviado un código a ${email}. Caduca en 10 minutos.`
      }
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-lavender-700 underline-offset-2 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Volver al login
        </Link>
      }
    >
      {step === 'email' ? (
        <form onSubmit={requestCode} className="space-y-4" noValidate>
          <Input
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            leftIcon={<Mail className="size-4" aria-hidden />}
            placeholder="tu@correo.com"
          />
          {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">{error}</p> : null}
          <Button type="submit" fullWidth size="lg" loading={submitting} icon={<KeyRound className="size-4" aria-hidden />}>
            Enviar código
          </Button>
        </form>
      ) : (
        <form onSubmit={resetPassword} className="space-y-4" noValidate>
          <Input
            label="Código de 6 dígitos"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            autoFocus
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
          {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">{error}</p> : null}
          <Button type="submit" fullWidth size="lg" loading={submitting} icon={<ShieldCheck className="size-4" aria-hidden />}>
            Actualizar contraseña
          </Button>
          <div className="text-center text-xs text-muted">
            <button
              type="button"
              onClick={() => void requestCode()}
              disabled={submitting || cooldown > 0}
              className="font-semibold text-lavender-700 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar código'}
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
