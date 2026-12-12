import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { PlaneTakeoff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export function UploadDropzone({
  children,
  folderLabel,
  onFiles,
}: {
  children: ReactNode;
  folderLabel: string;
  onFiles: (files: File[]) => void;
}) {
  const [active, setActive] = useState(false);
  const dragDepth = useRef(0);

  return (
    <div
      className="relative"
      onDragEnter={(event) => {
        event.preventDefault();
        dragDepth.current += 1;
        setActive(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setActive(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setActive(false);
        const files = Array.from(event.dataTransfer.files ?? []);
        if (files.length > 0) onFiles(files);
      }}
    >
      {children}

      <AnimatePresence>
        {active ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center rounded-4xl border-2 border-dashed border-lavender-500 bg-lavender-50/95 p-8 text-center backdrop-blur-sm"
            aria-hidden
          >
            <div className="flex size-16 items-center justify-center rounded-3xl bg-white text-lavender-600 shadow-card">
              <PlaneTakeoff className="size-8" />
            </div>
            <p className="mt-4 text-lg font-bold text-lavender-900">Suelta los archivos aquí</p>
            <p className="mt-1 text-sm text-muted">Se subirán a {folderLabel}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
