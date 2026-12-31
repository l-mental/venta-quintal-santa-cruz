import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Package,
  ArrowLeftRight,
  AlertTriangle,
  ArrowUpRight,
  ArrowRight,
  Clock,
  CheckCircle2,
  X,
  TrendingUp,
} from 'lucide-react';
import type { WorkspaceData } from '../lib/api.ts';
import { formatBs, formatDateTime, formatNumber } from '../lib/format.ts';
import {
  formatBagWord,
  formatClosedStockWithEquivalence,
  formatQqNum,
  isPresentation25Kg,
  quintalesToBags25,
} from '../lib/units.ts';
import type { AppNotification } from '../lib/notifications.ts';
import type { NavSection } from './Sidebar.tsx';

type PeriodFilter = 'HOY' | 'SEMANA' | 'MES' | 'TRIMESTRE' | 'TODO';

interface DashboardViewProps {
  data: WorkspaceData;
  notifications?: AppNotification[];
  dismissedIds?: string[];
  onDismissAlert?: (id: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({
  data,
  notifications = [],
  dismissedIds = [],
  onDismissAlert,
  onNavigate,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<PeriodFilter>('MES');
  const { business, currentUser, products, sales, purchases, loans, interDebts, movements } = data;

  const canSeeProfit = currentUser.permisos.includes('caja_reportes');
  const canSeePurchases = currentUser.permisos.includes('compras_ver');
  const canSell = currentUser.permisos.includes('ventas_crear');

  const isInPeriod = (iso: string) => {
    if (period === 'TODO') return true;
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (period === 'HOY') return d.toDateString() === now.toDateString();
    if (period === 'SEMANA') return diffDays <= 7;
    if (period === 'MES') return diffDays <= 30;
    if (period === 'TRIMESTRE') return diffDays <= 90;
    return true;
  };

  const periodSales = useMemo(
    () => sales.filter((s) => s.estado !== 'ANULADO' && isInPeriod(s.fecha)),
    [sales, period]
  );

  const periodPurchases = useMemo(
    () => purchases.filter((p) => p.estado !== 'ANULADO' && isInPeriod(p.fecha)),
    [purchases, period]
  );

  const totalVentas = periodSales.reduce((acc, s) => acc + s.total, 0);
  const totalCostoVentas = periodSales.reduce((acc, s) => acc + s.costoTotalEstimado, 0);
  const gananciaBruta = totalVentas - totalCostoVentas;
  const margenPct = totalVentas > 0 ? Math.round((gananciaBruta / totalVentas) * 100) : 0;
  const ticketPromedio = periodSales.length > 0 ? totalVentas / periodSales.length : 0;

  const totalPorCobrarClientes = sales
    .filter((s) => s.estado !== 'ANULADO' && !s.destinoNegocioId)
    .reduce((acc, s) => acc + s.saldoPendiente, 0);

  const totalPorPagarProveedores = purchases
    .filter((p) => p.estado !== 'ANULADO')
    .reduce((acc, p) => acc + p.saldoPendiente, 0);

  const interPorCobrar = interDebts
    .filter(
      (d) =>
        d.acreedorNegocioId === business.id &&
        d.estado !== 'ANULADO' &&
        d.confirmacionEstado !== 'RECHAZADA'
    )
    .reduce((acc, d) => acc + d.saldoPendiente, 0);

  const interPorPagar = interDebts
    .filter(
      (d) =>
        d.deudorNegocioId === business.id &&
        d.estado !== 'ANULADO' &&
        d.confirmacionEstado === 'CONFIRMADA'
    )
    .reduce((acc, d) => acc + d.saldoPendiente, 0);

  const totalCobrar = totalPorCobrarClientes + interPorCobrar;
  const totalPagar = totalPorPagarProveedores + interPorPagar;
  const ratioTotal = totalCobrar + totalPagar;
  const cobrarSharePct = ratioTotal > 0 ? Math.round((totalCobrar / ratioTotal) * 100) : 50;

  const activeLoans = loans.filter((l) => l.estado !== 'DEVUELTO' && l.estado !== 'ANULADO');
  const lowStockProducts = products.filter(
    (p) => p.activo && p.quintalesCerrados <= p.stockMinimoQuintales
  );

  // Urgent actionable alerts (exclude dismissed & INFO)
  const priorityAlerts = useMemo(
    () =>
      notifications
        .filter((n) => n.severity !== 'INFO' && !dismissedIds.includes(n.id))
        .slice(0, 4),
    [notifications, dismissedIds]
  );

  // Stock distributed by category
  const categoryStock = useMemo(() => {
    const map = new Map<
      string,
      { categoria: string; items: number; quintales: number; kilos: number; has25Kg: boolean }
    >();
    for (const p of products) {
      if (!p.activo) continue;
      const cur = map.get(p.categoria) || {
        categoria: p.categoria,
        items: 0,
        quintales: 0,
        kilos: 0,
        has25Kg: false,
      };
      cur.items += 1;
      cur.quintales += p.quintalesCerrados;
      cur.kilos += p.kilosSueltos;
      if (isPresentation25Kg(p)) cur.has25Kg = true;
      map.set(p.categoria, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.quintales - a.quintales);
  }, [products]);

  const totalStockQq = categoryStock.reduce((acc, c) => acc + c.quintales, 0);

  const periodLabels: Record<PeriodFilter, string> = {
    HOY: 'Hoy',
    SEMANA: 'Semana',
    MES: 'Mes',
    TRIMESTRE: 'Trimestre',
    TODO: 'Todo',
  };

  return (
    <div className="space-y-6">
      {/* Executive Hero Header */}
      <section className="hero-wash rounded-2xl border border-emerald-200/70 dark:border-emerald-950/80 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-[#146C38] dark:text-emerald-400">
            {business.titular}
            {business.ci && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">CI {business.ci}</span>
              </>
            )}
            <span aria-hidden="true"> · </span>
            {business.ciudad}
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-slate-100 tracking-tight">
            Operaciones {business.nombre}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Control independiente de inventario (
            {business.configuracion.permitirVentaPorKilo
              ? 'quintal cerrado y venta por kilo'
              : 'mayorista por quintal cerrado'}
            ), cuentas corrientes y operaciones entre los tres negocios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canSell && (
            <button
              type="button"
              onClick={() => onNavigate('ventas')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shadow-[0_2px_6px_rgba(21,128,61,0.28)]"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Registrar Venta</span>
            </button>
          )}
          {currentUser.permisos.includes('prestamos_gestionar') && (
            <button
              type="button"
              onClick={() => onNavigate('internegocios')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#131d17] hover:bg-slate-50 dark:hover:bg-emerald-950/35 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-emerald-950/80 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
              <span>Préstamos y Envíos</span>
            </button>
          )}
        </div>
      </section>

      {/* Actionable Priority Alerts Strip */}
      {priorityAlerts.length > 0 && (
        <section className="bg-white dark:bg-[#111a15] border border-slate-200/80 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-emerald-950/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                Alertas que requieren atención ({notifications.filter((n) => n.severity !== 'INFO' && !dismissedIds.includes(n.id)).length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Prioridad operativa en tiempo real
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-slate-100 dark:bg-emerald-950/50">
            {priorityAlerts.map((alert) => {
              const isHigh = alert.severity === 'ALTA';
              return (
                <div
                  key={alert.id}
                  className="bg-white dark:bg-[#111a15] p-4 flex items-start justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-emerald-950/20 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isHigh
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                      }`}
                    >
                      {isHigh ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {alert.title}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {alert.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px]">
                        <span
                          className={`font-semibold ${
                            isHigh
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isHigh ? 'Crítica' : 'Importante'}
                        </span>
                        {alert.metricLabel && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                              {alert.metricLabel}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <button
                          type="button"
                          onClick={() => onNavigate(alert.targetSection)}
                          className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap"
                        >
                          <span>{alert.actionLabel}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  {onDismissAlert && (
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0"
                      title="Ocultar alerta"
                      aria-label="Ocultar alerta"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Period Performance Block — Single-elevation divided KPI grid */}
      <section className="bg-white dark:bg-[#111a15] border border-slate-200/80 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-emerald-950/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              Rendimiento Operativo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Resumen del período ({periodLabels[period]}) en {business.nombre}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0b120e] self-start md:self-auto flex-wrap">
            {(['HOY', 'SEMANA', 'MES', 'TRIMESTRE', 'TODO'] as PeriodFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  period === key
                    ? 'bg-[#15803D] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {periodLabels[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-emerald-950/70">
          <div className="p-5 sm:p-6">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Pedidos ({periodLabels[period]})
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono tabular-nums font-bold text-3xl text-slate-900 dark:text-slate-100">
                {periodSales.length}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">operaciones</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Ticket prom.:{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {formatBs(ticketPromedio)}
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-emerald-50/45 dark:bg-emerald-950/20">
            <div className="text-xs text-[#146C38] dark:text-emerald-300 font-medium">
              Ventas Facturadas
            </div>
            <div className="mt-2 font-mono tabular-nums font-bold text-3xl text-[#146C38] dark:text-emerald-400">
              {formatBs(totalVentas)}
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-1.5">
              Pedidos activos sin anular
            </div>
          </div>

          {canSeeProfit ? (
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                <span>Ganancia Bruta Est.</span>
                {totalVentas > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#15803D] dark:text-emerald-400 font-mono tabular-nums font-semibold">
                    <TrendingUp className="w-3 h-3" />
                    {margenPct}%
                  </span>
                )}
              </div>
              <div className="mt-2 font-mono tabular-nums font-bold text-3xl text-[#15803D] dark:text-emerald-400">
                {formatBs(gananciaBruta)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Sobre costo promedio ponderado
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Por Cobrar a Clientes
              </div>
              <div className="mt-2 font-mono tabular-nums font-bold text-3xl text-[#15803D] dark:text-emerald-400">
                {formatBs(totalPorCobrarClientes)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Saldo pendiente en pedidos
              </div>
            </div>
          )}

          <div className="p-5 sm:p-6 space-y-2.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Balance de Cuentas
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Por cobrar:</span>
                <span className="font-mono tabular-nums font-semibold text-[#146C38] dark:text-emerald-400">
                  {formatBs(totalCobrar)}
                </span>
              </div>
              {canSeePurchases && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">Por pagar:</span>
                  <span className="font-mono tabular-nums font-semibold text-red-600 dark:text-red-400">
                    {formatBs(totalPagar)}
                  </span>
                </div>
              )}
            </div>
            {canSeePurchases && ratioTotal > 0 && (
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 w-full rounded-full bg-red-100 dark:bg-red-950/60 overflow-hidden flex">
                  <div
                    className="h-full bg-[#15803D] dark:bg-emerald-500 transition-all duration-300"
                    style={{ width: `${cobrarSharePct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-mono tabular-nums">
                  <span>{cobrarSharePct}% cobrar</span>
                  <span>Compras: {formatBs(periodPurchases.reduce((a, p) => a + p.total, 0))}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Inventory by Category with visual share bars */}
      <section className="bg-white dark:bg-[#111a15] border border-slate-200/80 dark:border-emerald-950/80 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              Inventario por Categoría
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Total en depósito: <span className="font-mono tabular-nums font-semibold">{formatQqNum(totalStockQq)} qq</span> equivalentes en {products.length} productos
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventario')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            <span>Ver almacén</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {categoryStock.map((cat) => {
            const sharePct = totalStockQq > 0 ? Math.round((cat.quintales / totalStockQq) * 100) : 0;
            return (
              <button
                key={cat.categoria}
                type="button"
                onClick={() => onNavigate('inventario')}
                className="text-left p-4 rounded-xl bg-slate-50/70 dark:bg-[#0d1511]/70 border border-slate-200/70 dark:border-emerald-950/60 hover:border-[#15803D]/50 dark:hover:border-emerald-500/50 transition-all group"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                  <span className="font-mono tabular-nums text-[11px]">{sharePct}% del stock</span>
                </div>
                <div className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-[#146C38] dark:group-hover:text-emerald-400 transition-colors">
                  {cat.categoria}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  {formatNumber(cat.quintales, 1)} qq
                  {business.configuracion.permitirVentaPorKilo && cat.kilos > 0
                    ? ` · ${formatNumber(cat.kilos, 1)} kg`
                    : ''}
                  <span className="text-slate-400"> · {cat.items} ítem{cat.items > 1 ? 's' : ''}</span>
                </div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-emerald-950/70 overflow-hidden">
                  <div
                    className="h-full bg-[#15803D] dark:bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(sharePct, 4)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Two-Column Operational Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Low Stock & Active Inter-Business Loans */}
        <section className="bg-white dark:bg-[#111a15] border border-slate-200/80 dark:border-emerald-950/80 rounded-2xl p-5 sm:p-6 space-y-5 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                Stock Mínimo y Préstamos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Seguimiento físico entre los tres negocios
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('internegocios')}
              className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Ver préstamos
            </button>
          </div>

          {lowStockProducts.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
              {lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between py-2.5 gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {p.nombre}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400"> · {p.marca} ({p.presentacionKg} kg)</span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                    {formatClosedStockWithEquivalence(p.quintalesCerrados, p)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Todo el catálogo se encuentra por encima del stock mínimo.</span>
            </div>
          )}

          <div className="space-y-2.5 pt-1 flex-1">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Préstamos pendientes ({activeLoans.length})
            </div>
            {activeLoans.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No hay devoluciones de mercadería pendientes entre negocios.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
                {activeLoans.map((l) => {
                  const isLender = l.negocioOrigenId === business.id;
                  const pct =
                    l.cantidadPrestadaQuintales > 0
                      ? Math.round((l.cantidadDevueltaQuintales / l.cantidadPrestadaQuintales) * 100)
                      : 0;
                  return (
                    <div key={l.id} className="py-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {l.codigo} · {l.productoNombre} ({l.marca})
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#15803D] dark:text-emerald-400 shrink-0">
                          {isPresentation25Kg(l)
                            ? `Falta ${formatClosedStockWithEquivalence(l.cantidadPendienteQuintales, l)}`
                            : `Falta ${l.cantidadPendienteQuintales} qq`}
                        </span>
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {isLender
                          ? `Prestado a ${l.negocioDestinoNombre}`
                          : `Recibido de ${l.negocioOrigenNombre}`}
                        {' · '}
                        {l.cantidadDevueltaQuintales}/{l.cantidadPrestadaQuintales} qq devueltos ({pct}%)
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-emerald-950/70 overflow-hidden">
                        <div
                          className="h-full bg-[#15803D] dark:bg-emerald-500 rounded-full"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Kardex Movements */}
        <section className="bg-white dark:bg-[#111a15] border border-slate-200/80 dark:border-emerald-950/80 rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                Últimos Movimientos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Entradas, salidas y ajustes recientes en Kardex
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventario')}
              className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Ver Kardex
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-emerald-950/60 flex-1">
            {movements.slice(0, 7).map((m) => (
              <div key={m.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {m.productoNombre} ({m.marca})
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      {' · '}
                      {m.tipo.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {m.motivo} · {formatDateTime(m.fecha)}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-right shrink-0">
                  {m.deltaQuintales !== 0 && (
                    <div
                      className={
                        m.deltaQuintales > 0
                          ? 'text-[#15803D] dark:text-emerald-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 font-semibold'
                      }
                    >
                      {m.deltaQuintales > 0 ? `+${m.deltaQuintales}` : m.deltaQuintales} qq
                      {isPresentation25Kg(m) && (
                        <div className="text-[10px] font-normal text-slate-400">
                          {m.deltaQuintales > 0 ? '+' : ''}
                          {formatQqNum(quintalesToBags25(m.deltaQuintales))}{' '}
                          {formatBagWord(quintalesToBags25(m.deltaQuintales))}
                        </div>
                      )}
                    </div>
                  )}
                  {m.deltaKilos !== 0 && (
                    <div
                      className={
                        m.deltaKilos > 0
                          ? 'text-[#15803D] dark:text-emerald-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 font-semibold'
                      }
                    >
                      {m.deltaKilos > 0 ? `+${m.deltaKilos}` : m.deltaKilos} kg
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
