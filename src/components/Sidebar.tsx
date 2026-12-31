import React from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Truck,
  Package,
  Users,
  ArrowLeftRight,
  Wallet,
  ShieldCheck,
  Settings,
  Ship,
  LogOut,
  X,
  Building2,
  HardHat,
} from 'lucide-react';
import type { Business, PermissionKey, UserAccount } from '../types.ts';
import type { AppNotification } from '../lib/notifications.ts';

export type NavSection =
  | 'dashboard'
  | 'ventas'
  | 'compras'
  | 'inventario'
  | 'clientes'
  | 'internegocios'
  | 'caja'
  | 'usuarios'
  | 'importaciones'
  | 'configuracion';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPerm: PermissionKey;
  group: 'Operaciones' | 'Finanzas' | 'Administración';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tablero Principal', icon: LayoutDashboard, requiredPerm: 'dashboard', group: 'Operaciones' },
  { id: 'ventas', label: 'Ventas / POS', icon: ShoppingCart, requiredPerm: 'ventas_crear', group: 'Operaciones' },
  { id: 'compras', label: 'Compras y Proveedores', icon: Truck, requiredPerm: 'compras_ver', group: 'Operaciones' },
  { id: 'inventario', label: 'Almacén y Kardex', icon: Package, requiredPerm: 'inventario_ver', group: 'Operaciones' },
  { id: 'clientes', label: 'Cuentas Cobrar / Pagar', icon: Users, requiredPerm: 'clientes_ver', group: 'Finanzas' },
  { id: 'internegocios', label: 'Préstamos y Entre Negocios', icon: ArrowLeftRight, requiredPerm: 'prestamos_gestionar', group: 'Finanzas' },
  { id: 'caja', label: 'Caja y Reportes', icon: Wallet, requiredPerm: 'caja_reportes', group: 'Finanzas' },
  { id: 'importaciones', label: 'Importaciones (Arg)', icon: Ship, requiredPerm: 'importaciones_ver', group: 'Finanzas' },
  { id: 'usuarios', label: 'Equipo y Permisos', icon: ShieldCheck, requiredPerm: 'usuarios_gestionar', group: 'Administración' },
  { id: 'configuracion', label: 'Respaldos y Ajustes', icon: Settings, requiredPerm: 'configuracion_respaldos', group: 'Administración' },
];

const GROUP_ORDER: Array<NavItem['group']> = ['Operaciones', 'Finanzas', 'Administración'];

interface SidebarProps {
  business: Business;
  user: UserAccount;
  activeSection: NavSection;
  notifications?: AppNotification[];
  onSelectSection: (section: NavSection) => void;
  onOpenSwitcher: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  business,
  user,
  activeSection,
  notifications = [],
  onSelectSection,
  onOpenSwitcher,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter((item) => user.permisos.includes(item.requiredPerm));

  // Actionable counts per section (only ALTA / MEDIA operational alerts)
  const countBySection = new Map<NavSection, { total: number; hasHigh: boolean }>();
  for (const n of notifications) {
    if (n.severity === 'INFO') continue;
    const prev = countBySection.get(n.targetSection) || { total: 0, hasHigh: false };
    prev.total += 1;
    if (n.severity === 'ALTA') prev.hasHigh = true;
    countBySection.set(n.targetSection, prev);
  }

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1713] border-r border-slate-200/80 dark:border-emerald-950/70 w-[268px] shrink-0">
      {/* Brand Header */}
      <div className="px-5 h-16 border-b border-slate-100 dark:border-emerald-950/60 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#15803D] to-[#0F532B] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Building2 className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {business.nombre}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {business.titular}{business.ci ? ` · CI ${business.ci}` : ''}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {GROUP_ORDER.map((group) => {
          const items = visibleItems.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {group}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const badge = countBySection.get(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left ${
                      isActive
                        ? 'bg-emerald-50 text-[#146C38] ring-1 ring-emerald-200/80 dark:bg-emerald-950/55 dark:text-emerald-300 dark:ring-emerald-800/60 shadow-[0_1px_2px_rgba(21,128,61,0.08)]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-emerald-950/25 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badge && badge.total > 0 && item.id !== 'dashboard' && (
                      <span
                        className={`font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 leading-none ${
                          badge.hasHigh
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        }`}
                      >
                        {badge.total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Active User Footer */}
      <div className="p-4 border-t border-slate-100 dark:border-emerald-950/60 space-y-2.5 bg-slate-50/50 dark:bg-[#0b120e]/60">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#146C38] dark:bg-emerald-950/70 dark:text-emerald-300 font-display font-bold text-xs flex items-center justify-center shrink-0">
            {user.nombre
              .split(' ')
              .slice(0, 2)
              .map((p) => p[0])
              .join('')}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.nombre}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.cargo}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            window.history.pushState({}, '', '/estibadores');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#146C38] dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-900/60 transition-colors whitespace-nowrap"
        >
          <HardHat className="w-3.5 h-3.5" />
          <span>Sistema de Estibadores</span>
        </button>

        <button
          type="button"
          onClick={onOpenSwitcher}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131d17] hover:bg-emerald-50 hover:text-[#146C38] hover:border-emerald-200 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300 border border-slate-200 dark:border-emerald-950/80 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
          <span>Cambiar Negocio / Usuario</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 no-print">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
}
