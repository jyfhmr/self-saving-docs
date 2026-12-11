import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = 'lavender',
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
  tone?: 'lavender' | 'emerald' | 'amber';
}) {
  const tones = {
    lavender: 'bg-lavender-100 text-lavender-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  } as const;

  return (
    <div className="rounded-3xl border border-lavender-200/80 bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <span className={cn('flex size-9 items-center justify-center rounded-xl', tones[tone])}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-extrabold tracking-tight text-lavender-900">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}
