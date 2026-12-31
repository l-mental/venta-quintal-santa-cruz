import React, { useEffect, useMemo, useState } from 'react';
import { InlineAlert } from './InlineAlert.tsx';
import {
  ArrowLeftRight,
  Plus,
  RotateCcw,
  Building2,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { apiRequest, type WorkspaceData } from '../lib/api.ts';
import { formatBs, formatDateTime, formatNumber } from '../lib/format.ts';
import {
  formatBagConversionSummary,
  formatBagWord,
  formatClosedStockWithEquivalence,
  formatQqNum,
  isPresentation25Kg,
  isValidHalfQuintal,
  quintalesToBags25,
} from '../lib/units.ts';
import type {
  BusinessId,
  InterBusinessDebt,
  InterBusinessLoan,
  PaymentCondition,
  PaymentMethod,
  Purchase,
  SaleOrder,
} from '../types.ts';
import type { ToastMessage } from '../lib/notifications.ts';

interface InterBusinessViewProps {
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
  onToast?: (toast: Omit<ToastMessage, 'id'>) => void;
}

interface InterSaleLineDraft {
  productoId: string;
  modalidad: 'QUINTAL' | 'KILO';
  cantidad: number;
  precioUnitario: number;
}

export function InterBusinessView({ data, onRefresh, onToast }: InterBusinessViewProps) {
  const { business, siblingBusinesses, currentUser, products, loans, interDebts } = data;

  const pendingIncoming = useMemo(
    () =>
      interDebts.filter(
        (d) =>
          d.deudorNegocioId === business.id &&
          d.confirmacionEstado === 'PENDIENTE_CONFIRMACION' &&
          d.estado !== 'ANULADO'
      ),
    [interDebts, business.id]
  );

  const pendingOutgoing = useMemo(
    () =>
      interDebts.filter(
        (d) =>
          d.acreedorNegocioId === business.id &&
          d.confirmacionEstado === 'PENDIENTE_CONFIRMACION' &&
          d.estado !== 'ANULADO'
      ),
    [interDebts, business.id]
  );

  const [tab, setTab] = useState<'PRESTAMOS' | 'CUENTAS'>(() =>
    pendingIncoming.length > 0 ? 'CUENTAS' : 'PRESTAMOS'
  );
  useEffect(() => {
    setError('');
    setSuccess('');
    setTab(pendingIncoming.length > 0 ? 'CUENTAS' : 'PRESTAMOS');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business.id]);
  const [loanFilter, setLoanFilter] = useState<'ACTIVOS' | 'TODOS'>('ACTIVOS');
  const [debtFilter, setDebtFilter] = useState<'ACTIVOS' | 'TODOS'>('ACTIVOS');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const otherBusinesses = siblingBusinesses.filter((b) => b.id !== business.id);
  const allowsKilo = business.configuracion.permitirVentaPorKilo;

  // Loan creation modal
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanDestId, setLoanDestId] = useState<BusinessId>(otherBusinesses[0]?.id || 'neg_hermano');
  const [loanProdId, setLoanProdId] = useState(products[0]?.id || '');
  const [loanQty, setLoanQty] = useState('10');
  const [loanNotes, setLoanNotes] = useState('');

  // Loan partial return modal
  const [returnTarget, setReturnTarget] = useState<InterBusinessLoan | null>(null);
  const [returnQty, setReturnQty] = useState('');
  const [returnNota, setReturnNota] = useState('');

  // Inter-business sale modal (seller -> buyer pending confirmation)
  const [showInterSaleModal, setShowInterSaleModal] = useState(false);
  const [saleDestId, setSaleDestId] = useState<BusinessId>(otherBusinesses[0]?.id || 'neg_propio');
  const [saleLines, setSaleLines] = useState<InterSaleLineDraft[]>([]);
  const [salePaymentCond, setSalePaymentCond] = useState<PaymentCondition>('CREDITO');
  const [saleInitialPaid, setSaleInitialPaid] = useState('0');
  const [saleMethod, setSaleMethod] = useState<PaymentMethod>('TRANSFERENCIA_QR');
  const [saleNote, setSaleNote] = useState('');

  // Reject confirmation modal
  const [rejectTarget, setRejectTarget] = useState<InterBusinessDebt | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Inter-business debt payment modal
  const [debtTarget, setDebtTarget] = useState<InterBusinessDebt | null>(null);
  const [debtPayAmount, setDebtPayAmount] = useState('');
  const [debtPayMethod, setDebtPayMethod] = useState<PaymentMethod>('TRANSFERENCIA_QR');
  const [debtPayNote, setDebtPayNote] = useState('');

  // Loan summaries
  const totalPorRecibirQq = useMemo(
    () =>
      loans
        .filter((l) => l.negocioOrigenId === business.id && l.estado !== 'DEVUELTO' && l.estado !== 'ANULADO')
        .reduce((acc, l) => acc + l.cantidadPendienteQuintales, 0),
    [loans, business.id]
  );

  const totalPorDevolverQq = useMemo(
    () =>
      loans
        .filter((l) => l.negocioDestinoId === business.id && l.estado !== 'DEVUELTO' && l.estado !== 'ANULADO')
        .reduce((acc, l) => acc + l.cantidadPendienteQuintales, 0),
    [loans, business.id]
  );

  const visibleLoans = useMemo(() => {
    if (loanFilter === 'ACTIVOS') {
      return loans.filter((l) => l.estado !== 'DEVUELTO' && l.estado !== 'ANULADO');
    }
    return loans;
  }, [loans, loanFilter]);

  const confirmedDebts = useMemo(
    () =>
      interDebts.filter(
        (d) => d.confirmacionEstado === 'CONFIRMADA' && d.estado !== 'ANULADO'
      ),
    [interDebts]
  );

  const rejectedDebts = useMemo(
    () => interDebts.filter((d) => d.confirmacionEstado === 'RECHAZADA'),
    [interDebts]
  );

  const visibleConfirmedDebts = useMemo(() => {
    if (debtFilter === 'ACTIVOS') {
      return confirmedDebts.filter((d) => d.saldoPendiente > 0.01);
    }
    return [...confirmedDebts, ...rejectedDebts];
  }, [confirmedDebts, rejectedDebts, debtFilter]);

  const totalNosDebenBs = useMemo(
    () =>
      confirmedDebts
        .filter((d) => d.acreedorNegocioId === business.id)
        .reduce((acc, d) => acc + d.saldoPendiente, 0),
    [confirmedDebts, business.id]
  );

  const totalDebemosBs = useMemo(
    () =>
      confirmedDebts
        .filter((d) => d.deudorNegocioId === business.id)
        .reduce((acc, d) => acc + d.saldoPendiente, 0),
    [confirmedDebts, business.id]
  );

  const activeLoansCount = loans.filter(
    (l) => l.estado !== 'DEVUELTO' && l.estado !== 'ANULADO'
  ).length;
  const openConfirmedCount = confirmedDebts.filter((d) => d.saldoPendiente > 0.01).length;

  const saleModalTotal = saleLines.reduce(
    (acc, l) => acc + Number(l.cantidad || 0) * Number(l.precioUnitario || 0),
    0
  );

  const openInterSaleModal = () => {
    const defaultProd = products.find((p) => p.activo && p.quintalesCerrados > 0) || products[0];
    setSaleDestId(otherBusinesses[0]?.id || 'neg_propio');
    setSaleLines(
      defaultProd
        ? [
            {
              productoId: defaultProd.id,
              modalidad: 'QUINTAL',
              cantidad: 10,
              precioUnitario: defaultProd.precioQuintal,
            },
          ]
        : []
    );
    setSalePaymentCond('CREDITO');
    setSaleInitialPaid('0');
    setSaleMethod('TRANSFERENCIA_QR');
    setSaleNote('');
    setError('');
    setShowInterSaleModal(true);
  };

  const addSaleLine = () => {
    const prod = products.find((p) => p.activo) || products[0];
    if (!prod) return;
    setSaleLines((prev) => [
      ...prev,
      {
        productoId: prod.id,
        modalidad: 'QUINTAL',
        cantidad: 1,
        precioUnitario: prod.precioQuintal,
      },
    ]);
  };

  const updateSaleLine = (idx: number, patch: Partial<InterSaleLineDraft>) => {
    setSaleLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const next = { ...line, ...patch };
        const prod = products.find((p) => p.id === next.productoId);
        if (prod && (patch.productoId || patch.modalidad)) {
          if (next.modalidad === 'KILO' && (!allowsKilo || !prod.permiteFraccionado)) {
            next.modalidad = 'QUINTAL';
          }
          next.precioUnitario =
            next.modalidad === 'KILO' ? prod.precioKilo : prod.precioQuintal;
        }
        return next;
      })
    );
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await apiRequest<{ loan: InterBusinessLoan }>('/api/loans', {
        method: 'POST',
        body: {
          negocioDestinoId: loanDestId,
          productoId: loanProdId,
          cantidadQuintales: Number(loanQty),
          notas: loanNotes,
        },
        userId: currentUser.id,
        businessId: business.id,
      });
      setSuccess(
        `Préstamo ${res.loan.codigo} registrado: ${res.loan.cantidadPrestadaQuintales} qq enviados a ${res.loan.negocioDestinoNombre}. Los inventarios de ambos negocios se actualizaron sin afectar ventas ni compras.`
      );
      onToast?.({
        type: 'success',
        title: `Préstamo ${res.loan.codigo} emitido`,
        detail: `${res.loan.cantidadPrestadaQuintales} qq → ${res.loan.negocioDestinoNombre}`,
      });
      setShowLoanModal(false);
      setLoanNotes('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar préstamo');
    } finally {
      setBusy(false);
    }
  };

  const handleReturnLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await apiRequest<{ loan: InterBusinessLoan }>(
        `/api/loans/${returnTarget.id}/return`,
        {
          method: 'POST',
          body: { cantidadQuintales: Number(returnQty), nota: returnNota },
          userId: currentUser.id,
          businessId: business.id,
        }
      );
      setSuccess(
        `Devolución registrada en ${res.loan.codigo} (+${returnQty} qq). Quedan pendientes ${res.loan.cantidadPendienteQuintales} qq.`
      );
      onToast?.({
        type: 'success',
        title: `Devolución registrada (${res.loan.codigo})`,
        detail: `Pendiente: ${res.loan.cantidadPendienteQuintales} qq`,
      });
      setReturnTarget(null);
      setReturnQty('');
      setReturnNota('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al devolver préstamo');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInterSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await apiRequest<{ sale: SaleOrder; interDebt: InterBusinessDebt }>(
        '/api/inter-sales',
        {
          method: 'POST',
          body: {
            destinoNegocioId: saleDestId,
            items: saleLines,
            tipoPago: salePaymentCond,
            pagoInicial: Number(saleInitialPaid || 0),
            metodoPago: saleMethod,
            nota: saleNote,
          },
          userId: currentUser.id,
          businessId: business.id,
        }
      );
      setSuccess(
        `Venta ${res.sale.numero} registrada (${formatBs(res.sale.total)}). Se envió automáticamente a ${res.interDebt.deudorNombre} como compra pendiente de confirmar.`
      );
      onToast?.({
        type: 'success',
        title: `Venta enviada (${res.sale.numero})`,
        detail: `Pendiente de confirmar en ${res.interDebt.deudorNombre}`,
      });
      setShowInterSaleModal(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar venta entre negocios');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmIncoming = async (debt: InterBusinessDebt) => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await apiRequest<{ debt: InterBusinessDebt; purchase: Purchase }>(
        `/api/inter-debts/${debt.id}/confirm`,
        {
          method: 'POST',
          body: {},
          userId: currentUser.id,
          businessId: business.id,
        }
      );
      setSuccess(
        `Compra ${res.purchase.numero} confirmada. Se ingresó la mercadería al inventario de ${business.nombre} y se activó el saldo con ${debt.acreedorNombre} sin duplicar registros.`
      );
      onToast?.({
        type: 'success',
        title: `Ingreso confirmado (${res.purchase.numero})`,
        detail: `${debt.acreedorNombre} · ${formatBs(res.purchase.total)}`,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al confirmar compra entre negocios');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await apiRequest(`/api/inter-debts/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: { motivo: rejectReason || 'Rechazada / cancelada antes de confirmar ingreso' },
        userId: currentUser.id,
        businessId: business.id,
      });
      setSuccess(
        `Operación ${rejectTarget.referenciaDocumento} rechazada/anulada. El stock de ${rejectTarget.acreedorNombre} fue restaurado.`
      );
      onToast?.({
        type: 'info',
        title: `Operación rechazada (${rejectTarget.referenciaDocumento})`,
        detail: 'Stock restaurado en el negocio de origen.',
      });
      setRejectTarget(null);
      setRejectReason('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al rechazar operación');
    } finally {
      setBusy(false);
    }
  };

  const handlePayInterDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtTarget) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await apiRequest(`/api/inter-debts/${debtTarget.id}/pay`, {
        method: 'POST',
        body: {
          monto: Number(debtPayAmount),
          metodoPago: debtPayMethod,
          nota: debtPayNote,
        },
        userId: currentUser.id,
        businessId: business.id,
      });
      setSuccess(
        `Pago/reembolso registrado en ${debtTarget.referenciaDocumento}. Cuentas y cajas actualizadas en ambos negocios.`
      );
      onToast?.({
        type: 'success',
        title: `Reembolso registrado (${debtTarget.referenciaDocumento})`,
        detail: formatBs(Number(debtPayAmount)),
      });
      setDebtTarget(null);
      setDebtPayAmount('');
      setDebtPayNote('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar pago entre negocios');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Top Function Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-100">
            Préstamos y Operaciones Entre Negocios
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Dos módulos separados para operar entre{' '}
            <strong className="text-slate-700 dark:text-slate-200">DISTRIBUIDORA IAN</strong> (Daniela Oblitas Vega),{' '}
            <strong className="text-slate-700 dark:text-slate-200">Distribuidora Daniel</strong> (Daniel Airton Porcel Oblitas) y{' '}
            <strong className="text-slate-700 dark:text-slate-200">A&K</strong> (Kenssy Paula Porcel Oblitas) sin duplicar deudas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('PRESTAMOS')}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                tab === 'PRESTAMOS'
                  ? 'bg-white dark:bg-slate-900 text-[#15803D] dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              1. Préstamos de Mercadería ({activeLoansCount} activos)
            </button>
            <button
              type="button"
              onClick={() => setTab('CUENTAS')}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                tab === 'CUENTAS'
                  ? 'bg-white dark:bg-slate-900 text-[#15803D] dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              2. Deudas y Reembolsos ({openConfirmedCount}
              {pendingIncoming.length > 0 ? ` · ${pendingIncoming.length} por confirmar` : ''})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <InlineAlert variant="error" message={error} onDismiss={() => setError('')} />
      )}
      {success && (
        <InlineAlert variant="success" message={success} onDismiss={() => setSuccess('')} />
      )}

      {tab === 'PRESTAMOS' ? (
        <div className="space-y-5">
          {/* Function 1 Header + CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80">
            <div className="space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wide text-[#15803D] dark:text-emerald-400">
                Función 1 · Movimientos físicos de mercadería
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Registra quintales prestados entre depósitos y controla devoluciones parciales o totales (ej. prestar 10 qq, devolver 6 qq, quedan 4 qq pendientes) sin mezclarse con ventas ni generar deuda en dinero.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoanProdId(products[0]?.id || '');
                setLoanQty('10');
                setShowLoanModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Prestar Mercadería</span>
            </button>
          </div>

          {/* Loan KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Quintales que nos deben devolver
              </div>
              <div className="mt-1 font-mono tabular-nums font-bold text-2xl text-[#15803D] dark:text-emerald-400">
                {formatNumber(totalPorRecibirQq, 2)} qq
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Mercadería entregada por {business.nombre} pendiente de retorno
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Quintales que debemos devolver
              </div>
              <div className="mt-1 font-mono tabular-nums font-bold text-2xl text-amber-700 dark:text-amber-400">
                {formatNumber(totalPorDevolverQq, 2)} qq
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Mercadería recibida por {business.nombre} pendiente de devolver
              </div>
            </div>
          </div>

          {/* Loan Filter */}
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-slate-800 dark:text-slate-200">
              Registro de Préstamos y Devoluciones Parciales
            </h2>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setLoanFilter('ACTIVOS')}
                className={`px-3 py-1 rounded-md font-medium ${
                  loanFilter === 'ACTIVOS'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Pendientes ({activeLoansCount})
              </button>
              <button
                type="button"
                onClick={() => setLoanFilter('TODOS')}
                className={`px-3 py-1 rounded-md font-medium ${
                  loanFilter === 'TODOS'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Historial completo ({loans.length})
              </button>
            </div>
          </div>

          {visibleLoans.length === 0 ? (
            <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-10 text-center space-y-2">
              <ArrowLeftRight className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-display font-semibold text-sm">
                Sin préstamos en esta vista
              </div>
              <p className="text-xs text-slate-500">
                Los préstamos descuentan stock del negocio origen y generan obligación de devolución física en el receptor.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleLoans.map((loan) => {
                const isLender = loan.negocioOrigenId === business.id;
                const progressPct =
                  loan.cantidadPrestadaQuintales > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (loan.cantidadDevueltaQuintales / loan.cantidadPrestadaQuintales) * 100
                        )
                      )
                    : 0;
                return (
                  <div
                    key={loan.id}
                    className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-xs font-mono text-slate-500">
                          {loan.codigo} · {formatDateTime(loan.fecha)} ·{' '}
                          <span
                            className={`font-semibold ${
                              loan.estado === 'DEVUELTO'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {loan.estado.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                          {loan.productoNombre} ({loan.marca}) · {loan.presentacionKg} kg
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {isLender ? (
                            <>
                              <strong>Prestado a:</strong> {loan.negocioDestinoNombre} (nos deben devolver)
                            </>
                          ) : (
                            <>
                              <strong>Recibido de:</strong> {loan.negocioOrigenNombre} (debemos devolver)
                            </>
                          )}
                        </p>
                        {loan.notas && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">{loan.notas}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-5">
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Prestado</div>
                          <div className="font-bold text-sm">
                            {isPresentation25Kg(loan)
                              ? formatClosedStockWithEquivalence(loan.cantidadPrestadaQuintales, loan)
                              : `${loan.cantidadPrestadaQuintales} qq`}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Devuelto</div>
                          <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                            {isPresentation25Kg(loan)
                              ? formatClosedStockWithEquivalence(loan.cantidadDevueltaQuintales, loan)
                              : `${loan.cantidadDevueltaQuintales} qq`}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Pendiente</div>
                          <div className="font-bold text-base text-[#15803D] dark:text-emerald-400">
                            {isPresentation25Kg(loan)
                              ? formatClosedStockWithEquivalence(loan.cantidadPendienteQuintales, loan)
                              : `${loan.cantidadPendienteQuintales} qq`}
                          </div>
                        </div>

                        {loan.cantidadPendienteQuintales > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnTarget(loan);
                              setReturnQty(String(loan.cantidadPendienteQuintales));
                              setReturnNota('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Registrar Devolución</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Avance de devolución</span>
                        <span className="font-mono tabular-nums">{progressPct}% devuelto</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#15803D] dark:bg-emerald-500 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {loan.devoluciones.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                        <div className="font-semibold text-slate-600 dark:text-slate-300">
                          Historial de devoluciones parciales:
                        </div>
                        {loan.devoluciones.map((ret) => (
                          <div
                            key={ret.id}
                            className="flex items-center justify-between text-slate-500 dark:text-slate-400"
                          >
                            <span>
                              {formatDateTime(ret.fecha)} · {ret.nota} ({ret.usuarioNombre})
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                              +{ret.cantidadQuintales} qq
                              {isPresentation25Kg(loan)
                                ? ` (${formatQqNum(quintalesToBags25(ret.cantidadQuintales))} ${formatBagWord(quintalesToBags25(ret.cantidadQuintales))})`
                                : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Function 2 Header + CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wide text-[#15803D] dark:text-emerald-400">
                Función 2 · Ventas internas, compras pendientes de confirmar y reembolsos
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Al vender a otro de los 3 negocios, la operación llega automáticamente al comprador como{' '}
                <strong>Compra Pendiente de Confirmar</strong>; al confirmarla, ingresa a su inventario y activa el saldo sin duplicar registros ni deudas.
              </p>
            </div>
            <button
              type="button"
              onClick={openInterSaleModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Registrar Venta a Otro Negocio</span>
            </button>
          </div>

          {/* SECTION A: Incoming Pending Confirmation */}
          {pendingIncoming.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  Compras Pendientes de Confirmar ({pendingIncoming.length})
                </h2>
              </div>
              {pendingIncoming.map((debt) => (
                <div
                  key={debt.id}
                  className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-amber-800 dark:text-amber-300">
                        {debt.referenciaDocumento} · {formatDateTime(debt.fecha)} · PENDIENTE DE CONFIRMAR INGRESO
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                        Envío desde {debt.acreedorNombre} hacia {business.nombre}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{debt.concepto}</p>
                    </div>

                    <div className="text-left md:text-right font-mono tabular-nums shrink-0">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Total de compra interna
                      </div>
                      <div className="font-bold text-xl text-slate-900 dark:text-slate-100">
                        {formatBs(debt.montoTotal)}
                      </div>
                      {debt.montoPagado > 0 && (
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          Pago inicial: {formatBs(debt.montoPagado)} · Saldo: {formatBs(debt.saldoPendiente)}
                        </div>
                      )}
                    </div>
                  </div>

                  {debt.items && debt.items.length > 0 && (
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/50 overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                            <th className="py-2 px-3">Producto y Marca</th>
                            <th className="py-2 px-3 text-right">Cantidad</th>
                            <th className="py-2 px-3 text-right">Precio Unitario</th>
                            <th className="py-2 px-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {debt.items.map((it, idx) => (
                            <tr key={`${debt.id}_it_${idx}`}>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {it.productoNombre} ({it.marca}) · {it.presentacionKg} kg
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {it.modalidad === 'QUINTAL' && isPresentation25Kg(it)
                                  ? `${formatQqNum(it.cantidad)} qq (${formatQqNum(quintalesToBags25(it.cantidad))} ${formatBagWord(quintalesToBags25(it.cantidad))})`
                                  : `${it.cantidad} ${it.modalidad === 'KILO' ? 'kg' : 'qq'}`}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {formatBs(it.precioUnitario)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                {formatBs(it.subtotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectTarget(debt);
                        setRejectReason('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Rechazar</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleConfirmIncoming(debt)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirmar Ingreso al Inventario</span>
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* SECTION B: Outgoing Waiting Buyer Confirmation */}
          {pendingOutgoing.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <h2 className="font-display font-bold text-sm text-slate-800 dark:text-slate-200">
                  Ventas Enviadas Esperando Confirmación del Negocio Receptor ({pendingOutgoing.length})
                </h2>
              </div>
              {pendingOutgoing.map((debt) => (
                <div
                  key={debt.id}
                  className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono text-slate-500">
                        {debt.referenciaDocumento} · {formatDateTime(debt.fecha)} · ESPERANDO RECEPCIÓN EN {debt.deudorNombre}
                      </div>
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                        Venta a {debt.deudorNombre}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{debt.concepto}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-[11px] text-slate-500">Monto</div>
                        <div className="font-bold text-base text-slate-900 dark:text-slate-100">
                          {formatBs(debt.montoTotal)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(debt);
                          setRejectReason('Cancelada por el vendedor antes de confirmar recepción');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        Cancelar envío
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Confirmed Debt KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Nos deben otros negocios (confirmado)
              </div>
              <div className="mt-1 font-mono tabular-nums font-bold text-2xl text-[#15803D] dark:text-emerald-400">
                {formatBs(totalNosDebenBs)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Por ventas internas o pagos de proveedor cubiertos por {business.nombre}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Debemos a otros negocios (confirmado)
              </div>
              <div className="mt-1 font-mono tabular-nums font-bold text-2xl text-red-600 dark:text-red-400">
                {formatBs(totalDebemosBs)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Compras internas confirmadas y reembolsos pendientes
              </div>
            </div>
          </div>

          {/* Confirmed Filter */}
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-slate-800 dark:text-slate-200">
              Cuentas Confirmadas, Deudas y Reembolsos
            </h2>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setDebtFilter('ACTIVOS')}
                className={`px-3 py-1 rounded-md font-medium ${
                  debtFilter === 'ACTIVOS'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Con saldo ({openConfirmedCount})
              </button>
              <button
                type="button"
                onClick={() => setDebtFilter('TODOS')}
                className={`px-3 py-1 rounded-md font-medium ${
                  debtFilter === 'TODOS'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Todas ({confirmedDebts.length + rejectedDebts.length})
              </button>
            </div>
          </div>

          {/* SECTION C: Confirmed Debts & Reimbursements */}
          {visibleConfirmedDebts.length === 0 ? (
            <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-display font-semibold text-sm">
                Sin deudas o reembolsos confirmados en esta vista
              </div>
              <p className="text-xs text-slate-500">
                Cuando un negocio vende mercadería a otro o cubre una compra ante proveedor, la cuenta confirmada aparece aquí con sincronización automática de pagos.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleConfirmedDebts.map((debt) => {
                const weAreCreditor = debt.acreedorNegocioId === business.id;
                const isRejected = debt.confirmacionEstado === 'RECHAZADA';
                return (
                  <div
                    key={debt.id}
                    className={`bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-3 ${
                      isRejected ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-xs font-mono text-slate-500">
                          {debt.referenciaDocumento} · {debt.tipo.replace(/_/g, ' ')} ·{' '}
                          {formatDateTime(debt.fecha)}
                          {debt.confirmadoPor ? ` · Confirmado por ${debt.confirmadoPor}` : ''}
                          {isRejected ? ' · RECHAZADA' : ''}
                        </div>
                        <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                          {weAreCreditor
                            ? `Nos debe: ${debt.deudorNombre}`
                            : `Debemos a: ${debt.acreedorNombre}`}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{debt.concepto}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-5">
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Total</div>
                          <div className="font-semibold">{formatBs(debt.montoTotal)}</div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Pagado</div>
                          <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatBs(debt.montoPagado)}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="text-slate-500">Saldo</div>
                          <div
                            className={`font-bold text-base ${
                              debt.saldoPendiente > 0
                                ? weAreCreditor
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {isRejected
                              ? 'Anulada'
                              : debt.saldoPendiente > 0
                              ? formatBs(debt.saldoPendiente)
                              : 'Saldado'}
                          </div>
                        </div>

                        {!isRejected && debt.saldoPendiente > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDebtTarget(debt);
                              setDebtPayAmount(String(debt.saldoPendiente));
                              setDebtPayNote('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{weAreCreditor ? 'Registrar Cobro' : 'Pagar / Reembolsar'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {debt.items && debt.items.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Detalle mercadería: </span>
                        {debt.items
                          .map(
                            (it) =>
                              `${it.cantidad} ${it.modalidad === 'KILO' ? 'kg' : 'qq'} ${it.productoNombre} (${it.marca}) @ ${formatBs(it.precioUnitario)}`
                          )
                          .join(' · ')}
                      </div>
                    )}

                    {debt.abonos.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                        <div className="font-semibold text-slate-600 dark:text-slate-300">
                          Historial de pagos / reembolsos:
                        </div>
                        {debt.abonos.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between text-slate-500 dark:text-slate-400"
                          >
                            <span>
                              {formatDateTime(a.fecha)} · {a.metodoPago} · {a.nota} ({a.usuarioNombre})
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatBs(a.monto)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* New Loan Modal */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleCreateLoan}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg">Prestar Mercadería a Otro Negocio</h3>
            <p className="text-slate-500">
              Se descontará del inventario de {business.nombre} y se sumará al negocio receptor como préstamo pendiente de devolución física (no es venta ni genera deuda monetaria).
            </p>
            <div>
              <label className="block font-medium mb-1">Negocio receptor</label>
              <select
                value={loanDestId}
                onChange={(e) => setLoanDestId(e.target.value as BusinessId)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {otherBusinesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre} ({b.titular})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Producto en quintales cerrados</label>
              <select
                value={loanProdId}
                onChange={(e) => setLoanProdId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.marca}) · Disponible: {formatClosedStockWithEquivalence(p.quintalesCerrados, p)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Cantidad a prestar (quintales)</label>
              <input
                type="number"
                min={isPresentation25Kg(products.find((p) => p.id === loanProdId)) ? '0.5' : '1'}
                step={isPresentation25Kg(products.find((p) => p.id === loanProdId)) ? '0.5' : '1'}
                value={loanQty}
                onChange={(e) => setLoanQty(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              {(() => {
                const selectedProd = products.find((p) => p.id === loanProdId);
                if (selectedProd && isPresentation25Kg(selectedProd) && Number(loanQty || 0) > 0) {
                  return (
                    <p className="mt-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      {isValidHalfQuintal(Number(loanQty))
                        ? `= ${formatBagConversionSummary(Number(loanQty), selectedProd)}`
                        : 'Ingrese múltiplos de 0,5 qq (1 bolsa de 25 kg = 0,5 qq).'}
                    </p>
                  );
                }
                return null;
              })()}
            </div>
            <div>
              <label className="block font-medium mb-1">Observación</label>
              <input
                type="text"
                value={loanNotes}
                onChange={(e) => setLoanNotes(e.target.value)}
                placeholder="Ej. Reposición temporal hasta llegada de camión"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLoanModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
              >
                Confirmar Préstamo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Loan Return Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleReturnLoan}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg">
              Devolución de Préstamo · {returnTarget.codigo}
            </h3>
            <p className="text-slate-500">
              Producto: <strong>{returnTarget.productoNombre} ({returnTarget.marca})</strong> · Pendiente por devolver:{' '}
              <strong className="font-mono">
                {isPresentation25Kg(returnTarget)
                  ? formatClosedStockWithEquivalence(returnTarget.cantidadPendienteQuintales, returnTarget)
                  : `${returnTarget.cantidadPendienteQuintales} qq`}
              </strong>
            </p>
            <div>
              <label className="block font-medium mb-1">Cantidad devuelta ahora (quintales)</label>
              <input
                type="number"
                min={isPresentation25Kg(returnTarget) ? '0.5' : '1'}
                max={returnTarget.cantidadPendienteQuintales}
                step={isPresentation25Kg(returnTarget) ? '0.5' : '1'}
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              {isPresentation25Kg(returnTarget) && Number(returnQty || 0) > 0 && (
                <p className="mt-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                  {isValidHalfQuintal(Number(returnQty))
                    ? `= ${formatBagConversionSummary(Number(returnQty), returnTarget)}`
                    : 'Ingrese múltiplos de 0,5 qq.'}
                </p>
              )}
              {Number(returnQty || 0) > 0 && Number(returnQty) < returnTarget.cantidadPendienteQuintales && (
                <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                  Devolución parcial: quedarán pendientes{' '}
                  <strong>
                    {isPresentation25Kg(returnTarget)
                      ? formatClosedStockWithEquivalence(
                          Math.round((returnTarget.cantidadPendienteQuintales - Number(returnQty)) * 100) / 100,
                          returnTarget
                        )
                      : `${Math.round((returnTarget.cantidadPendienteQuintales - Number(returnQty)) * 100) / 100} qq`}
                  </strong>.
                </p>
              )}
            </div>
            <div>
              <label className="block font-medium mb-1">Nota</label>
              <input
                type="text"
                value={returnNota}
                onChange={(e) => setReturnNota(e.target.value)}
                placeholder="Ej. Primera entrega parcial de 6 quintales"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
              >
                Registrar Devolución
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inter-Business Sale Modal */}
      {showInterSaleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleCreateInterSale}
            className="animate-modal-in w-full max-w-2xl bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                  Registrar Venta a Otro Negocio
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Descuenta su stock ahora y envía la operación al negocio comprador como compra pendiente de confirmar ingreso al inventario.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Negocio comprador / receptor</label>
                <select
                  value={saleDestId}
                  onChange={(e) => setSaleDestId(e.target.value as BusinessId)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {otherBusinesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nombre} ({b.titular})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Condición de pago</label>
                <select
                  value={salePaymentCond}
                  onChange={(e) => setSalePaymentCond(e.target.value as PaymentCondition)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="CREDITO">Al crédito (a cuenta interna)</option>
                  <option value="PARCIAL">Con pago inicial parcial</option>
                  <option value="CONTADO">Al contado</option>
                </select>
              </div>
            </div>

            {/* Product lines */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Detalle de mercadería a vender
                </label>
                <button
                  type="button"
                  onClick={addSaleLine}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar producto</span>
                </button>
              </div>

              {saleLines.map((line, idx) => {
                const prod = products.find((p) => p.id === line.productoId);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] text-slate-500 mb-1">Producto</label>
                      <select
                        value={line.productoId}
                        onChange={(e) => updateSaleLine(idx, { productoId: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.marca}) · {formatClosedStockWithEquivalence(p.quintalesCerrados, p)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Modalidad</label>
                      <select
                        value={line.modalidad}
                        onChange={(e) =>
                          updateSaleLine(idx, { modalidad: e.target.value as 'QUINTAL' | 'KILO' })
                        }
                        className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="QUINTAL">Quintal</option>
                        {allowsKilo && prod?.permiteFraccionado && (
                          <option value="KILO">Kilo</option>
                        )}
                      </select>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Cantidad</label>
                      <input
                        type="number"
                        min={line.modalidad === 'KILO' || isPresentation25Kg(prod) ? '0.5' : '1'}
                        step={line.modalidad === 'KILO' || isPresentation25Kg(prod) ? '0.5' : '1'}
                        value={line.cantidad}
                        onChange={(e) => updateSaleLine(idx, { cantidad: Number(e.target.value) })}
                        required
                        className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                      />
                      {prod && line.modalidad === 'QUINTAL' && isPresentation25Kg(prod) && Number(line.cantidad || 0) > 0 && (
                        <div className="text-[10px] mt-0.5 font-mono text-emerald-700 dark:text-emerald-400">
                          {isValidHalfQuintal(line.cantidad)
                            ? `= ${formatBagConversionSummary(line.cantidad, prod)}`
                            : 'Múltiplos de 0,5'}
                        </div>
                      )}
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Precio (Bs)</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={line.precioUnitario}
                        onChange={(e) =>
                          updateSaleLine(idx, { precioUnitario: Number(e.target.value) })
                        }
                        required
                        className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                      />
                    </div>
                    <div className="col-span-12 sm:col-span-1 flex justify-end">
                      {saleLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSaleLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md"
                          title="Quitar línea"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {salePaymentCond === 'PARCIAL' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Pago inicial recibido (Bs)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    max={saleModalTotal}
                    value={saleInitialPaid}
                    onChange={(e) => setSaleInitialPaid(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Método</label>
                  <select
                    value={saleMethod}
                    onChange={(e) => setSaleMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="TRANSFERENCIA_QR">Transferencia / QR</option>
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="DEPOSITO">Depósito</option>
                  </select>
                </div>
              </div>
            )}

            {salePaymentCond === 'CONTADO' && (
              <div>
                <label className="block font-medium mb-1">Método de cobro</label>
                <select
                  value={saleMethod}
                  onChange={(e) => setSaleMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="TRANSFERENCIA_QR">Transferencia / QR</option>
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="DEPOSITO">Depósito</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-medium mb-1">Nota / detalle</label>
              <input
                type="text"
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
                placeholder="Ej. Lote de 30 qq separado del camión"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="font-mono tabular-nums">
                <span className="text-slate-500">Total venta interna: </span>
                <strong className="text-base text-[#15803D] dark:text-emerald-400">
                  {formatBs(saleModalTotal)}
                </strong>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowInterSaleModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy || saleLines.length === 0}
                  className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
                >
                  Enviar Venta para Confirmar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Reject Confirmation Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleRejectDebt}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg text-red-700 dark:text-red-400">
              Rechazar / Cancelar Operación · {rejectTarget.referenciaDocumento}
            </h3>
            <p className="text-slate-500">
              Se anulará el envío y se devolverá automáticamente la mercadería al inventario de{' '}
              <strong>{rejectTarget.acreedorNombre}</strong>.
            </p>
            <div>
              <label className="block font-medium mb-1">Motivo</label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
                placeholder="Ej. Cantidad incorrecta o mercadería no recibida"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Confirmar Rechazo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pay Inter-Business Debt Modal */}
      {debtTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handlePayInterDebt}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg">
              Pago / Reembolso · {debtTarget.referenciaDocumento}
            </h3>
            <p className="text-slate-500">
              {debtTarget.deudorNombre} → {debtTarget.acreedorNombre} · Saldo:{' '}
              <strong className="font-mono">{formatBs(debtTarget.saldoPendiente)}</strong>
            </p>
            <div>
              <label className="block font-medium mb-1">Monto (Bs)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={debtTarget.saldoPendiente}
                value={debtPayAmount}
                onChange={(e) => setDebtPayAmount(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Método</label>
              <select
                value={debtPayMethod}
                onChange={(e) => setDebtPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="TRANSFERENCIA_QR">Transferencia / QR</option>
                <option value="EFECTIVO">Efectivo</option>
                <option value="DEPOSITO">Depósito</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Nota</label>
              <input
                type="text"
                value={debtPayNote}
                onChange={(e) => setDebtPayNote(e.target.value)}
                placeholder="Ej. Reembolso parcial en efectivo"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDebtTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
              >
                Confirmar Pago
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
