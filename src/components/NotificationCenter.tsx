import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  ArrowRight,
  CheckCheck,
  Search,
  RotateCcw,
  Info,
  Package,
  Users,
  Truck,
  ArrowLeftRight,
  ShieldCheck,
} from 'lucide-react';
import type { AlertCategory, AppNotification, ToastMessage } from '../lib/notifications.ts';
import type { NavSection } from './Sidebar.tsx';

interface NotificationBellProps {
  notifications: AppNotification[];
  dismissedIds: string[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onRestoreAll?: () => void;
  onNavigate: (section: NavSection) => void;
}

const CATEGORY_META: Record<
  'TODAS' | AlertCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  TODAS: { label: 'Todas', icon: Bell },
  STOCK: { label: 'Stock', icon: Package },
  COBRANZA: { label: 'Cobranzas', icon: Users },
  PAGOS: { label: 'Proveedores', icon: Truck },
  INTERNEGOCIOS: { label: 'Entre Negocios', icon: ArrowLeftRight },
  SISTEMA: { label: 'Respaldos', icon: ShieldCheck },
};

export function NotificationBell({
  notifications,
  dismissedIds,
  onDismiss,
  onDismissAll,
  onRestoreAll,
  onNavigate,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'TODAS' | AlertCategory>('TODAS');
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const activeAlerts = useMemo(
    () => notifications.filter((n) => !dismissedIds.includes(n.id)),
    [notifications, dismissedIds]
  );

  const highCount = activeAlerts.filter((n) => n.severity === 'ALTA').length;
  const mediumCount = activeAlerts.filter((n) => n.severity === 'MEDIA').length;
  const infoCount = activeAlerts.filter((n) => n.severity === 'INFO').length;
  const actionableCount = highCount + mediumCount;
  const hiddenCount = notifications.length - activeAlerts.length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeAlerts.filter((n) => {
      if (filter !== 'TODAS' && n.category !== filter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        (n.metricLabel || '').toLowerCase().includes(q)
      );
    });
  }, [activeAlerts, filter, search]);

  const categoryCounts = useMemo(() => {
    const map: Record<'TODAS' | AlertCategory, number> = {
      TODAS: activeAlerts.length,
      STOCK: 0,
      COBRANZA: 0,
      PAGOS: 0,
      INTERNEGOCIOS: 0,
      SISTEMA: 0,
    };
    for (const a of activeAlerts) {
      map[a.category] += 1;
    }
    return map;
  }, [activeAlerts]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`relative inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
          open
            ? 'border-[#15803D] bg-emerald-50 text-[#15803D] dark:border-emerald-500/60 dark:bg-emerald-950/50 dark:text-emerald-300'
            : highCount > 0
            ? 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100/70 dark:hover:bg-red-950/50'
            : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131d17] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80'
        }`}
        aria-label={`Notificaciones (${actionableCount} pendientes)`}
      >
        <Bell className="w-4 h-4 shrink-0" />
        <span className="hidden md:inline">Alertas</span>
        {actionableCount > 0 && (
          <span
            className={`font-mono tabular-nums font-bold text-[11px] px-1.5 py-0.5 rounded-md leading-none ${
              highCount > 0
                ? 'bg-red-600 text-white'
                : 'bg-[#15803D] text-white'
            }`}
          >
            {actionableCount}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-popover-in fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-[72px] sm:top-full sm:mt-2 sm:w-[440px] bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[82vh]">
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-emerald-950/70 flex items-start justify-between gap-3 bg-gradient-to-b from-slate-50/80 to-white dark:from-[#152019] dark:to-[#111a15]">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                Centro de Alertas
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {highCount > 0
                  ? `${highCount} crítica${highCount > 1 ? 's' : ''} · ${mediumCount} importante${mediumCount === 1 ? '' : 's'} · ${infoCount} info`
                  : actionableCount > 0
                  ? `${mediumCount} importante${mediumCount === 1 ? '' : 's'} · ${infoCount} info`
                  : 'Sin alertas urgentes pendientes'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hiddenCount > 0 && onRestoreAll && (
                <button
                  type="button"
                  onClick={onRestoreAll}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restaurar ({hiddenCount})</span>
                </button>
              )}
              {activeAlerts.length > 0 && (
                <button
                  type="button"
                  onClick={onDismissAll}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>
          </div>

          {/* Priority Summary Strip */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-emerald-950/70 border-b border-slate-100 dark:border-emerald-950/70 text-center bg-white dark:bg-[#111a15]">
            <div className="py-2 px-2">
              <div className="font-mono tabular-nums font-bold text-sm text-red-600 dark:text-red-400">
                {highCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Críticas</div>
            </div>
            <div className="py-2 px-2">
              <div className="font-mono tabular-nums font-bold text-sm text-amber-600 dark:text-amber-400">
                {mediumCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Importantes</div>
            </div>
            <div className="py-2 px-2">
              <div className="font-mono tabular-nums font-bold text-sm text-[#15803D] dark:text-emerald-400">
                {infoCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Informativas</div>
            </div>
          </div>

          {/* Search input */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-emerald-950/70 bg-slate-50/50 dark:bg-[#0d1511]/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar por producto, cliente o pedido..."
                className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131d17] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-emerald-950/70 flex items-center gap-1 overflow-x-auto bg-slate-50/60 dark:bg-[#0d1511]/40">
            {(['TODAS', 'STOCK', 'COBRANZA', 'PAGOS', 'INTERNEGOCIOS', 'SISTEMA'] as const).map(
              (cat) => {
                const count = categoryCounts[cat];
                const isSelected = filter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-[#15803D] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{CATEGORY_META[cat].label}</span>
                    {count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[10px] ${
                          isSelected ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              }
            )}
          </div>

          {/* Alerts Feed */}
          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60">
            {visible.length === 0 ? (
              <div className="p-9 text-center space-y-2">
                <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Todo en orden
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[240px] mx-auto">
                  No hay alertas pendientes que coincidan con este filtro.
                </p>
              </div>
            ) : (
              visible.map((alert) => {
                const isHigh = alert.severity === 'ALTA';
                const isMed = alert.severity === 'MEDIA';
                return (
                  <div
                    key={alert.id}
                    className={`p-3.5 transition-colors space-y-2 ${
                      isHigh
                        ? 'bg-red-50/40 hover:bg-red-50/75 dark:bg-red-950/15 dark:hover:bg-red-950/25'
                        : 'hover:bg-slate-50/90 dark:hover:bg-emerald-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isHigh
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                              : isMed
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-emerald-100 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-400'
                          }`}
                        >
                          {isHigh ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : isMed ? (
                            <Clock className="w-3.5 h-3.5" />
                          ) : (
                            <Info className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {alert.title}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {alert.description}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDismiss(alert.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0 transition-colors"
                        title="Ocultar alerta"
                        aria-label="Ocultar alerta"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-9 text-[11px]">
                      <div className="text-slate-500 dark:text-slate-400 truncate">
                        <span
                          className={`font-semibold ${
                            isHigh
                              ? 'text-red-700 dark:text-red-400'
                              : isMed
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#15803D] dark:text-emerald-400'
                          }`}
                        >
                          {isHigh ? 'Crítica' : isMed ? 'Importante' : 'Info'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{CATEGORY_META[alert.category].label}</span>
                        {alert.relativeTime && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{alert.relativeTime}</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(alert.targetSection);
                          setOpen(false);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        <span>{alert.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-3 left-3 right-3 sm:bottom-5 sm:left-auto sm:right-5 sm:w-[388px] z-50 flex flex-col gap-2.5 pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const duration = t.durationMs || 4600;
        const barColor =
          t.type === 'error'
            ? 'bg-red-600'
            : t.type === 'warning'
            ? 'bg-amber-500'
            : t.type === 'info'
            ? 'bg-sky-600'
            : 'bg-[#15803D]';
        const iconWrap =
          t.type === 'error'
            ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-400'
            : t.type === 'warning'
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400'
            : t.type === 'info'
            ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-400'
            : 'bg-emerald-100 text-[#15803D] dark:bg-emerald-950/70 dark:text-emerald-400';

        return (
          <div
            key={t.id}
            className="animate-toast-in pointer-events-auto relative overflow-hidden bg-white/95 dark:bg-[#131d17]/95 backdrop-blur-md border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl shadow-[0_14px_38px_-12px_rgba(15,23,42,0.28)] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconWrap}`}>
                  {t.type === 'error' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : t.type === 'warning' ? (
                    <Clock className="w-4 h-4" />
                  ) : t.type === 'info' ? (
                    <Info className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.title}
                  </div>
                  {t.detail && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {t.detail}
                    </div>
                  )}
                  {t.actionLabel && t.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        t.onAction?.();
                        onRemove(t.id);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 hover:underline"
                    >
                      <span>{t.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemove(t.id)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0"
                aria-label="Cerrar notificación"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div
              className={`animate-toast-progress absolute bottom-0 left-0 right-0 h-[3px] ${barColor} opacity-80`}
              style={{ animationDuration: `${duration}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
}
