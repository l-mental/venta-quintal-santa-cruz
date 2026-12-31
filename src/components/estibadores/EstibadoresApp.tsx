import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Store,
  Wallet,
  Package,
  Download,
  ArrowLeft,
  Moon,
  Sun,
  HardHat,
} from 'lucide-react';
import type { EstibadoresWorkspace } from '../../types/estibadores.ts';
import { estibadoresRequest } from '../../lib/estibadoresApi.ts';
import { InlineAlert } from '../InlineAlert.tsx';
import { SwalAlertHost } from '../SwalAlert.tsx';
import { ResumenTab } from './ResumenTab.tsx';
import { TrabajosTab } from './TrabajosTab.tsx';
import { AsistenciaTab } from './AsistenciaTab.tsx';
import { CuentasTab } from './CuentasTab.tsx';
import { PagosTab } from './PagosTab.tsx';
import { CatalogoTab } from './CatalogoTab.tsx';

type EstibadoresTab = 'resumen' | 'trabajos' | 'asistencia' | 'cuentas' | 'pagos' | 'catalogo';

const TABS: Array<{
  id: EstibadoresTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'resumen', label: 'Resumen', Icon: LayoutDashboard },
  { id: 'trabajos', label: 'Trabajos', Icon: ClipboardList },
  { id: 'asistencia', label: 'Asistencia', Icon: Users },
  { id: 'cuentas', label: 'Cuentas', Icon: Store },
  { id: 'pagos', label: 'Pagos', Icon: Wallet },
  { id: 'catalogo', label: 'Catálogo', Icon: Package },
];

export default function EstibadoresApp() {
  const [workspace, setWorkspace] = useState<EstibadoresWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tab, setTab] = useState<EstibadoresTab>('resumen');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('abarrotes_dark') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('abarrotes_dark', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  const loadWorkspace = useCallback(async () => {
    setError('');
    try {
      const res = await estibadoresRequest<{ workspace: EstibadoresWorkspace }>('/workspace');
      setWorkspace(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos de estibadores');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const runAction = useCallback(
    async (fn: () => Promise<{ workspace: EstibadoresWorkspace }>, okMessage: string) => {
      setError('');
      setSuccess('');
      try {
        const res = await fn();
        setWorkspace(res.workspace);
        setSuccess(okMessage);
        window.setTimeout(() => setSuccess((prev) => (prev === okMessage ? '' : prev)), 4000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Ocurrió un error al guardar');
        throw err;
      }
    },
    []
  );

  const goToMainApp = () => {
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F6F5] dark:bg-[#0B120E] gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-emerald-200 dark:border-emerald-900 border-t-[#15803D] animate-spin" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Cargando Sistema de Estibadores...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F5] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Standalone Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#0F1713]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-emerald-950/70 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#15803D] to-[#0F532B] text-white flex items-center justify-center shrink-0 shadow-sm">
            <HardHat className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
              Control de Estibadores
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Módulo independiente · /estibadores
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/api/estibadores/backup"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
          >
            <Download className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
            <span>Respaldo JSON</span>
          </a>

          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            className="p-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
            aria-label="Cambiar tema"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={goToMainApp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ir a Tiendas</span>
          </button>
        </div>
      </header>

      {/* Primary Module Tabs */}
      <nav className="sticky top-16 z-20 bg-white/90 dark:bg-[#0F1713]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-emerald-950/60 px-4 sm:px-6 no-print">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto py-2">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            const alertCount =
              id === 'asistencia' && workspace && workspace.summary.trabajosSinParticipantes > 0
                ? workspace.summary.trabajosSinParticipantes
                : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#146C38] dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-900/70'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-emerald-950/30 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
                {alertCount > 0 && (
                  <span className="ml-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {error && (
          <InlineAlert
            variant="error"
            message={error}
            onDismiss={() => setError('')}
            className="no-print"
          />
        )}
        {success && (
          <InlineAlert
            variant="success"
            message={success}
            onDismiss={() => setSuccess('')}
            className="no-print"
          />
        )}

        {workspace && (
          <div key={tab} className="animate-view-enter">
            {tab === 'resumen' && (
              <ResumenTab
                workspace={workspace}
                onNavigateTab={setTab}
                onCloseDay={(fecha, cerradoPor, notas) =>
                  runAction(
                    () =>
                      estibadoresRequest('/days/close', {
                        method: 'POST',
                        body: { fecha, cerradoPor, notas },
                      }),
                    `Jornada del ${fecha} cerrada correctamente.`
                  )
                }
                onReopenDay={(fecha) =>
                  runAction(
                    () =>
                      estibadoresRequest('/days/reopen', {
                        method: 'POST',
                        body: { fecha },
                      }),
                    `Jornada del ${fecha} reabierta.`
                  )
                }
              />
            )}

            {tab === 'trabajos' && (
              <TrabajosTab
                workspace={workspace}
                onCreateJob={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/jobs', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Trabajo registrado y repartido según asistencia.'
                  )
                }
                onDeleteJob={(id) =>
                  runAction(
                    () => estibadoresRequest(`/jobs/${id}`, { method: 'DELETE' }),
                    'Trabajo eliminado.'
                  )
                }
              />
            )}

            {tab === 'asistencia' && (
              <AsistenciaTab
                workspace={workspace}
                onSaveAttendance={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/attendance', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Asistencia guardada y reparto actualizado.'
                  )
                }
                onDeleteAttendance={(id) =>
                  runAction(
                    () => estibadoresRequest(`/attendance/${id}`, { method: 'DELETE' }),
                    'Registro de asistencia quitado.'
                  )
                }
                onBulkEntry={(fecha, horaEntrada) =>
                  runAction(
                    () =>
                      estibadoresRequest('/attendance/bulk-entry', {
                        method: 'POST',
                        body: { fecha, horaEntrada },
                      }),
                    'Entrada grupal registrada para trabajadores activos.'
                  )
                }
                onCreateWorker={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/workers', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Nuevo estibador agregado al grupo.'
                  )
                }
                onUpdateWorker={(id, payload) =>
                  runAction(
                    () =>
                      estibadoresRequest(`/workers/${id}`, {
                        method: 'PATCH',
                        body: payload,
                      }),
                    'Datos del trabajador actualizados.'
                  )
                }
              />
            )}

            {tab === 'cuentas' && (
              <CuentasTab
                workspace={workspace}
                onCreatePayment={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/payments', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Pago / abono registrado en el fondo común.'
                  )
                }
                onDeletePayment={(id) =>
                  runAction(
                    () => estibadoresRequest(`/payments/${id}`, { method: 'DELETE' }),
                    'Pago eliminado.'
                  )
                }
              />
            )}

            {tab === 'pagos' && (
              <PagosTab
                workspace={workspace}
                onCreateAdvance={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/advances', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Adelanto registrado y descontado de la semana.'
                  )
                }
                onDeleteAdvance={(id) =>
                  runAction(
                    () => estibadoresRequest(`/advances/${id}`, { method: 'DELETE' }),
                    'Adelanto eliminado.'
                  )
                }
                onCreateConsumption={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/consumptions', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Consumo personal registrado en la cuenta del estibador.'
                  )
                }
                onDeleteConsumption={(id) =>
                  runAction(
                    () => estibadoresRequest(`/consumptions/${id}`, { method: 'DELETE' }),
                    'Consumo eliminado.'
                  )
                }
                onCreateSettlement={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/settlements', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Liquidación semanal registrada y guardada en el historial.'
                  )
                }
              />
            )}

            {tab === 'catalogo' && (
              <CatalogoTab
                workspace={workspace}
                onCreateCatalogItem={(payload) =>
                  runAction(
                    () =>
                      estibadoresRequest('/catalog', {
                        method: 'POST',
                        body: payload,
                      }),
                    'Producto guardado en el catálogo de estibadores.'
                  )
                }
                onDeleteCatalogItem={(id) =>
                  runAction(
                    () => estibadoresRequest(`/catalog/${id}`, { method: 'DELETE' }),
                    'Producto quitado del catálogo.'
                  )
                }
              />
            )}
          </div>
        )}
      </main>
      <SwalAlertHost />
    </div>
  );
}
