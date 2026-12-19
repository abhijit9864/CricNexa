import React from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'cream';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-crimson text-cream hover:bg-crimson-hover shadow-sm',
  secondary: 'bg-burgundy text-cream hover:bg-burgundy-light shadow-sm',
  outline: 'border border-cream-border bg-white text-burgundy hover:bg-cream-sand/60',
  ghost: 'text-charcoal hover:bg-cream-sand/60 hover:text-burgundy',
  danger: 'bg-burgundy-deep text-cream hover:bg-crimson',
  cream: 'bg-cream text-burgundy hover:bg-cream-sand shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs font-semibold rounded-xl',
  md: 'h-10 px-4.5 py-2 text-sm font-semibold rounded-xl',
  lg: 'h-12 px-6 text-sm font-semibold rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-crimson/40 disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98]',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading && (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'live' | 'burgundy' | 'rose' | 'outline' | 'muted';
  className?: string;
}) {
  const styles: Record<string, string> = {
    default: 'bg-cream-sand text-burgundy',
    live: 'bg-crimson text-cream',
    burgundy: 'bg-burgundy text-cream',
    rose: 'bg-rose-light text-burgundy',
    outline: 'border border-cream-border text-charcoal-muted bg-white',
    muted: 'bg-cream-card text-charcoal-light border border-cream-border',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        styles[variant],
        className,
      )}
    >
      {variant === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-cream animate-pulse-dot" />}
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('cn-card', className)}>{children}</div>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="cn-surface flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="h-12 w-12 rounded-2xl bg-burgundy-tint text-burgundy flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-bold text-burgundy">{title}</h3>
      <p className="text-sm text-charcoal-muted mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  if (!open) return null;
  const maxW = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/60 backdrop-blur-sm">
      <div className={cn('w-full bg-cream-card border border-cream-border rounded-2xl shadow-elevated overflow-hidden', maxW)}>
        <div className="flex items-start justify-between px-6 py-4 border-b border-cream-border bg-white">
          <div>
            <h3 className="text-lg font-bold text-burgundy">{title}</h3>
            {description && <p className="text-xs text-charcoal-muted mt-0.5">{description}</p>}
          </div>
          <button
            onClick={onClose}
            className="text-charcoal-light hover:text-burgundy rounded-lg p-1 text-lg leading-none"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent = false,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 border transition-shadow hover:shadow-elevated',
        accent
          ? 'bg-burgundy text-cream border-burgundy'
          : 'bg-white text-charcoal border-cream-border shadow-card',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={cn('text-xs font-semibold uppercase tracking-wider', accent ? 'text-rose' : 'text-charcoal-light')}>
            {label}
          </p>
          <p className={cn('text-3xl font-display font-bold mt-2', accent ? 'text-cream' : 'text-burgundy')}>
            {value}
          </p>
          {sublabel && (
            <p className={cn('text-xs mt-1', accent ? 'text-cream/75' : 'text-charcoal-muted')}>{sublabel}</p>
          )}
        </div>
        <div
          className={cn(
            'h-10 w-10 rounded-xl flex items-center justify-center shrink-0',
            accent ? 'bg-cream/15 text-cream' : 'bg-burgundy-tint text-crimson',
          )}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

export function AlertBanner({
  title,
  message,
  tone = 'info',
}: {
  title?: string;
  message: string;
  tone?: 'info' | 'error' | 'highlight';
}) {
  const styles =
    tone === 'error'
      ? 'bg-crimson-soft border-crimson/35 text-burgundy'
      : tone === 'highlight'
        ? 'bg-burgundy text-cream border-burgundy'
        : 'bg-cream-sand/70 border-rose/60 text-burgundy';
  return (
    <div className={cn('rounded-xl border px-4 py-3 text-sm', styles)}>
      {title && <p className="font-bold mb-0.5">{title}</p>}
      <p className={tone === 'highlight' ? 'text-cream/90' : 'text-charcoal-muted'}>{message}</p>
    </div>
  );
}
