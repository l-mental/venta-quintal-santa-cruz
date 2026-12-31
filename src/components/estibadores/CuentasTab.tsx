import React, { useMemo, useState } from 'react';
import { CreditCard, Trash2, Store, Building2, X } from 'lucide-react';
import type {
  EstibadorAccountSummary,
  EstibadorAccountType,
  EstibadoresWorkspace,
  EstibadorPaymentMethod,
} from '../../types/estibadores.ts';
import { formatBsEst, formatShortDateEs, todayIso } from '../../lib/estibadoresApi.ts';

interface CuentasTabProps {
  workspace: EstibadoresWorkspace;
  onCreatePayment: (payload: {
    cuentaTipo: EstibadorAccountType;
    cuentaNombre: string;
    montoBs: number;
    fecha: string;
    entregadoPor: string;
    recibidoPor: string;
    metodoPago: EstibadorPaymentMethod;
    referencia?: string;
  }) => Promise<void>;
  onDeletePayment: (id: string) => Promise<void>;
}

const METHOD_LABELS: Record<EstibadorPaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA_QR: 'QR / Transferencia',
  DEPOSITO: 'Depósito',
};

export function CuentasTab({
  workspace,
  onCreatePayment,
  onDeletePayment,
}: CuentasTabProps) {
  const { accounts, accountPayments, administradoraFondo } = workspace;
  const [payTarget, setPayTarget] = useState<EstibadorAccountSummary | null>(null);
  const [montoBs, setMontoBs] = useState('');
  const [fecha, setFecha] = useState(todayIso());
  const [entregadoPor, setEntregadoPor] = useState('');
  const [recibidoPor, setRecibidoPor] = useState(administradoraFondo);
  const [metodoPago, setMetodoPago] = useState<EstibadorPaymentMethod>('EFECTIVO');
  const [referencia, setReferencia] = useState('');
  const [busy, setBusy] = useState(false);

  const openPayment = (acc: EstibadorAccountSummary) => {
    setPayTarget(acc);
    setMontoBs(acc.saldoPendienteBs > 0 ? String(acc.saldoPendienteBs) : '');
    setFecha(todayIso());
    setEntregadoPor(acc.cuentaNombre);
    setRecibidoPor(administradoraFondo);
    setMetodoPago('EFECTIVO');
    setReferencia('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setBusy(true);
    try {
      await onCreatePayment({
        cuentaTipo: payTarget.cuentaTipo,
        cuentaNombre: payTarget.cuentaNombre,
        montoBs: Number(montoBs),
        fecha,
        entregadoPor: entregadoPor.trim(),
        recibidoPor: recibidoPor.trim(),
        metodoPago,
        referencia: referencia.trim() || undefined,
      });
      setPayTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const stores = useMemo(
    () => accounts.filter((a) => a.cuentaTipo === 'TIENDA'),
    [accounts]
  );
  const externals = useMemo(
    () => accounts.filter((a) => a.cuentaTipo === 'EXTERNO'),
    [accounts]
  );

  const renderCard = (acc: EstibadorAccountSummary) => {
    const paidPct =
      acc.totalGeneradoBs > 0
        ? Math.min(100, Math.round((acc.totalPagadoBs / acc.totalGeneradoBs) * 100))
        : 0;
    const isStore = acc.cuentaTipo === 'TIENDA';
    return (
      <div
        key={`${acc.cuentaTipo}:${acc.cuentaNombre}`}
        className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 flex flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#146C38] dark:text-emerald-400 flex items-center justify-center shrink-0">
                {isStore ? <Store className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {acc.cuentaNombre}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isStore ? 'Tienda propia' : 'Cliente externo'} · {acc.trabajosCount} trabajo(s)
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs pt-1">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Generado</div>
              <div className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatBsEst(acc.totalGeneradoBs)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Abonado</div>
              <div className="font-semibold tabular-nums text-[#146C38] dark:text-emerald-400">
                {formatBsEst(acc.totalPagadoBs)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Pendiente</div>
              <div
                className={`font-bold tabular-nums ${
                  acc.saldoPendienteBs > 0.01
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {formatBsEst(acc.saldoPendienteBs)}
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-emerald-950 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#15803D] transition-all"
              style={{ width: `${paidPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => openPayment(acc)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs font-semibold transition-colors"
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Registrar pago / abono</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
          Cuentas Individuales por Tienda y Cliente Externo
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cada tienda y cliente externo paga únicamente sus propios trabajos. Todo abono ingresa al fondo común administrado por{' '}
          <strong className="text-slate-700 dark:text-slate-200">{administradoraFondo}</strong>.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Las 3 Tiendas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{stores.map(renderCard)}</div>
      </div>

      {externals.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Clientes y Negocios Externos ({externals.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{externals.map(renderCard)}</div>
        </div>
      )}

      {/* Payment History Table */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-emerald-950/60">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Historial de Pagos y Abonos al Fondo ({accountPayments.length})
          </h3>
        </div>
        {accountPayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Aún no se registraron abonos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/80 dark:bg-[#0d1511] text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-emerald-950/60">
                <tr>
                  <th className="text-left font-semibold px-5 py-3">Fecha</th>
                  <th className="text-left font-semibold px-3 py-3">Cuenta</th>
                  <th className="text-left font-semibold px-3 py-3">Entrega → Recibe</th>
                  <th className="text-left font-semibold px-3 py-3">Método</th>
                  <th className="text-right font-semibold px-3 py-3">Monto</th>
                  <th className="w-12 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/50">
                {accountPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-emerald-950/15">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {formatShortDateEs(p.fecha)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {p.cuentaNombre}
                      </div>
                      {p.referencia && (
                        <div className="text-[11px] text-slate-500">{p.referencia}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                      {p.entregadoPor} → <span className="font-medium">{p.recibidoPor}</span>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                      {METHOD_LABELS[p.metodoPago]}
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums text-[#146C38] dark:text-emerald-400">
                      {formatBsEst(p.montoBs)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeletePayment(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label="Eliminar pago"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleSubmit}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                  Registrar Pago · {payTarget.cuentaNombre}
                </h3>
                <p className="text-slate-500 dark:text-slate-400">
                  Saldo pendiente actual: <strong className="tabular-nums">{formatBsEst(payTarget.saldoPendienteBs)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Monto (Bs)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={montoBs}
                  onChange={(e) => setMontoBs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Fecha</label>
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">¿Quién entrega el dinero?</label>
              <input
                type="text"
                required
                value={entregadoPor}
                onChange={(e) => setEntregadoPor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">¿Quién recibe el dinero?</label>
              <input
                type="text"
                required
                value={recibidoPor}
                onChange={(e) => setRecibidoPor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Método</label>
                <select
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value as EstibadorPaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA_QR">QR / Transferencia</option>
                  <option value="DEPOSITO">Depósito</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Referencia (opcional)</label>
                <input
                  type="text"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  placeholder="Ej. Pago martes"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
              >
                Guardar Abono
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
