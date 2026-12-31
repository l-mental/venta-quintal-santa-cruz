import type { WorkspaceData } from './api.ts';
import { formatBs, formatDate } from './format.ts';
import {
  formatBagConversionSummary,
  formatClosedStockWithEquivalence,
  isPresentation25Kg,
} from './units.ts';
import type { NavSection } from '../components/Sidebar.tsx';

export type AlertCategory = 'STOCK' | 'COBRANZA' | 'PAGOS' | 'INTERNEGOCIOS' | 'SISTEMA';
export type AlertSeverity = 'ALTA' | 'MEDIA' | 'INFO';

export interface AppNotification {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  metricLabel?: string;
  relativeTime?: string;
  timestamp: string;
  actionLabel: string;
  targetSection: NavSection;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  detail?: string;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 2) return 'Ahora';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ayer';
  if (days < 30) return `Hace ${days} días`;
  return formatDate(iso);
}

export function buildWorkspaceNotifications(data: WorkspaceData): AppNotification[] {
  const alerts: AppNotification[] = [];
  const { business, currentUser, products, sales, purchases, loans, interDebts, backups } = data;
  const perms = currentUser.permisos;
  const nowIso = new Date().toISOString();

  // 1. Stock bajo o agotado (incluye equivalencia 25 kg)
  if (perms.includes('inventario_ver')) {
    for (const p of products) {
      if (!p.activo) continue;
      if (p.quintalesCerrados <= 0) {
        alerts.push({
          id: `stock_out_${p.id}`,
          category: 'STOCK',
          severity: 'ALTA',
          title: `Sin stock cerrado: ${p.nombre} (${p.marca})`,
          description: `0 cerrados en depósito (${p.kilosSueltos} kg sueltos). Mínimo recomendado: ${formatClosedStockWithEquivalence(p.stockMinimoQuintales, p)}.`,
          metricLabel: 'Agotado',
          relativeTime: 'Prioritario',
          timestamp: nowIso,
          actionLabel: perms.includes('compras_crear') ? 'Registrar compra' : 'Ver almacén',
          targetSection: perms.includes('compras_crear') ? 'compras' : 'inventario',
        });
      } else if (p.quintalesCerrados <= p.stockMinimoQuintales) {
        const isCritical = p.quintalesCerrados <= p.stockMinimoQuintales * 0.5;
        alerts.push({
          id: `stock_low_${p.id}`,
          category: 'STOCK',
          severity: isCritical ? 'ALTA' : 'MEDIA',
          title: `Stock bajo: ${p.nombre} (${p.marca})`,
          description: `Disponible: ${formatClosedStockWithEquivalence(p.quintalesCerrados, p)} (mínimo: ${formatClosedStockWithEquivalence(p.stockMinimoQuintales, p)}).`,
          metricLabel: isPresentation25Kg(p)
            ? formatClosedStockWithEquivalence(p.quintalesCerrados, p)
            : `${p.quintalesCerrados} qq`,
          relativeTime: isCritical ? 'Crítico' : 'Revisar',
          timestamp: nowIso,
          actionLabel: perms.includes('compras_crear') ? 'Reponer stock' : 'Ir a almacén',
          targetSection: perms.includes('compras_crear') ? 'compras' : 'inventario',
        });
      }
    }
  }

  // 2. Cobranzas pendientes de clientes
  if (perms.includes('clientes_ver')) {
    const nowMs = Date.now();
    const pendingSales = sales.filter(
      (s) => s.estado !== 'ANULADO' && s.saldoPendiente > 0.01 && !s.destinoNegocioId
    );
    for (const s of pendingSales) {
      const ageDays = Math.floor((nowMs - new Date(s.fecha).getTime()) / (1000 * 60 * 60 * 24));
      alerts.push({
        id: `cxc_${s.id}`,
        category: 'COBRANZA',
        severity: ageDays >= 3 ? 'ALTA' : 'MEDIA',
        title: `Cobro pendiente ${s.numero} · ${s.clienteNombre}`,
        description: `Total del pedido: ${formatBs(s.total)} · Emitido el ${formatDate(s.fecha)}.`,
        metricLabel: formatBs(s.saldoPendiente),
        relativeTime: ageDays >= 3 ? `Vence hace ${ageDays} d` : formatRelativeTime(s.fecha),
        timestamp: s.fecha,
        actionLabel: 'Cobrar ahora',
        targetSection: 'clientes',
      });
    }
  }

  // 3. Cuentas por pagar a proveedores
  if (perms.includes('compras_ver')) {
    const pendingPurchases = purchases.filter(
      (p) => p.estado !== 'ANULADO' && p.saldoPendiente > 0.01
    );
    for (const p of pendingPurchases) {
      const ageDays = Math.floor((Date.now() - new Date(p.fecha).getTime()) / (1000 * 60 * 60 * 24));
      alerts.push({
        id: `cxp_${p.id}`,
        category: 'PAGOS',
        severity: ageDays >= 7 ? 'ALTA' : 'MEDIA',
        title: `Saldo a proveedor ${p.numero} · ${p.proveedorNombre}`,
        description: `Total de la compra: ${formatBs(p.total)} · Registrado el ${formatDate(p.fecha)}.`,
        metricLabel: formatBs(p.saldoPendiente),
        relativeTime: formatRelativeTime(p.fecha),
        timestamp: p.fecha,
        actionLabel: 'Registrar abono',
        targetSection: 'compras',
      });
    }
  }

  // 4. Préstamos y deudas entre negocios
  if (perms.includes('prestamos_gestionar')) {
    for (const l of loans) {
      if (l.estado === 'DEVUELTO' || l.estado === 'ANULADO') continue;
      const isLender = l.negocioOrigenId === business.id;
      alerts.push({
        id: `loan_${l.id}`,
        category: 'INTERNEGOCIOS',
        severity: 'MEDIA',
        title: isPresentation25Kg(l)
          ? `Préstamo ${l.codigo}: ${formatBagConversionSummary(l.cantidadPendienteQuintales, l)} pendientes`
          : `Préstamo ${l.codigo}: ${l.cantidadPendienteQuintales} qq pendientes`,
        description: isLender
          ? `${l.negocioDestinoNombre} debe devolver ${isPresentation25Kg(l) ? formatClosedStockWithEquivalence(l.cantidadPendienteQuintales, l) : `${l.cantidadPendienteQuintales} qq`} de ${l.productoNombre} (${l.marca}).`
          : `Debemos devolver ${isPresentation25Kg(l) ? formatClosedStockWithEquivalence(l.cantidadPendienteQuintales, l) : `${l.cantidadPendienteQuintales} qq`} de ${l.productoNombre} (${l.marca}) a ${l.negocioOrigenNombre}.`,
        metricLabel: isPresentation25Kg(l)
          ? formatClosedStockWithEquivalence(l.cantidadPendienteQuintales, l)
          : `${l.cantidadPendienteQuintales} qq`,
        relativeTime: formatRelativeTime(l.fecha),
        timestamp: l.fecha,
        actionLabel: 'Gestionar devolución',
        targetSection: 'internegocios',
      });
    }

    for (const d of interDebts) {
      if (d.estado === 'ANULADO' || d.confirmacionEstado === 'RECHAZADA') continue;

      if (d.confirmacionEstado === 'PENDIENTE_CONFIRMACION') {
        if (d.deudorNegocioId === business.id) {
          alerts.push({
            id: `int_confirm_${d.id}`,
            category: 'INTERNEGOCIOS',
            severity: 'ALTA',
            title: `Confirmar compra recibida · ${d.acreedorNombre}`,
            description: `${d.referenciaDocumento} · Confirma el ingreso al inventario y activa la cuenta interna.`,
            metricLabel: formatBs(d.montoTotal),
            relativeTime: formatRelativeTime(d.fecha),
            timestamp: d.fecha,
            actionLabel: 'Confirmar ingreso',
            targetSection: 'internegocios',
          });
        } else if (d.acreedorNegocioId === business.id) {
          alerts.push({
            id: `int_wait_${d.id}`,
            category: 'INTERNEGOCIOS',
            severity: 'INFO',
            title: `Esperando confirmación de ${d.deudorNombre}`,
            description: `${d.referenciaDocumento} · Envío registrado pendiente de recepción por el negocio comprador.`,
            metricLabel: formatBs(d.montoTotal),
            relativeTime: formatRelativeTime(d.fecha),
            timestamp: d.fecha,
            actionLabel: 'Ver operación',
            targetSection: 'internegocios',
          });
        }
        continue;
      }

      if (d.estado === 'PAGADO' || d.saldoPendiente <= 0.01) continue;
      const weAreCreditor = d.acreedorNegocioId === business.id;
      alerts.push({
        id: `int_${d.id}`,
        category: 'INTERNEGOCIOS',
        severity: 'MEDIA',
        title: weAreCreditor
          ? `Por cobrar a ${d.deudorNombre}`
          : `Por reembolsar a ${d.acreedorNombre}`,
        description: `${d.referenciaDocumento} · Cuenta interna confirmada entre negocios.`,
        metricLabel: formatBs(d.saldoPendiente),
        relativeTime: formatRelativeTime(d.fecha),
        timestamp: d.fecha,
        actionLabel: 'Ver cuenta interna',
        targetSection: 'internegocios',
      });
    }
  }

  // 5. Estado de copias de seguridad
  if (perms.includes('configuracion_respaldos') && backups.length > 0) {
    const latest = backups[0];
    alerts.push({
      id: `bkp_${latest.id}`,
      category: 'SISTEMA',
      severity: 'INFO',
      title: `Respaldo ${latest.tipo.toLowerCase()} disponible`,
      description: `${latest.resumen}.`,
      relativeTime: formatRelativeTime(latest.fecha),
      timestamp: latest.fecha,
      actionLabel: 'Ver respaldos',
      targetSection: 'configuracion',
    });
  }

  const severityOrder: Record<AlertSeverity, number> = { ALTA: 0, MEDIA: 1, INFO: 2 };
  return alerts.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });
}
