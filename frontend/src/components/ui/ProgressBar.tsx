import { cn } from '../../lib/format';

export function ProgressBar({
  value,
  className,
  label,
  tone = 'lavender',
}: {
  value: number;
  className?: string;
  label?: string;
  tone?: 'lavender' | 'danger';
}) {
  const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-lavender-100', className)}
      role="progressbar"
      aria-valuenow={Math.round(safe)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          tone === 'danger'
            ? 'bg-gradient-to-r from-rose-400 to-rose-600'
            : 'bg-gradient-to-r from-lavender-400 to-lavender-600',
        )}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}
