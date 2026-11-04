import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import './button.css';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface CommonProps {
  variant?: Variant;
  size?: Size;
  children?: ReactNode;
}

type ButtonProps = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Shows a spinner, sets aria-busy and blocks clicks. */
    loading?: boolean;
    href?: undefined;
  };

type LinkProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function buttonClass(variant: Variant = 'secondary', size: Size = 'md', extra = ''): string {
  return ['btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, extra]
    .filter(Boolean)
    .join(' ');
}

/** A button, or a link styled as a button when `href` is given. */
export function Button(props: ButtonProps | LinkProps) {
  if (props.href !== undefined) {
    const { variant, size, className, children, ...rest } = props;
    return (
      <a {...rest} className={buttonClass(variant, size, className)}>
        {children}
      </a>
    );
  }
  const { variant, size, className, children, loading, disabled, type, ...rest } = props;
  return (
    <button
      {...rest}
      type={type ?? 'button'}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <span className="btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  variant?: Variant;
  size?: Exclude<Size, 'lg'>;
  children: ReactNode;
};

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className,
  children,
  type,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type ?? 'button'}
      aria-label={label}
      title={label}
      className={buttonClass(variant, size, `btn--icon ${className ?? ''}`.trim())}
    >
      {children}
    </button>
  );
}
