import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { FullPageSpinner } from '../components/ui/Spinner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { AuthShell } from '../components/auth/AuthShell';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <FullPageSpinner label="Comprobando sesión" />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Introduce tu correo y contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      const target = loggedUser.role === 'admin' ? '/admin' : from && from.startsWith('/home') ? from : '/home';
      navigate(target, { replace: true });
    } catch (loginError) {
      setError(loginError instanceof ApiError ? loginError.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Bienvenido de nuevo"
      subtitle="Entra en tu espacio personal de archivos."
      footer={
        <>
          ¿Has olvidado tu contraseña?{' '}
          <Link to="/recuperar" className="font-semibold text-lavender-700 underline-offset-2 hover:underline">
            Recuperar acceso
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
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
        <Input
          label="Contraseña"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          leftIcon={<LockKeyhole className="size-4" aria-hidden />}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="rounded-full p-1.5 text-lavender-500 transition hover:bg-lavender-100 hover:text-lavender-700"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          }
        />

        {error ? (
          <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" fullWidth size="lg" loading={submitting}>
          Entrar
        </Button>
      </form>
    </AuthShell>
  );
}
