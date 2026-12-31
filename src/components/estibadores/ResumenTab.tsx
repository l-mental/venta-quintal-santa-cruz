import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  Wallet,
  Users,
  Store,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import type { EstibadoresWorkspace } from '../../types/estibadores.ts';
import {
  formatBsEst,
  formatShortDateEs,
  todayIso,
} from '../../lib/estibadoresApi.ts';
import { InlineAlert } from '../InlineAlert.tsx';

interface ResumenTabProps {
  workspace: EstibadoresWorkspace;
  onCloseDay: (fecha: string, cerradoPor: string, notas: string) => Promise<void>;
  onReopenDay: (fecha: string) => Promise<void>;
  onNavigateTab: (tab: 'trabajos' | 'asistencia' | 'cuentas' | 'pagos') => void;
}

export function ResumenTab({
  workspace,
  onCloseDay,
  onReopenDay,
  onNavigateTab,
}: ResumenTabProps) {
  const { summary, accounts, closedDays, jobs, administradoraFondo } = workspace;
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [cerradoPor, setCerradoPor] = useState(administradoraFondo);
  const [notasCierre, setNotasCierre] = useState('');
  const [busy, setBusy] = useState(false);

  const isSelectedClosed = useMemo(
    () => closedDays.some((d) => d.fecha === selectedDate),
    [closedDays, selectedDate]
  );

  const dayStats = useMemo(() => {
    const dayJobs = jobs.filter((j) => j.fecha === selectedDate);
    const totalGen = dayJobs.reduce((s, j) => s + j.totalBs, 0);
    const totalDist = dayJobs.reduce((s, j) => s + j.totalDistribuidoBs, 0);
    const sinAsignar = dayJobs.filter((j) => j.sinParticipantes).length;
    return { count: dayJobs.length, totalGen, totalDist, sinAsignar };
  }, [jobs, selectedDate]);

  const cuadrOk = Math.abs(summary.diferenciaCuadreBs) < 0.01;
  const collectedPct =
    summary.totalGeneradoBs > 0
      ? Math.min(100, Math.round((summary.totalRecaudadoBs / summary.totalGeneradoBs) * 100))
      : 0;

  const handleClose = async () => {
    setBusy(true);
    try {
      await onCloseDay(selectedDate, cerradoPor || administradoraFondo, notasCierre);
      setNotasCierre('');
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    setBusy(true);
    try {
      await onReopenDay(selectedDate);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Strip */}
      <div className="hero-wash rounded-2xl border border-emerald-900/10 dark:border-emerald-900/40 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#146C38] dark:text-emerald-400">
            Fondo común independiente · Administrado por {administradoraFondo}
          </div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-100 tracking-tight">
            Resumen General de Estibadores
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Control separado de trabajos, tarifas grupales, cobros por tienda y pagos semanales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {cuadrOk ? (
            <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2 text-xs font-semibold text-[#146C38] dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Cuadre exacto (Bs 0,00 dif.)</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {summary.trabajosSinParticipantes} trabajo(s) sin asignar (
                {formatBsEst(summary.sinAsignarBs)})
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('trabajos')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs font-semibold transition-colors"
          >
            <span>Registrar Trabajo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {summary.trabajosSinParticipantes > 0 && (
        <InlineAlert
          variant="warning"
          title="Hay trabajos sin estibadores presentes en ese horario"
          message={`Se detectaron ${summary.trabajosSinParticipantes} trabajo(s) por ${formatBsEst(summary.sinAsignarBs)} que no coinciden con ningún horario de entrada/salida registrado. Revisa la asistencia para que todo el fondo se reparta exactamente.`}
          action={
            <button
              type="button"
              onClick={() => onNavigateTab('asistencia')}
              className="text-xs font-semibold underline hover:opacity-80"
            >
              Ir a Asistencia y horarios →
            </button>
          }
        />
      )}

      {/* Divided KPI Strip (single elevation) */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-emerald-950/70">
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total generado (trabajos)
          </div>
          <div className="font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-slate-100">
            {formatBsEst(summary.totalGeneradoBs)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Distribuido: {formatBsEst(summary.totalDistribuidoBs)}
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Recaudado vs falta cobrar
          </div>
          <div className="font-display font-bold text-2xl tabular-nums text-[#146C38] dark:text-emerald-400">
            {formatBsEst(summary.totalRecaudadoBs)}
          </div>
          <div className="text-xs text-amber-700 dark:text-amber-300 tabular-nums">
            Falta cobrar: {formatBsEst(summary.totalPorCobrarBs)}
          </div>
          <div className="pt-1.5">
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-emerald-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#15803D] transition-all"
                style={{ width: `${collectedPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Adelantos y consumos
          </div>
          <div className="font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-slate-100">
            {formatBsEst(summary.totalAdelantosBs + summary.totalConsumosBs)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Adelantos {formatBsEst(summary.totalAdelantosBs)} · Consumos{' '}
            {formatBsEst(summary.totalConsumosBs)}
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pendiente a estibadores
          </div>
          <div className="font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-slate-100">
            {formatBsEst(Math.max(0, summary.totalPendienteEstibadoresBs))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Ya liquidado: {formatBsEst(summary.totalPagadoLiquidacionesBs)}
          </div>
        </div>
      </div>

      {/* Main Split: Accounts Breakdown + Day Close */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-emerald-950/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                Cuánto corresponde a cada tienda y cliente externo
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('cuentas')}
              className="text-xs font-semibold text-[#146C38] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Ver cobros →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 dark:bg-[#0d1511] text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-emerald-950/60">
                <tr>
                  <th className="text-left font-semibold px-5 py-3">Cuenta</th>
                  <th className="text-right font-semibold px-3 py-3">Trabajos</th>
                  <th className="text-right font-semibold px-3 py-3">Generado</th>
                  <th className="text-right font-semibold px-3 py-3">Pagado</th>
                  <th className="text-right font-semibold px-5 py-3">Pendiente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/50">
                {accounts.map((acc) => (
                  <tr
                    key={`${acc.cuentaTipo}:${acc.cuentaNombre}`}
                    className="hover:bg-slate-50/60 dark:hover:bg-emerald-950/20"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {acc.cuentaNombre}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {acc.cuentaTipo === 'TIENDA' ? 'Tienda' : 'Cliente externo'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {acc.trabajosCount}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                      {formatBsEst(acc.totalGeneradoBs)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#146C38] dark:text-emerald-400">
                      {formatBsEst(acc.totalPagadoBs)}
                    </td>
                    <td
                      className={`px-5 py-3 text-right tabular-nums font-semibold ${
                        acc.saldoPendienteBs > 0.01
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatBsEst(acc.saldoPendienteBs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Close Day Control */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              Cierre de Jornada
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Al cerrar una jornada, sus trabajos y horarios de asistencia quedan protegidos contra ediciones o eliminaciones accidentales.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fecha a revisar / cerrar
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cerrado por
              </label>
              <input
                type="text"
                value={cerradoPor}
                onChange={(e) => setCerradoPor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#131d17] border border-slate-100 dark:border-emerald-950/60 p-3.5 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Trabajos del día</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {dayStats.count}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Total generado</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatBsEst(dayStats.totalGen)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Total distribuido</span>
              <span className="font-semibold tabular-nums text-[#146C38] dark:text-emerald-400">
                {formatBsEst(dayStats.totalDist)}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-200/70 dark:border-emerald-950/60">
              <span className="text-slate-500 dark:text-slate-400">Estado</span>
              <span
                className={`font-semibold ${
                  isSelectedClosed
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-[#146C38] dark:text-emerald-400'
                }`}
              >
                {isSelectedClosed ? 'Jornada cerrada' : 'Abierta'}
              </span>
            </div>
          </div>

          {!isSelectedClosed ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Observación de cierre (opcional)
                </label>
                <input
                  type="text"
                  value={notasCierre}
                  onChange={(e) => setNotasCierre(e.target.value)}
                  placeholder="Ej. Todo cuadrado con encargados"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleClose}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#0F532B] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Cerrar jornada del {formatShortDateEs(selectedDate)}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleReopen}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#131d17] hover:bg-slate-50 dark:hover:bg-emerald-950/30 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Reabrir jornada del {formatShortDateEs(selectedDate)}</span>
            </button>
          )}

          {closedDays.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-emerald-950/60 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Jornadas cerradas recientes
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {closedDays.slice(0, 6).map((d) => (
                  <div
                    key={d.fecha}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#131d17]"
                  >
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {formatShortDateEs(d.fecha)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {' '}
                        · {d.totalTrabajos} trab.
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {formatBsEst(d.totalGeneradoBs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('asistencia')}
          className="text-left bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 hover:border-emerald-300 dark:hover:border-emerald-800 rounded-2xl p-4 flex items-center gap-3.5 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#146C38] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              Controlar asistencia y turnos
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {workspace.workers.filter((w) => w.activo).length} trabajadores activos (1 turno por
              día)
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('pagos')}
          className="text-left bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 hover:border-emerald-300 dark:hover:border-emerald-800 rounded-2xl p-4 flex items-center gap-3.5 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#146C38] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              Adelantos, consumos y liquidación semanal
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Descarga individual de pagos y recibos semanales
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </div>
    </div>
  );
}
