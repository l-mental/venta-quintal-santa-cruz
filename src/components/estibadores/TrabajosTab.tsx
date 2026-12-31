import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Search,
  Lock,
  AlertTriangle,
  Users,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  EstibadorAccountType,
  EstibadoresWorkspace,
  EstibadorJobProduct,
  EstibadorJobType,
  EstibadorStoreId,
  EstibadorUnitType,
} from '../../types/estibadores.ts';
import {
  ESTIBADOR_JOB_TYPE_LABELS,
  ESTIBADOR_RATES,
  ESTIBADOR_STORES,
} from '../../types/estibadores.ts';
import {
  formatBsEst,
  formatShortDateEs,
  nowTimeHHMM,
  timeToMin,
  todayIso,
} from '../../lib/estibadoresApi.ts';
import { InlineAlert } from '../InlineAlert.tsx';

interface TrabajosTabProps {
  workspace: EstibadoresWorkspace;
  onCreateJob: (payload: {
    fecha: string;
    hora: string;
    tipoTrabajo: EstibadorJobType;
    cuentaTipo: EstibadorAccountType;
    cuentaNombre: string;
    unidadTipo: EstibadorUnitType;
    cantidad: number;
    responsable: string;
    productos: EstibadorJobProduct[];
    notas?: string;
  }) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
}

export function TrabajosTab({ workspace, onCreateJob, onDeleteJob }: TrabajosTabProps) {
  const { jobs, attendances, workers, catalog, closedDays } = workspace;

  const [fecha, setFecha] = useState(todayIso());
  const [hora, setHora] = useState(nowTimeHHMM());
  const [tipoTrabajo, setTipoTrabajo] = useState<EstibadorJobType>('DESCARGA_TIENDA');
  const [cuentaTipo, setCuentaTipo] = useState<EstibadorAccountType>('TIENDA');
  const [tienda, setTienda] = useState<EstibadorStoreId>('A&K');
  const [clienteExterno, setClienteExterno] = useState('');
  const [unidadTipo, setUnidadTipo] = useState<EstibadorUnitType>('QUINTAL');
  const [cantidad, setCantidad] = useState('');
  const [responsable, setResponsable] = useState('');
  const [notas, setNotas] = useState('');

  // Informative product picker
  const [prodSearch, setProdSearch] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<EstibadorJobProduct[]>([]);
  const [busy, setBusy] = useState(false);

  // Filters for history
  const [filterDate, setFilterDate] = useState('');
  const [filterAccount, setFilterAccount] = useState('');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const isDateClosed = closedDays.some((d) => d.fecha === fecha);

  const effectiveCuentaTipo: EstibadorAccountType =
    tipoTrabajo === 'TRABAJO_EXTERNO' ? 'EXTERNO' : cuentaTipo;

  const externalSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const a of workspace.accounts) {
      if (a.cuentaTipo === 'EXTERNO') names.add(a.cuentaNombre);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'es'));
  }, [workspace.accounts]);

  // Live preview of eligible workers at (fecha, hora)
  const preview = useMemo(() => {
    const qtyNum = Number(cantidad);
    const rate = ESTIBADOR_RATES[unidadTipo];
    const total = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.round(qtyNum * rate * 100) / 100 : 0;

    const jobMin = /^\d{2}:\d{2}$/.test(hora) ? timeToMin(hora) : -1;
    const workersById = new Map(workers.map((w) => [w.id, w]));
    const ids = new Set<string>();
    if (jobMin >= 0) {
      for (const att of attendances) {
        if (att.fecha !== fecha) continue;
        if (!workersById.has(att.workerId)) continue;
        const start = timeToMin(att.horaEntrada);
        const end = att.horaSalida ? timeToMin(att.horaSalida) : 24 * 60;
        if (jobMin >= start && jobMin <= end) ids.add(att.workerId);
      }
    }
    const eligible = Array.from(ids)
      .map((id) => workersById.get(id)!)
      .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'));
    const each = eligible.length > 0 && total > 0 ? total / eligible.length : 0;
    return { total, eligible, each };
  }, [cantidad, unidadTipo, fecha, hora, attendances, workers]);

  // Reusable informative products matching search
  const catalogMatches = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return catalog
      .filter((c) => c.categoria === 'MERCADERIA')
      .filter((c) => {
        if (q) return c.nombre.toLowerCase().includes(q);
        return effectiveCuentaTipo === 'EXTERNO' || c.origen === tienda;
      })
      .slice(0, 8);
  }, [catalog, prodSearch, effectiveCuentaTipo, tienda]);

  const addProduct = (item: { catalogItemId?: string; nombre: string; unidad?: string }) => {
    const clean = item.nombre.trim();
    if (!clean) return;
    if (selectedProducts.some((p) => p.nombre.toLowerCase() === clean.toLowerCase())) {
      setProdSearch('');
      return;
    }
    setSelectedProducts((prev) => [
      ...prev,
      {
        catalogItemId: item.catalogItemId,
        nombre: clean,
        unidad: item.unidad || (unidadTipo === 'QUINTAL' ? 'qq' : 'cajas'),
      },
    ]);
    setProdSearch('');
  };

  const handleTipoChange = (val: EstibadorJobType) => {
    setTipoTrabajo(val);
    if (val === 'TRABAJO_EXTERNO') {
      setCuentaTipo('EXTERNO');
    } else if (cuentaTipo === 'EXTERNO') {
      setCuentaTipo('TIENDA');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateJob({
        fecha,
        hora,
        tipoTrabajo,
        cuentaTipo: effectiveCuentaTipo,
        cuentaNombre: effectiveCuentaTipo === 'EXTERNO' ? clienteExterno.trim() : tienda,
        unidadTipo,
        cantidad: Number(cantidad),
        responsable: responsable.trim(),
        productos: selectedProducts,
        notas: notas.trim() || undefined,
      });
      setCantidad('');
      setSelectedProducts([]);
      setNotas('');
      setHora(nowTimeHHMM());
      if (effectiveCuentaTipo === 'EXTERNO') setClienteExterno('');
    } finally {
      setBusy(false);
    }
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (filterDate && j.fecha !== filterDate) return false;
      if (filterAccount && j.cuentaNombre !== filterAccount) return false;
      return true;
    });
  }, [jobs, filterDate, filterAccount]);

  const accountNames = useMemo(
    () => workspace.accounts.map((a) => a.cuentaNombre),
    [workspace.accounts]
  );

  return (
    <div className="space-y-6">
      {/* Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
              Registrar Nuevo Trabajo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tarifas del grupo completo: <strong className="text-slate-700 dark:text-slate-200">Bs 1,20</strong> por quintal ·{' '}
              <strong className="text-slate-700 dark:text-slate-200">Bs 0,50</strong> por caja, paquete o liviano.
            </p>
          </div>
          {isDateClosed && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Jornada cerrada</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fecha
            </label>
            <input
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Hora del trabajo
            </label>
            <input
              type="time"
              required
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tipo de trabajo
            </label>
            <select
              value={tipoTrabajo}
              onChange={(e) => handleTipoChange(e.target.value as EstibadorJobType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(ESTIBADOR_JOB_TYPE_LABELS) as EstibadorJobType[]).map((k) => (
                <option key={k} value={k}>
                  {ESTIBADOR_JOB_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              ¿A quién corresponde?
            </label>
            <select
              value={effectiveCuentaTipo}
              disabled={tipoTrabajo === 'TRABAJO_EXTERNO'}
              onChange={(e) => setCuentaTipo(e.target.value as EstibadorAccountType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100 disabled:opacity-70"
            >
              <option value="TIENDA">Una de las 3 tiendas</option>
              <option value="EXTERNO">Cliente / negocio externo</option>
            </select>
          </div>

          <div>
            {effectiveCuentaTipo === 'TIENDA' ? (
              <>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tienda
                </label>
                <select
                  value={tienda}
                  onChange={(e) => setTienda(e.target.value as EstibadorStoreId)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
                >
                  {ESTIBADOR_STORES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nombre cliente / negocio externo
                </label>
                <input
                  type="text"
                  required
                  list="estibadores-externos-list"
                  value={clienteExterno}
                  onChange={(e) => setClienteExterno(e.target.value)}
                  placeholder="Ej. Panadería El Trigal"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
                />
                <datalist id="estibadores-externos-list">
                  {externalSuggestions.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </>
            )}
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Unidad y tarifa
            </label>
            <select
              value={unidadTipo}
              onChange={(e) => setUnidadTipo(e.target.value as EstibadorUnitType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            >
              <option value="QUINTAL">Quintal (Bs 1,20 c/u)</option>
              <option value="CAJA_PAQUETE">Caja / paquete (Bs 0,50 c/u)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Cantidad
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              required
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder={unidadTipo === 'QUINTAL' ? 'Ej. 50' : 'Ej. 40'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Responsable del trabajo
            </label>
            <input
              type="text"
              required
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              placeholder="Ej. Daniela Oblitas / Encargado A&K / Don Roberto"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notas (opcional)
            </label>
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Placa del camión o detalle breve"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Informative Product Selector */}
        <div className="rounded-xl border border-slate-200/80 dark:border-emerald-950/70 bg-slate-50/70 dark:bg-[#0d1511] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Productos (solo informativo — no descuenta stock ni genera ventas)
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Los productos nuevos se guardan para reutilizarlos
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && prodSearch.trim()) {
                    e.preventDefault();
                    addProduct({ nombre: prodSearch });
                  }
                }}
                placeholder="Buscar o escribir producto (ej. Harina 000, Azúcar Guabirá)..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              disabled={!prodSearch.trim()}
              onClick={() => addProduct({ nombre: prodSearch })}
              className="px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#131d17] text-[#146C38] dark:text-emerald-300 text-xs font-semibold disabled:opacity-50 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
            >
              + Agregar producto
            </button>
          </div>

          {catalogMatches.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {catalogMatches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    addProduct({
                      catalogItemId: item.id,
                      nombre: item.nombre,
                      unidad: item.unidadSugerida,
                    })
                  }
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#131d17] border border-slate-200 dark:border-emerald-950/80 hover:border-emerald-400 text-slate-700 dark:text-slate-300 transition-colors"
                >
                  + {item.nombre}
                </button>
              ))}
            </div>
          )}

          {selectedProducts.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedProducts.map((p) => (
                <span
                  key={p.nombre}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-[#146C38] dark:text-emerald-300"
                >
                  <span>{p.nombre}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedProducts((prev) => prev.filter((x) => x.nombre !== p.nombre))
                    }
                    className="hover:text-red-600"
                    aria-label={`Quitar ${p.nombre}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Calculation Preview */}
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#146C38] dark:text-emerald-300 flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              <span>
                Vista previa de reparto a las {hora || '--:--'} del {formatShortDateEs(fecha)}
              </span>
            </div>
            {preview.eligible.length > 0 ? (
              <div className="text-xs text-slate-700 dark:text-slate-300">
                <strong>{preview.eligible.length} presente(s):</strong>{' '}
                {preview.eligible.map((w) => w.nombreCompleto.split(' ')[0]).join(', ')}
              </div>
            ) : (
              <div className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  No hay estibadores marcados como presentes a las {hora}. Registra su asistencia primero.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total grupo</div>
              <div className="font-display font-bold text-xl tabular-nums text-slate-900 dark:text-slate-100">
                {formatBsEst(preview.total)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Por estibador</div>
              <div className="font-display font-bold text-xl tabular-nums text-[#146C38] dark:text-emerald-400">
                {formatBsEst(preview.each)}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || isDateClosed}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#0F532B] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Guardar Trabajo</span>
            </button>
          </div>
        </div>

        {isDateClosed && (
          <InlineAlert
            variant="warning"
            message={`La jornada del ${formatShortDateEs(fecha)} está cerrada. Para registrar un trabajo en esta fecha debes reabrirla en Resumen General.`}
          />
        )}
      </form>

      {/* Jobs History */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-emerald-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Trabajos Registrados ({filteredJobs.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            />
            <select
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            >
              <option value="">Todas las cuentas</option>
              {accountNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            {(filterDate || filterAccount) && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate('');
                  setFilterAccount('');
                }}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-emerald-950/50">
          {filteredJobs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay trabajos registrados con este filtro.
            </div>
          ) : (
            filteredJobs.map((job) => {
              const isExpanded = expandedJobId === job.id;
              return (
                <div key={job.id} className="px-5 py-3.5 hover:bg-slate-50/50 dark:hover:bg-emerald-950/15">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
                          {job.codigo}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatShortDateEs(job.fecha)} · {job.hora}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-[#146C38] dark:text-emerald-400">
                          {job.cuentaNombre}
                        </span>
                        {job.jornadaCerrada && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Lock className="w-3 h-3" /> Cerrado
                          </span>
                        )}
                        {job.sinParticipantes && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="w-3 h-3" /> Sin presentes
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {ESTIBADOR_JOB_TYPE_LABELS[job.tipoTrabajo]}
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          {' '}
                          · {job.cantidad} {job.unidadTipo === 'QUINTAL' ? 'qq' : 'cajas/paq.'} (
                          {formatBsEst(job.tarifaUnitaria)} c/u)
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Responsable: {job.responsable}
                        {job.productos.length > 0 && (
                          <span> · Ref: {job.productos.map((p) => p.nombre).join(', ')}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-display font-bold text-base tabular-nums text-slate-900 dark:text-slate-100">
                          {formatBsEst(job.totalBs)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {job.participantes.length} estibador(es)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-emerald-950/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
                        aria-label="Ver reparto"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      {!job.jornadaCerrada && (
                        <button
                          type="button"
                          onClick={() => onDeleteJob(job.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          aria-label="Eliminar trabajo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-emerald-950/50 text-xs space-y-2">
                      {job.notas && (
                        <div className="text-slate-600 dark:text-slate-300">
                          <strong>Nota:</strong> {job.notas}
                        </div>
                      )}
                      {job.participantes.length === 0 ? (
                        <div className="text-amber-700 dark:text-amber-300">
                          Ningún trabajador tenía turno activo a las {job.hora} del{' '}
                          {formatShortDateEs(job.fecha)}.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {job.participantes.map((p) => (
                            <div
                              key={p.workerId}
                              className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50"
                            >
                              <span className="truncate text-slate-800 dark:text-slate-200">
                                {p.workerNombre}
                              </span>
                              <span className="font-semibold tabular-nums text-[#146C38] dark:text-emerald-400 ml-2">
                                {formatBsEst(p.montoBs)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
