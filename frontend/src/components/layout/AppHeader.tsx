import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, KeyRound, LogOut, Plane, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../lib/format';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { QuotaIndicator } from './QuotaIndicator';
import { BRAND } from '../../config/branding';

export function AppHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  if (!user) return null;

  const handleLogout = () => {
    setMenuOpen(false);
    queryClient.clear();
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <header className="glass safe-top sticky top-0 z-50 border-b border-lavender-200/70">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
          <Link to="/home" className="group flex min-w-0 items-center gap-2.5" aria-label={`${BRAND.name}, inicio`}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-lavender-400 to-lavender-700 text-white shadow-[0_10px_20px_-12px_rgba(126,90,155,0.8)] transition group-hover:scale-105">
              <Plane className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-tight text-lavender-900 sm:text-base">
                {BRAND.name}
              </span>
              <span className="hidden text-[11px] font-medium text-muted sm:block">{BRAND.tagline}</span>
            </span>
          </Link>

          <div className="ml-auto hidden w-64 md:block">
            <QuotaIndicator compact />
          </div>

          <div className="relative ml-auto md:ml-4" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex items-center gap-2 rounded-full border border-lavender-200 bg-white/80 py-1 pl-1 pr-2.5 text-left shadow-sm transition hover:border-lavender-300 hover:bg-white"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Abrir menú de cuenta"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-lavender-600 text-xs font-bold text-white">
                {initials(user.email)}
              </span>
              <ChevronDown className={`size-4 text-lavender-600 transition ${menuOpen ? 'rotate-180' : ''}`} aria-hidden />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-2xl border border-lavender-200 bg-white shadow-soft"
              >
                <div className="border-b border-lavender-100 px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-lavender-500">
                    <UserRound className="size-3.5" aria-hidden /> Cuenta
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-ink">{user.email}</p>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setPasswordOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-lavender-800 transition hover:bg-lavender-50"
                  >
                    <KeyRound className="size-4" aria-hidden /> Cambiar contraseña
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-danger transition hover:bg-rose-50"
                  >
                    <LogOut className="size-4" aria-hidden /> Cerrar sesión
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-3 pb-2.5 md:hidden">
          <QuotaIndicator compact />
        </div>
      </header>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
}
