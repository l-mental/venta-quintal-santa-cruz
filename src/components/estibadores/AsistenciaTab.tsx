import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Clock,
  Lock,
  Trash2,
  UserCheck,
  UserX,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import type {
  EstibadoresWorkspace,
  EstibadorWorker,
} from '../../types/estibadores.ts';
import {
  formatBsEst,
  formatShortDateEs,
  nowTimeHHMM,
  todayIso,
} from '../../lib/estibadoresApi.ts';
import { InlineAlert } from '../InlineAlert.tsx';

interface AsistenciaTabProps {
  workspace: EstibadoresWorkspace;
  onSaveAttendance: (payload: {
    workerId: string;
    fecha: string;
    horaEntrada: string;
    horaSalida: string | null;
    observacion?: string;
  }) => Promise<void>;
  onDeleteAttendance: (id: string) => Promise<void>;
  onBulkEntry: (fecha: string, horaEntrada: string) => Promise<void>;
  onCreateWorker: (payload: {
    nombreCompleto: string;
    celular: string;
    ci: string;
    notas?: string;
  }) => Promise<void>;
  onUpdateWorker: (
    id: string,
    payload: Partial<Pick<EstibadorWorker, 'nombreCompleto' | 'celular' | 'ci' | 'notas' | 'activo'>>
  ) => Promise<void>;
}

export function AsistenciaTab({
  workspace,
  onSaveAttendance,
  onDeleteAttendance,
  onBulkEntry,
  onCreateWorker,
  onUpdateWorker,
}: AsistenciaTabProps) {
  const { workers, attendances, jobs, closedDays } = workspace;
  const [fecha, setFecha] = useState(todayIso());
  const [bulkHora, setBulkHora] = useState('07:30');
  const [showWorkerModal, setShowWorkerModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<EstibadorWorker | null>(null);

  const [nombreCompleto, setNombreCompleto] = useState('');
  const [celular, setCelular] = useState('');
  const [ci, setCi] = useState('');
  const [notas, setNotas] = useState('');
  const [busy, setBusy] = useState(false);

  // Per-worker draft times
  const [draftTimes, setDraftTimes] = useState<
    Record<string, { entrada: string; salida: string }>
  >({});

  const isClosed = closedDays.some((d) => d.fecha === fecha);

  const earnedByWorkerDay = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const j of jobs) {
      if (j.fecha !== fecha) continue;
      for (const p of j.participantes) {
        const prev = map.get(p.workerId) || { count: 0, total: 0 };
        prev.count += 1;
        prev.total += p.montoBs;
        map.set(p.workerId, prev);
      }
    }
    return map;
  }, [jobs, fecha]);

  const attByWorker = useMemo(() => {
    const map = new Map<string, (typeof attendances)[number]>();
    for (const a of attendances) {
      if (a.fecha === fecha) map.set(a.workerId, a);
    }
    return map;
  }, [attendances, fecha]);

  const getDraft = (workerId: string) => {
    const existing = attByWorker.get(workerId);
    return (
      draftTimes[workerId] || {
        entrada: existing?.horaEntrada || '07:30',
        salida: existing?.horaSalida || '',
      }
    );
  };

  const setDraftField = (workerId: string, field: 'entrada' | 'salida', value: string) => {
    const current = getDraft(workerId);
    setDraftTimes((prev) => ({
      ...prev,
      [workerId]: { ...current, [field]: value },
    }));
  };

  const handleSaveWorkerModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editingWorker) {
        await onUpdateWorker(editingWorker.id, {
          nombreCompleto: nombreCompleto.trim(),
          celular: celular.trim(),
          ci: ci.trim(),
          notas: notas.trim(),
        });
      } else {
        await onCreateWorker({
          nombreCompleto: nombreCompleto.trim(),
          celular: celular.trim(),
          ci: ci.trim(),
          notas: notas.trim() || undefined,
        });
      }
      setShowWorkerModal(false);
      setEditingWorker(null);
      setNombreCompleto('');
      setCelular('');
      setCi('');
      setNotas('');
    } finally {
      setBusy(false);
    }
  };

  const openNewWorker = () => {
    setEditingWorker(null);
    setNombreCompleto('');
    setCelular('');
    setCi('');
    setNotas('');
    setShowWorkerModal(true);
  };

  const openEditWorker = (w: EstibadorWorker) => {
    setEditingWorker(w);
    setNombreCompleto(w.nombreCompleto);
    setCelular(w.celular);
    setCi(w.ci);
    setNotas(w.notas || '');
    setShowWorkerModal(true);
  };

  const activeWorkers = workers.filter((w) => w.activo);
  const inactiveWorkers = workers.filter((w) => !w.activo);

  return (
    <div className="space-y-6">
      {/* Daily Attendance Card */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
              Asistencia por Jornada (1 turno por día)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cada trabajo se divide únicamente entre los estibadores cuya hora de entrada y salida cubra la hora del trabajo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={fecha}
              onChange={(e) => {
                setFecha(e.target.value);
                setDraftTimes({});
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
            />
            {!isClosed && (
              <>
                <input
                  type="time"
                  value={bulkHora}
                  onChange={(e) => setBulkHora(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                  aria-label="Hora de entrada grupal"
                />
                <button
                  type="button"
                  onClick={() => onBulkEntry(fecha, bulkHora)}
                  className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#146C38] dark:text-emerald-300 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/70 whitespace-nowrap"
                >
                  Marcar todos
                </button>
              </>
            )}
            <button
              type="button"
              onClick={openNewWorker}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nuevo Estibador</span>
            </button>
          </div>
        </div>

        {isClosed && (
          <InlineAlert
            variant="warning"
            message={`La jornada del ${formatShortDateEs(fecha)} está cerrada. Los horarios no pueden modificarse hasta reabrirla en Resumen General.`}
          />
        )}

        <div className="divide-y divide-slate-100 dark:divide-emerald-950/50 border border-slate-100 dark:border-emerald-950/60 rounded-xl overflow-hidden">
          {activeWorkers.map((w) => {
            const att = attByWorker.get(w.id);
            const draft = getDraft(w.id);
            const dayStat = earnedByWorkerDay.get(w.id) || { count: 0, total: 0 };

            return (
              <div
                key={w.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#111a15]"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-display font-bold text-xs ${
                      att
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-[#146C38] dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {w.nombreCompleto
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {w.nombreCompleto}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      CI: {w.ci || '—'} · Cel: {w.celular || '—'}
                      {dayStat.count > 0 && (
                        <span className="text-[#146C38] dark:text-emerald-400 font-medium">
                          {' '}
                          · {dayStat.count} trab. · {formatBsEst(dayStat.total)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Entrada</span>
                    <input
                      type="time"
                      disabled={isClosed}
                      value={draft.entrada}
                      onChange={(e) => setDraftField(w.id, 'entrada', e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] disabled:opacity-60"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Salida</span>
                    <input
                      type="time"
                      disabled={isClosed}
                      value={draft.salida}
                      onChange={(e) => setDraftField(w.id, 'salida', e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17] disabled:opacity-60"
                    />
                  </div>

                  {!isClosed ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveAttendance({
                            workerId: w.id,
                            fecha,
                            horaEntrada: draft.entrada,
                            horaSalida: draft.salida || null,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{att ? 'Actualizar' : 'Registrar'}</span>
                      </button>

                      {att && !att.horaSalida && (
                        <button
                          type="button"
                          onClick={() => {
                            const exitNow = nowTimeHHMM();
                            setDraftField(w.id, 'salida', exitNow);
                            onSaveAttendance({
                              workerId: w.id,
                              fecha,
                              horaEntrada: att.horaEntrada,
                              horaSalida: exitNow,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-medium hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Salida ahora</span>
                        </button>
                      )}

                      {att && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteAttendance(att.id);
                            setDraftTimes((prev) => {
                              const next = { ...prev };
                              delete next[w.id];
                              return next;
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          aria-label="Quitar asistencia"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400 px-2">
                      <Lock className="w-3.5 h-3.5" /> {att ? 'Registrado' : 'Ausente'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Directory of Workers */}
      <div className="bg-white dark:bg-[#111a15] border border-slate-200/90 dark:border-emerald-950/80 rounded-2xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
          Grupo de Estibadores ({activeWorkers.length} activos · {inactiveWorkers.length} inactivos)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {workers.map((w) => (
            <div
              key={w.id}
              className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                w.activo
                  ? 'border-slate-200 dark:border-emerald-950/70 bg-white dark:bg-[#131d17]'
                  : 'border-slate-200/60 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-75'
              }`}
            >
              <div className="min-w-0 space-y-0.5 text-xs">
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {w.nombreCompleto}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  CI: {w.ci || 'Sin CI'} · Celular: {w.celular || 'Sin celular'}
                </div>
                {w.notas && <div className="text-slate-500 dark:text-slate-400">{w.notas}</div>}
                <div className={w.activo ? 'text-[#146C38] dark:text-emerald-400 font-medium' : 'text-slate-500'}>
                  {w.activo ? 'Activo' : 'Inactivo (conserva historial)'}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditWorker(w)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
                  aria-label="Editar trabajador"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateWorker(w.id, { activo: !w.activo })}
                  className={`p-2 rounded-lg transition-colors ${
                    w.activo
                      ? 'text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40'
                      : 'text-[#146C38] hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  }`}
                  title={w.activo ? 'Desactivar trabajador' : 'Reactivar trabajador'}
                >
                  {w.activo ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Worker Modal */}
      {showWorkerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleSaveWorkerModal}
            className="animate-modal-in w-full max-w-md bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                {editingWorker ? 'Editar Estibador' : 'Nuevo Estibador'}
              </h3>
              <button
                type="button"
                onClick={() => setShowWorkerModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-emerald-950/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Nombre completo</label>
              <input
                type="text"
                required
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Celular</label>
                <input
                  type="text"
                  value={celular}
                  onChange={(e) => setCelular(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Carnet de Identidad (CI)</label>
                <input
                  type="text"
                  value={ci}
                  onChange={(e) => setCi(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Notas (opcional)</label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 bg-white dark:bg-[#131d17]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWorkerModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-emerald-950/80 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white font-semibold"
              >
                {editingWorker ? 'Guardar cambios' : 'Registrar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
