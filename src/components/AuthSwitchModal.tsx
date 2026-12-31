import React, { useState } from 'react';
import { X, Lock, ShieldCheck, Building2, CheckCircle2 } from 'lucide-react';
import type { AuthDirectory, DirectoryUser } from '../lib/api.ts';
import type { BusinessId } from '../types.ts';

interface AuthSwitchModalProps {
  directory: AuthDirectory;
  currentUserId: string;
  onSelectUser: (userId: string, pin: string) => Promise<void>;
  onClose: () => void;
}

export function AuthSwitchModal({
  directory,
  currentUserId,
  onSelectUser,
  onClose,
}: AuthSwitchModalProps) {
  const [selectedUser, setSelectedUser] = useState<DirectoryUser | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (targetUser: DirectoryUser, pinValue: string) => {
    setError('');
    setLoading(true);
    try {
      await onSelectUser(targetUser.id, pinValue);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al validar PIN');
    } finally {
      setLoading(false);
    }
  };

  const bizList = directory.businesses;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="animate-modal-in w-full max-w-4xl bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-emerald-950/70 flex items-center justify-between bg-gradient-to-b from-slate-50/80 to-white dark:from-[#152019] dark:to-[#111a15]">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
              Cambiar de Negocio o Usuario
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cada cuenta trabaja de forma independiente sobre su inventario, compras, ventas y finanzas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {selectedUser ? (
            <div className="max-w-sm mx-auto space-y-4 py-6">
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200/70 dark:border-emerald-900/70">
                  <Lock className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  Ingresar como {selectedUser.nombre}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedUser.cargo} · PIN de acceso: <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{selectedUser.pinHint}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  PIN de acceso
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleLogin(selectedUser, pin);
                  }}
                  placeholder="Ingrese PIN (ej. 1234)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131d17] text-slate-900 dark:text-slate-100 font-mono text-sm"
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setPin('');
                    setError('');
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Volver
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleLogin(selectedUser, pin)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {loading ? 'Validando...' : 'Ingresar'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {bizList.map((biz) => {
                const bizUsers = directory.users.filter(
                  (u) => u.negocioId === (biz.id as BusinessId)
                );
                const hasCurrent = bizUsers.some((u) => u.id === currentUserId);
                return (
                  <div
                    key={biz.id}
                    className={`rounded-2xl p-4 flex flex-col justify-between border transition-colors ${
                      hasCurrent
                        ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0d1511]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2.5 mb-3.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          hasCurrent
                            ? 'bg-[#15803D] text-white'
                            : 'bg-slate-900 dark:bg-slate-700 text-white'
                        }`}>
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                            {biz.nombre}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {biz.titular}{biz.ci ? ` · CI ${biz.ci}` : ''} · {biz.configuracion.permitirVentaPorKilo ? 'Quintal + Kilo' : 'Solo Quintal'}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {bizUsers.map((u) => {
                          const isCurrent = u.id === currentUserId;
                          return (
                            <div
                              key={u.id}
                              className={`p-3 rounded-xl border transition-colors ${
                                isCurrent
                                  ? 'border-[#15803D] bg-white dark:bg-[#131d17] shadow-sm'
                                  : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131d17]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {u.nombre}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {u.cargo}
                                  </div>
                                  <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                                    PIN: {u.pinHint}
                                  </div>
                                </div>
                                {isCurrent ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                )}
                              </div>

                              {!isCurrent && (
                                <div className="mt-2.5 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleLogin(u, u.pinHint)}
                                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#0F532B] text-white text-[11px] font-semibold transition-colors"
                                  >
                                    Ingresar ahora
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedUser(u);
                                      setPin('');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    PIN
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
