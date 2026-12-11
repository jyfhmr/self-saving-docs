import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/format';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  wrapperClassName?: string;
  inputClassName?: string;
}

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightSlot,
  wrapperClassName,
  inputClassName,
  id,
  className,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn('w-full', wrapperClassName)}>
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-lavender-900">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lavender-500">
            {leftIcon}
          </span>
        ) : null}
        <input
          id={inputId}
          className={cn(
            'h-11 w-full rounded-2xl border border-lavender-200 bg-white px-3.5 text-sm text-ink placeholder:text-lavender-400 shadow-sm transition placeholder:font-normal focus:border-lavender-500 focus:ring-4 focus:ring-lavender-200/60 focus:outline-none disabled:cursor-not-allowed disabled:bg-lavender-50',
            Boolean(leftIcon) && 'pl-10',
            Boolean(rightSlot) && 'pr-12',
            error && 'border-rose-300 focus:border-rose-400 focus:ring-rose-100',
            inputClassName,
            className,
          )}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          {...rest}
        />
        {rightSlot ? <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</div> : null}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

