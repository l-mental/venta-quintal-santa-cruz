import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  EstibadorCatalogCategory,
  EstibadoresWorkspace,
  EstibadorStoreId,
} from '../../types/estibadores.ts';
import { ESTIBADOR_STORES } from '../../types/estibadores.ts';
import { formatBsEst } from '../../lib/estibadoresApi.ts';
import { InlineAlert } from '../InlineAlert.tsx';

interface CatalogoTabProps {
  workspace: EstibadoresWorkspace;
  onCreateCatalogItem: (payload: {
    nombre: string;
    categoria: EstibadorCatalogCategory;
    origen: EstibadorStoreId | 'EXTERNO';
    unidadSugerida: string;
    precioReferencia: number;
  }) => Promise<void>;
  onDeleteCatalogItem: (id: string) => Promise<void>;
}

export function CatalogoTab({
  workspace,
  onCreateCatalogItem,
  onDeleteCatalogItem,
}: CatalogoTabProps) {
  const { catalog } = workspace;
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState<EstibadorCatalogCategory>('MERCADERIA');
  const [origen, setOrigen] = useState<EstibadorStoreId | 'EXTERNO'>('A&K');
  const [unidadSugerida, setUnidadSugerida] = useState('qq');
  const [precioReferencia, setPrecioReferencia] = useState('');
  const [busy, setBusy] = useState(false);

  const mercaderia = catalog.filter((c) => c.categoria === 'MERCADERIA');
  const consumos = catalog.filter((c) => c.categoria === 'CONSUMO_PERSONAL');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateCatalogItem({
        nombre: nombre.trim(),
        categoria,
        origen,
        unidadSugerida: unidadSugerida.trim() || (categoria === 'CONSUMO_PERSONAL' ? 'unidad' : 'qq'),
        precioReferencia: categoria === 'CONSUMO_PERSONAL' ? Number(precioReferencia || 0) : 0,
      });
      setNombre('');
      setPrecioReferencia('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <InlineAlert
        variant="info"
        title="Catálogo independiente de Estibadores"
        message="Estos productos se guardan solo dentro del módulo de estibadores para reutilizarlos rápidamente en trabajos y consumos personales. No modifican inventarios ni ventas de las tiendas."
      />

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-4 text-xs"
      >
        <h2 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
          Agregar Producto Reutilizable
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block font-medium mb-1">Nombre del producto</label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Harina 000 25 kg o Agua Vital 600 ml"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Uso</label>
            <select
              value={categoria}
              onChange={(e) => {
                const next = e.target.value as EstibadorCatalogCategory;
                setCategoria(next);
                setUnidadSugerida(next === 'CONSUMO_PERSONAL' ? 'unidad' : 'qq');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            >
              <option value="MERCADERIA">Mercadería (informativo)</option>
              <option value="CONSUMO_PERSONAL">Consumo personal</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Origen</label>
            <select
              value={origen}
              onChange={(e) => setOrigen(e.target.value as EstibadorStoreId | 'EXTERNO')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            >
              {ESTIBADOR_STORES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="EXTERNO">Externo / General</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">
              {categoria === 'CONSUMO_PERSONAL' ? 'Precio ref. (Bs)' : 'Unidad sugerida'}
            </label>
            {categoria === 'CONSUMO_PERSONAL' ? (
              <input
                type="number"
                step="0.01"
                min="0"
                value={precioReferencia}
                onChange={(e) => setPrecioReferencia(e.target.value)}
                placeholder="Ej. 10"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] tabular-nums"
              />
            ) : (
              <input
                type="text"
                value={unidadSugerida}
                onChange={(e) => setUnidadSugerida(e.target.value)}
                placeholder="qq / cajas / paq."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            )}
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Guardar en catálogo</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Mercadería para Trabajos ({mercaderia.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/50 text-xs">
            {mercaderia.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.nombre}
                  </div>
                  <div className="text-slate-500">
                    Origen: {item.origen} · Unidad: {item.unidadSugerida}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCatalogItem(item.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
            Bebidas y Consumos Personales ({consumos.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/50 text-xs">
            {consumos.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.nombre}
                  </div>
                  <div className="text-slate-500">
                    Tienda frecuente: {item.origen} · Precio ref:{' '}
                    <strong className="tabular-nums">
                      {formatBsEst(item.precioReferencia)}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCatalogItem(item.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
