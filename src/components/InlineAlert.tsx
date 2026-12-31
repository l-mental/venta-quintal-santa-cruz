import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, X } from 'lucide-react';
import { parseFeedbackMeta, showSwal } from './SwalAlert.tsx';

export type InlineAlertVariant = 'error' | 'success' | 'warning' | 'info';

interface InlineAlertProps {
  variant: InlineAlertVariant;
  message: React.ReactNode;
  title?: string;
  onDismiss?: () => void;
  className?: string;
  action?: React.ReactNode;
  disablePopup?: boolean;
}

const VARIANT_STYLES: Record<
  InlineAlertVariant,
  {
    wrapper: string;
    iconWrap: string;
    title: string;
    text: string;
    chip: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  error: {
    wrapper:
      'border-red-200/90 dark:border-red-900/50 bg-red-50/90 dark:bg-red-950/35 text-red-800 dark:text-red-200',
    iconWrap: 'bg-red-100 dark:bg-red-900/55 text-red-600 dark:text-red-300',
    title: 'text-red-900 dark:text-red-100',
    text: 'text-red-700 dark:text-red-200',
    chip: 'bg-red-100/90 dark:bg-red-900/50 text-red-800 dark:text-red-200',
    Icon: AlertTriangle,
  },
  success: {
    wrapper:
      'border-emerald-200/90 dark:border-emerald-900/55 bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200',
    iconWrap: 'bg-emerald-100 dark:bg-emerald-900/60 text-[#15803D] dark:text-emerald-300',
    title: 'text-emerald-950 dark:text-emerald-100',
    text: 'text-emerald-800 dark:text-emerald-200',
    chip: 'bg-white/85 dark:bg-emerald-900/55 text-[#146C38] dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60',
    Icon: CheckCircle2,
  },
  warning: {
    wrapper:
      'border-amber-200/90 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200',
    iconWrap: 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
    title: 'text-amber-950 dark:text-amber-100',
    text: 'text-amber-800 dark:text-amber-200',
    chip: 'bg-amber-100/90 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200',
    Icon: Clock,
  },
  info: {
    wrapper:
      'border-slate-200/90 dark:border-emerald-900/45 bg-slate-50/90 dark:bg-[#131D17] text-slate-800 dark:text-slate-200',
    iconWrap: 'bg-slate-200/80 dark:bg-emerald-950/80 text-slate-700 dark:text-emerald-300',
    title: 'text-slate-900 dark:text-slate-100',
    text: 'text-slate-700 dark:text-slate-300',
    chip: 'bg-white dark:bg-emerald-950/70 text-slate-800 dark:text-emerald-200 border border-slate-200 dark:border-emerald-900/60',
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
  disablePopup = false,
}: InlineAlertProps) {
  const styles = VARIANT_STYLES[variant];
  const Icon = styles.Icon;
  const lastPoppedRef = useRef<string>('');
  const textValue = typeof message === 'string' ? message : '';
  const meta = textValue ? parseFeedbackMeta(textValue) : {};

  // Automatically display a SweetAlert-style modal for transient action feedback
  useEffect(() => {
    if (disablePopup || !onDismiss || !textValue) return;
    if (variant !== 'success' && variant !== 'error') return;
    const key = `${variant}:${textValue}`;
    if (lastPoppedRef.current === key) return;
    lastPoppedRef.current = key;

    showSwal({
      icon: variant,
      title:
        title ||
        (variant === 'success' ? '¡Operación registrada!' : 'No se pudo completar'),
      message: textValue,
      highlightCode: meta.code,
      highlightAmount: meta.amount,
      confirmText: 'Aceptar',
      autoCloseMs: variant === 'success' ? 4200 : undefined,
    });
  }, [variant, textValue, title, onDismiss, disablePopup, meta.code, meta.amount]);

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`animate-popover-in flex flex-wrap sm:flex-nowrap items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${styles.wrapper} ${className}`}
    >
      <span
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className={`text-xs font-semibold mb-0.5 ${styles.title}`}>{title}</p>}
        <div className={`text-sm break-words ${styles.text}`}>{message}</div>
        {(meta.code || meta.amount) && (variant === 'success' || variant === 'error') && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {meta.code && (
              <span className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-lg ${styles.chip}`}>
                {meta.code}
              </span>
            )}
            {meta.amount && (
              <span className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-lg ${styles.chip}`}>
                {meta.amount}
              </span>
            )}
          </div>
        )}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-0.5 shrink-0 rounded-lg p-1.5 text-current opacity-60 transition hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Cerrar aviso"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
