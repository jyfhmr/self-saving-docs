import { KeyRound, Pencil, UserPlus, UsersRound } from 'lucide-react';
import type { AdminUser } from '../../types';
import { formatBytes, formatPercent } from '../../lib/format';
import { Button } from '../ui/Button';
import { ProgressBar } from '../ui/ProgressBar';

export function UsersPanel({
  users,
  onCreate,
  onQuota,
  onReset,
}: {
  users: AdminUser[];
  onCreate: () => void;
  onQuota: (user: AdminUser) => void;
  onReset: (user: AdminUser) => void;
}) {
  const finalUsers = users.filter((user) => user.role === 'usuario');

  return (
    <section className="rounded-4xl border border-lavender-200/80 bg-white p-5 shadow-card sm:p-6" aria-labelledby="users-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="users-heading" className="text-lg font-bold text-lavender-900">Usuarios</h2>
          <p className="mt-1 text-sm text-muted">Gestiona la cuota y el acceso de las cuentas finales.</p>
        </div>
        <Button onClick={onCreate} icon={<UserPlus className="size-4" aria-hidden />}>
          Crear usuario
        </Button>
      </div>

      {finalUsers.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border border-dashed border-lavender-300 bg-lavender-50/50 px-6 py-10 text-center">
          <UsersRound className="size-9 text-lavender-400" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-lavender-900">Todavía no hay usuarios finales</p>
          <p className="mt-1 text-xs text-muted">Crea la cuenta de la persona que usará la nube.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-lavender-100 text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2 pr-4 font-semibold">Usuario</th>
                  <th className="pb-2 pr-4 font-semibold">Uso</th>
                  <th className="pb-2 pr-4 font-semibold">Archivos</th>
                  <th className="pb-2 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {finalUsers.map((user) => (
                  <tr key={user.id} className="border-b border-lavender-50 last:border-0">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-lavender-900">{user.email}</p>
                      <p className="text-[11px] text-muted">Cuota: {user.quota_gb} GB</p>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="w-48">
                        <div className="mb-1 flex justify-between text-[11px] text-muted">
                          <span>{formatBytes(user.used_bytes)}</span>
                          <span>{formatPercent(user.percent)}</span>
                        </div>
                        <ProgressBar value={user.percent} tone={user.percent >= 90 ? 'danger' : 'lavender'} label={`Uso de ${user.email}`} />
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-muted">
                      {user.file_count}
                      {user.pending_count > 0 ? <span className="text-[11px]"> (+{user.pending_count} pend.)</span> : null}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => onQuota(user)} icon={<Pencil className="size-3.5" aria-hidden />}>
                          Cuota
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => onReset(user)} icon={<KeyRound className="size-3.5" aria-hidden />}>
                          Resetear
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid gap-3 md:hidden">
            {finalUsers.map((user) => (
              <div key={user.id} className="rounded-3xl border border-lavender-200 bg-lavender-50/40 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-lavender-900">{user.email}</p>
                    <p className="text-[11px] text-muted">Cuota: {user.quota_gb} GB · {user.file_count} archivos</p>
                  </div>
                  <span className="rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-lavender-700">{formatPercent(user.percent)}</span>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-[11px] text-muted">
                    <span>{formatBytes(user.used_bytes)} usados</span>
                    <span>{formatBytes(user.quota_bytes)}</span>
                  </div>
                  <ProgressBar value={user.percent} tone={user.percent >= 90 ? 'danger' : 'lavender'} label={`Uso de ${user.email}`} />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onQuota(user)} icon={<Pencil className="size-3.5" aria-hidden />}>
                    Cambiar cuota
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onReset(user)} icon={<KeyRound className="size-3.5" aria-hidden />}>
                    Resetear contraseña
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
