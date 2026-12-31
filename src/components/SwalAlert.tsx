import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, XCircle } from 'lucide-react';

export type SwalVariant = 'success' | 'error' | 'warning' | 'info';

export interface SwalOptions {
  icon: SwalVariant;
  title?: string;
  message: string;
  highlightCode?: string;
  highlightAmount?: string;
  detail?: string;
  confirmText?: string;
  secondaryText?: string;
  onSecondary?: () => void;
  autoCloseMs?: number;
}

interface ParsedMessage {
  code?: string;
  amount?: string;
}

export function parseFeedbackMeta(text: string): ParsedMessage {
  const codeMatch = text.match(/\b((?:PED|COM|EST|PR|INT|LIQ|MOV|FAC|REC)-[A-Z0-9-]+)\b/i);
  const amountMatch = text.match(/Bs\s*[\d.,]+(?:\s*(?:\/|\(|USD|ARS).{0,0})?/i);
  return {
    code: codeMatch ? codeMatch[1] : undefined,
    amount: amountMatch ? amountMatch[0].replace(/[.,]+$/, '') : undefined,
  };
}

const DEFAULT_TITLES: Record<SwalVariant, string> = {
  success: '¡Operación registrada!',
  error: 'No se pudo completar',
  warning: 'Atención',
  info: 'Información',
};

const listeners = new Set<(opts: SwalOptions | null) => void>();

export function showSwal(opts: SwalOptions): void {
  listeners.forEach((fn) => fn(opts));
}

export function closeSwal(): void {
  listeners.forEach((fn) => fn(null));
}

export function SwalAlertHost() {
  const [current, setCurrent] = useState<SwalOptions | null>(null);

  useEffect(() => {
    const handler = (opts: SwalOptions | null) => setCurrent(opts);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  useEffect(() => {
    if (!current) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        setCurrent(null);
      }
    };
    window.addEventListener('keydown', onKey);

    let timer: number | undefined;
    if (current.autoCloseMs && current.autoCloseMs > 0) {
      timer = window.setTimeout(() => setCurrent(null), current.autoCloseMs);
    }

    return () => {
      window.removeEventListener('keydown', onKey);
      if (timer) window.clearTimeout(timer);
    };
  }, [current]);

  if (!current) return null;

  const parsed = parseFeedbackMeta(current.message);
  const code = current.highlightCode ?? parsed.code;
  const amount = current.highlightAmount ?? parsed.amount;
  const title = current.title || DEFAULT_TITLES[current.icon];

  const ringBg =
    current.icon === 'success'
      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70'
      : current.icon === 'error'
      ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70'
      : current.icon === 'warning'
      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70'
      : 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800/70';

  const pulseBg =
    current.icon === 'success'
      ? 'bg-emerald-400/30 dark:bg-emerald-500/25'
      : current.icon === 'error'
      ? 'bg-red-400/30 dark:bg-red-500/25'
      : current.icon === 'warning'
      ? 'bg-amber-400/30 dark:bg-amber-500/25'
      : 'bg-sky-400/30 dark:bg-sky-500/25';

  const confirmBtn =
    current.icon === 'error'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : current.icon === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white'
      : 'bg-[#15803D] hover:bg-[#0F532B] text-white';

  const progressColor =
    current.icon === 'error'
      ? 'bg-red-500'
      : current.icon === 'warning'
      ? 'bg-amber-500'
      : current.icon === 'info'
      ? 'bg-sky-500'
      : 'bg-[#15803D]';

  const hasHighlight = Boolean(code || amount);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[4px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swal-title"
      onClick={() => setCurrent(null)}
    >
      <div
        className="animate-swal-pop relative w-full max-w-[380px] overflow-hidden rounded-3xl bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] dark:shadow-[0_28px_70px_-15px_rgba(0,0,0,0.75)] p-6 sm:p-7 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Animated Icon Ring */}
        <div className="relative mx-auto mb-4 flex h-[76px] w-[76px] items-center justify-center">
          <span
            className={`animate-swal-ring absolute inset-0 rounded-full ${pulseBg}`}
            aria-hidden="true"
          />
          <div
            className={`relative flex h-[72px] w-[72px] items-center justify-center rounded-full border-2 ${ringBg}`}
          >
            {current.icon === 'success' && (
              <svg
                viewBox="0 0 36 36"
                className="h-9 w-9 text-[#15803D] dark:text-emerald-400"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8.5 18.8L14.8 25L27.5 11.5"
                  stroke="currentColor"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-swal-check"
                />
              </svg>
            )}
            {current.icon === 'error' && (
              <XCircle className="h-9 w-9 text-red-600 dark:text-red-400" />
            )}
            {current.icon === 'warning' && (
              <AlertTriangle className="h-9 w-9 text-amber-600 dark:text-amber-400" />
            )}
            {current.icon === 'info' && (
              <Info className="h-9 w-9 text-sky-600 dark:text-sky-400" />
            )}
          </div>
        </div>

        {/* Heading */}
        <h3
          id="swal-title"
          className="font-display font-bold text-xl tracking-tight text-slate-900 dark:text-slate-100"
        >
          {title}
        </h3>

        {/* Structured Highlight Card (auto-extracted document code + Bs amount) */}
        {hasHighlight && (
          <div className="mt-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/65 dark:bg-emerald-950/35 px-4 py-3 flex flex-col items-center gap-0.5">
            {code && (
              <span className="font-mono text-xs font-semibold tracking-wide text-[#146C38] dark:text-emerald-300">
                {code}
              </span>
            )}
            {amount && (
              <span className="font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-slate-100">
                {amount}
              </span>
            )}
          </div>
        )}

        {/* Supporting Message */}
        <p className="mt-3.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 break-words">
          {current.message}
        </p>

        {current.detail && (
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 break-words">
            {current.detail}
          </p>
        )}

        {/* Responsive Touch-Friendly Actions */}
        <div
          className={`mt-6 flex gap-2.5 ${
            current.secondaryText && current.onSecondary
              ? 'flex-col-reverse sm:flex-row'
              : 'flex-col'
          }`}
        >
          {current.secondaryText && current.onSecondary && (
            <button
              type="button"
              onClick={() => {
                const fn = current.onSecondary;
                setCurrent(null);
                fn?.();
              }}
              className="flex-1 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] hover:bg-slate-50 dark:hover:bg-emerald-950/40 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              {current.secondaryText}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => setCurrent(null)}
            className={`flex-1 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition-colors ${confirmBtn}`}
          >
            {current.confirmText || 'Aceptar'}
          </button>
        </div>

        {/* Optional Auto-Close Progress Bar */}
        {current.autoCloseMs && current.autoCloseMs > 0 && (
          <div
            className={`animate-toast-progress absolute bottom-0 left-0 right-0 h-1 ${progressColor} opacity-85`}
            style={{ animationDuration: `${current.autoCloseMs}ms` }}
          />
        )}
      </div>
    </div>
  );
}
