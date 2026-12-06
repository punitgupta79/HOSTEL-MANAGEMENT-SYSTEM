import React, { useState } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    loadingText,
    leftIcon,
    children,
    className = '',
    disabled,
    onClick,
    type = 'button',
    ...rest
  },
  ref
) {
  const [internalBusy, setInternalBusy] = useState(false);
  const isBusy = loading || internalBusy;

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isBusy || disabled) {
      event.preventDefault();
      return;
    }
    if (!onClick) return;
    const maybePromise = onClick(event) as unknown;
    if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
      setInternalBusy(true);
      try {
        await (maybePromise as Promise<unknown>);
      } finally {
        setInternalBusy(false);
      }
    }
  };

  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';

  return (
    <button
      ref={ref}
      type={type}
      className={`btn btn-${variant} ${sizeClass} ${className}`.trim()}
      disabled={disabled || isBusy}
      aria-busy={isBusy ? 'true' : undefined}
      onClick={handleClick}
      {...rest}
    >
      {isBusy ? (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          <span>{loadingText || children}</span>
        </>
      ) : (
        <>
          {leftIcon ? <span aria-hidden="true">{leftIcon}</span> : null}
          <span>{children}</span>
        </>
      )}
    </button>
  );
});
