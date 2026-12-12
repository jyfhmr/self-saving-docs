import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, Plane, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ChangePasswordModal } from '../components/auth/ChangePasswordModal';
import { Button } from '../components/ui/Button';
import { BRAND } from '../config/branding';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const handleLogout = () => {
    queryClient.clear();
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-lavender-50">
      <header className="glass safe-top sticky top-0 z-40 border-b border-lavender-200/70">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-3 py-3 sm:px-6">
          <Link to="/admin" className="flex min-w-0 items-center gap-2.5" aria-label={`Panel de administración de ${BRAND.name}`}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-lavender-400 to-lavender-700 text-white shadow-sm">
              <Plane className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-tight text-lavender-900 sm:text-base">{BRAND.name}</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-lavender-600">
                <ShieldCheck className="size-3" aria-hidden /> Panel de administración
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPasswordOpen(true)} icon={<KeyRound className="size-3.5" aria-hidden />} className="hidden sm:inline-flex">
              Cambiar contraseña
            </Button>
            <Button variant="secondary" size="sm" onClick={handleLogout} icon={<LogOut className="size-3.5" aria-hidden />}>
              Salir
            </Button>
          </div>
        </div>
      </header>

      <Outlet />

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
