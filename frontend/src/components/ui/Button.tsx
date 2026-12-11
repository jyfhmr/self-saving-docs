import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/format';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-lavender-600 text-white shadow-[0_12px_24px_-12px_rgba(126,90,155,0.65)] hover:bg-lavender-700 active:bg-lavender-800',
  secondary:
    'border border-lavender-200 bg-white text-lavender-800 shadow-sm hover:border-lavender-300 hover:bg-lavender-50',
  ghost: 'text-lavender-700 hover:bg-lavender-100/80',
  danger: 'bg-danger text-white shadow-[0_12px_24px_-14px_rgba(180,35,60,0.6)] hover:bg-[#9d1e34]',
  soft: 'bg-lavender-100 text-lavender-800 hover:bg-lavender-200',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 rounded-xl px-3 text-xs',
  md: 'h-11 gap-2 rounded-2xl px-4 text-sm',
  lg: 'h-13 gap-2.5 rounded-2xl px-5 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition duration-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="size-4" label="Procesando" /> : icon}
      {children}
    </button>
  );
}
