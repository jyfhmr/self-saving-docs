import type { ReactNode } from 'react';
import { Plane } from 'lucide-react';
import { BRAND } from '../../config/branding';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-lavender-50 px-4 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-lavender-200/60 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 -right-20 size-96 rounded-full bg-lavender-300/40 blur-3xl" aria-hidden />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br from-lavender-400 to-lavender-700 text-white shadow-[0_18px_35px_-16px_rgba(61,43,77,0.8)]">
            <Plane className="size-8" aria-hidden />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-lavender-600">{BRAND.name}</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-lavender-400">{BRAND.dedication}</p>
        </div>

        <div className="rounded-4xl border border-lavender-200 bg-white/90 p-6 shadow-soft backdrop-blur sm:p-8">
          <h1 className="text-balance text-2xl font-extrabold tracking-tight text-lavender-900">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        {footer ? <div className="mt-5 text-center text-sm text-muted">{footer}</div> : null}
      </div>
    </div>
  );
}
