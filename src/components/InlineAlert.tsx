import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, X } from 'lucide-react';

export type InlineAlertVariant = 'error' | 'success' | 'warning' | 'info';

interface InlineAlertProps {
  variant: InlineAlertVariant;
  message: React.ReactNode;
  title?: string;
  onDismiss?: () => void;
  className?: string;
  action?: React.ReactNode;
}

const VARIANT_STYLES: Record<
  InlineAlertVariant,
  {
    wrapper: string;
    iconWrap: string;
    title: string;
    text: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  error: {
    wrapper:
      'border-red-200/90 dark:border-red-900/50 bg-red-50/90 dark:bg-red-950/35 text-red-800 dark:text-red-200',
    iconWrap: 'bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-300',
    title: 'text-red-900 dark:text-red-100',
    text: 'text-red-700 dark:text-red-200',
    Icon: AlertTriangle,
  },
  success: {
    wrapper:
      'border-emerald-200/90 dark:border-emerald-900/55 bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200',
    iconWrap: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300',
    title: 'text-emerald-900 dark:text-emerald-100',
    text: 'text-emerald-800 dark:text-emerald-200',
    Icon: CheckCircle2,
  },
  warning: {
    wrapper:
      'border-amber-200/90 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200',
    iconWrap: 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
    title: 'text-amber-950 dark:text-amber-100',
    text: 'text-amber-800 dark:text-amber-200',
    Icon: Clock,
  },
  info: {
    wrapper:
      'border-slate-200/90 dark:border-emerald-900/45 bg-slate-50/90 dark:bg-[#131D17] text-slate-800 dark:text-slate-200',
    iconWrap: 'bg-slate-200/80 dark:bg-emerald-950/80 text-slate-700 dark:text-emerald-300',
    title: 'text-slate-900 dark:text-slate-100',
    text: 'text-slate-700 dark:text-slate-300',
    Icon: Info,
  },
};

export function InlineAlert({
  variant,
  message,
  title,
  onDismiss,
  className = '',
  action,
}: InlineAlertProps) {
  const styles = VARIANT_STYLES[variant];
  const Icon = styles.Icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`animate-popover-in flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${styles.wrapper} ${className}`}
    >
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${styles.iconWrap}`}
        aria-hidden="true"
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className={`text-xs font-semibold mb-0.5 ${styles.title}`}>{title}</p>}
        <div className={`text-sm ${styles.text}`}>{message}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-0.5 shrink-0 rounded-lg p-1 text-current opacity-60 transition hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Cerrar aviso"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
