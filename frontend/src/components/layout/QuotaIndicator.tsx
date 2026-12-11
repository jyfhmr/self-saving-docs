import { useAuth } from '../../context/AuthContext';
import { formatBytes, formatPercent } from '../../lib/format';
import { ProgressBar } from '../ui/ProgressBar';

export function QuotaIndicator({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  if (!user) return null;

  const { used_bytes: used, quota_bytes: quota, percent } = user.usage;
  const danger = percent >= 90;

  return (
    <div className={compact ? 'w-full' : 'w-full max-w-sm'} aria-label={`Cuota usada: ${formatPercent(percent)}`}>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-lavender-800">Cuota</span>
        <span className="tabular-nums text-muted">
          {formatBytes(used)} <span className="text-lavender-400">/</span> {formatBytes(quota)}
        </span>
      </div>
      <ProgressBar value={percent} tone={danger ? 'danger' : 'lavender'} label={`Cuota usada: ${formatPercent(percent)}`} />
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{formatPercent(percent)} usado</span>
        {user.usage.pending_bytes > 0 ? <span>{formatBytes(user.usage.pending_bytes)} reservados</span> : null}
      </div>
    </div>
  );
}
