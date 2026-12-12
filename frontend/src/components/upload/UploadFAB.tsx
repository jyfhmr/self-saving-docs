import { useRef } from 'react';
import { useMatch } from 'react-router-dom';
import { motion } from 'motion/react';
import { PlaneTakeoff } from 'lucide-react';
import { useUploadQueue } from '../../hooks/useUploadQueue';
import { ACCEPT_ATTRIBUTE } from '../../lib/files';

export function UploadFAB() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { enqueue } = useUploadQueue();
  const match = useMatch('/home/carpeta/:folderId');
  const folderId = match?.params.folderId ? Number(match.params.folderId) : null;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) enqueue(files, folderId);
    event.target.value = '';
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        onChange={handleChange}
        aria-hidden
        tabIndex={-1}
      />
      <motion.button
        type="button"
        onClick={() => inputRef.current?.click()}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        className="fixed bottom-5 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-gradient-to-br from-lavender-600 to-lavender-800 px-5 text-sm font-bold text-white shadow-[0_18px_35px_-14px_rgba(61,43,77,0.8)] transition hover:from-lavender-700 hover:to-lavender-900 focus-visible:outline-none sm:bottom-6 sm:right-6"
        aria-label="Subir archivos"
      >
        <PlaneTakeoff className="size-5" aria-hidden />
        <span className="hidden sm:inline">Subir archivos</span>
      </motion.button>
    </>
  );
}
