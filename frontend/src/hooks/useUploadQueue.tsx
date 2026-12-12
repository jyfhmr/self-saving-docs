import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';
import { isAllowedFile } from '../lib/files';
import { uploadFile } from '../lib/upload';
import type { UploadStatus } from '../types';

export interface UploadTask {
  id: string;
  file: File;
  folderId: number | null;
  status: UploadStatus;
  progress: number;
  error?: string;
  finishedAt?: number;
}

interface UploadQueueValue {
  tasks: UploadTask[];
  activeCount: number;
  enqueue: (files: File[], folderId: number | null) => void;
  cancel: (id: string) => void;
  retry: (id: string) => void;
  clearFinished: () => void;
}

const UploadQueueContext = createContext<UploadQueueValue | null>(null);

export function UploadProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const tasksRef = useRef<UploadTask[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const activeRef = useRef(0);
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const commit = (next: UploadTask[]) => {
    tasksRef.current = next;
    setTasks(next);
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      const next = tasksRef.current.filter((task) => {
        if (task.finishedAt === undefined) return true;
        const ttl = task.status === 'error' ? 8000 : 4000;
        return now - task.finishedAt < ttl;
      });

      if (next.length !== tasksRef.current.length) {
        commit(next);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);


  const patchTask = (id: string, patch: Partial<UploadTask>) => {
    commit(tasksRef.current.map((task) => (task.id === id ? { ...task, ...patch } : task)));
  };

  const startQueued = () => {
    const slots = Math.max(0, 2 - activeRef.current);
    if (slots === 0) return;

    const queued = tasksRef.current.filter((task) => task.status === 'queued').slice(0, slots);
    queued.forEach((task) => {
      void runTask(task);
    });
  };

  const runTask = async (task: UploadTask) => {
    if (task.status !== 'queued') return;

    activeRef.current += 1;
    const controller = new AbortController();
    controllers.current.set(task.id, controller);
    patchTask(task.id, { status: 'presigning', progress: 0, error: undefined, finishedAt: undefined });

    try {
      await uploadFile(task.file, task.folderId, {
        signal: controller.signal,
        onProgress: (percent) => patchTask(task.id, { progress: percent }),
        onStage: (stage) =>
          patchTask(task.id, {
            status: stage === 'presigning' ? 'presigning' : stage === 'uploading' ? 'uploading' : 'confirming',
          }),
      });

      patchTask(task.id, { status: 'done', progress: 100, finishedAt: Date.now() });
      await queryClient.invalidateQueries({ queryKey: ['files'] });
      await queryClient.invalidateQueries({ queryKey: ['folders'] });

      try {
        await refreshUser();
      } catch {
        // La sesión puede haber caducado; el interceptor global se encarga.
      }

      toast.success(`"${task.file.name}" se ha subido.`);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        patchTask(task.id, { status: 'cancelled', error: undefined, finishedAt: Date.now() });
      } else {
        const message =
          error instanceof ApiError || error instanceof Error
            ? error.message
            : 'No se pudo subir el archivo.';
        patchTask(task.id, { status: 'error', error: message, finishedAt: Date.now() });
        toast.error(message);
      }
    } finally {
      controllers.current.delete(task.id);
      activeRef.current = Math.max(0, activeRef.current - 1);
      window.setTimeout(() => startQueued(), 0);
    }
  };

  const enqueue = (files: File[], folderId: number | null) => {
    const valid = files.filter(isAllowedFile);
    const rejected = files.length - valid.length;

    if (rejected > 0) {
      toast.error(`${rejected} archivo(s) no se añadieron: tipo no permitido, vacío o mayor de 2 GiB.`);
    }

    if (valid.length === 0) return;

    const newTasks: UploadTask[] = valid.map((file, index) => ({
      id: `${Date.now()}-${index}-${Math.random().toString(16).slice(2)}`,
      file,
      folderId,
      status: 'queued',
      progress: 0,
    }));

    commit([...tasksRef.current, ...newTasks]);
    toast.info(`${newTasks.length} archivo(s) en cola.`);
    window.setTimeout(() => startQueued(), 0);
  };

  const cancel = (id: string) => {
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);
    const task = tasksRef.current.find((item) => item.id === id);

    if (task && !['done', 'error', 'cancelled'].includes(task.status)) {
      patchTask(id, { status: 'cancelled', error: undefined, finishedAt: Date.now() });
    }

    window.setTimeout(() => startQueued(), 0);
  };

  const retry = (id: string) => {
    const task = tasksRef.current.find((item) => item.id === id);
    if (!task) return;

    patchTask(id, { status: 'queued', progress: 0, error: undefined, finishedAt: undefined });
    window.setTimeout(() => startQueued(), 0);
  };

  const clearFinished = () => {
    commit(tasksRef.current.filter((task) => !['done', 'cancelled', 'error'].includes(task.status)));
  };

  const activeCount = tasks.filter((task) => ['presigning', 'uploading', 'confirming'].includes(task.status)).length;

  return (
    <UploadQueueContext.Provider value={{ tasks, activeCount, enqueue, cancel, retry, clearFinished }}>
      {children}
    </UploadQueueContext.Provider>
  );
}

export function useUploadQueue(): UploadQueueValue {
  const context = useContext(UploadQueueContext);
  if (!context) throw new Error('useUploadQueue debe usarse dentro de UploadProvider');

  return context;
}
