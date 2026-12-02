'use client';

import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  PauseCircle,
  Search,
  X,
  XCircle,
} from 'lucide-react';

function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------- */
/*                                   Button                                   */
/* -------------------------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border border-transparent hover:bg-[var(--vz-accent-hover)] font-semibold',
  secondary:
    'bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] border border-[var(--vz-border)] hover:border-[var(--vz-border-strong)] hover:bg-[var(--vz-bg-elevated)] font-medium',
  ghost:
    'bg-transparent text-[var(--vz-text-secondary)] border border-transparent hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] font-medium',
  danger:
    'bg-[var(--vz-danger)]/10 text-[var(--vz-danger)] border border-[var(--vz-danger)]/30 hover:bg-[var(--vz-danger)]/15 font-medium',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5 rounded-[var(--vz-radius-sm)]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[var(--vz-radius-md)]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[var(--vz-radius-md)]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vz-accent)]',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Form Fields                                */
/* -------------------------------------------------------------------------- */

const FIELD_BASE =
  'w-full rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] border border-[var(--vz-border)] px-3.5 text-sm transition-colors focus:outline-none focus:border-[var(--vz-accent)] disabled:opacity-50';

export interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FieldWrapper({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: FieldWrapperProps) {
  return (
    <div className={cx('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-[var(--vz-text-secondary)]"
        >
          {label}
          {required && <span className="text-[var(--vz-danger)] ml-1">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-[var(--vz-danger)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--vz-text-tertiary)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, required, className, ...rest }: InputProps) {
  const input = (
    <input
      id={id}
      required={required}
      aria-invalid={Boolean(error)}
      className={cx(FIELD_BASE, 'h-10', error && 'border-[var(--vz-danger)]', className)}
      {...rest}
    />
  );
  if (!label && !hint && !error) return input;
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} required={required}>
      {input}
    </FieldWrapper>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Textarea({ label, hint, error, id, required, className, ...rest }: TextareaProps) {
  const textarea = (
    <textarea
      id={id}
      required={required}
      aria-invalid={Boolean(error)}
      className={cx(FIELD_BASE, 'py-2.5 min-h-[96px]', error && 'border-[var(--vz-danger)]', className)}
      {...rest}
    />
  );
  if (!label && !hint && !error) return textarea;
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} required={required}>
      {textarea}
    </FieldWrapper>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
}

export function Select({
  label,
  hint,
  error,
  id,
  required,
  options,
  className,
  ...rest
}: SelectProps) {
  const select = (
    <select
      id={id}
      required={required}
      aria-invalid={Boolean(error)}
      className={cx(FIELD_BASE, 'h-10 cursor-pointer', error && 'border-[var(--vz-danger)]', className)}
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
  if (!label && !hint && !error) return select;
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} required={required}>
      {select}
    </FieldWrapper>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Surface, Headers & StatusLabel                       */
/* -------------------------------------------------------------------------- */

export interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const SURFACE_PADDING = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Surface({
  elevated = false,
  padding = 'md',
  className,
  children,
  ...rest
}: SurfaceProps) {
  return (
    <div
      className={cx(
        'rounded-[var(--vz-radius-lg)] border border-[var(--vz-border)]',
        elevated ? 'bg-[var(--vz-bg-elevated)]' : 'bg-[var(--vz-bg-surface)]',
        SURFACE_PADDING[padding],
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cx(
        'flex flex-col gap-4 pb-6 border-b border-[var(--vz-border)] sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className="space-y-1.5 min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--vz-text-tertiary)]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--vz-text-primary)]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[var(--vz-text-secondary)] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
        {meta && (
          <div className="pt-1 text-xs font-mono text-[var(--vz-text-tertiary)]">{meta}</div>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface SectionHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function SectionHeader({ title, description, actions, className }: SectionHeaderProps) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="space-y-0.5 min-w-0">
        <h2 className="font-display text-base sm:text-lg font-semibold text-[var(--vz-text-primary)]">
          {title}
        </h2>
        {description && (
          <p className="text-xs sm:text-sm text-[var(--vz-text-secondary)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const STATUS_TONE_STYLES: Record<StatusTone, string> = {
  success: 'text-[var(--vz-success)]',
  warning: 'text-[var(--vz-warning)]',
  danger: 'text-[var(--vz-danger)]',
  info: 'text-[var(--vz-accent)]',
  neutral: 'text-[var(--vz-text-secondary)]',
};

const STATUS_TONE_ICON: Record<StatusTone, React.ElementType> = {
  success: CheckCircle2,
  warning: Clock,
  danger: XCircle,
  info: Clock,
  neutral: PauseCircle,
};

/**
 * Zero-pill semantic status indicator: crisp icon + label text, no candy pill wrapper.
 */
export function StatusLabel({
  tone = 'neutral',
  label,
  className,
}: {
  tone?: StatusTone;
  label: string;
  className?: string;
}) {
  const Icon = STATUS_TONE_ICON[tone];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 text-xs font-mono font-medium whitespace-nowrap',
        STATUS_TONE_STYLES[tone],
        className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Tabs & SegmentedControl                            */
/* -------------------------------------------------------------------------- */

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export function Tabs({
  items,
  activeId,
  onChange,
  className,
}: {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cx(
        'flex items-center gap-6 border-b border-[var(--vz-border)] overflow-x-auto',
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cx(
              'relative pb-3 text-sm whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vz-accent)] rounded-xs',
              active
                ? 'text-[var(--vz-text-primary)] font-semibold'
                : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] font-medium'
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="ml-1.5 font-mono text-xs tabular-nums text-[var(--vz-text-tertiary)]">
                {item.count}
              </span>
            )}
            {active && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--vz-accent)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      className={cx(
        'inline-flex items-center p-1 rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] gap-1 overflow-x-auto max-w-full',
        className
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={cx(
              'px-3 h-8 rounded-[var(--vz-radius-sm)] text-xs whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vz-accent)]',
              selected
                ? 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] font-semibold border border-[var(--vz-border)]'
                : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] border border-transparent'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               FilterBar                                    */
/* -------------------------------------------------------------------------- */

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  children,
  className,
}: {
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        className
      )}
    >
      <div className="relative flex-1 max-w-sm">
        <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full h-10 pl-9 pr-3 rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
        />
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              DataTable                                     */
/* -------------------------------------------------------------------------- */

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  mono?: boolean;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  emptyTitle = 'No records found',
  emptyDescription = 'Adjust filters or create a new item to get started.',
  loading = false,
}: {
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
}) {
  if (loading) {
    return <TableSkeleton rows={5} columns={columns.length} />;
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="rounded-[var(--vz-radius-lg)] border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cx(
                    'px-4 py-3 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--vz-text-tertiary)] font-medium whitespace-nowrap',
                    col.align === 'right' && 'text-right'
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--vz-border)]">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cx(
                  'transition-colors',
                  onRowClick
                    ? 'hover:bg-[var(--vz-bg-elevated)] cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--vz-accent)]'
                    : 'hover:bg-[var(--vz-bg-elevated)]/50'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cx(
                      'px-4 py-3.5 text-sm text-[var(--vz-text-primary)] align-middle',
                      col.align === 'right' && 'text-right',
                      col.mono && 'font-mono tabular-nums text-xs'
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Dialog & Drawer                               */
/* -------------------------------------------------------------------------- */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cx(
          'w-full rounded-[var(--vz-radius-lg)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-2xl overflow-hidden',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--vz-border)] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--vz-text-primary)]">
              {title}
            </h2>
            {description && (
              <p className="text-xs text-[var(--vz-text-secondary)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-[var(--vz-radius-sm)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  widthClass = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${widthClass} h-full bg-[var(--vz-bg-surface)] border-l border-[var(--vz-border)] flex flex-col shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--vz-border)] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--vz-text-primary)]">
              {title}
            </h2>
            {description && (
              <p className="text-xs text-[var(--vz-text-secondary)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-[var(--vz-radius-sm)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     Empty, Error & Loading Skeletons                       */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--vz-radius-lg)] border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-10 text-center space-y-3">
      <div className="w-10 h-10 mx-auto rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-elevated)] border border-[var(--vz-border)] flex items-center justify-center text-[var(--vz-text-tertiary)]">
        <Inbox className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="font-display text-sm font-semibold text-[var(--vz-text-primary)]">
          {title}
        </h3>
        <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load workspace data',
  description = 'A temporary frontend preview error was triggered. Retry to restore the view.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--vz-radius-lg)] border border-[var(--vz-danger)]/35 bg-[var(--vz-bg-surface)] p-8 text-center space-y-3"
    >
      <div className="w-10 h-10 mx-auto rounded-[var(--vz-radius-md)] bg-[var(--vz-danger)]/10 text-[var(--vz-danger)] flex items-center justify-center">
        <AlertCircle className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="font-display text-sm font-semibold text-[var(--vz-text-primary)]">
          {title}
        </h3>
        <p className="text-xs text-[var(--vz-text-secondary)]">{description}</p>
      </div>
      {onRetry && (
        <div className="pt-2 flex justify-center">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry view
          </Button>
        </div>
      )}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'animate-pulse rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-elevated)]',
        className
      )}
    />
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="rounded-[var(--vz-radius-lg)] border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
      <div className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] px-4 py-3 grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-3 w-20" />
        ))}
      </div>
      <div className="divide-y divide-[var(--vz-border)]">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="px-4 py-4 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <SkeletonBlock key={colIdx} className="h-4 w-full max-w-[160px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
