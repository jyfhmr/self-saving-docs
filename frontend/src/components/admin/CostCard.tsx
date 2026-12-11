import { ArrowDownToLine, Info, Server, ShieldCheck, Zap } from 'lucide-react';
import type { R2Estimate } from '../../types';
import { formatMonth, formatUsd } from '../../lib/format';
import { Tooltip } from '../ui/Tooltip';

export function CostCard({ estimate }: { estimate: R2Estimate }) {
  const rows = [
    {
      label: 'Almacenamiento',
      detail: `${estimate.storage_gb.toLocaleString('es-ES')} GB · ${estimate.billable.storage_gb.toLocaleString('es-ES')} GB facturables`,
      value: estimate.costs.storage_usd,
      icon: <Server className="size-4" aria-hidden />,
    },
    {
      label: 'Operaciones clase A',
      detail: `${estimate.class_a_ops.toLocaleString('es-ES')} operaciones`,
      value: estimate.costs.class_a_usd,
      icon: <Zap className="size-4" aria-hidden />,
    },
    {
      label: 'Operaciones clase B',
      detail: `${estimate.class_b_ops.toLocaleString('es-ES')} operaciones`,
      value: estimate.costs.class_b_usd,
      icon: <ShieldCheck className="size-4" aria-hidden />,
    },
    {
      label: 'Egress',
      detail: 'Transferencia de salida',
      value: estimate.costs.egress_usd,
      icon: <ArrowDownToLine className="size-4" aria-hidden />,
    },
  ];

  return (
    <section className="rounded-4xl border border-lavender-200/80 bg-white p-5 shadow-card sm:p-6" aria-labelledby="cost-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="cost-heading" className="text-lg font-bold text-lavender-900">Coste estimado de R2</h2>
            <Tooltip
              ariaLabel="Ver fórmulas del coste de R2"
              content={
                <div className="space-y-2">
                  <p className="font-bold text-lavender-900">Fórmulas</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {estimate.formulas.map((formula) => (
                      <li key={formula}>{formula}</li>
                    ))}
                  </ul>
                  <p className="font-bold text-lavender-900">Notas</p>
                  <ul className="list-disc space-y-1 pl-4">
                    {estimate.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              }
            >
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-lavender-100 text-lavender-600">
                <Info className="size-3.5" aria-hidden />
              </span>
            </Tooltip>
          </div>
          <p className="mt-1 text-sm text-muted">Estimación de {formatMonth(estimate.month)} · precios R2 Standard</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-extrabold tracking-tight text-lavender-900">{formatUsd(estimate.costs.total_usd)}</p>
          <p className="text-xs text-muted">estimado / mes</p>
        </div>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-3 rounded-2xl bg-lavender-50/70 px-3.5 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-lavender-600 shadow-sm">
              {row.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-lavender-900">{row.label}</p>
              <p className="truncate text-[11px] text-muted">{row.detail}</p>
            </div>
            <p className="shrink-0 text-sm font-bold text-lavender-900">{formatUsd(row.value)}</p>
          </div>
        ))}
      </div>

      {estimate.costs.free_tier_savings_usd > 0 ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          El free tier de Cloudflare cubre {formatUsd(estimate.costs.free_tier_savings_usd)} de esta estimación.
        </p>
      ) : null}
    </section>
  );
}
