export type EstibadorStoreId = 'A&K' | 'Distribuidora Daniel' | 'DISTRIBUIDORA IAN';

export type EstibadorAccountType = 'TIENDA' | 'EXTERNO';

export type EstibadorJobType =
  | 'TRASPASO_DIRECTO'
  | 'DESCARGA_TIENDA'
  | 'CARGADA_CAMIONETA'
  | 'CARGADA_CLIENTE_TIENDA'
  | 'DESCARGA_NEGOCIO_CLIENTE'
  | 'TRABAJO_EXTERNO';

export type EstibadorUnitType = 'QUINTAL' | 'CAJA_PAQUETE';

export type EstibadorCatalogCategory = 'MERCADERIA' | 'CONSUMO_PERSONAL';

export type EstibadorPaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA_QR' | 'DEPOSITO';

export const ESTIBADOR_STORES: EstibadorStoreId[] = [
  'A&K',
  'Distribuidora Daniel',
  'DISTRIBUIDORA IAN',
];

export const ESTIBADOR_JOB_TYPE_LABELS: Record<EstibadorJobType, string> = {
  TRASPASO_DIRECTO: 'Traspaso directo camión a cliente',
  DESCARGA_TIENDA: 'Descarga en tienda',
  CARGADA_CAMIONETA: 'Cargada a camioneta',
  CARGADA_CLIENTE_TIENDA: 'Cargada para cliente en tienda',
  DESCARGA_NEGOCIO_CLIENTE: 'Descarga en negocio del cliente',
  TRABAJO_EXTERNO: 'Trabajo externo (otro almacén / panadería)',
};

export const ESTIBADOR_RATES: Record<EstibadorUnitType, number> = {
  QUINTAL: 1.2,
  CAJA_PAQUETE: 0.5,
};

export interface EstibadorWorker {
  id: string;
  nombreCompleto: string;
  celular: string;
  ci: string;
  notas?: string;
  activo: boolean;
  fechaIngreso: string;
}

export interface EstibadorAttendance {
  id: string;
  workerId: string;
  fecha: string; // YYYY-MM-DD
  horaEntrada: string; // HH:MM
  horaSalida: string | null; // HH:MM or null if still present
  observacion?: string;
}

export interface EstibadorCatalogItem {
  id: string;
  nombre: string;
  categoria: EstibadorCatalogCategory;
  origen: EstibadorStoreId | 'EXTERNO';
  unidadSugerida: string;
  precioReferencia: number; // usado como sugerencia en consumos personales
  creadoEn: string;
}

export interface EstibadorJobProduct {
  catalogItemId?: string;
  nombre: string;
  cantidad?: number;
  unidad?: string;
}

export interface EstibadorJob {
  id: string;
  codigo: string;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:MM
  tipoTrabajo: EstibadorJobType;
  cuentaTipo: EstibadorAccountType;
  cuentaNombre: string; // 'A&K' | 'Distribuidora Daniel' | 'DISTRIBUIDORA IAN' | nombre cliente externo
  unidadTipo: EstibadorUnitType;
  cantidad: number;
  tarifaUnitaria: number;
  totalBs: number;
  responsable: string;
  productos: EstibadorJobProduct[]; // solo informativo
  notas?: string;
  creadoEn: string;
}

export interface EstibadorAccountPayment {
  id: string;
  cuentaTipo: EstibadorAccountType;
  cuentaNombre: string;
  montoBs: number;
  fecha: string; // YYYY-MM-DD
  entregadoPor: string;
  recibidoPor: string;
  metodoPago: EstibadorPaymentMethod;
  referencia?: string;
  creadoEn: string;
}

export interface EstibadorAdvance {
  id: string;
  workerId: string;
  fecha: string; // YYYY-MM-DD
  montoBs: number;
  entregadoPor: string;
  notas?: string;
  creadoEn: string;
}

export interface EstibadorConsumption {
  id: string;
  workerId: string;
  fecha: string; // YYYY-MM-DD
  tiendaOrigen: EstibadorStoreId;
  catalogItemId?: string;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  totalBs: number;
  notas?: string;
  creadoEn: string;
}

export interface EstibadorSettlement {
  id: string;
  semanaInicio: string; // YYYY-MM-DD (Monday)
  semanaFin: string; // YYYY-MM-DD (Sunday)
  workerId: string;
  workerNombre: string;
  trabajosCount: number;
  totalGanadoBs: number;
  totalAdelantosBs: number;
  totalConsumosBs: number;
  netoAPagarBs: number;
  montoPagadoBs: number;
  fechaPago: string; // YYYY-MM-DD
  pagadoPor: string;
  metodoPago: EstibadorPaymentMethod;
  notas?: string;
  creadoEn: string;
}

export interface EstibadorClosedDay {
  fecha: string; // YYYY-MM-DD
  cerradoPor: string;
  cerradoEn: string;
  totalTrabajos: number;
  totalGeneradoBs: number;
  totalDistribuidoBs: number;
  notas?: string;
}

export interface EstibadoresDatabase {
  version: number;
  administradoraFondo: string;
  workers: EstibadorWorker[];
  attendances: EstibadorAttendance[];
  catalog: EstibadorCatalogItem[];
  jobs: EstibadorJob[];
  accountPayments: EstibadorAccountPayment[];
  advances: EstibadorAdvance[];
  consumptions: EstibadorConsumption[];
  settlements: EstibadorSettlement[];
  closedDays: EstibadorClosedDay[];
}

export interface EstibadorJobShare {
  workerId: string;
  workerNombre: string;
  montoBs: number;
}

export interface EstibadorJobWithShares extends EstibadorJob {
  participantes: EstibadorJobShare[];
  totalDistribuidoBs: number;
  sinParticipantes: boolean;
  jornadaCerrada: boolean;
}

export interface EstibadorAccountSummary {
  cuentaTipo: EstibadorAccountType;
  cuentaNombre: string;
  trabajosCount: number;
  totalGeneradoBs: number;
  totalPagadoBs: number;
  saldoPendienteBs: number;
}

export interface EstibadoresWorkspace {
  administradoraFondo: string;
  workers: EstibadorWorker[];
  attendances: EstibadorAttendance[];
  catalog: EstibadorCatalogItem[];
  jobs: EstibadorJobWithShares[];
  accountPayments: EstibadorAccountPayment[];
  accounts: EstibadorAccountSummary[];
  advances: EstibadorAdvance[];
  consumptions: EstibadorConsumption[];
  settlements: EstibadorSettlement[];
  closedDays: EstibadorClosedDay[];
  summary: {
    totalGeneradoBs: number;
    totalDistribuidoBs: number;
    diferenciaCuadreBs: number;
    sinAsignarBs: number;
    trabajosSinParticipantes: number;
    totalRecaudadoBs: number;
    totalPorCobrarBs: number;
    totalAdelantosBs: number;
    totalConsumosBs: number;
    totalPagadoLiquidacionesBs: number;
    totalPendienteEstibadoresBs: number;
  };
}
