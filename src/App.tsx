import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest, type AuthDirectory, type WorkspaceData } from './lib/api.ts';
import { buildWorkspaceNotifications, type ToastMessage } from './lib/notifications.ts';
import type { BusinessId, ExchangeRates, UserAccount } from './types.ts';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { TopHeader } from './components/TopHeader.tsx';
import { ToastContainer } from './components/NotificationCenter.tsx';
import { SwalAlertHost } from './components/SwalAlert.tsx';
import { AuthSwitchModal } from './components/AuthSwitchModal.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { InventoryView } from './components/InventoryView.tsx';
import { PurchasesView } from './components/PurchasesView.tsx';
import { SalesPosView } from './components/SalesPosView.tsx';
import { CustomersReceivablesView } from './components/CustomersReceivablesView.tsx';
import { InterBusinessView } from './components/InterBusinessView.tsx';
import { CashReportsView } from './components/CashReportsView.tsx';
import { TeamPermissionsView } from './components/TeamPermissionsView.tsx';
import { SettingsBackupView } from './components/SettingsBackupView.tsx';
import { ImportsArgentinaView } from './components/ImportsArgentinaView.tsx';

const SECTION_PERMS: Record<NavSection, string> = {
  dashboard: 'dashboard',
  ventas: 'ventas_crear',
  compras: 'compras_ver',
  inventario: 'inventario_ver',
  clientes: 'clientes_ver',
  internegocios: 'prestamos_gestionar',
  caja: 'caja_reportes',
  usuarios: 'usuarios_gestionar',
  importaciones: 'importaciones_ver',
  configuracion: 'configuracion_respaldos',
};

export default function App() {
  const [directory, setDirectory] = useState<AuthDirectory | null>(null);
  const [session, setSession] = useState<{ userId: string; businessId: BusinessId }>(() => {
    try {
      const saved = localStorage.getItem('abarrotes_session');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return { userId: 'u_mama_admin', businessId: 'neg_mama' as BusinessId };
  });

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('abarrotes_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const lastAlertedBizRef = useRef<string>('');

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const duration = toast.durationMs || 4600;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id, durationMs: duration }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const notifications = useMemo(
    () => (workspace ? buildWorkspaceNotifications(workspace) : []),
    [workspace]
  );

  // Surface a concise warning toast once per business switch when critical alerts exist
  useEffect(() => {
    if (!workspace) return;
    const key = `${workspace.business.id}:${workspace.currentUser.id}`;
    if (lastAlertedBizRef.current === key) return;
    lastAlertedBizRef.current = key;

    const pendingConfirm = notifications.filter((n) => n.id.startsWith('int_confirm_'));
    const highStock = notifications.filter((n) => n.severity === 'ALTA' && n.category === 'STOCK');

    if (pendingConfirm.length > 0) {
      pushToast({
        type: 'warning',
        title: `${pendingConfirm.length} compra${pendingConfirm.length > 1 ? 's' : ''} por confirmar`,
        detail: `Tienes mercadería enviada en ${workspace.business.nombre} esperando confirmación de ingreso.`,
        durationMs: 6500,
        actionLabel: 'Confirmar ahora',
        onAction: () => setActiveSection('internegocios'),
      });
    } else if (highStock.length > 0) {
      pushToast({
        type: 'warning',
        title: `${highStock.length} producto${highStock.length > 1 ? 's' : ''} en stock crítico`,
        detail: highStock[0].title,
        durationMs: 6000,
        actionLabel: 'Ver almacén',
        onAction: () => setActiveSection('inventario'),
      });
    }
  }, [workspace, notifications, pushToast]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('abarrotes_dark', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  const loadWorkspace = useCallback(
    async (userId: string, businessId: BusinessId) => {
      setError('');
      try {
        const [dir, ws] = await Promise.all([
          apiRequest<AuthDirectory>('/api/auth/directory'),
          apiRequest<WorkspaceData>('/api/workspace', { userId, businessId }),
        ]);
        setDirectory(dir);
        setWorkspace(ws);
      } catch (err) {
        if (userId !== 'u_mama_admin') {
          const fallback = { userId: 'u_mama_admin', businessId: 'neg_mama' as BusinessId };
          setSession(fallback);
          localStorage.setItem('abarrotes_session', JSON.stringify(fallback));
        } else {
          setError(err instanceof Error ? err.message : 'Error cargando sistema');
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadWorkspace(session.userId, session.businessId);
  }, [session.userId, session.businessId, loadWorkspace]);

  const handleRefresh = useCallback(async () => {
    await loadWorkspace(session.userId, session.businessId);
  }, [loadWorkspace, session.userId, session.businessId]);

  const handleSwitchUser = async (userId: string, pin: string) => {
    const res = await apiRequest<{ user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: { userId, pin },
    });
    const nextSession = { userId: res.user.id, businessId: res.user.negocioId };
    setSession(nextSession);
    setDismissedNotificationIds([]);
    lastAlertedBizRef.current = '';
    localStorage.setItem('abarrotes_session', JSON.stringify(nextSession));

    const required = SECTION_PERMS[activeSection];
    if (!res.user.permisos.includes(required as never)) {
      setActiveSection('dashboard');
    }
    pushToast({
      type: 'info',
      title: `Sesión iniciada: ${res.user.nombre}`,
      detail: `${res.user.cargo} · Espacio independiente`,
    });
  };

  const handleUpdateExchangeRates = async (next: { usdToBob: number; usdToArs: number }) => {
    const res = await apiRequest<{ exchangeRates: ExchangeRates }>('/api/exchange-rates', {
      method: 'PUT',
      body: next,
      userId: session.userId,
      businessId: session.businessId,
    });
    setWorkspace((prev) => (prev ? { ...prev, exchangeRates: res.exchangeRates } : prev));
    pushToast({
      type: 'success',
      title: 'Tipo de cambio actualizado',
      detail: `1 USD = ${res.exchangeRates.usdToBob} Bs · ${res.exchangeRates.usdToArs} ARS`,
    });
  };

  if (loading && !workspace) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] dark:bg-[#0B120E] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-9 h-9 rounded-xl bg-[#15803D]/15 border border-[#15803D]/30 flex items-center justify-center">
            <div className="w-4 h-4 rounded-full border-2 border-[#15803D] border-t-transparent animate-spin" />
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-300 font-medium">
            Cargando espacio independiente del negocio...
          </div>
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] dark:bg-[#0B120E] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#111a15] border border-slate-200 dark:border-emerald-950/80 rounded-2xl p-6 space-y-3 text-center shadow-lg">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
            No se pudo cargar el sistema
          </h2>
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#0F532B] text-white text-xs font-semibold"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F5] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100">
      <Sidebar
        business={workspace.business}
        user={workspace.currentUser}
        activeSection={activeSection}
        notifications={notifications.filter((n) => !dismissedNotificationIds.includes(n.id))}
        onSelectSection={setActiveSection}
        onOpenSwitcher={() => setShowSwitcher(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          business={workspace.business}
          user={workspace.currentUser}
          exchangeRates={
            workspace.exchangeRates || {
              usdToBob: 6.96,
              usdToArs: 1200,
              updatedAt: new Date().toISOString(),
            }
          }
          onUpdateExchangeRates={handleUpdateExchangeRates}
          darkMode={darkMode}
          notifications={notifications}
          dismissedNotificationIds={dismissedNotificationIds}
          onDismissNotification={(id) =>
            setDismissedNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
          }
          onDismissAllNotifications={() =>
            setDismissedNotificationIds(notifications.map((n) => n.id))
          }
          onRestoreAllNotifications={() => setDismissedNotificationIds([])}
          onNavigate={setActiveSection}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNewSale={() => setActiveSection('ventas')}
          onOpenSwitcher={() => setShowSwitcher(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <div key={activeSection} className="animate-view-enter">
            {activeSection === 'dashboard' && (
              <DashboardView
                data={workspace}
                notifications={notifications}
                dismissedIds={dismissedNotificationIds}
                onDismissAlert={(id) =>
                  setDismissedNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
                }
                onNavigate={setActiveSection}
              />
            )}
            {activeSection === 'inventario' && (
              <InventoryView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'compras' && (
              <PurchasesView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'ventas' && (
              <SalesPosView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'clientes' && (
              <CustomersReceivablesView
                data={workspace}
                onRefresh={handleRefresh}
                onToast={pushToast}
              />
            )}
            {activeSection === 'internegocios' && (
              <InterBusinessView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'caja' && (
              <CashReportsView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'usuarios' && (
              <TeamPermissionsView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
            {activeSection === 'importaciones' && (
              <ImportsArgentinaView
                data={workspace}
                exchangeRates={
                  workspace.exchangeRates || {
                    usdToBob: 6.96,
                    usdToArs: 1200,
                    updatedAt: new Date().toISOString(),
                  }
                }
                onUpdateExchangeRates={handleUpdateExchangeRates}
                onRefresh={handleRefresh}
                onToast={pushToast}
              />
            )}
            {activeSection === 'configuracion' && (
              <SettingsBackupView data={workspace} onRefresh={handleRefresh} onToast={pushToast} />
            )}
          </div>
        </main>
      </div>

      {showSwitcher && directory && (
        <AuthSwitchModal
          directory={directory}
          currentUserId={workspace.currentUser.id}
          onSelectUser={handleSwitchUser}
          onClose={() => setShowSwitcher(false)}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onRemove={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <SwalAlertHost />
    </div>
  );
}
