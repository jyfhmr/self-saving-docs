import { ArrowUpDown, CheckSquare, Search, X } from 'lucide-react';
import type { SortOrder } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { DateRangeFilter } from './DateRangeFilter';

export function FiltersBar({
  search,
  onSearchChange,
  dateFrom,
  dateTo,
  onDatesChange,
  sort,
  onSortChange,
  selectionMode,
  onToggleSelection,
  resultCount,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  dateFrom: string;
  dateTo: string;
  onDatesChange: (from: string, to: string) => void;
  sort: SortOrder;
  onSortChange: (sort: SortOrder) => void;
  selectionMode: boolean;
  onToggleSelection: () => void;
  resultCount?: number;
}) {
  const hasFilters = search.trim() !== '' || dateFrom !== '' || dateTo !== '' || sort !== 'recent';

  return (
    <div className="relative z-40 mb-4 rounded-3xl border border-lavender-200/80 bg-white/70 p-3 shadow-sm backdrop-blur sm:p-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <Input
          aria-label="Buscar archivos"
          placeholder="Buscar por título o nombre…"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          leftIcon={<Search className="size-4" aria-hidden />}
          rightSlot={
            search ? (
              <button type="button" onClick={() => onSearchChange('')} className="rounded-full p-1.5 text-lavender-500 hover:bg-lavender-100" aria-label="Limpiar búsqueda">
                <X className="size-4" aria-hidden />
              </button>
            ) : undefined
          }
          wrapperClassName="flex-1"
        />

        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter dateFrom={dateFrom} dateTo={dateTo} onChange={onDatesChange} />

          <label className="relative inline-flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 size-4 text-lavender-600" aria-hidden />
            <span className="sr-only">Ordenar archivos</span>
            <select
              value={sort}
              onChange={(event) => onSortChange(event.target.value as SortOrder)}
              className="h-11 appearance-none rounded-2xl border border-lavender-200 bg-white py-0 pl-9 pr-8 text-sm font-medium text-ink shadow-sm transition hover:border-lavender-300 focus:border-lavender-500 focus:ring-4 focus:ring-lavender-200/60 focus:outline-none"
            >
              <option value="recent">Más recientes</option>
              <option value="oldest">Más antiguos</option>
            </select>
          </label>

          <Button
            variant={selectionMode ? 'primary' : 'secondary'}
            onClick={onToggleSelection}
            icon={<CheckSquare className="size-4" aria-hidden />}
          >
            {selectionMode ? 'Salir de selección' : 'Seleccionar'}
          </Button>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onSearchChange('');
                onDatesChange('', '');
                onSortChange('recent');
              }}
            >
              Limpiar filtros
            </Button>
          ) : null}
        </div>
      </div>

      {typeof resultCount === 'number' ? (
        <p className="mt-2 text-xs font-medium text-muted" aria-live="polite">
          {resultCount} {resultCount === 1 ? 'archivo' : 'archivos'}
          {hasFilters ? ' con los filtros actuales' : ''}
        </p>
      ) : null}
    </div>
  );
}
