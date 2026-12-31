import express from 'express';
import fs from 'fs';
import path from 'path';
import type {
  EstibadorAccountPayment,
  EstibadorAccountSummary,
  EstibadorAccountType,
  EstibadorAdvance,
  EstibadorAttendance,
  EstibadorCatalogCategory,
  EstibadorCatalogItem,
  EstibadorConsumption,
  EstibadoresDatabase,
  EstibadoresWorkspace,
  EstibadorJob,
  EstibadorJobProduct,
  EstibadorJobShare,
  EstibadorJobType,
  EstibadorJobWithShares,
  EstibadorPaymentMethod,
  EstibadorSettlement,
  EstibadorStoreId,
  EstibadorUnitType,
  EstibadorWorker,
} from '../src/types/estibadores.ts';
import {
  ESTIBADOR_JOB_TYPE_LABELS,
  ESTIBADOR_RATES,
  ESTIBADOR_STORES,
} from '../src/types/estibadores.ts';

const VALID_JOB_TYPES = Object.keys(ESTIBADOR_JOB_TYPE_LABELS) as EstibadorJobType[];
const VALID_UNITS: EstibadorUnitType[] = ['QUINTAL', 'CAJA_PAQUETE'];
const VALID_PAYMENT_METHODS: EstibadorPaymentMethod[] = [
  'EFECTIVO',
  'TRANSFERENCIA_QR',
  'DEPOSITO',
];

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function isDateString(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function isTimeString(v: unknown): v is string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toLocalIsoDate(dt);
}

function getMonday(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay(); // 0=Sun
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + diff);
  return toLocalIsoDate(dt);
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function createInitialEstibadoresDb(): EstibadoresDatabase {
  const today = toLocalIsoDate(new Date());
  const thisMonday = getMonday(today);
  const prevMonday = shiftDays(thisMonday, -7);
  const prevSunday = shiftDays(thisMonday, -1);
  const prevMid = shiftDays(prevMonday, 2);

  const workers: EstibadorWorker[] = [
    {
      id: 'est_w1',
      nombreCompleto: 'Juan Carlos Quispe',
      celular: '76512034',
      ci: '8912456 SC',
      notas: 'Encargado de descarga en camión',
      activo: true,
      fechaIngreso: prevMonday,
    },
    {
      id: 'est_w2',
      nombreCompleto: 'Marco Antonio Condori',
      celular: '71098421',
      ci: '9431208 SC',
      notas: 'Turno completo',
      activo: true,
      fechaIngreso: prevMonday,
    },
    {
      id: 'est_w3',
      nombreCompleto: 'Luis Fernando Mamani',
      celular: '78432109',
      ci: '7810294 SC',
      notas: 'Apoya también en externos',
      activo: true,
      fechaIngreso: prevMonday,
    },
    {
      id: 'est_w4',
      nombreCompleto: 'Ramiro Choque Vargas',
      celular: '72156789',
      ci: '1029384 SC',
      notas: 'Suele ingresar más tarde algunos días',
      activo: true,
      fechaIngreso: prevMonday,
    },
    {
      id: 'est_w5',
      nombreCompleto: 'Pedro Gutiérrez (Inactivo)',
      celular: '75011223',
      ci: '6543219 SC',
      notas: 'Se retiró la semana pasada',
      activo: false,
      fechaIngreso: shiftDays(prevMonday, -30),
    },
  ];

  const catalog: EstibadorCatalogItem[] = [
    {
      id: 'cat_1',
      nombre: 'Harina 000 Cañuelas 25 kg',
      categoria: 'MERCADERIA',
      origen: 'A&K',
      unidadSugerida: 'qq',
      precioReferencia: 0,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_2',
      nombre: 'Azúcar Guabirá 46 kg',
      categoria: 'MERCADERIA',
      origen: 'DISTRIBUIDORA IAN',
      unidadSugerida: 'qq',
      precioReferencia: 0,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_3',
      nombre: 'Arroz Grano de Oro 46 kg',
      categoria: 'MERCADERIA',
      origen: 'Distribuidora Daniel',
      unidadSugerida: 'qq',
      precioReferencia: 0,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_4',
      nombre: 'Aceite Fino 1 L (caja x12)',
      categoria: 'MERCADERIA',
      origen: 'Distribuidora Daniel',
      unidadSugerida: 'cajas',
      precioReferencia: 0,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_5',
      nombre: 'Fideo Lazzaroni (paquete)',
      categoria: 'MERCADERIA',
      origen: 'EXTERNO',
      unidadSugerida: 'paquetes',
      precioReferencia: 0,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_6',
      nombre: 'Soda Coca-Cola 2 L',
      categoria: 'CONSUMO_PERSONAL',
      origen: 'A&K',
      unidadSugerida: 'unidad',
      precioReferencia: 14,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_7',
      nombre: 'Agua Vital 600 ml',
      categoria: 'CONSUMO_PERSONAL',
      origen: 'DISTRIBUIDORA IAN',
      unidadSugerida: 'unidad',
      precioReferencia: 5,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_8',
      nombre: 'Energizante Volt 500 ml',
      categoria: 'CONSUMO_PERSONAL',
      origen: 'Distribuidora Daniel',
      unidadSugerida: 'unidad',
      precioReferencia: 10,
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'cat_9',
      nombre: 'Soda Sprite / Fanta 500 ml',
      categoria: 'CONSUMO_PERSONAL',
      origen: 'A&K',
      unidadSugerida: 'unidad',
      precioReferencia: 6,
      creadoEn: new Date().toISOString(),
    },
  ];

  // Today's attendance shows late arrival (09:00) and early departure (14:00) clearly
  const attendances: EstibadorAttendance[] = [
    {
      id: 'att_prev_1',
      workerId: 'est_w1',
      fecha: prevMid,
      horaEntrada: '07:30',
      horaSalida: '17:00',
    },
    {
      id: 'att_prev_2',
      workerId: 'est_w2',
      fecha: prevMid,
      horaEntrada: '07:30',
      horaSalida: '17:00',
    },
    {
      id: 'att_prev_3',
      workerId: 'est_w3',
      fecha: prevMid,
      horaEntrada: '07:30',
      horaSalida: '17:00',
    },
    {
      id: 'att_t1',
      workerId: 'est_w1',
      fecha: today,
      horaEntrada: '07:30',
      horaSalida: null,
    },
    {
      id: 'att_t2',
      workerId: 'est_w2',
      fecha: today,
      horaEntrada: '07:30',
      horaSalida: null,
    },
    {
      id: 'att_t3',
      workerId: 'est_w3',
      fecha: today,
      horaEntrada: '07:30',
      horaSalida: '14:00',
      observacion: 'Se retiró a las 14:00',
    },
    {
      id: 'att_t4',
      workerId: 'est_w4',
      fecha: today,
      horaEntrada: '09:00',
      horaSalida: null,
      observacion: 'Llegó a las 09:00',
    },
  ];

  const jobs: EstibadorJob[] = [
    // Previous week closed day jobs (already settled)
    {
      id: 'job_p1',
      codigo: 'EST-001',
      fecha: prevMid,
      hora: '08:30',
      tipoTrabajo: 'DESCARGA_TIENDA',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'DISTRIBUIDORA IAN',
      unidadTipo: 'QUINTAL',
      cantidad: 120,
      tarifaUnitaria: 1.2,
      totalBs: 144,
      responsable: 'Daniela Oblitas Vega',
      productos: [{ catalogItemId: 'cat_2', nombre: 'Azúcar Guabirá 46 kg', cantidad: 120, unidad: 'qq' }],
      notas: 'Descarga camión ingenio',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'job_p2',
      codigo: 'EST-002',
      fecha: prevMid,
      hora: '11:00',
      tipoTrabajo: 'CARGADA_CAMIONETA',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'A&K',
      unidadTipo: 'CAJA_PAQUETE',
      cantidad: 60,
      tarifaUnitaria: 0.5,
      totalBs: 30,
      responsable: 'Encargado A&K',
      productos: [{ catalogItemId: 'cat_4', nombre: 'Aceite Fino 1 L (caja x12)', cantidad: 60, unidad: 'cajas' }],
      creadoEn: new Date().toISOString(),
    },
    // Today's jobs showing exact attendance-time split
    {
      id: 'job_t1',
      codigo: 'EST-003',
      fecha: today,
      hora: '08:00', // Only w1, w2, w3 present (w4 arrives at 09:00)
      tipoTrabajo: 'TRASPASO_DIRECTO',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'A&K',
      unidadTipo: 'QUINTAL',
      cantidad: 50,
      tarifaUnitaria: 1.2,
      totalBs: 60,
      responsable: 'Encargado A&K',
      productos: [{ catalogItemId: 'cat_1', nombre: 'Harina 000 Cañuelas 25 kg', cantidad: 50, unidad: 'qq' }],
      notas: 'Traspaso directo camión a cliente (antes de la llegada de Ramiro)',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'job_t2',
      codigo: 'EST-004',
      fecha: today,
      hora: '10:30', // w1, w2, w3, w4 all present
      tipoTrabajo: 'DESCARGA_TIENDA',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'Distribuidora Daniel',
      unidadTipo: 'QUINTAL',
      cantidad: 80,
      tarifaUnitaria: 1.2,
      totalBs: 96,
      responsable: 'Daniel Airton Porcel Oblitas',
      productos: [{ catalogItemId: 'cat_3', nombre: 'Arroz Grano de Oro 46 kg', cantidad: 80, unidad: 'qq' }],
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'job_t3',
      codigo: 'EST-005',
      fecha: today,
      hora: '15:00', // Only w1, w2, w4 present (w3 left at 14:00)
      tipoTrabajo: 'TRABAJO_EXTERNO',
      cuentaTipo: 'EXTERNO',
      cuentaNombre: 'Panadería El Trigal',
      unidadTipo: 'QUINTAL',
      cantidad: 25,
      tarifaUnitaria: 1.2,
      totalBs: 30,
      responsable: 'Don Roberto (Panadería)',
      productos: [{ catalogItemId: 'cat_1', nombre: 'Harina 000 Cañuelas 25 kg', cantidad: 25, unidad: 'qq' }],
      notas: 'Descarga externa (Luis ya se había retirado)',
      creadoEn: new Date().toISOString(),
    },
  ];

  const accountPayments: EstibadorAccountPayment[] = [
    {
      id: 'pay_p1',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'DISTRIBUIDORA IAN',
      montoBs: 144,
      fecha: prevSunday,
      entregadoPor: 'Daniela Oblitas Vega',
      recibidoPor: 'Daniela Oblitas Vega (Fondo)',
      metodoPago: 'EFECTIVO',
      referencia: 'Pago semana pasada',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'pay_p2',
      cuentaTipo: 'TIENDA',
      cuentaNombre: 'A&K',
      montoBs: 50,
      fecha: today,
      entregadoPor: 'A&K',
      recibidoPor: 'Daniela Oblitas Vega',
      metodoPago: 'TRANSFERENCIA_QR',
      referencia: 'Abono parcial',
      creadoEn: new Date().toISOString(),
    },
  ];

  const advances: EstibadorAdvance[] = [
    {
      id: 'adv_1',
      workerId: 'est_w1',
      fecha: today,
      montoBs: 20,
      entregadoPor: 'Daniela Oblitas Vega',
      notas: 'Adelanto para pasajes',
      creadoEn: new Date().toISOString(),
    },
  ];

  const consumptions: EstibadorConsumption[] = [
    {
      id: 'con_1',
      workerId: 'est_w2',
      fecha: today,
      tiendaOrigen: 'A&K',
      catalogItemId: 'cat_6',
      productoNombre: 'Soda Coca-Cola 2 L',
      cantidad: 1,
      precioUnitario: 14,
      totalBs: 14,
      notas: 'Consumo del grupo / anotado a Marco',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'con_2',
      workerId: 'est_w4',
      fecha: today,
      tiendaOrigen: 'DISTRIBUIDORA IAN',
      catalogItemId: 'cat_7',
      productoNombre: 'Agua Vital 600 ml',
      cantidad: 2,
      precioUnitario: 5,
      totalBs: 10,
      creadoEn: new Date().toISOString(),
    },
  ];

  const settlements: EstibadorSettlement[] = [
    {
      id: 'set_p1',
      semanaInicio: prevMonday,
      semanaFin: prevSunday,
      workerId: 'est_w1',
      workerNombre: 'Juan Carlos Quispe',
      trabajosCount: 2,
      totalGanadoBs: 58,
      totalAdelantosBs: 0,
      totalConsumosBs: 0,
      netoAPagarBs: 58,
      montoPagadoBs: 58,
      fechaPago: prevSunday,
      pagadoPor: 'Daniela Oblitas Vega',
      metodoPago: 'EFECTIVO',
      notas: 'Liquidación semana cerrada',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'set_p2',
      semanaInicio: prevMonday,
      semanaFin: prevSunday,
      workerId: 'est_w2',
      workerNombre: 'Marco Antonio Condori',
      trabajosCount: 2,
      totalGanadoBs: 58,
      totalAdelantosBs: 0,
      totalConsumosBs: 0,
      netoAPagarBs: 58,
      montoPagadoBs: 58,
      fechaPago: prevSunday,
      pagadoPor: 'Daniela Oblitas Vega',
      metodoPago: 'EFECTIVO',
      creadoEn: new Date().toISOString(),
    },
    {
      id: 'set_p3',
      semanaInicio: prevMonday,
      semanaFin: prevSunday,
      workerId: 'est_w3',
      workerNombre: 'Luis Fernando Mamani',
      trabajosCount: 2,
      totalGanadoBs: 58,
      totalAdelantosBs: 0,
      totalConsumosBs: 0,
      netoAPagarBs: 58,
      montoPagadoBs: 58,
      fechaPago: prevSunday,
      pagadoPor: 'Daniela Oblitas Vega',
      metodoPago: 'EFECTIVO',
      creadoEn: new Date().toISOString(),
    },
  ];

  const closedDays = [
    {
      fecha: prevMid,
      cerradoPor: 'Daniela Oblitas Vega',
      cerradoEn: new Date().toISOString(),
      totalTrabajos: 2,
      totalGeneradoBs: 174,
      totalDistribuidoBs: 174,
      notas: 'Jornada de la semana anterior cerrada',
    },
  ];

  return {
    version: 1,
    administradoraFondo: 'Daniela Oblitas Vega',
    workers,
    attendances,
    catalog,
    jobs,
    accountPayments,
    advances,
    consumptions,
    settlements,
    closedDays,
  };
}

function computeJobShares(
  job: EstibadorJob,
  attendances: EstibadorAttendance[],
  workersById: Map<string, EstibadorWorker>
): { participantes: EstibadorJobShare[]; totalDistribuidoBs: number; sinParticipantes: boolean } {
  const jobMin = timeToMinutes(job.hora);
  // Deduplicate workerIds present at job.fecha and job.hora (1 shift per day)
  const eligibleIds = new Set<string>();
  for (const att of attendances) {
    if (att.fecha !== job.fecha) continue;
    const worker = workersById.get(att.workerId);
    if (!worker) continue;
    const startMin = timeToMinutes(att.horaEntrada);
    const endMin = att.horaSalida ? timeToMinutes(att.horaSalida) : 24 * 60;
    if (jobMin >= startMin && jobMin <= endMin) {
      eligibleIds.add(att.workerId);
    }
  }

  const eligible = Array.from(eligibleIds)
    .map((id) => workersById.get(id)!)
    .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'));

  if (eligible.length === 0) {
    return { participantes: [], totalDistribuidoBs: 0, sinParticipantes: true };
  }

  const totalCents = Math.round(round2(job.totalBs) * 100);
  const baseCents = Math.floor(totalCents / eligible.length);
  const remainder = totalCents % eligible.length;

  const participantes: EstibadorJobShare[] = eligible.map((w, idx) => {
    const shareCents = baseCents + (idx < remainder ? 1 : 0);
    return {
      workerId: w.id,
      workerNombre: w.nombreCompleto,
      montoBs: shareCents / 100,
    };
  });

  const totalDistribuidoBs = round2(participantes.reduce((s, p) => s + p.montoBs, 0));
  return { participantes, totalDistribuidoBs, sinParticipantes: false };
}

function buildWorkspace(db: EstibadoresDatabase): EstibadoresWorkspace {
  const workersById = new Map(db.workers.map((w) => [w.id, w]));
  const closedSet = new Set(db.closedDays.map((d) => d.fecha));

  const jobsWithShares: EstibadorJobWithShares[] = [...db.jobs]
    .sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`))
    .map((job) => {
      const share = computeJobShares(job, db.attendances, workersById);
      return {
        ...job,
        ...share,
        jornadaCerrada: closedSet.has(job.fecha),
      };
    });

  // Accounts: always include the 3 stores + every external client referenced in jobs or payments
  const accountsMap = new Map<string, EstibadorAccountSummary>();
  for (const store of ESTIBADOR_STORES) {
    accountsMap.set(`TIENDA:${store}`, {
      cuentaTipo: 'TIENDA',
      cuentaNombre: store,
      trabajosCount: 0,
      totalGeneradoBs: 0,
      totalPagadoBs: 0,
      saldoPendienteBs: 0,
    });
  }

  for (const job of db.jobs) {
    const key = `${job.cuentaTipo}:${job.cuentaNombre}`;
    const existing = accountsMap.get(key) || {
      cuentaTipo: job.cuentaTipo,
      cuentaNombre: job.cuentaNombre,
      trabajosCount: 0,
      totalGeneradoBs: 0,
      totalPagadoBs: 0,
      saldoPendienteBs: 0,
    };
    existing.trabajosCount += 1;
    existing.totalGeneradoBs = round2(existing.totalGeneradoBs + job.totalBs);
    accountsMap.set(key, existing);
  }

  for (const pay of db.accountPayments) {
    const key = `${pay.cuentaTipo}:${pay.cuentaNombre}`;
    const existing = accountsMap.get(key) || {
      cuentaTipo: pay.cuentaTipo,
      cuentaNombre: pay.cuentaNombre,
      trabajosCount: 0,
      totalGeneradoBs: 0,
      totalPagadoBs: 0,
      saldoPendienteBs: 0,
    };
    existing.totalPagadoBs = round2(existing.totalPagadoBs + pay.montoBs);
    accountsMap.set(key, existing);
  }

  const accounts = Array.from(accountsMap.values()).map((acc) => ({
    ...acc,
    saldoPendienteBs: round2(acc.totalGeneradoBs - acc.totalPagadoBs),
  }));

  const totalGeneradoBs = round2(jobsWithShares.reduce((s, j) => s + j.totalBs, 0));
  const totalDistribuidoBs = round2(jobsWithShares.reduce((s, j) => s + j.totalDistribuidoBs, 0));
  const sinAsignarBs = round2(
    jobsWithShares.filter((j) => j.sinParticipantes).reduce((s, j) => s + j.totalBs, 0)
  );
  const trabajosSinParticipantes = jobsWithShares.filter((j) => j.sinParticipantes).length;
  const totalRecaudadoBs = round2(db.accountPayments.reduce((s, p) => s + p.montoBs, 0));
  const totalPorCobrarBs = round2(totalGeneradoBs - totalRecaudadoBs);
  const totalAdelantosBs = round2(db.advances.reduce((s, a) => s + a.montoBs, 0));
  const totalConsumosBs = round2(db.consumptions.reduce((s, c) => s + c.totalBs, 0));
  const totalPagadoLiquidacionesBs = round2(
    db.settlements.reduce((s, st) => s + st.montoPagadoBs, 0)
  );
  const totalPendienteEstibadoresBs = round2(
    totalDistribuidoBs - totalAdelantosBs - totalConsumosBs - totalPagadoLiquidacionesBs
  );

  return {
    administradoraFondo: db.administradoraFondo,
    workers: [...db.workers].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombreCompleto.localeCompare(b.nombreCompleto, 'es')),
    attendances: [...db.attendances],
    catalog: [...db.catalog].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    jobs: jobsWithShares,
    accountPayments: [...db.accountPayments].sort((a, b) => `${b.fecha} ${b.creadoEn}`.localeCompare(`${a.fecha} ${a.creadoEn}`)),
    accounts,
    advances: [...db.advances].sort((a, b) => `${b.fecha} ${b.creadoEn}`.localeCompare(`${a.fecha} ${a.creadoEn}`)),
    consumptions: [...db.consumptions].sort((a, b) => `${b.fecha} ${b.creadoEn}`.localeCompare(`${a.fecha} ${a.creadoEn}`)),
    settlements: [...db.settlements].sort((a, b) => `${b.semanaInicio} ${b.creadoEn}`.localeCompare(`${a.semanaInicio} ${a.creadoEn}`)),
    closedDays: [...db.closedDays].sort((a, b) => b.fecha.localeCompare(a.fecha)),
    summary: {
      totalGeneradoBs,
      totalDistribuidoBs,
      diferenciaCuadreBs: round2(totalGeneradoBs - totalDistribuidoBs),
      sinAsignarBs,
      trabajosSinParticipantes,
      totalRecaudadoBs,
      totalPorCobrarBs,
      totalAdelantosBs,
      totalConsumosBs,
      totalPagadoLiquidacionesBs,
      totalPendienteEstibadoresBs,
    },
  };
}

export function createEstibadoresRouter(dataDir: string): express.Router {
  const router = express.Router();
  const dbFile = path.join(dataDir, 'estibadores.json');

  function ensureDir() {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  }

  function loadDb(): EstibadoresDatabase {
    ensureDir();
    if (!fs.existsSync(dbFile)) {
      const seed = createInitialEstibadoresDb();
      fs.writeFileSync(dbFile, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    try {
      const rawText = fs.readFileSync(dbFile, 'utf8');
      const parsed = JSON.parse(rawText.replaceAll("\"Carlita\"", "\"Distribuidora Daniel\"")) as EstibadoresDatabase;
      if (rawText.includes("\"Carlita\"")) fs.writeFileSync(dbFile, JSON.stringify(parsed, null, 2), 'utf8');
      return {
        ...createInitialEstibadoresDb(),
        ...parsed,
        workers: Array.isArray(parsed.workers) ? parsed.workers : [],
        attendances: Array.isArray(parsed.attendances) ? parsed.attendances : [],
        catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
        jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
        accountPayments: Array.isArray(parsed.accountPayments) ? parsed.accountPayments : [],
        advances: Array.isArray(parsed.advances) ? parsed.advances : [],
        consumptions: Array.isArray(parsed.consumptions) ? parsed.consumptions : [],
        settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
        closedDays: Array.isArray(parsed.closedDays) ? parsed.closedDays : [],
      };
    } catch {
      const seed = createInitialEstibadoresDb();
      fs.writeFileSync(dbFile, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
  }

  function saveDb(db: EstibadoresDatabase) {
    ensureDir();
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf8');
  }

  function isClosed(db: EstibadoresDatabase, fecha: string): boolean {
    return db.closedDays.some((d) => d.fecha === fecha);
  }

  function nextJobCode(db: EstibadoresDatabase): string {
    let max = 0;
    for (const j of db.jobs) {
      const m = j.codigo.match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return `EST-${String(max + 1).padStart(3, '0')}`;
  }

  function sendWorkspace(res: express.Response, db: EstibadoresDatabase, extra?: Record<string, unknown>) {
    res.json({ workspace: buildWorkspace(db), ...(extra || {}) });
  }

  // GET workspace
  router.get('/workspace', (_req, res) => {
    const db = loadDb();
    sendWorkspace(res, db);
  });

  // GET JSON backup
  router.get('/backup', (_req, res) => {
    const db = loadDb();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="respaldo_estibadores_${toLocalIsoDate(new Date())}.json"`
    );
    res.send(JSON.stringify(db, null, 2));
  });

  // --- WORKERS ---
  router.post('/workers', (req, res) => {
    const db = loadDb();
    const { nombreCompleto, celular, ci, notas } = req.body || {};
    const name = String(nombreCompleto || '').trim();
    if (!name) return res.status(400).json({ error: 'El nombre completo es obligatorio.' });

    const worker: EstibadorWorker = {
      id: uid('est_w'),
      nombreCompleto: name,
      celular: String(celular || '').trim(),
      ci: String(ci || '').trim(),
      notas: String(notas || '').trim() || undefined,
      activo: true,
      fechaIngreso: toLocalIsoDate(new Date()),
    };
    db.workers.push(worker);
    saveDb(db);
    sendWorkspace(res, db, { worker });
  });

  router.patch('/workers/:id', (req, res) => {
    const db = loadDb();
    const worker = db.workers.find((w) => w.id === req.params.id);
    if (!worker) return res.status(404).json({ error: 'Trabajador no encontrado.' });

    const { nombreCompleto, celular, ci, notas, activo } = req.body || {};
    if (nombreCompleto !== undefined) {
      const name = String(nombreCompleto).trim();
      if (!name) return res.status(400).json({ error: 'El nombre completo no puede estar vacío.' });
      worker.nombreCompleto = name;
    }
    if (celular !== undefined) worker.celular = String(celular).trim();
    if (ci !== undefined) worker.ci = String(ci).trim();
    if (notas !== undefined) worker.notas = String(notas).trim() || undefined;
    if (typeof activo === 'boolean') worker.activo = activo;

    saveDb(db);
    sendWorkspace(res, db, { worker });
  });

  // --- ATTENDANCE (1 shift per worker per day) ---
  router.post('/attendance', (req, res) => {
    const db = loadDb();
    const { workerId, fecha, horaEntrada, horaSalida, observacion } = req.body || {};
    if (!db.workers.some((w) => w.id === workerId)) {
      return res.status(404).json({ error: 'Trabajador no encontrado.' });
    }
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    if (isClosed(db, fecha)) {
      return res.status(400).json({ error: `La jornada del ${fecha} está cerrada y no puede modificarse.` });
    }
    if (!isTimeString(horaEntrada)) {
      return res.status(400).json({ error: 'Hora de entrada inválida (use HH:MM).' });
    }
    let cleanExit: string | null = null;
    if (horaSalida !== null && horaSalida !== undefined && String(horaSalida).trim() !== '') {
      if (!isTimeString(horaSalida)) {
        return res.status(400).json({ error: 'Hora de salida inválida (use HH:MM).' });
      }
      if (timeToMinutes(horaSalida) < timeToMinutes(horaEntrada)) {
        return res.status(400).json({ error: 'La hora de salida no puede ser menor que la de entrada.' });
      }
      cleanExit = horaSalida;
    }

    const existing = db.attendances.find((a) => a.workerId === workerId && a.fecha === fecha);
    if (existing) {
      existing.horaEntrada = horaEntrada;
      existing.horaSalida = cleanExit;
      existing.observacion = String(observacion || '').trim() || undefined;
    } else {
      db.attendances.push({
        id: uid('att'),
        workerId,
        fecha,
        horaEntrada,
        horaSalida: cleanExit,
        observacion: String(observacion || '').trim() || undefined,
      });
    }

    saveDb(db);
    sendWorkspace(res, db);
  });

  router.delete('/attendance/:id', (req, res) => {
    const db = loadDb();
    const idx = db.attendances.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Registro de asistencia no encontrado.' });
    const att = db.attendances[idx];
    if (isClosed(db, att.fecha)) {
      return res.status(400).json({ error: `La jornada del ${att.fecha} está cerrada.` });
    }
    db.attendances.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  router.post('/attendance/bulk-entry', (req, res) => {
    const db = loadDb();
    const { fecha, horaEntrada } = req.body || {};
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    if (isClosed(db, fecha)) {
      return res.status(400).json({ error: `La jornada del ${fecha} está cerrada.` });
    }
    if (!isTimeString(horaEntrada)) {
      return res.status(400).json({ error: 'Hora de entrada inválida (use HH:MM).' });
    }

    for (const w of db.workers.filter((x) => x.activo)) {
      const existing = db.attendances.find((a) => a.workerId === w.id && a.fecha === fecha);
      if (!existing) {
        db.attendances.push({
          id: uid('att'),
          workerId: w.id,
          fecha,
          horaEntrada,
          horaSalida: null,
        });
      }
    }
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- CATALOG (Independent & reusable) ---
  router.post('/catalog', (req, res) => {
    const db = loadDb();
    const { nombre, categoria, origen, unidadSugerida, precioReferencia } = req.body || {};
    const cleanName = String(nombre || '').trim();
    if (!cleanName) return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });

    const cat: EstibadorCatalogCategory =
      categoria === 'CONSUMO_PERSONAL' ? 'CONSUMO_PERSONAL' : 'MERCADERIA';
    const validOrigen: EstibadorStoreId | 'EXTERNO' =
      origen === 'EXTERNO' || ESTIBADOR_STORES.includes(origen) ? origen : 'EXTERNO';

    const existing = db.catalog.find(
      (c) => c.nombre.toLowerCase() === cleanName.toLowerCase() && c.categoria === cat
    );
    if (existing) {
      return sendWorkspace(res, db, { item: existing });
    }

    const item: EstibadorCatalogItem = {
      id: uid('cat'),
      nombre: cleanName,
      categoria: cat,
      origen: validOrigen,
      unidadSugerida: String(unidadSugerida || (cat === 'CONSUMO_PERSONAL' ? 'unidad' : 'qq')).trim(),
      precioReferencia: Math.max(0, round2(Number(precioReferencia || 0))),
      creadoEn: new Date().toISOString(),
    };
    db.catalog.push(item);
    saveDb(db);
    sendWorkspace(res, db, { item });
  });

  router.delete('/catalog/:id', (req, res) => {
    const db = loadDb();
    const idx = db.catalog.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Producto no encontrado.' });
    db.catalog.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- JOBS ---
  router.post('/jobs', (req, res) => {
    const db = loadDb();
    const {
      fecha,
      hora,
      tipoTrabajo,
      cuentaTipo,
      cuentaNombre,
      unidadTipo,
      cantidad,
      responsable,
      productos,
      notas,
    } = req.body || {};

    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    if (isClosed(db, fecha)) {
      return res.status(400).json({ error: `La jornada del ${fecha} está cerrada.` });
    }
    if (!isTimeString(hora)) return res.status(400).json({ error: 'Hora inválida (use HH:MM).' });
    if (!VALID_JOB_TYPES.includes(tipoTrabajo)) {
      return res.status(400).json({ error: 'Tipo de trabajo inválido.' });
    }
    const cleanCuentaTipo: EstibadorAccountType =
      cuentaTipo === 'EXTERNO' || tipoTrabajo === 'TRABAJO_EXTERNO' ? 'EXTERNO' : 'TIENDA';
    const cleanCuentaNombre = String(cuentaNombre || '').trim();
    if (!cleanCuentaNombre) {
      return res.status(400).json({
        error:
          cleanCuentaTipo === 'EXTERNO'
            ? 'Ingresa el nombre del cliente o negocio externo.'
            : 'Selecciona la tienda correspondiente.',
      });
    }
    if (cleanCuentaTipo === 'TIENDA' && !ESTIBADOR_STORES.includes(cleanCuentaNombre as EstibadorStoreId)) {
      return res.status(400).json({ error: 'Tienda no válida.' });
    }
    if (!VALID_UNITS.includes(unidadTipo)) {
      return res.status(400).json({ error: 'Unidad de tarifa inválida.' });
    }
    const qty = Number(cantidad);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'La cantidad debe ser mayor a 0.' });
    }
    const cleanResp = String(responsable || '').trim();
    if (!cleanResp) {
      return res.status(400).json({ error: 'Indica el responsable del trabajo.' });
    }

    const rate = ESTIBADOR_RATES[unidadTipo as EstibadorUnitType];
    const totalBs = round2(qty * rate);

    const cleanProducts: EstibadorJobProduct[] = Array.isArray(productos)
      ? productos
          .map((p: EstibadorJobProduct) => ({
            catalogItemId: p.catalogItemId || undefined,
            nombre: String(p.nombre || '').trim(),
            cantidad: p.cantidad && Number(p.cantidad) > 0 ? Number(p.cantidad) : undefined,
            unidad: p.unidad ? String(p.unidad).trim() : undefined,
          }))
          .filter((p) => p.nombre.length > 0)
      : [];

    // Save any newly typed products into independent catalog for reuse
    for (const p of cleanProducts) {
      const exists = db.catalog.some(
        (c) => c.categoria === 'MERCADERIA' && c.nombre.toLowerCase() === p.nombre.toLowerCase()
      );
      if (!exists) {
        db.catalog.push({
          id: uid('cat'),
          nombre: p.nombre,
          categoria: 'MERCADERIA',
          origen:
            cleanCuentaTipo === 'EXTERNO'
              ? 'EXTERNO'
              : (cleanCuentaNombre as EstibadorStoreId),
          unidadSugerida: p.unidad || (unidadTipo === 'QUINTAL' ? 'qq' : 'cajas'),
          precioReferencia: 0,
          creadoEn: new Date().toISOString(),
        });
      }
    }

    const job: EstibadorJob = {
      id: uid('job'),
      codigo: nextJobCode(db),
      fecha,
      hora,
      tipoTrabajo,
      cuentaTipo: cleanCuentaTipo,
      cuentaNombre: cleanCuentaNombre,
      unidadTipo,
      cantidad: round2(qty),
      tarifaUnitaria: rate,
      totalBs,
      responsable: cleanResp,
      productos: cleanProducts,
      notas: String(notas || '').trim() || undefined,
      creadoEn: new Date().toISOString(),
    };
    db.jobs.push(job);
    saveDb(db);
    sendWorkspace(res, db, { job });
  });

  router.delete('/jobs/:id', (req, res) => {
    const db = loadDb();
    const idx = db.jobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Trabajo no encontrado.' });
    if (isClosed(db, db.jobs[idx].fecha)) {
      return res.status(400).json({ error: `La jornada del ${db.jobs[idx].fecha} está cerrada.` });
    }
    db.jobs.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- ACCOUNT PAYMENTS (Stores & External Clients) ---
  router.post('/payments', (req, res) => {
    const db = loadDb();
    const {
      cuentaTipo,
      cuentaNombre,
      montoBs,
      fecha,
      entregadoPor,
      recibidoPor,
      metodoPago,
      referencia,
    } = req.body || {};

    const cleanTipo: EstibadorAccountType = cuentaTipo === 'EXTERNO' ? 'EXTERNO' : 'TIENDA';
    const cleanNombre = String(cuentaNombre || '').trim();
    if (!cleanNombre) return res.status(400).json({ error: 'Selecciona la tienda o cliente externo.' });
    const amount = round2(Number(montoBs));
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    }
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    const cleanEntrega = String(entregadoPor || '').trim();
    const cleanRecibe = String(recibidoPor || '').trim();
    if (!cleanEntrega || !cleanRecibe) {
      return res.status(400).json({ error: 'Indica quién entrega y quién recibe el dinero.' });
    }
    const cleanMethod: EstibadorPaymentMethod = VALID_PAYMENT_METHODS.includes(metodoPago)
      ? metodoPago
      : 'EFECTIVO';

    const payment: EstibadorAccountPayment = {
      id: uid('pay'),
      cuentaTipo: cleanTipo,
      cuentaNombre: cleanNombre,
      montoBs: amount,
      fecha,
      entregadoPor: cleanEntrega,
      recibidoPor: cleanRecibe,
      metodoPago: cleanMethod,
      referencia: String(referencia || '').trim() || undefined,
      creadoEn: new Date().toISOString(),
    };
    db.accountPayments.push(payment);
    saveDb(db);
    sendWorkspace(res, db, { payment });
  });

  router.delete('/payments/:id', (req, res) => {
    const db = loadDb();
    const idx = db.accountPayments.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Pago no encontrado.' });
    db.accountPayments.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- ADVANCES ---
  router.post('/advances', (req, res) => {
    const db = loadDb();
    const { workerId, fecha, montoBs, entregadoPor, notas } = req.body || {};
    if (!db.workers.some((w) => w.id === workerId)) {
      return res.status(404).json({ error: 'Trabajador no encontrado.' });
    }
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    const amount = round2(Number(montoBs));
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'El monto del adelanto debe ser mayor a 0.' });
    }

    const advance: EstibadorAdvance = {
      id: uid('adv'),
      workerId,
      fecha,
      montoBs: amount,
      entregadoPor: String(entregadoPor || db.administradoraFondo).trim(),
      notas: String(notas || '').trim() || undefined,
      creadoEn: new Date().toISOString(),
    };
    db.advances.push(advance);
    saveDb(db);
    sendWorkspace(res, db, { advance });
  });

  router.delete('/advances/:id', (req, res) => {
    const db = loadDb();
    const idx = db.advances.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Adelanto no encontrado.' });
    db.advances.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- PERSONAL CONSUMPTIONS (independent catalog) ---
  router.post('/consumptions', (req, res) => {
    const db = loadDb();
    const {
      workerId,
      fecha,
      tiendaOrigen,
      catalogItemId,
      productoNombre,
      cantidad,
      precioUnitario,
      notas,
    } = req.body || {};

    if (!db.workers.some((w) => w.id === workerId)) {
      return res.status(404).json({ error: 'Trabajador no encontrado.' });
    }
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    if (!ESTIBADOR_STORES.includes(tiendaOrigen)) {
      return res.status(400).json({ error: 'Selecciona la tienda de donde salió el producto.' });
    }
    const cleanProduct = String(productoNombre || '').trim();
    if (!cleanProduct) return res.status(400).json({ error: 'Ingresa el producto consumido.' });

    const qty = Number(cantidad);
    const unitPrice = round2(Number(precioUnitario));
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'La cantidad debe ser mayor a 0.' });
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return res.status(400).json({ error: 'El precio unitario debe ser mayor a 0.' });
    }

    // Save to reusable personal consumption catalog if new
    let linkedCatId: string | undefined = catalogItemId || undefined;
    const existingCat = db.catalog.find(
      (c) =>
        c.categoria === 'CONSUMO_PERSONAL' &&
        c.nombre.toLowerCase() === cleanProduct.toLowerCase()
    );
    if (!existingCat) {
      const created: EstibadorCatalogItem = {
        id: uid('cat'),
        nombre: cleanProduct,
        categoria: 'CONSUMO_PERSONAL',
        origen: tiendaOrigen,
        unidadSugerida: 'unidad',
        precioReferencia: unitPrice,
        creadoEn: new Date().toISOString(),
      };
      db.catalog.push(created);
      linkedCatId = created.id;
    } else if (!linkedCatId) {
      linkedCatId = existingCat.id;
    }

    const consumption: EstibadorConsumption = {
      id: uid('con'),
      workerId,
      fecha,
      tiendaOrigen,
      catalogItemId: linkedCatId,
      productoNombre: cleanProduct,
      cantidad: round2(qty),
      precioUnitario: unitPrice,
      totalBs: round2(qty * unitPrice),
      notas: String(notas || '').trim() || undefined,
      creadoEn: new Date().toISOString(),
    };
    db.consumptions.push(consumption);
    saveDb(db);
    sendWorkspace(res, db, { consumption });
  });

  router.delete('/consumptions/:id', (req, res) => {
    const db = loadDb();
    const idx = db.consumptions.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Consumo no encontrado.' });
    db.consumptions.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  // --- WEEKLY SETTLEMENTS ---
  router.post('/settlements', (req, res) => {
    const db = loadDb();
    const {
      semanaInicio,
      semanaFin,
      workerId,
      montoPagadoBs,
      fechaPago,
      pagadoPor,
      metodoPago,
      notas,
    } = req.body || {};

    if (!isDateString(semanaInicio) || !isDateString(semanaFin)) {
      return res.status(400).json({ error: 'Rango semanal inválido.' });
    }
    const worker = db.workers.find((w) => w.id === workerId);
    if (!worker) return res.status(404).json({ error: 'Trabajador no encontrado.' });
    if (!isDateString(fechaPago)) return res.status(400).json({ error: 'Fecha de pago inválida.' });

    const already = db.settlements.some(
      (s) => s.workerId === workerId && s.semanaInicio === semanaInicio && s.semanaFin === semanaFin
    );
    if (already) {
      return res.status(400).json({
        error: `${worker.nombreCompleto} ya tiene una liquidación registrada en esa semana.`,
      });
    }

    const workersById = new Map(db.workers.map((w) => [w.id, w]));
    let trabajosCount = 0;
    let totalGanadoBs = 0;
    for (const job of db.jobs) {
      if (job.fecha < semanaInicio || job.fecha > semanaFin) continue;
      const { participantes } = computeJobShares(job, db.attendances, workersById);
      const found = participantes.find((p) => p.workerId === workerId);
      if (found) {
        trabajosCount += 1;
        totalGanadoBs = round2(totalGanadoBs + found.montoBs);
      }
    }

    const totalAdelantosBs = round2(
      db.advances
        .filter((a) => a.workerId === workerId && a.fecha >= semanaInicio && a.fecha <= semanaFin)
        .reduce((s, a) => s + a.montoBs, 0)
    );
    const totalConsumosBs = round2(
      db.consumptions
        .filter((c) => c.workerId === workerId && c.fecha >= semanaInicio && c.fecha <= semanaFin)
        .reduce((s, c) => s + c.totalBs, 0)
    );
    const netoAPagarBs = round2(totalGanadoBs - totalAdelantosBs - totalConsumosBs);
    const paidAmount =
      montoPagadoBs !== undefined && montoPagadoBs !== ''
        ? round2(Number(montoPagadoBs))
        : Math.max(0, netoAPagarBs);

    const cleanMethod: EstibadorPaymentMethod = VALID_PAYMENT_METHODS.includes(metodoPago)
      ? metodoPago
      : 'EFECTIVO';

    const settlement: EstibadorSettlement = {
      id: uid('set'),
      semanaInicio,
      semanaFin,
      workerId,
      workerNombre: worker.nombreCompleto,
      trabajosCount,
      totalGanadoBs,
      totalAdelantosBs,
      totalConsumosBs,
      netoAPagarBs,
      montoPagadoBs: paidAmount,
      fechaPago,
      pagadoPor: String(pagadoPor || db.administradoraFondo).trim(),
      metodoPago: cleanMethod,
      notas: String(notas || '').trim() || undefined,
      creadoEn: new Date().toISOString(),
    };

    db.settlements.push(settlement);
    saveDb(db);
    sendWorkspace(res, db, { settlement });
  });

  // --- CLOSE / REOPEN DAY ---
  router.post('/days/close', (req, res) => {
    const db = loadDb();
    const { fecha, cerradoPor, notas } = req.body || {};
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    if (isClosed(db, fecha)) {
      return res.status(400).json({ error: `La jornada del ${fecha} ya está cerrada.` });
    }

    const workersById = new Map(db.workers.map((w) => [w.id, w]));
    const dayJobs = db.jobs.filter((j) => j.fecha === fecha);
    let totalGeneradoBs = 0;
    let totalDistribuidoBs = 0;
    for (const j of dayJobs) {
      totalGeneradoBs = round2(totalGeneradoBs + j.totalBs);
      const { totalDistribuidoBs: dist } = computeJobShares(j, db.attendances, workersById);
      totalDistribuidoBs = round2(totalDistribuidoBs + dist);
    }

    db.closedDays.push({
      fecha,
      cerradoPor: String(cerradoPor || db.administradoraFondo).trim(),
      cerradoEn: new Date().toISOString(),
      totalTrabajos: dayJobs.length,
      totalGeneradoBs,
      totalDistribuidoBs,
      notas: String(notas || '').trim() || undefined,
    });
    saveDb(db);
    sendWorkspace(res, db);
  });

  router.post('/days/reopen', (req, res) => {
    const db = loadDb();
    const { fecha } = req.body || {};
    if (!isDateString(fecha)) return res.status(400).json({ error: 'Fecha inválida.' });
    const idx = db.closedDays.findIndex((d) => d.fecha === fecha);
    if (idx === -1) return res.status(404).json({ error: 'Esa jornada no está cerrada.' });
    db.closedDays.splice(idx, 1);
    saveDb(db);
    sendWorkspace(res, db);
  });

  return router;
}
