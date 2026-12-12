import { CheckCircle2, PlaneTakeoff, RefreshCw, X, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useUploadQueue } from '../../hooks/useUploadQueue';
import { formatBytes } from '../../lib/format';
import { ProgressBar } from '../ui/ProgressBar';

export function UploadQueue() {
  const { tasks, activeCount, cancel, retry, clearFinished } = useUploadQueue();

  const finished = tasks.filter((task) => ['done', 'cancelled', 'error'].includes(task.status)).length;

  return (
    <AnimatePresence>
      {tasks.length > 0 ? (
        <motion.aside
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed bottom-24 right-3 z-50 flex max-h-[55dvh] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-lavender-200 bg-white/95 shadow-soft backdrop-blur sm:bottom-6 sm:right-24"
          aria-label="Cola de subidas"
        >
          <div className="flex items-center gap-2 border-b border-lavender-100 px-4 py-3">
            <span className="flex size-8 items-center justify-center rounded-xl bg-lavender-100 text-lavender-700">
              <PlaneTakeoff className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-lavender-900">Subidas</p>
              <p className="text-[11px] text-muted">
                {activeCount > 0 ? `${activeCount} en curso` : 'Sin subidas activas'}
                {tasks.length > activeCount ? ` · ${tasks.length} en total` : ''}
              </p>
            </div>
            {finished > 0 ? (
              <button type="button" onClick={clearFinished} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-lavender-600 hover:bg-lavender-50">
                Limpiar
              </button>
            ) : null}
          </div>

          <div className="min-h-0 overflow-y-auto p-2 scrollbar-thin">
            <AnimatePresence initial={false}>
              {tasks.map((task) => {
                const isActive = ['presigning', 'uploading', 'confirming'].includes(task.status);
                const canCancel = isActive || task.status === 'queued';
                const canRetry = task.status === 'error' || task.status === 'cancelled';

                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-2xl px-2 py-2 transition hover:bg-lavender-50/70">
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 shrink-0 text-lavender-600">
                          {task.status === 'done' ? (
                            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                          ) : task.status === 'error' || task.status === 'cancelled' ? (
                            <XCircle className="size-4 text-danger" aria-hidden />
                          ) : (
                            <span className="block size-4 rounded-full border-2 border-lavender-300 border-t-lavender-600 motion-safe:animate-spin" aria-hidden />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-ink" title={task.file.name}>
                            {task.file.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {formatBytes(task.file.size)} ·{' '}
                            {task.status === 'queued'
                              ? 'En cola'
                              : task.status === 'presigning'
                                ? 'Preparando'
                                : task.status === 'uploading'
                                  ? `${task.progress}%`
                                  : task.status === 'confirming'
                                    ? 'Confirmando'
                                    : task.status === 'done'
                                      ? 'Listo'
                                      : task.status === 'cancelled'
                                        ? 'Cancelado'
                                        : task.error ?? 'Error'}
                          </p>
                          {isActive || task.status === 'queued' ? (
                            <ProgressBar value={task.status === 'queued' ? 0 : task.progress} className="mt-2 h-1.5" label={`Progreso de ${task.file.name}`} />
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {canCancel ? (
                            <button type="button" onClick={() => cancel(task.id)} className="rounded-lg p-1 text-muted hover:bg-white hover:text-danger" aria-label={`Cancelar subida de ${task.file.name}`}>
                              <X className="size-3.5" aria-hidden />
                            </button>
                          ) : null}
                          {canRetry ? (
                            <button type="button" onClick={() => retry(task.id)} className="rounded-lg p-1 text-lavender-600 hover:bg-white" aria-label={`Reintentar subida de ${task.file.name}`}>
                              <RefreshCw className="size-3.5" aria-hidden />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}