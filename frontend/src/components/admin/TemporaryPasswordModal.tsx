import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function TemporaryPasswordModal({
  open,
  email,
  password,
  onClose,
}: {
  open: boolean;
  email: string;
  password: string | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!password) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Contraseña temporal"
      description={`Guárdala y compártela con ${email} por un canal seguro.`}
      size="sm"
      footer={<Button fullWidth onClick={onClose}>Entendido</Button>}
    >
      <div className="flex items-center justify-center rounded-3xl bg-lavender-50 p-5">
        <div className="flex items-center gap-3">
          <KeyRound className="size-5 text-lavender-600" aria-hidden />
          <code className="select-all break-all text-lg font-bold tracking-wide text-lavender-900">{password}</code>
        </div>
      </div>
      <Button variant="secondary" fullWidth className="mt-3" onClick={copy} icon={copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}>
        {copied ? 'Copiada' : 'Copiar contraseña'}
      </Button>
      <p className="mt-3 text-center text-xs leading-5 text-muted">
        Esta contraseña no se volverá a mostrar. El usuario debería cambiarla al iniciar sesión.
      </p>
    </Modal>
  );
}
