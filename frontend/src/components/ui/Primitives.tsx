import React from 'react';
import { ChevronLeft, ChevronRight, Loader2, AlertCircle } from 'lucide-react';
import type { PaginationMeta } from '../../types/catalog';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'filled' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}) => {
  const sizeClass =
    size === 'sm'
      ? 'px-3 py-2 text-xs min-h-[38px]'
      : size === 'lg'
        ? 'px-6 py-3.5 text-sm min-h-[48px]'
        : 'px-4 py-2.5 text-xs min-h-[44px]';

  const variantClass =
    variant === 'primary'
      ? 'text-accent uppercase tracking-[0.1em] font-semibold border-b-2 border-accent bg-transparent hover:bg-accent hover:text-accent-foreground px-1'
      : variant === 'filled'
        ? 'bg-accent text-accent-foreground uppercase tracking-[0.08em] font-semibold border border-accent hover:bg-foreground hover:text-background hover:border-foreground'
        : variant === 'danger'
          ? 'bg-danger text-white uppercase tracking-[0.08em] font-semibold border border-danger hover:opacity-90'
          : variant === 'ghost'
            ? 'text-muted-foreground hover:text-foreground hover:underline underline-offset-4 bg-transparent border border-transparent'
            : 'border border-foreground text-foreground bg-transparent uppercase tracking-[0.08em] font-semibold hover:bg-foreground hover:text-background';

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-150 ease-editorial disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

interface FieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FormField: React.FC<FieldProps> = ({
  label,
  htmlFor,
  error,
  helperText,
  required,
  children,
}) => (
  <div className="flex flex-col gap-1.5">
    <label
      htmlFor={htmlFor}
      className="text-xs uppercase tracking-[0.08em] text-muted-foreground font-medium"
    >
      {label}
      {required && <span className="text-accent ml-1">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-xs text-danger flex items-center gap-1.5">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
        {error}
      </p>
    ) : helperText ? (
      <p className="text-xs text-muted-foreground">{helperText}</p>
    ) : null}
  </div>
);

export const inputBaseClass =
  'w-full min-h-[48px] bg-input border border-border px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-accent focus:outline-none disabled:opacity-50';

export const StatusBadge: React.FC<{
  label: string;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
}> = ({ label, tone = 'default' }) => {
  const toneClass =
    tone === 'accent'
      ? 'border-accent text-accent'
      : tone === 'success'
        ? 'border-success/60 text-success'
        : tone === 'warning'
          ? 'border-warning/60 text-warning'
          : tone === 'danger'
            ? 'border-danger/60 text-danger'
            : 'border-border text-muted-foreground';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono uppercase tracking-[0.08em] border ${toneClass}`}
    >
      {label}
    </span>
  );
};

export const PaginationControls: React.FC<{
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
}> = ({ pagination, onPageChange }) => {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, hasPrevPage, hasNextPage, total } = pagination;
  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p += 1) pages.push(p);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-border"
    >
      <p className="text-xs font-mono text-muted-foreground">
        Page {page} of {totalPages} · {total} item(s)
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrevPage}
          aria-label="Previous page"
          className="min-w-[44px] min-h-[44px] px-3 border border-border text-foreground hover:border-foreground disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 text-xs uppercase tracking-wider"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {start > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="min-w-[44px] min-h-[44px] border border-border text-xs font-mono hover:border-foreground"
            >
              1
            </button>
            {start > 2 && <span className="px-1 text-muted-foreground">…</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`min-w-[44px] min-h-[44px] border text-xs font-mono transition-colors ${
              p === page
                ? 'border-accent bg-accent text-accent-foreground font-semibold'
                : 'border-border text-foreground hover:border-foreground'
            }`}
          >
            {p}
          </button>
        ))}

        {end < totalPages && (
          <>
            {end < totalPages - 1 && <span className="px-1 text-muted-foreground">…</span>}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              className="min-w-[44px] min-h-[44px] border border-border text-xs font-mono hover:border-foreground"
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNextPage}
          aria-label="Next page"
          className="min-w-[44px] min-h-[44px] px-3 border border-border text-foreground hover:border-foreground disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 text-xs uppercase tracking-wider"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>
    </nav>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="bg-card border border-border max-w-md w-full p-6 space-y-4">
        <h3 id="confirm-dialog-title" className="font-display text-xl font-semibold text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'filled'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="border border-border bg-card p-10 text-center space-y-3">
    <p className="font-display text-xl font-semibold text-foreground">{title}</p>
    <p className="text-sm text-muted-foreground max-w-md mx-auto">{description}</p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ProductCardSkeleton: React.FC = () => (
  <div className="border border-border bg-card animate-pulse">
    <div className="aspect-[4/5] bg-muted" />
    <div className="p-4 space-y-2">
      <div className="h-3 w-20 bg-muted" />
      <div className="h-5 w-3/4 bg-muted" />
      <div className="h-4 w-1/3 bg-muted" />
    </div>
  </div>
);
