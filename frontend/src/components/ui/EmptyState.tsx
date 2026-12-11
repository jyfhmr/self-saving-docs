import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-4xl border border-dashed border-lavender-300 bg-white/70 px-6 py-14 text-center">
      {icon ? <div className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-lavender-100 text-lavender-600">{icon}</div> : null}
      <h3 className="text-lg font-semibold text-lavender-900">{title}</h3>
      {description ? <p className="mt-2 max-w-md text-sm leading-6 text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
