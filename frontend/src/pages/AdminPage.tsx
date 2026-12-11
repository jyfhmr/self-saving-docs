import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, FileStack, FolderOpen, RefreshCw, UsersRound } from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes, formatPercent } from '../lib/format';
import type { AdminStats, AdminUser } from '../types';
import { StatCard } from '../components/admin/StatCard';
import { CostCard } from '../components/admin/CostCard';
import { UsersPanel } from '../components/admin/UsersPanel';
import { UserFormModal } from '../components/admin/UserFormModal';
import { QuotaModal } from '../components/admin/QuotaModal';
import { ResetPasswordModal } from '../components/admin/ResetPasswordModal';
import { TemporaryPasswordModal } from '../components/admin/TemporaryPasswordModal';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';

export function AdminPage() {
  const queryClient = useQueryClient();
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [quotaUser, setQuotaUser] = useState<AdminUser | null>(null);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string | null } | null>(null);

  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get<AdminStats>('/admin/stats'),
    staleTime: 30_000,
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get<{ items: AdminUser[] }>('/admin/users')).items,
    staleTime: 30_000,
  });

  const refresh = async () => {
    await Promise.all([statsQuery.refetch(), usersQuery.refetch()]);
  };

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
    ]);
  };

  if (statsQuery.isLoading || usersQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">
        <Skeleton className="h-9 w-72" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full" />
          ))}
        </div>
        <Skeleton className="mt-6 h-64 w-full" />
        <Skeleton className="mt-6 h-72 w-full" />
      </main>
    );
  }

  if (statsQuery.isError || usersQuery.isError || !statsQuery.data || !usersQuery.data) {
    return (
      <main className="mx-auto w-full max-w-3xl px-3 py-16 sm:px-6">
        <div className="rounded-4xl border border-rose-200 bg-rose-50 px-6 py-10 text-center">
          <p className="text-base font-semibold text-danger">No se pudo cargar el panel de administración.</p>
          <p className="mt-1 text-sm text-muted">Revisa la conexión e inténtalo de nuevo.</p>
          <Button variant="secondary" className="mt-4" onClick={() => void refresh()} icon={<RefreshCw className="size-4" aria-hidden />}>
            Reintentar
          </Button>
        </div>
      </main>
    );
  }

  const stats = statsQuery.data;
  const users = usersQuery.data;

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-lavender-500">Administración</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-lavender-900 sm:text-3xl">Resumen de la nube</h1>
          <p className="mt-1 text-sm text-muted">Uso, costes estimados y gestión de la cuenta final.</p>
        </div>
        <Button variant="secondary" onClick={() => void refresh()} icon={<RefreshCw className="size-4" aria-hidden />}>
          Actualizar
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Database className="size-4" aria-hidden />}
          label="Almacenamiento"
          value={formatBytes(stats.usage.used_bytes)}
          hint={`${formatPercent(stats.usage.percent)} de ${formatBytes(stats.usage.quota_bytes)}`}
        />
        <StatCard
          icon={<FileStack className="size-4" aria-hidden />}
          label="Archivos"
          value={String(stats.counts.files)}
          hint={`${stats.counts.folders} carpetas`}
          tone="emerald"
        />
        <StatCard
          icon={<FolderOpen className="size-4" aria-hidden />}
          label="Carpetas"
          value={String(stats.counts.folders)}
          hint="Incluye subcarpetas"
          tone="amber"
        />
        <StatCard
          icon={<UsersRound className="size-4" aria-hidden />}
          label="Usuarios"
          value={String(stats.counts.users)}
          hint={`${stats.counts.admins} administrador(es)`}
        />
      </div>

      <div className="mt-6 grid gap-6">
        <CostCard estimate={stats.r2} />
        <UsersPanel
          users={users}
          onCreate={() => setUserFormOpen(true)}
          onQuota={setQuotaUser}
          onReset={setResetUser}
        />
      </div>

      <UserFormModal
        open={userFormOpen}
        onClose={() => setUserFormOpen(false)}
        onCreated={(user, temporaryPassword) => {
          void invalidate();
          if (temporaryPassword) setTempPassword({ email: user.email, password: temporaryPassword });
        }}
      />

      <QuotaModal
        open={Boolean(quotaUser)}
        user={quotaUser}
        onClose={() => setQuotaUser(null)}
        onSaved={() => void invalidate()}
      />

      <ResetPasswordModal
        open={Boolean(resetUser)}
        user={resetUser}
        onClose={() => setResetUser(null)}
        onDone={(temporaryPassword) => {
          void invalidate();
          const email = resetUser?.email ?? '';
          setTempPassword({ email, password: temporaryPassword });
        }}
      />

      <TemporaryPasswordModal
        open={Boolean(tempPassword)}
        email={tempPassword?.email ?? ''}
        password={tempPassword?.password ?? null}
        onClose={() => setTempPassword(null)}
      />
    </main>
  );
}
