import React, { useEffect, useRef, useState } from 'react';
import { Menu, Moon, Sun, ShoppingCart, ArrowLeftRight, Repeat, Check, X } from 'lucide-react';
import type { Business, ExchangeRates, UserAccount } from '../types.ts';
import type { AppNotification } from '../lib/notifications.ts';
import { NotificationBell } from './NotificationCenter.tsx';
import type { NavSection } from './Sidebar.tsx';

interface TopHeaderProps {
  business: Business;
  user: UserAccount;
  exchangeRates: ExchangeRates;
  onUpdateExchangeRates: (next: { usdToBob: number; usdToArs: number }) => Promise<void>;
  darkMode: boolean;
  notifications: AppNotification[];
  dismissedNotificationIds: string[];
  onDismissNotification: (id: string) => void;
  onDismissAllNotifications: () => void;
  onRestoreAllNotifications: () => void;
  onNavigate: (section: NavSection) => void;
  onToggleDarkMode: () => void;
  onOpenMobileMenu: () => void;
  onNewSale: () => void;
  onOpenSwitcher: () => void;
}

export function TopHeader({
  business,
  user,
  exchangeRates,
  onUpdateExchangeRates,
  darkMode,
  notifications,
  dismissedNotificationIds,
  onDismissNotification,
  onDismissAllNotifications,
  onRestoreAllNotifications,
  onNavigate,
  onToggleDarkMode,
  onOpenMobileMenu,
  onNewSale,
  onOpenSwitcher,
}: TopHeaderProps) {
  const canSell = user.permisos.includes('ventas_crear');
  const [rateMenuOpen, setRateMenuOpen] = useState(false);
  const [bobInput, setBobInput] = useState(String(exchangeRates.usdToBob));
  const [arsInput, setArsInput] = useState(String(exchangeRates.usdToArs));
  const [savingRates, setSavingRates] = useState(false);
  const [rateError, setRateError] = useState('');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBobInput(String(exchangeRates.usdToBob));
    setArsInput(String(exchangeRates.usdToArs));
  }, [exchangeRates.usdToBob, exchangeRates.usdToArs]);

  useEffect(() => {
    if (!rateMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setRateMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRateMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [rateMenuOpen]);

  const draftBob = Number(bobInput) > 0 ? Number(bobInput) : exchangeRates.usdToBob;
  const draftArs = Number(arsInput) > 0 ? Number(arsInput) : exchangeRates.usdToArs;
  const arsToBob = draftBob / draftArs;
  const bobToArs = draftArs / draftBob;

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setRateError('');
    const usdToBob = Number(bobInput);
    const usdToArs = Number(arsInput);
    if (!Number.isFinite(usdToBob) || usdToBob <= 0) {
      setRateError('USD → Bs debe ser mayor a 0.');
      return;
    }
    if (!Number.isFinite(usdToArs) || usdToArs <= 0) {
      setRateError('USD → ARS debe ser mayor a 0.');
      return;
    }
    setSavingRates(true);
    try {
      await onUpdateExchangeRates({ usdToBob, usdToArs });
      setRateMenuOpen(false);
    } catch (err) {
      setRateError(err instanceof Error ? err.message : 'No se pudo guardar el tipo de cambio.');
    } finally {
      setSavingRates(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/88 dark:bg-[#0F1713]/88 backdrop-blur-md border-b border-slate-200/80 dark:border-emerald-950/70 px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 no-print">
      {/* Zone 1: Menu trigger + Business identity */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 lg:flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-display font-bold text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 truncate max-w-[110px] sm:max-w-[200px] xl:max-w-none">
          {business.nombre}
        </span>
        <span className="hidden xl:inline text-xs text-slate-300 dark:text-slate-600">·</span>
        <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {business.ciudad}
        </span>
      </div>

      {/* Zone 2 (Top Center): Live Exchange Rate Indicator & Quick Editor */}
      <div className="relative flex items-center justify-center shrink-0" ref={popoverRef}>
        <button
          type="button"
          onClick={() => {
            setRateError('');
            setBobInput(String(exchangeRates.usdToBob));
            setArsInput(String(exchangeRates.usdToArs));
            setRateMenuOpen((v) => !v);
          }}
          className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl border border-emerald-200/90 dark:border-emerald-900/70 bg-emerald-50/75 dark:bg-emerald-950/35 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/55 transition-colors text-xs whitespace-nowrap shadow-[0_1px_2px_rgba(21,128,61,0.06)]"
          title="Editar tipo de cambio USD / ARS / Bs"
        >
          <Repeat className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400 shrink-0" />
          <span className="font-semibold text-[#146C38] dark:text-emerald-400 hidden sm:inline">
            TC
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
            1 USD = {exchangeRates.usdToBob.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs
          </span>
          <span className="hidden md:inline text-emerald-300 dark:text-emerald-800">·</span>
          <span className="hidden md:inline font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
            {exchangeRates.usdToArs.toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ARS
          </span>
        </button>

        {rateMenuOpen && (
          <div className="animate-popover-in absolute top-full left-1/2 -translate-x-1/2 mt-2 w-80 bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl shadow-2xl p-4 z-50 text-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                  Tipo de Cambio Global
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Se aplica dinámicamente en todo Importaciones
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRates} className="space-y-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  1 USD en Bolivianos (Bs)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={bobInput}
                  onChange={(e) => setBobInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131d17] font-mono tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  1 USD en Pesos Argentinos (ARS)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={arsInput}
                  onChange={(e) => setArsInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131d17] font-mono tabular-nums"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d1511] border border-slate-200/70 dark:border-emerald-950/70 space-y-1.5 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Equivalencia 1 Bs:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {bobToArs.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Equivalencia 1.000 ARS:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {(arsToBob * 1000).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs
                  </span>
                </div>
              </div>

              {rateError && (
                <div className="text-[11px] text-red-600 dark:text-red-400">{rateError}</div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRateMenuOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRates}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingRates ? 'Guardando...' : 'Guardar TC'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Zone 3: Utility actions + Primary Action */}
      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 lg:flex-1">
        <NotificationBell
          notifications={notifications}
          dismissedIds={dismissedNotificationIds}
          onDismiss={onDismissNotification}
          onDismissAll={onDismissAllNotifications}
          onRestoreAll={onRestoreAllNotifications}
          onNavigate={onNavigate}
        />

        <button
          type="button"
          onClick={onOpenSwitcher}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131d17] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
          title="Cambiar negocio o usuario"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="hidden xl:inline">{business.nombreCorto}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131d17] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
          aria-label={darkMode ? 'Cambiar a modo diurno' : 'Cambiar a modo nocturno'}
        >
          {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
          <span className="hidden 2xl:inline">{darkMode ? 'Diurno' : 'Nocturno'}</span>
        </button>

        {canSell && (
          <button
            type="button"
            onClick={onNewSale}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold bg-[#15803D] hover:bg-[#0F532B] text-white transition-colors whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(21,128,61,0.3)]"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Nueva Venta</span>
          </button>
        )}
      </div>
    </header>
  );
}
