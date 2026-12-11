import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, X } from 'lucide-react';
import { formatDate } from '../../lib/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export function DateRangeFilter({
  dateFrom,
  dateTo,
  onChange,
}: {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(dateFrom);
  const [to, setTo] = useState(dateTo);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFrom(dateFrom);
    setTo(dateTo);
  }, [dateFrom, dateTo]);

  useEffect(() => {
    if (!open) return;

    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const active = Boolean(dateFrom || dateTo);
  const label = active
    ? `${dateFrom ? formatDate(`${dateFrom}T00:00:00Z`) : '…'} – ${dateTo ? formatDate(`${dateTo}T00:00:00Z`) : '…'}`
    : 'Fechas';

  const apply = () => {
    if (from && to && from > to) {
      setError('La fecha inicial no puede ser posterior a la final.');
      return;
    }
    setError('');
    onChange(from, to);
    setOpen(false);
  };

  const clear = () => {
    setFrom('');
    setTo('');
    setError('');
    onChange('', '');
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex h-11 max-w-full items-center gap-2 rounded-2xl border px-3.5 text-sm font-medium shadow-sm transition ${
          active
            ? 'border-lavender-400 bg-lavender-50 text-lavender-800'
            : 'border-lavender-200 bg-white text-ink hover:border-lavender-300 hover:bg-lavender-50'
        }`}
      >
        <CalendarDays className="size-4 shrink-0 text-lavender-600" aria-hidden />
        <span className="max-w-[13rem] truncate">{label}</span>
        <ChevronDown className={`size-4 shrink-0 text-lavender-500 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Filtrar por fecha"
          className="absolute left-0 top-[calc(100%+8px)] z-40 w-[min(20rem,calc(100vw-2rem))] rounded-3xl border border-lavender-200 bg-white p-4 shadow-soft"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-lavender-900">Rango de fechas</p>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-lavender-600 hover:bg-lavender-100" aria-label="Cerrar filtro de fechas">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div className="space-y-3">
            <Input label="Desde" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            <Input label="Hasta" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            {error ? <p className="text-xs font-medium text-danger" role="alert">{error}</p> : null}
          </div>
          <div className="mt-4 flex justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={clear}>Limpiar</Button>
            <Button size="sm" onClick={apply}>Aplicar</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
