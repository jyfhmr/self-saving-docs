import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/format';

export function Spinner({ className, label = 'Cargando' }: { className?: string; label?: string }) {
  return (
    <span className={cn('inline-flex items-center justify-center', className)} role="status" aria-label={label}>
      <Loader2 className="size-5 animate-spin" aria-hidden />
    </span>
  );
}

export function FullPageSpinner({ label = 'Cargando' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-lavender-50">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-lavender-200 bg-white px-8 py-7 shadow-card">
        <Spinner className="text-lavender-600" label={label} />
        <p className="text-sm font-medium text-muted">{label}…</p>
      </div>
    </div>
  );
}
