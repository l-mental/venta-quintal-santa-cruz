import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Wallet,
  CupSoda,
  CheckCircle2,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EstibadoresWorkspace,
  EstibadorPaymentMethod,
  EstibadorSettlement,
  EstibadorStoreId,
} from '../../types/estibadores.ts';
import { ESTIBADOR_STORES } from '../../types/estibadores.ts';
import {
  formatBsEst,
  formatShortDateEs,
  getWeekBounds,
  shiftIsoDays,
  todayIso,
} from '../../lib/estibadoresApi.ts';

interface PagosTabProps {
  workspace: EstibadoresWorkspace;
  onCreateAdvance: (payload: {
    workerId: string;
    fecha: string;
    montoBs: number;
    entregadoPor: string;
    notas?: string;
  }) => Promise<void>;
  onDeleteAdvance: (id: string) => Promise<void>;
  onCreateConsumption: (payload: {
    workerId: string;
    fecha: string;
    tiendaOrigen: EstibadorStoreId;
    catalogItemId?: string;
    productoNombre: string;
    cantidad: number;
    precioUnitario: number;
    notas?: string;
  }) => Promise<void>;
  onDeleteConsumption: (id: string) => Promise<void>;
  onCreateSettlement: (payload: {
    semanaInicio: string;
    semanaFin: string;
    workerId: string;
    montoPagadoBs: number;
    fechaPago: string;
    pagadoPor: string;
    metodoPago: EstibadorPaymentMethod;
    notas?: string;
  }) => Promise<void>;
}

interface WeeklyRow {
  workerId: string;
  workerNombre: string;
  activo: boolean;
  trabajosCount: number;
  ganadoBs: number;
  adelantosBs: number;
  consumosBs: number;
  netoBs: number;
  settlement?: EstibadorSettlement;
}

export function PagosTab({
  workspace,
  onCreateAdvance,
  onDeleteAdvance,
  onCreateConsumption,
  onDeleteConsumption,
  onCreateSettlement,
}: PagosTabProps) {
  const {
    workers,
    jobs,
    advances,
    consumptions,
    settlements,
    catalog,
    administradoraFondo,
  } = workspace;

  const [weekRef, setWeekRef] = useState(todayIso());
  const week = useMemo(() => getWeekBounds(weekRef), [weekRef]);

  // Modals
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showConsumptionModal, setShowConsumptionModal] = useState(false);
  const [settleRow, setSettleRow] = useState<WeeklyRow | null>(null);
  const [printSettlement, setPrintSettlement] = useState<EstibadorSettlement | null>(null);

  // Advance form
  const [advWorkerId, setAdvWorkerId] = useState(workers.find((w) => w.activo)?.id || '');
  const [advFecha, setAdvFecha] = useState(todayIso());
  const [advMonto, setAdvMonto] = useState('');
  const [advEntrega, setAdvEntrega] = useState(administradoraFondo);
  const [advNotas, setAdvNotas] = useState('');

  // Consumption form
  const [conWorkerId, setConWorkerId] = useState(workers.find((w) => w.activo)?.id || '');
  const [conFecha, setConFecha] = useState(todayIso());
  const [conTienda, setConTienda] = useState<EstibadorStoreId>('A&K');
  const [conCatalogId, setConCatalogId] = useState('');
  const [conProducto, setConProducto] = useState('');
  const [conCantidad, setConCantidad] = useState('1');
  const [conPrecio, setConPrecio] = useState('');
  const [conNotas, setConNotas] = useState('');

  // Settlement modal form
  const [setFechaPago, setSetFechaPago] = useState(todayIso());
  const [setPagadoPor, setSetPagadoPor] = useState(administradoraFondo);
  const [setMetodo, setSetMetodo] = useState<EstibadorPaymentMethod>('EFECTIVO');
  const [setNotas, setSetNotas] = useState('');
  const [setMonto, setSetMonto] = useState('');
  const [busy, setBusy] = useState(false);

  const consumoCatalog = useMemo(
    () => catalog.filter((c) => c.categoria === 'CONSUMO_PERSONAL'),
    [catalog]
  );

  const weekRows: WeeklyRow[] = useMemo(() => {
    const earnedMap = new Map<string, { count: number; total: number }>();
    for (const j of jobs) {
      if (j.fecha < week.start || j.fecha > week.end) continue;
      for (const p of j.participantes) {
        const prev = earnedMap.get(p.workerId) || { count: 0, total: 0 };
        prev.count += 1;
        prev.total = Math.round((prev.total + p.montoBs) * 100) / 100;
        earnedMap.set(p.workerId, prev);
      }
    }

    const advMap = new Map<string, number>();
    for (const a of advances) {
      if (a.fecha < week.start || a.fecha > week.end) continue;
      advMap.set(a.workerId, Math.round(((advMap.get(a.workerId) || 0) + a.montoBs) * 100) / 100);
    }

    const conMap = new Map<string, number>();
    for (const c of consumptions) {
      if (c.fecha < week.start || c.fecha > week.end) continue;
      conMap.set(c.workerId, Math.round(((conMap.get(c.workerId) || 0) + c.totalBs) * 100) / 100);
    }

    return workers
      .map((w) => {
        const earn = earnedMap.get(w.id) || { count: 0, total: 0 };
        const adelantosBs = advMap.get(w.id) || 0;
        const consumosBs = conMap.get(w.id) || 0;
        const netoBs = Math.round((earn.total - adelantosBs - consumosBs) * 100) / 100;
        const settlement = settlements.find(
          (s) => s.workerId === w.id && s.semanaInicio === week.start && s.semanaFin === week.end
        );
        return {
          workerId: w.id,
          workerNombre: w.nombreCompleto,
          activo: w.activo,
          trabajosCount: earn.count,
          ganadoBs: earn.total,
          adelantosBs,
          consumosBs,
          netoBs,
          settlement,
        };
      })
      .filter((r) => r.activo || r.trabajosCount > 0 || r.adelantosBs > 0 || r.consumosBs > 0 || r.settlement);
  }, [workers, jobs, advances, consumptions, settlements, week]);

  const weekTotals = useMemo(() => {
    return weekRows.reduce(
      (acc, r) => ({
        ganado: acc.ganado + r.ganadoBs,
        adelantos: acc.adelantos + r.adelantosBs,
        consumos: acc.consumos + r.consumosBs,
        neto: acc.neto + r.netoBs,
      }),
      { ganado: 0, adelantos: 0, consumos: 0, neto: 0 }
    );
  }, [weekRows]);

  const weekAdvances = useMemo(
    () => advances.filter((a) => a.fecha >= week.start && a.fecha <= week.end),
    [advances, week]
  );

  const weekConsumptions = useMemo(
    () => consumptions.filter((c) => c.fecha >= week.start && c.fecha <= week.end),
    [consumptions, week]
  );

  const workerNameById = useMemo(
    () => new Map(workers.map((w) => [w.id, w.nombreCompleto])),
    [workers]
  );

  const handleAdvanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateAdvance({
        workerId: advWorkerId,
        fecha: advFecha,
        montoBs: Number(advMonto),
        entregadoPor: advEntrega.trim(),
        notas: advNotas.trim() || undefined,
      });
      setShowAdvanceModal(false);
      setAdvMonto('');
      setAdvNotas('');
    } finally {
      setBusy(false);
    }
  };

  const handleConsumptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateConsumption({
        workerId: conWorkerId,
        fecha: conFecha,
        tiendaOrigen: conTienda,
        catalogItemId: conCatalogId || undefined,
        productoNombre: conProducto.trim(),
        cantidad: Number(conCantidad),
        precioUnitario: Number(conPrecio),
        notas: conNotas.trim() || undefined,
      });
      setShowConsumptionModal(false);
      setConCatalogId('');
      setConProducto('');
      setConCantidad('1');
      setConPrecio('');
      setConNotas('');
    } finally {
      setBusy(false);
    }
  };

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleRow) return;
    setBusy(true);
    try {
      await onCreateSettlement({
        semanaInicio: week.start,
        semanaFin: week.end,
        workerId: settleRow.workerId,
        montoPagadoBs: Number(setMonto),
        fechaPago: setFechaPago,
        pagadoPor: setPagadoPor.trim(),
        metodoPago: setMetodo,
        notas: setNotas.trim() || undefined,
      });
      setSettleRow(null);
    } finally {
      setBusy(false);
    }
  };

  const pickConsumoItem = (id: string) => {
    setConCatalogId(id);
    const item = consumoCatalog.find((c) => c.id === id);
    if (item) {
      setConProducto(item.nombre);
      if (item.precioReferencia > 0) setConPrecio(String(item.precioReferencia));
      if (item.origen !== 'EXTERNO') setConTienda(item.origen);
    }
  };

  const conPreviewTotal =
    (Number(conCantidad) || 0) > 0 && (Number(conPrecio) || 0) > 0
      ? (Number(conCantidad) || 0) * (Number(conPrecio) || 0)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header & Week Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            Liquidación Semanal, Adelantos y Consumos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fondo administrado por <strong className="text-slate-700 dark:text-slate-200">{administradoraFondo}</strong>. Los consumos personales se registran aquí de forma independiente (sin descontar aún el stock de las tiendas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#111a15] overflow-hidden">
            <button
              type="button"
              onClick={() => setWeekRef(shiftIsoDays(week.start, -7))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              aria-label="Semana anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              {formatShortDateEs(week.start)} – {formatShortDateEs(week.end)}
            </span>
            <button
              type="button"
              onClick={() => setWeekRef(shiftIsoDays(week.start, 7))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              aria-label="Semana siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAdvWorkerId(workers.find((w) => w.activo)?.id || '');
              setAdvFecha(todayIso());
              setShowAdvanceModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#111a15] text-[#146C38] dark:text-emerald-300 font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>+ Adelanto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConWorkerId(workers.find((w) => w.activo)?.id || '');
              setConFecha(todayIso());
              setShowConsumptionModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
          >
            <CupSoda className="w-3.5 h-3.5" />
            <span>+ Consumo personal</span>
          </button>
        </div>
      </div>

      {/* Weekly Payroll Table */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50/80 dark:bg-[#0d1511] text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-emerald-950/60">
              <tr>
                <th className="text-left font-semibold px-5 py-3">Estibador</th>
                <th className="text-right font-semibold px-3 py-3">Trab.</th>
                <th className="text-right font-semibold px-3 py-3">Ganado</th>
                <th className="text-right font-semibold px-3 py-3">Adelantos</th>
                <th className="text-right font-semibold px-3 py-3">Consumos</th>
                <th className="text-right font-semibold px-3 py-3">Neto a pagar</th>
                <th className="text-right font-semibold px-5 py-3">Estado / Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/50">
              {weekRows.map((row) => (
                <tr key={row.workerId} className="hover:bg-slate-50/60 dark:hover:bg-emerald-950/15">
                  <td className="px-5 py-3.5 font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {row.workerNombre}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {row.trabajosCount}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-900 dark:text-slate-100">
                    {formatBsEst(row.ganadoBs)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-amber-700 dark:text-amber-300">
                    {row.adelantosBs > 0 ? `− ${formatBsEst(row.adelantosBs)}` : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-amber-700 dark:text-amber-300">
                    {row.consumosBs > 0 ? `− ${formatBsEst(row.consumosBs)}` : '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-bold tabular-nums text-sm text-[#146C38] dark:text-emerald-400">
                    {formatBsEst(row.netoBs)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    {row.settlement ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[#146C38] dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pagado
                        </span>
                        <button
                          type="button"
                          onClick={() => setPrintSettlement(row.settlement!)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-emerald-950/80 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
                          title="Ver / imprimir recibo"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSettleRow(row);
                          setSetMonto(String(Math.max(0, row.netoBs)));
                          setSetFechaPago(todayIso());
                          setSetPagadoPor(administradoraFondo);
                          setSetMetodo('EFECTIVO');
                          setSetNotas('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
                      >
                        Liquidar / Pagar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-[#0d1511] border-t border-slate-200 dark:border-emerald-950/70 font-bold text-slate-900 dark:text-slate-100">
              <tr>
                <td className="px-5 py-3">Totales de la semana</td>
                <td className="px-3 py-3" />
                <td className="px-3 py-3 text-right tabular-nums">{formatBsEst(weekTotals.ganado)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-amber-700 dark:text-amber-300">
                  {weekTotals.adelantos > 0 ? `− ${formatBsEst(weekTotals.adelantos)}` : '—'}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-amber-700 dark:text-amber-300">
                  {weekTotals.consumos > 0 ? `− ${formatBsEst(weekTotals.consumos)}` : '—'}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-[#146C38] dark:text-emerald-400">
                  {formatBsEst(weekTotals.neto)}
                </td>
                <td className="px-5 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Advances + Consumptions of the week */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 no-print">
        <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Adelantos de la semana ({weekAdvances.length})
          </h3>
          {weekAdvances.length === 0 ? (
            <p className="text-xs text-slate-500">Sin adelantos en esta semana.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/50 text-xs">
              {weekAdvances.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {workerNameById.get(a.workerId) || 'Estibador'}
                    </div>
                    <div className="text-slate-500">
                      {formatShortDateEs(a.fecha)} · Por: {a.entregadoPor}
                      {a.notas ? ` · ${a.notas}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {formatBsEst(a.montoBs)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteAdvance(a.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Consumos personales de la semana ({weekConsumptions.length})
          </h3>
          {weekConsumptions.length === 0 ? (
            <p className="text-xs text-slate-500">Sin consumos en esta semana.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/50 text-xs">
              {weekConsumptions.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {workerNameById.get(c.workerId) || 'Estibador'} · {c.cantidad}×{' '}
                      {c.productoNombre}
                    </div>
                    <div className="text-slate-500">
                      {formatShortDateEs(c.fecha)} · Salió de: <strong>{c.tiendaOrigen}</strong>
                      {c.notas ? ` · ${c.notas}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {formatBsEst(c.totalBs)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteConsumption(c.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Historical Settlements */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden no-print">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-emerald-950/60">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Historial de Liquidaciones Pagadas ({settlements.length})
          </h3>
        </div>
        {settlements.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Todavía no hay liquidaciones cerradas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/80 dark:bg-[#0d1511] text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-emerald-950/60">
                <tr>
                  <th className="text-left font-semibold px-5 py-3">Semana</th>
                  <th className="text-left font-semibold px-3 py-3">Estibador</th>
                  <th className="text-right font-semibold px-3 py-3">Ganado</th>
                  <th className="text-right font-semibold px-3 py-3">Descuentos</th>
                  <th className="text-right font-semibold px-3 py-3">Pagado</th>
                  <th className="text-right font-semibold px-5 py-3">Recibo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/50">
                {settlements.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/60 dark:hover:bg-emerald-950/15">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatShortDateEs(st.semanaInicio)} – {formatShortDateEs(st.semanaFin)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {st.workerNombre}
                      <div className="text-[11px] font-normal text-slate-500">
                        Pagó {st.pagadoPor} · {formatShortDateEs(st.fechaPago)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {formatBsEst(st.totalGanadoBs)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-amber-700 dark:text-amber-300">
                      {formatBsEst(st.totalAdelantosBs + st.totalConsumosBs)}
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums text-[#146C38] dark:text-emerald-400">
                      {formatBsEst(st.montoPagadoBs)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPrintSettlement(st)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-emerald-950/80 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Advance Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 no-print">
          <form
            onSubmit={handleAdvanceSubmit}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Registrar Adelanto</h3>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Estibador</label>
              <select
                required
                value={advWorkerId}
                onChange={(e) => setAdvWorkerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              >
                {workers.filter((w) => w.activo).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nombreCompleto}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Monto (Bs)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={advMonto}
                  onChange={(e) => setAdvMonto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Fecha</label>
                <input
                  type="date"
                  required
                  value={advFecha}
                  onChange={(e) => setAdvFecha(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Entregado por</label>
              <input
                type="text"
                required
                value={advEntrega}
                onChange={(e) => setAdvEntrega(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Nota (opcional)</label>
              <input
                type="text"
                value={advNotas}
                onChange={(e) => setAdvNotas(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
              >
                Guardar Adelanto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Consumption Modal */}
      {showConsumptionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 no-print">
          <form
            onSubmit={handleConsumptionSubmit}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">Registrar Consumo Personal</h3>
                <p className="text-[11px] text-slate-500">
                  Se descuenta en la liquidación semanal del estibador (registro independiente).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConsumptionModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Estibador</label>
                <select
                  required
                  value={conWorkerId}
                  onChange={(e) => setConWorkerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                >
                  {workers.filter((w) => w.activo).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nombreCompleto}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Fecha</label>
                <input
                  type="date"
                  required
                  value={conFecha}
                  onChange={(e) => setConFecha(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">¿De qué tienda salió?</label>
              <select
                value={conTienda}
                onChange={(e) => setConTienda(e.target.value as EstibadorStoreId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              >
                {ESTIBADOR_STORES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {consumoCatalog.length > 0 && (
              <div>
                <label className="block font-medium mb-1">Elegir del catálogo rápido</label>
                <select
                  value={conCatalogId}
                  onChange={(e) => pickConsumoItem(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                >
                  <option value="">-- Seleccionar o escribir abajo --</option>
                  {consumoCatalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} {c.precioReferencia > 0 ? `(Bs ${c.precioReferencia})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block font-medium mb-1">Producto</label>
              <input
                type="text"
                required
                value={conProducto}
                onChange={(e) => setConProducto(e.target.value)}
                placeholder="Ej. Soda Coca-Cola 2 L, Agua Vital, Volt..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Cantidad</label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={conCantidad}
                  onChange={(e) => setConCantidad(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Precio unitario (Bs)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={conPrecio}
                  onChange={(e) => setConPrecio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
                />
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 px-3.5 py-2.5 flex justify-between items-center">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Importe a descontar
              </span>
              <span className="font-display font-bold text-base tabular-nums text-[#146C38] dark:text-emerald-400">
                {formatBsEst(conPreviewTotal)}
              </span>
            </div>
            <div>
              <label className="block font-medium mb-1">Nota (opcional)</label>
              <input
                type="text"
                value={conNotas}
                onChange={(e) => setConNotas(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConsumptionModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
              >
                Guardar Consumo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Settle Worker Modal */}
      {settleRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 no-print">
          <form
            onSubmit={handleSettleSubmit}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">
                  Liquidar Semana · {settleRow.workerNombre}
                </h3>
                <p className="text-slate-500">
                  {formatShortDateEs(week.start)} – {formatShortDateEs(week.end)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettleRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#131d17] p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span>Ganado ({settleRow.trabajosCount} trabajos)</span>
                <span className="font-semibold tabular-nums">{formatBsEst(settleRow.ganadoBs)}</span>
              </div>
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <span>Menos adelantos</span>
                <span className="tabular-nums">− {formatBsEst(settleRow.adelantosBs)}</span>
              </div>
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <span>Menos consumos personales</span>
                <span className="tabular-nums">− {formatBsEst(settleRow.consumosBs)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-emerald-950/60 font-bold text-sm text-[#146C38] dark:text-emerald-400">
                <span>Neto a pagar</span>
                <span className="tabular-nums">{formatBsEst(settleRow.netoBs)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Monto pagado (Bs)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={setMonto}
                  onChange={(e) => setSetMonto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Fecha de pago</label>
                <input
                  type="date"
                  required
                  value={setFechaPago}
                  onChange={(e) => setSetFechaPago(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Pagado por</label>
                <input
                  type="text"
                  required
                  value={setPagadoPor}
                  onChange={(e) => setSetPagadoPor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Método</label>
                <select
                  value={setMetodo}
                  onChange={(e) => setSetMetodo(e.target.value as EstibadorPaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA_QR">QR / Transferencia</option>
                  <option value="DEPOSITO">Depósito</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Notas (opcional)</label>
              <input
                type="text"
                value={setNotas}
                onChange={(e) => setSetNotas(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettleRow(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
              >
                Confirmar Liquidación
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {printSettlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 print:static print:bg-white print:p-0">
          <div className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 shadow-2xl print-only-container">
            <div className="border-b border-slate-200 dark:border-emerald-950/60 pb-3">
              <div className="text-xs font-semibold text-[#146C38] dark:text-emerald-400">
                Sistema de Estibadores · Comprobante de Pago Semanal
              </div>
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                {printSettlement.workerNombre}
              </h3>
              <p className="text-xs text-slate-500">
                Semana: {formatShortDateEs(printSettlement.semanaInicio)} al{' '}
                {formatShortDateEs(printSettlement.semanaFin)}
              </p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">
                  Trabajos ({printSettlement.trabajosCount})
                </span>
                <span className="font-semibold tabular-nums">
                  {formatBsEst(printSettlement.totalGanadoBs)}
                </span>
              </div>
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <span>Adelantos recibidos</span>
                <span className="tabular-nums">− {formatBsEst(printSettlement.totalAdelantosBs)}</span>
              </div>
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <span>Consumos personales</span>
                <span className="tabular-nums">− {formatBsEst(printSettlement.totalConsumosBs)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-emerald-950/60 font-bold text-base text-[#146C38] dark:text-emerald-400">
                <span>Total pagado</span>
                <span className="tabular-nums">{formatBsEst(printSettlement.montoPagadoBs)}</span>
              </div>
            </div>
            <div className="text-xs text-slate-500 pt-1 space-y-0.5">
              <div>Pagado por: {printSettlement.pagadoPor}</div>
              <div>Fecha: {formatShortDateEs(printSettlement.fechaPago)}</div>
              {printSettlement.notas && <div>Nota: {printSettlement.notas}</div>}
            </div>
            <div className="flex justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => setPrintSettlement(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 text-xs font-medium"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
