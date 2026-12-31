import React, { useEffect, useMemo, useState } from 'react';
import { Ship, Calculator, Repeat, ArrowDownToLine, Check } from 'lucide-react';
import { apiRequest, type WorkspaceData } from '../lib/api.ts';
import {
  convertCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
} from '../lib/format.ts';
import type { CurrencyCode, ExchangeRates, ImportSimulation } from '../types.ts';
import type { ToastMessage } from '../lib/notifications.ts';

interface ImportsArgentinaViewProps {
  data: WorkspaceData;
  exchangeRates: ExchangeRates;
  onUpdateExchangeRates: (next: { usdToBob: number; usdToArs: number }) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast?: (toast: Omit<ToastMessage, 'id'>) => void;
}

const CURRENCIES: Array<{ code: CurrencyCode; label: string; short: string }> = [
  { code: 'BOB', label: 'Bolivianos (Bs)', short: 'Bs' },
  { code: 'USD', label: 'Dólar (USD)', short: 'USD' },
  { code: 'ARS', label: 'Peso Argentino (ARS)', short: 'ARS' },
];

export function ImportsArgentinaView({
  data,
  exchangeRates,
  onUpdateExchangeRates,
  onRefresh,
  onToast,
}: ImportsArgentinaViewProps) {
  const { business, currentUser, importSimulations } = data;

  // Global display currency across the whole Imports module
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem('abarrotes_import_currency');
      if (saved === 'BOB' || saved === 'USD' || saved === 'ARS') return saved;
    } catch {
      // ignore
    }
    return 'BOB';
  });

  useEffect(() => {
    try {
      localStorage.setItem('abarrotes_import_currency', displayCurrency);
    } catch {
      // ignore
    }
  }, [displayCurrency]);

  // History conversion basis: current global TC vs saved simulation TC
  const [historyRateMode, setHistoryRateMode] = useState<'ACTUAL' | 'GUARDADO'>('ACTUAL');

  // Form text fields
  const [proveedorArgentina, setProveedorArgentina] = useState('Molinos Río de la Plata · Salta');
  const [productoNombre, setProductoNombre] = useState('Harina 000 (50 kg)');
  const [cantidadQuintales, setCantidadQuintales] = useState('250');

  // Local editable exchange rates synchronized with global header
  const [rateBobInput, setRateBobInput] = useState(String(exchangeRates.usdToBob));
  const [rateArsInput, setRateArsInput] = useState(String(exchangeRates.usdToArs));
  const [savingRates, setSavingRates] = useState(false);

  useEffect(() => {
    setRateBobInput(String(exchangeRates.usdToBob));
    setRateArsInput(String(exchangeRates.usdToArs));
  }, [exchangeRates.usdToBob, exchangeRates.usdToArs]);

  // Per-expense currency & value (auto-converted dynamically when user switches currency!)
  const [fobValue, setFobValue] = useState('23.80');
  const [fobCurrency, setFobCurrency] = useState<CurrencyCode>('USD');

  const [fleteValue, setFleteValue] = useState('5400');
  const [fleteCurrency, setFleteCurrency] = useState<CurrencyCode>('BOB');

  const [aduanaValue, setAduanaValue] = useState('3200');
  const [aduanaCurrency, setAduanaCurrency] = useState<CurrencyCode>('BOB');

  const [estibajeValue, setEstibajeValue] = useState('1100');
  const [estibajeCurrency, setEstibajeCurrency] = useState<CurrencyCode>('BOB');

  const [otrosValue, setOtrosValue] = useState('500');
  const [otrosCurrency, setOtrosCurrency] = useState<CurrencyCode>('BOB');

  const [busy, setBusy] = useState(false);

  const activeRates = useMemo(() => {
    const usdToBob = Number(rateBobInput) > 0 ? Number(rateBobInput) : exchangeRates.usdToBob;
    const usdToArs = Number(rateArsInput) > 0 ? Number(rateArsInput) : exchangeRates.usdToArs;
    return { usdToBob, usdToArs };
  }, [rateBobInput, rateArsInput, exchangeRates.usdToBob, exchangeRates.usdToArs]);

  const ratesDirty =
    Math.abs(activeRates.usdToBob - exchangeRates.usdToBob) > 0.001 ||
    Math.abs(activeRates.usdToArs - exchangeRates.usdToArs) > 0.001;

  // Dynamic converter when toggling an input field's currency
  const switchFieldCurrency = (
    currentVal: string,
    from: CurrencyCode,
    to: CurrencyCode,
    setVal: (v: string) => void,
    setCur: (c: CurrencyCode) => void
  ) => {
    if (from === to) return;
    const num = Number(currentVal);
    if (Number.isFinite(num) && num !== 0) {
      const converted = convertCurrency(num, from, to, activeRates);
      setVal(converted.toFixed(2));
    }
    setCur(to);
  };

  // Switch ALL expense fields together to a single currency
  const applyCurrencyToAllFields = (target: CurrencyCode) => {
    switchFieldCurrency(fobValue, fobCurrency, target, setFobValue, setFobCurrency);
    switchFieldCurrency(fleteValue, fleteCurrency, target, setFleteValue, setFleteCurrency);
    switchFieldCurrency(aduanaValue, aduanaCurrency, target, setAduanaValue, setAduanaCurrency);
    switchFieldCurrency(
      estibajeValue,
      estibajeCurrency,
      target,
      setEstibajeValue,
      setEstibajeCurrency
    );
    switchFieldCurrency(otrosValue, otrosCurrency, target, setOtrosValue, setOtrosCurrency);
    setDisplayCurrency(target);
  };

  const handleSaveRatesInline = async () => {
    setSavingRates(true);
    try {
      await onUpdateExchangeRates(activeRates);
    } finally {
      setSavingRates(false);
    }
  };

  const qty = Math.max(1, Number(cantidadQuintales || 1));

  // Canonical calculations in BOB, USD, and ARS
  const fobUnitUsd = convertCurrency(Number(fobValue || 0), fobCurrency, 'USD', activeRates);
  const fobTotalBs = qty * convertCurrency(Number(fobValue || 0), fobCurrency, 'BOB', activeRates);
  const fleteBs = convertCurrency(Number(fleteValue || 0), fleteCurrency, 'BOB', activeRates);
  const aduanaBs = convertCurrency(Number(aduanaValue || 0), aduanaCurrency, 'BOB', activeRates);
  const estibajeBs = convertCurrency(
    Number(estibajeValue || 0),
    estibajeCurrency,
    'BOB',
    activeRates
  );
  const otrosBs = convertCurrency(Number(otrosValue || 0), otrosCurrency, 'BOB', activeRates);

  const gastosBs = fleteBs + aduanaBs + estibajeBs + otrosBs;
  const costoTotalBs = fobTotalBs + gastosBs;
  const costoPorQuintalBs = costoTotalBs / qty;

  const toView = (amountBs: number, target: CurrencyCode = displayCurrency) =>
    convertCurrency(amountBs, 'BOB', target, activeRates);

  const renderEquivalents = (val: string, cur: CurrencyCode) => {
    const num = Number(val || 0);
    const others = (['BOB', 'USD', 'ARS'] as CurrencyCode[]).filter((c) => c !== cur);
    return (
      <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
        ≈ {others.map((c) => formatCurrency(convertCurrency(num, cur, c, activeRates), c)).join(' · ')}
      </div>
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/imports/simulate', {
        method: 'POST',
        body: {
          proveedorArgentina,
          productoNombre,
          cantidadQuintales: qty,
          precioFobUsd: fobUnitUsd,
          tipoCambioBs: activeRates.usdToBob,
          tipoCambioArsPorUsd: activeRates.usdToArs,
          fleteInternacionalBs: fleteBs,
          aduanaDespachanteBs: aduanaBs,
          estibajeDescargaBs: estibajeBs,
          otrosGastosBs: otrosBs,
          monedaFob: fobCurrency,
          monedaFlete: fleteCurrency,
          monedaAduana: aduanaCurrency,
          monedaEstibaje: estibajeCurrency,
          monedaOtros: otrosCurrency,
        },
        userId: currentUser.id,
        businessId: business.id,
      });

      if (ratesDirty) {
        await onUpdateExchangeRates(activeRates);
      }

      onToast?.({
        type: 'success',
        title: 'Costeo de importación guardado',
        detail: `${productoNombre} · ${formatCurrency(toView(costoPorQuintalBs), displayCurrency)} / qq`,
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const loadSimulationIntoForm = (sim: ImportSimulation) => {
    const simRates = {
      usdToBob: sim.tipoCambioBs > 0 ? sim.tipoCambioBs : activeRates.usdToBob,
      usdToArs:
        sim.tipoCambioArsPorUsd && sim.tipoCambioArsPorUsd > 0
          ? sim.tipoCambioArsPorUsd
          : activeRates.usdToArs,
    };
    setProveedorArgentina(sim.proveedorArgentina);
    setProductoNombre(sim.productoNombre);
    setCantidadQuintales(String(sim.cantidadQuintales));

    const fCur = sim.monedaFob || 'USD';
    setFobCurrency(fCur);
    setFobValue(convertCurrency(sim.precioFobUsd, 'USD', fCur, simRates).toFixed(2));

    const flCur = sim.monedaFlete || 'BOB';
    setFleteCurrency(flCur);
    setFleteValue(convertCurrency(sim.fleteInternacionalBs, 'BOB', flCur, simRates).toFixed(2));

    const adCur = sim.monedaAduana || 'BOB';
    setAduanaCurrency(adCur);
    setAduanaValue(convertCurrency(sim.aduanaDespachanteBs, 'BOB', adCur, simRates).toFixed(2));

    const esCur = sim.monedaEstibaje || 'BOB';
    setEstibajeCurrency(esCur);
    setEstibajeValue(convertCurrency(sim.estibajeDescargaBs, 'BOB', esCur, simRates).toFixed(2));

    const otCur = sim.monedaOtros || 'BOB';
    setOtrosCurrency(otCur);
    setOtrosValue(convertCurrency(sim.otrosGastosBs, 'BOB', otCur, simRates).toFixed(2));

    onToast?.({
      type: 'info',
      title: 'Simulación cargada',
      detail: `${sim.productoNombre} (${sim.cantidadQuintales} qq)`,
    });
  };

  const bobPerArs = activeRates.usdToBob / activeRates.usdToArs;
  const arsPerBob = activeRates.usdToArs / activeRates.usdToBob;

  return (
    <div className="space-y-6">
      {/* Header + Global Currency Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#15803D] dark:text-emerald-400">
            Módulo Ampliable · Conversión Dinámica USD / ARS / Bs
          </div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-100 mt-0.5">
            Importaciones desde Argentina (Costeo en Depósito)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cambia cualquier gasto o el resumen completo entre Dólar (USD), Peso Argentino (ARS) y Bolivianos (Bs) usando el tipo de cambio activo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ver todo en:
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setDisplayCurrency(c.code)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  displayCurrency === c.code
                    ? 'bg-[#15803D] text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                {c.code === 'BOB' ? 'Bs (BOB)' : c.code}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => applyCurrencyToAllFields(displayCurrency)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
            title="Convertir todos los campos de gastos a la moneda seleccionada"
          >
            <Repeat className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
            <span>Convertir gastos a {displayCurrency === 'BOB' ? 'Bs' : displayCurrency}</span>
          </button>
        </div>
      </div>

      {/* Synced Exchange Rate Strip */}
      <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              1 USD =
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={rateBobInput}
              onChange={(e) => setRateBobInput(e.target.value)}
              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums font-semibold"
            />
            <span className="font-semibold text-slate-600 dark:text-slate-300">Bs</span>
          </div>

          <div className="flex items-center gap-2">
            <label className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              1 USD =
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={rateArsInput}
              onChange={(e) => setRateArsInput(e.target.value)}
              className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums font-semibold"
            />
            <span className="font-semibold text-slate-600 dark:text-slate-300">ARS</span>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            1 Bs = {formatNumber(arsPerBob, 2)} ARS · 1.000 ARS = {formatNumber(bobPerArs * 1000, 2)} Bs
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveRatesInline}
          disabled={savingRates || !ratesDirty}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap self-start xl:self-auto ${
            ratesDirty
              ? 'bg-[#15803D] hover:bg-[#166534] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          <span>{savingRates ? 'Actualizando...' : ratesDirty ? 'Aplicar y guardar en barra superior' : 'Sincronizado con barra superior'}</span>
        </button>
      </div>

      {/* Main Calculator Form */}
      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-7 bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Proveedor en Argentina</label>
            <input
              type="text"
              value={proveedorArgentina}
              onChange={(e) => setProveedorArgentina(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Producto a Importar</label>
            <input
              type="text"
              value={productoNombre}
              onChange={(e) => setProductoNombre(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Cantidad de Quintales</label>
              <input
                type="number"
                min="1"
                value={cantidadQuintales}
                onChange={(e) => setCantidadQuintales(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Precio FOB Origen (por quintal)</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  value={fobValue}
                  onChange={(e) => setFobValue(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                />
                <select
                  value={fobCurrency}
                  onChange={(e) =>
                    switchFieldCurrency(
                      fobValue,
                      fobCurrency,
                      e.target.value as CurrencyCode,
                      setFobValue,
                      setFobCurrency
                    )
                  }
                  className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                >
                  <option value="USD">USD</option>
                  <option value="ARS">ARS</option>
                  <option value="BOB">Bs</option>
                </select>
              </div>
              {renderEquivalents(fobValue, fobCurrency)}
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Flete Internacional / Transporte</label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.01"
                value={fleteValue}
                onChange={(e) => setFleteValue(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
              />
              <select
                value={fleteCurrency}
                onChange={(e) =>
                  switchFieldCurrency(
                    fleteValue,
                    fleteCurrency,
                    e.target.value as CurrencyCode,
                    setFleteValue,
                    setFleteCurrency
                  )
                }
                className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="BOB">Bs</option>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </div>
            {renderEquivalents(fleteValue, fleteCurrency)}
          </div>

          <div>
            <label className="block font-medium mb-1">Aduana y Despachante</label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.01"
                value={aduanaValue}
                onChange={(e) => setAduanaValue(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
              />
              <select
                value={aduanaCurrency}
                onChange={(e) =>
                  switchFieldCurrency(
                    aduanaValue,
                    aduanaCurrency,
                    e.target.value as CurrencyCode,
                    setAduanaValue,
                    setAduanaCurrency
                  )
                }
                className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="BOB">Bs</option>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </div>
            {renderEquivalents(aduanaValue, aduanaCurrency)}
          </div>

          <div>
            <label className="block font-medium mb-1">Estibaje y Descarga</label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.01"
                value={estibajeValue}
                onChange={(e) => setEstibajeValue(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
              />
              <select
                value={estibajeCurrency}
                onChange={(e) =>
                  switchFieldCurrency(
                    estibajeValue,
                    estibajeCurrency,
                    e.target.value as CurrencyCode,
                    setEstibajeValue,
                    setEstibajeCurrency
                  )
                }
                className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="BOB">Bs</option>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </div>
            {renderEquivalents(estibajeValue, estibajeCurrency)}
          </div>

          <div>
            <label className="block font-medium mb-1">Otros Gastos</label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.01"
                value={otrosValue}
                onChange={(e) => setOtrosValue(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
              />
              <select
                value={otrosCurrency}
                onChange={(e) =>
                  switchFieldCurrency(
                    otrosValue,
                    otrosCurrency,
                    e.target.value as CurrencyCode,
                    setOtrosValue,
                    setOtrosCurrency
                  )
                }
                className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              >
                <option value="BOB">Bs</option>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </div>
            {renderEquivalents(otrosValue, otrosCurrency)}
          </div>
        </div>

        {/* Summary Card with 3-Currency Comparison */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Calculator className="w-4 h-4 text-[#15803D]" />
              <span>Resultado Puesto en Depósito</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">
              {displayCurrency === 'BOB' ? 'Bs' : displayCurrency}
            </span>
          </div>

          <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex justify-between">
              <span className="text-slate-500">Mercadería FOB ({qty} qq):</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatCurrency(toView(fobTotalBs), displayCurrency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Gastos (Flete + Aduana + Estibaje + Otros):</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatCurrency(toView(gastosBs), displayCurrency)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm pt-1">
              <span>Costo Total Lote:</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(toView(costoTotalBs), displayCurrency)}
              </span>
            </div>
          </div>

          <div>
            <div className="text-slate-500">Costo Real por Quintal en Depósito</div>
            <div className="font-mono tabular-nums font-bold text-2xl text-[#15803D] dark:text-emerald-400 mt-1">
              {formatCurrency(toView(costoPorQuintalBs), displayCurrency)} / qq
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              Ref. por kg (50 kg): {formatCurrency(toView(costoPorQuintalBs / 50), displayCurrency)} / kg
            </div>
          </div>

          {/* Comparative 3-currency breakdown table */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 px-2.5">Concepto</th>
                  <th className="py-2 px-2 text-right">Bs</th>
                  <th className="py-2 px-2 text-right">USD</th>
                  <th className="py-2 px-2.5 text-right">ARS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                <tr>
                  <td className="py-1.5 px-2.5 font-sans text-slate-600 dark:text-slate-300">FOB</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(fobTotalBs, 2)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(toView(fobTotalBs, 'USD'), 2)}</td>
                  <td className="py-1.5 px-2.5 text-right">{formatNumber(toView(fobTotalBs, 'ARS'), 0)}</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-2.5 font-sans text-slate-600 dark:text-slate-300">Gastos</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(gastosBs, 2)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(toView(gastosBs, 'USD'), 2)}</td>
                  <td className="py-1.5 px-2.5 text-right">{formatNumber(toView(gastosBs, 'ARS'), 0)}</td>
                </tr>
                <tr className="font-semibold bg-emerald-50/40 dark:bg-emerald-950/20">
                  <td className="py-1.5 px-2.5 font-sans text-slate-800 dark:text-slate-100">Total</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(costoTotalBs, 2)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(toView(costoTotalBs, 'USD'), 2)}</td>
                  <td className="py-1.5 px-2.5 text-right">{formatNumber(toView(costoTotalBs, 'ARS'), 0)}</td>
                </tr>
                <tr className="font-bold text-[#15803D] dark:text-emerald-400">
                  <td className="py-1.5 px-2.5 font-sans">Por qq</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(costoPorQuintalBs, 2)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNumber(toView(costoPorQuintalBs, 'USD'), 2)}</td>
                  <td className="py-1.5 px-2.5 text-right">{formatNumber(toView(costoPorQuintalBs, 'ARS'), 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
          >
            <Ship className="w-4 h-4" />
            <span>{busy ? 'Guardando...' : 'Guardar Simulación de Costeo'}</span>
          </button>
        </div>
      </form>

      {/* History Table with Dynamic Currency & Rate Toggle */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-display font-bold text-base">
            Historial de Costeos de Importación ({importSimulations.length})
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Convertir historial con:</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setHistoryRateMode('ACTUAL')}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  historyRateMode === 'ACTUAL'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                TC Actual
              </button>
              <button
                type="button"
                onClick={() => setHistoryRateMode('GUARDADO')}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  historyRateMode === 'GUARDADO'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                TC Guardado
              </button>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Proveedor y Producto</th>
                <th className="py-3 px-4 text-right">Quintales</th>
                <th className="py-3 px-4 text-right">FOB / qq</th>
                <th className="py-3 px-4 text-right">Gastos</th>
                <th className="py-3 px-4 text-right">Costo Total</th>
                <th className="py-3 px-4 text-right">Costo / Quintal</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {importSimulations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Sin simulaciones registradas para {business.nombre}.
                  </td>
                </tr>
              ) : (
                importSimulations.map((sim) => {
                  const rowRates =
                    historyRateMode === 'GUARDADO'
                      ? {
                          usdToBob: sim.tipoCambioBs > 0 ? sim.tipoCambioBs : activeRates.usdToBob,
                          usdToArs:
                            sim.tipoCambioArsPorUsd && sim.tipoCambioArsPorUsd > 0
                              ? sim.tipoCambioArsPorUsd
                              : activeRates.usdToArs,
                        }
                      : activeRates;

                  const simGastosBs =
                    sim.fleteInternacionalBs +
                    sim.aduanaDespachanteBs +
                    sim.estibajeDescargaBs +
                    sim.otrosGastosBs;
                  const simFobDisplay = convertCurrency(
                    sim.precioFobUsd,
                    'USD',
                    displayCurrency,
                    rowRates
                  );
                  const simGastosDisplay = convertCurrency(
                    simGastosBs,
                    'BOB',
                    displayCurrency,
                    rowRates
                  );
                  const simTotalDisplay = convertCurrency(
                    sim.costoTotalBs,
                    'BOB',
                    displayCurrency,
                    rowRates
                  );
                  const simUnitDisplay = convertCurrency(
                    sim.costoPorQuintalBs,
                    'BOB',
                    displayCurrency,
                    rowRates
                  );

                  return (
                    <tr key={sim.id}>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                        <div>{formatDate(sim.fecha)}</div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-400">
                          TC {formatNumber(sim.tipoCambioBs, 2)} Bs · {formatNumber(sim.tipoCambioArsPorUsd || activeRates.usdToArs, 0)} ARS
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {sim.productoNombre}
                        </div>
                        <div className="text-[11px] text-slate-500">{sim.proveedorArgentina}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {sim.cantidadQuintales} qq
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatCurrency(simFobDisplay, displayCurrency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatCurrency(simGastosDisplay, displayCurrency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatCurrency(simTotalDisplay, displayCurrency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-emerald-400">
                        {formatCurrency(simUnitDisplay, displayCurrency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => loadSimulationIntoForm(sim)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium"
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                          <span>Cargar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
