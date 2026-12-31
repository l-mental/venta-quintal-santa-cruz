import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createInitialDatabase } from './server/seed.ts';
import { createEstibadoresRouter } from './server/estibadores.ts';
import type {
  BusinessId,
  CurrencyCode,
  DatabaseState,
  ExchangeRates,
  InterBusinessDebt,
  PaymentCondition,
  PaymentMethod,
  PermissionKey,
  Product,
  Purchase,
  SaleItem,
  SaleOrder,
  UserAccount,
} from './src/types.ts';
import {
  BAG_25_KG,
  QUINTAL_PER_BAG_25KG,
  formatBagConversionSummary,
  formatClosedStockWithEquivalence,
  formatQqNum,
  getKgPerQuintal,
  isPresentation25Kg,
  isValidHalfQuintal,
} from './src/lib/units.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'abarrotes-data')
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

let mutationCounter = 0;

function migrateDbIfNeeded(db: DatabaseState): DatabaseState {
  let changed = false;
  const mamaBiz = db.businesses.find((b) => b.id === 'neg_mama');
  if (mamaBiz) {
    if (mamaBiz.nombre !== 'DISTRIBUIDORA IAN' || mamaBiz.nombreCorto !== 'DISTRIBUIDORA IAN' || mamaBiz.titular !== 'Daniela Oblitas Vega' || mamaBiz.ci !== '6288401') {
      mamaBiz.nombre = 'DISTRIBUIDORA IAN';
      mamaBiz.nombreCorto = 'DISTRIBUIDORA IAN';
      mamaBiz.titular = 'Daniela Oblitas Vega';
      mamaBiz.ci = '6288401';
      mamaBiz.nit = '6288401';
      changed = true;
    }
  }
  const hermanoBiz = db.businesses.find((b) => b.id === 'neg_hermano');
  if (hermanoBiz) {
    if (hermanoBiz.nombre !== 'Distribuidora Daniel' || hermanoBiz.nombreCorto !== 'Distribuidora Daniel' || hermanoBiz.titular !== 'Daniel Airton Porcel Oblitas' || hermanoBiz.ci !== '13428244') {
      hermanoBiz.nombre = 'Distribuidora Daniel';
      hermanoBiz.nombreCorto = 'Distribuidora Daniel';
      hermanoBiz.titular = 'Daniel Airton Porcel Oblitas';
      hermanoBiz.ci = '13428244';
      hermanoBiz.nit = '13428244';
      changed = true;
    }
  }
  const propioBiz = db.businesses.find((b) => b.id === 'neg_propio');
  if (propioBiz) {
    if (propioBiz.nombre !== 'A&K' || propioBiz.nombreCorto !== 'A&K' || propioBiz.titular !== 'Kenssy Paula Porcel Oblitas' || propioBiz.ci !== '13703174') {
      propioBiz.nombre = 'A&K';
      propioBiz.nombreCorto = 'A&K';
      propioBiz.titular = 'Kenssy Paula Porcel Oblitas';
      propioBiz.ci = '13703174';
      propioBiz.nit = '13703174';
      changed = true;
    }
  }
  const mamaAdmin = db.users.find((u) => u.id === 'u_mama_admin');
  if (mamaAdmin && (mamaAdmin.nombre !== 'Daniela Oblitas Vega' || mamaAdmin.ci !== '6288401')) {
    mamaAdmin.nombre = 'Daniela Oblitas Vega';
    mamaAdmin.email = 'daniela@distribuidoraian.bo';
    mamaAdmin.ci = '6288401';
    changed = true;
  }
  const hermAdmin = db.users.find((u) => u.id === 'u_herm_admin');
  if (hermAdmin && (hermAdmin.nombre !== 'Daniel Airton Porcel Oblitas' || hermAdmin.ci !== '13428244')) {
    hermAdmin.nombre = 'Daniel Airton Porcel Oblitas';
    hermAdmin.email = 'daniel@distribuidoradaniel.bo';
    hermAdmin.ci = '13428244';
    changed = true;
  }
  const propAdmin = db.users.find((u) => u.id === 'u_prop_admin');
  if (propAdmin && (propAdmin.nombre !== 'Kenssy Paula Porcel Oblitas' || propAdmin.ci !== '13703174')) {
    propAdmin.nombre = 'Kenssy Paula Porcel Oblitas';
    propAdmin.email = 'kenssy@ayk.bo';
    propAdmin.ci = '13703174';
    changed = true;
  }
  const replaceOwnerText = (text: string) =>
    text
      .replaceAll('Almacén Doña Elena', 'DISTRIBUIDORA IAN')
      .replaceAll('Elena Morales', 'Daniela Oblitas Vega')
      .replaceAll('Distribuidora Carlos', 'Distribuidora Daniel')
      .replaceAll('Carlos Morales', 'Daniel Airton Porcel Oblitas')
      .replaceAll('Comercial Central', 'A&K')
      .replaceAll('Luis Morales', 'Kenssy Paula Porcel Oblitas')
      .replaceAll('(Negocio Mamá)', '(Daniela Oblitas Vega)')
      .replaceAll('(Negocio Hermano)', '(Daniel Airton Porcel Oblitas)')
      .replaceAll('(Hermano)', '(Daniel Airton Porcel Oblitas)')
      .replaceAll('(Mi Negocio)', '(Kenssy Paula Porcel Oblitas)')
      .replaceAll('Negocio Mamá', 'DISTRIBUIDORA IAN')
      .replaceAll('Negocio Hermano', 'Distribuidora Daniel')
      .replaceAll('Mi Negocio', 'A&K');

  for (const sup of db.suppliers) {
    const next = replaceOwnerText(sup.nombre);
    if (next !== sup.nombre) {
      sup.nombre = next;
      changed = true;
    }
  }
  for (const pur of db.purchases) {
    const next = replaceOwnerText(pur.proveedorNombre);
    if (next !== pur.proveedorNombre) {
      pur.proveedorNombre = next;
      changed = true;
    }
  }
  for (const d of db.interDebts) {
    const nextA = replaceOwnerText(d.acreedorNombre);
    const nextD = replaceOwnerText(d.deudorNombre);
    if (nextA !== d.acreedorNombre) {
      d.acreedorNombre = nextA;
      changed = true;
    }
    if (nextD !== d.deudorNombre) {
      d.deudorNombre = nextD;
      changed = true;
    }
    if (d.confirmadoPor) {
      const nextC = replaceOwnerText(d.confirmadoPor);
      if (nextC !== d.confirmadoPor) {
        d.confirmadoPor = nextC;
        changed = true;
      }
    }
    if (!d.confirmacionEstado) {
      d.confirmacionEstado = d.estado === 'ANULADO' ? 'RECHAZADA' : 'CONFIRMADA';
      changed = true;
    }
  }
  for (const l of db.loans) {
    const nextO = replaceOwnerText(l.negocioOrigenNombre);
    const nextD = replaceOwnerText(l.negocioDestinoNombre);
    if (nextO !== l.negocioOrigenNombre) {
      l.negocioOrigenNombre = nextO;
      changed = true;
    }
    if (nextD !== l.negocioDestinoNombre) {
      l.negocioDestinoNombre = nextD;
      changed = true;
    }
  }
  for (const m of db.movements) {
    const nextMotivo = replaceOwnerText(m.motivo);
    const nextUser = replaceOwnerText(m.usuarioNombre);
    if (nextMotivo !== m.motivo || nextUser !== m.usuarioNombre) {
      m.motivo = nextMotivo;
      m.usuarioNombre = nextUser;
      changed = true;
    }
  }
  for (const cm of db.cashMovements) {
    const nextUser = replaceOwnerText(cm.usuarioNombre);
    const nextConcept = replaceOwnerText(cm.concepto);
    if (nextUser !== cm.usuarioNombre || nextConcept !== cm.concepto) {
      cm.usuarioNombre = nextUser;
      cm.concepto = nextConcept;
      changed = true;
    }
  }
  for (const a of db.auditLogs) {
    const nextUser = replaceOwnerText(a.usuarioNombre);
    const nextDet = replaceOwnerText(a.detalle);
    if (nextUser !== a.usuarioNombre || nextDet !== a.detalle) {
      a.usuarioNombre = nextUser;
      a.detalle = nextDet;
      changed = true;
    }
  }
  if (!db.exchangeRates || !(db.exchangeRates.usdToBob > 0) || !(db.exchangeRates.usdToArs > 0)) {
    db.exchangeRates = {
      usdToBob: 6.96,
      usdToArs: 1200,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Sistema',
    };
    changed = true;
  }
  for (const sim of db.importSimulations || []) {
    if (!sim.tipoCambioArsPorUsd || sim.tipoCambioArsPorUsd <= 0) {
      sim.tipoCambioArsPorUsd = db.exchangeRates.usdToArs;
      changed = true;
    }
  }
  const har25Seeds: Product[] = [
    {
      id: 'prod_m_5',
      negocioId: 'neg_mama',
      sku: 'HAR-CAN-25',
      nombre: 'Harina 000 (Bolsa 25 kg)',
      marca: 'Cañuelas',
      categoria: 'Harinas',
      presentacionKg: 25,
      unidadLabel: 'Bolsa',
      quintalesCerrados: 200,
      kilosSueltos: 0,
      permiteFraccionado: true,
      precioQuintal: 264,
      precioKilo: 6.0,
      costoPromedioQuintal: 234,
      stockMinimoQuintales: 20,
      activo: true,
    },
    {
      id: 'prod_h_4',
      negocioId: 'neg_hermano',
      sku: 'HAR-CAN-25',
      nombre: 'Harina 000 (Bolsa 25 kg)',
      marca: 'Cañuelas',
      categoria: 'Harinas',
      presentacionKg: 25,
      unidadLabel: 'Bolsa',
      quintalesCerrados: 200,
      kilosSueltos: 0,
      permiteFraccionado: false,
      precioQuintal: 260,
      precioKilo: 0,
      costoPromedioQuintal: 232,
      stockMinimoQuintales: 20,
      activo: true,
    },
    {
      id: 'prod_p_5',
      negocioId: 'neg_propio',
      sku: 'HAR-CAN-25',
      nombre: 'Harina 000 (Bolsa 25 kg)',
      marca: 'Cañuelas',
      categoria: 'Harinas',
      presentacionKg: 25,
      unidadLabel: 'Bolsa',
      quintalesCerrados: 200,
      kilosSueltos: 0,
      permiteFraccionado: true,
      precioQuintal: 268,
      precioKilo: 6.2,
      costoPromedioQuintal: 236,
      stockMinimoQuintales: 20,
      activo: true,
    },
  ];
  for (const seedProd of har25Seeds) {
    if (!db.products.some((p) => p.negocioId === seedProd.negocioId && p.sku === seedProd.sku)) {
      db.products.push(seedProd);
      changed = true;
    }
  }
  if (changed) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  }
  return db;
}

function loadDb(): DatabaseState {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    createBackupSnapshot(initial, 'AUTOMATICO', 'Respaldo inicial automático del sistema');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return migrateDbIfNeeded(JSON.parse(raw) as DatabaseState);
  } catch {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function createBackupSnapshot(
  db: DatabaseState,
  tipo: 'AUTOMATICO' | 'MANUAL',
  resumen: string
) {
  ensureDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `backup_${tipo.toLowerCase()}_${stamp}.json`;
  const fullPath = path.join(BACKUPS_DIR, filename);
  const payload = JSON.stringify(db, null, 2);
  fs.writeFileSync(fullPath, payload, 'utf-8');

  const snapshot = {
    id: uid('bkp'),
    fecha: new Date().toISOString(),
    tipo,
    archivo: filename,
    tamanoBytes: Buffer.byteLength(payload, 'utf-8'),
    resumen,
  };
  db.backups = [snapshot, ...(db.backups || [])].slice(0, 15);
  return snapshot;
}

function saveDb(db: DatabaseState, autoBackupReason?: string) {
  ensureDirs();
  mutationCounter += 1;
  if (mutationCounter % 8 === 0) {
    createBackupSnapshot(
      db,
      'AUTOMATICO',
      autoBackupReason || 'Copia automática periódica tras operaciones'
    );
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function logAudit(
  db: DatabaseState,
  negocioId: BusinessId,
  usuarioNombre: string,
  accion: string,
  entidad: string,
  documentoRef: string,
  detalle: string
) {
  db.auditLogs.unshift({
    id: uid('aud'),
    negocioId,
    fecha: new Date().toISOString(),
    usuarioNombre,
    accion,
    entidad,
    documentoRef,
    detalle,
  });
}

function nextDocNumber(prefix: string, existingNumbers: string[]): string {
  let max = 0;
  for (const num of existingNumbers) {
    const parts = num.split('-');
    const last = Number(parts[parts.length - 1]);
    if (Number.isFinite(last) && last > max) max = last;
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function resolveSession(
  db: DatabaseState,
  req: express.Request,
  requiredPerm?: PermissionKey
): { user: UserAccount; businessId: BusinessId } | { errorStatus: number; error: string } {
  const userId = String(req.header('x-user-id') || '');
  const requestedBiz = String(req.header('x-business-id') || '') as BusinessId;

  const user = db.users.find((u) => u.id === userId && u.activo);
  if (!user) {
    return { errorStatus: 401, error: 'Sesión de usuario no válida o inactiva.' };
  }
  if (requestedBiz && user.negocioId !== requestedBiz) {
    return {
      errorStatus: 403,
      error: 'Acceso denegado: no tiene permiso para operar sobre otro negocio.',
    };
  }
  if (requiredPerm && !user.permisos.includes(requiredPerm)) {
    return {
      errorStatus: 403,
      error: `Permiso insuficiente: requiere "${requiredPerm}".`,
    };
  }
  return { user, businessId: user.negocioId };
}

function resolveSessionAny(
  db: DatabaseState,
  req: express.Request,
  allowedPerms: PermissionKey[]
): { user: UserAccount; businessId: BusinessId } | { errorStatus: number; error: string } {
  const base = resolveSession(db, req);
  if ('error' in base) return base;
  if (allowedPerms.length > 0 && !allowedPerms.some((p) => base.user.permisos.includes(p))) {
    return {
      errorStatus: 403,
      error: `Permiso insuficiente: requiere alguno de (${allowedPerms.join(', ')}).`,
    };
  }
  return base;
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api/estibadores', createEstibadoresRouter(DATA_DIR));

  // Public directory for login / business switcher
  app.get('/api/auth/directory', (_req, res) => {
    const db = loadDb();
    res.json({
      businesses: db.businesses,
      users: db.users
        .filter((u) => u.activo)
        .map((u) => ({
          id: u.id,
          negocioId: u.negocioId,
          nombre: u.nombre,
          cargo: u.cargo,
          ci: u.ci,
          rol: u.rol,
          pinHint: u.pin,
        })),
    });
  });

  // Verify PIN when switching user
  app.post('/api/auth/login', (req, res) => {
    const db = loadDb();
    const { userId, pin } = req.body as { userId?: string; pin?: string };
    const user = db.users.find((u) => u.id === userId && u.activo);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    if (String(user.pin) !== String(pin)) {
      return res.status(401).json({ error: 'PIN incorrecto.' });
    }
    const business = db.businesses.find((b) => b.id === user.negocioId);
    return res.json({ user, business });
  });

  // Strictly isolated workspace data for the authenticated user's business
  app.get('/api/workspace', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'dashboard');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const business = db.businesses.find((b) => b.id === businessId)!;
    const canSeePurchases = user.permisos.includes('compras_ver');
    const canManageUsers = user.permisos.includes('usuarios_gestionar');

    res.json({
      business,
      siblingBusinesses: db.businesses.map((b) => ({
        id: b.id,
        nombre: b.nombre,
        nombreCorto: b.nombreCorto,
        titular: b.titular,
        ci: b.ci,
        ciudad: b.ciudad,
        configuracion: b.configuracion,
      })),
      currentUser: user,
      users: db.users
        .filter((u) => u.negocioId === businessId)
        .map((u) => (canManageUsers ? u : { ...u, pin: '****' })),
      products: db.products.filter((p) => p.negocioId === businessId),
      movements: db.movements.filter((m) => m.negocioId === businessId),
      suppliers: db.suppliers.filter((s) => s.negocioId === businessId),
      purchases: canSeePurchases
        ? db.purchases.filter((p) => p.negocioId === businessId)
        : [],
      customers: db.customers.filter((c) => c.negocioId === businessId),
      sales: db.sales.filter((s) => s.negocioId === businessId),
      loans: db.loans.filter(
        (l) => l.negocioOrigenId === businessId || l.negocioDestinoId === businessId
      ),
      interDebts: db.interDebts.filter(
        (d) => d.acreedorNegocioId === businessId || d.deudorNegocioId === businessId
      ),
      cashMovements: db.cashMovements.filter((c) => c.negocioId === businessId),
      auditLogs: db.auditLogs.filter((a) => a.negocioId === businessId),
      backups: db.backups || [],
      importSimulations: db.importSimulations.filter((i) => i.negocioId === businessId),
      exchangeRates: db.exchangeRates || {
        usdToBob: 6.96,
        usdToArs: 1200,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Sistema',
      },
    });
  });

  // Update global exchange rates (USD <-> BOB <-> ARS)
  app.put('/api/exchange-rates', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req);
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const usdToBob = Number(req.body?.usdToBob);
    const usdToArs = Number(req.body?.usdToArs);
    if (!Number.isFinite(usdToBob) || usdToBob <= 0) {
      return res.status(400).json({ error: 'El tipo de cambio USD a Bolivianos debe ser mayor a 0.' });
    }
    if (!Number.isFinite(usdToArs) || usdToArs <= 0) {
      return res.status(400).json({ error: 'El tipo de cambio USD a Pesos Argentinos debe ser mayor a 0.' });
    }

    const exchangeRates: ExchangeRates = {
      usdToBob: round2(usdToBob),
      usdToArs: round2(usdToArs),
      updatedAt: new Date().toISOString(),
      updatedBy: user.nombre,
    };
    db.exchangeRates = exchangeRates;
    logAudit(
      db,
      businessId,
      user.nombre,
      'TIPO_CAMBIO_ACTUALIZADO',
      'Tipo de Cambio',
      'USD/BOB/ARS',
      `1 USD = ${exchangeRates.usdToBob} Bs · 1 USD = ${exchangeRates.usdToArs} ARS`
    );
    saveDb(db);
    res.json({ exchangeRates });
  });

  // --- PRODUCTS & INVENTORY ---
  app.post('/api/products', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'inventario_editar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const body = req.body as Partial<Product>;
    if (!body.nombre || !body.marca || !body.presentacionKg) {
      return res.status(400).json({ error: 'Nombre, marca y peso/presentación son obligatorios.' });
    }

    const product: Product = {
      id: uid('prod'),
      negocioId: businessId,
      sku: (body.sku || `${body.nombre.slice(0, 3)}-${body.marca.slice(0, 3)}-${body.presentacionKg}`).toUpperCase(),
      nombre: body.nombre.trim(),
      marca: body.marca.trim(),
      categoria: (body.categoria || 'Abarrotes').trim(),
      presentacionKg: Number(body.presentacionKg),
      unidadLabel: body.unidadLabel || 'Quintal',
      quintalesCerrados: Math.max(0, Number(body.quintalesCerrados || 0)),
      kilosSueltos: Math.max(0, Number(body.kilosSueltos || 0)),
      permiteFraccionado: Boolean(body.permiteFraccionado),
      precioQuintal: Math.max(0, Number(body.precioQuintal || 0)),
      precioKilo: Math.max(0, Number(body.precioKilo || 0)),
      costoPromedioQuintal: Math.max(0, Number(body.costoPromedioQuintal || 0)),
      stockMinimoQuintales: Math.max(0, Number(body.stockMinimoQuintales || 5)),
      activo: true,
    };

    db.products.push(product);
    if (product.quintalesCerrados > 0 || product.kilosSueltos > 0) {
      db.movements.unshift({
        id: uid('mov'),
        negocioId: businessId,
        fecha: new Date().toISOString(),
        productoId: product.id,
        productoNombre: product.nombre,
        marca: product.marca,
        presentacionKg: product.presentacionKg,
        tipo: 'AJUSTE_POSITIVO',
        deltaQuintales: product.quintalesCerrados,
        deltaKilos: product.kilosSueltos,
        saldoQuintales: product.quintalesCerrados,
        saldoKilos: product.kilosSueltos,
        referencia: product.sku,
        motivo: isPresentation25Kg(product)
          ? `Stock inicial al registrar producto (${formatBagConversionSummary(product.quintalesCerrados, product)})`
          : 'Stock inicial al registrar producto',
        usuarioNombre: user.nombre,
      });
    }

    logAudit(db, businessId, user.nombre, 'PRODUCTO_CREADO', 'Producto', product.sku, `${product.nombre} (${product.marca}) ${product.presentacionKg} kg`);
    saveDb(db);
    res.json({ product });
  });

  app.patch('/api/products/:id', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'inventario_editar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const product = db.products.find((p) => p.id === req.params.id && p.negocioId === businessId);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado en este negocio.' });

    const body = req.body as Partial<Product>;
    if (body.nombre !== undefined) product.nombre = body.nombre.trim();
    if (body.marca !== undefined) product.marca = body.marca.trim();
    if (body.categoria !== undefined) product.categoria = body.categoria.trim();
    if (body.presentacionKg !== undefined) product.presentacionKg = Number(body.presentacionKg);
    if (body.unidadLabel !== undefined) product.unidadLabel = body.unidadLabel;
    if (body.permiteFraccionado !== undefined) product.permiteFraccionado = Boolean(body.permiteFraccionado);
    if (body.precioQuintal !== undefined) product.precioQuintal = Math.max(0, Number(body.precioQuintal));
    if (body.precioKilo !== undefined) product.precioKilo = Math.max(0, Number(body.precioKilo));
    if (body.costoPromedioQuintal !== undefined) product.costoPromedioQuintal = Math.max(0, Number(body.costoPromedioQuintal));
    if (body.stockMinimoQuintales !== undefined) product.stockMinimoQuintales = Math.max(0, Number(body.stockMinimoQuintales));

    logAudit(db, businessId, user.nombre, 'PRODUCTO_EDITADO', 'Producto', product.sku, `Actualización de precios/datos de ${product.nombre}`);
    saveDb(db);
    res.json({ product });
  });

  // Open N closed quintales into loose kilos
  app.post('/api/products/:id/open-quintal', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'inventario_ver');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const biz = db.businesses.find((b) => b.id === businessId)!;
    if (!biz.configuracion.permitirVentaPorKilo) {
      return res.status(400).json({ error: 'Este negocio tiene desactivada la venta fraccionada por kilo.' });
    }

    const product = db.products.find((p) => p.id === req.params.id && p.negocioId === businessId);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado.' });
    if (!product.permiteFraccionado) {
      return res.status(400).json({ error: 'Este producto no permite fraccionamiento por kilo.' });
    }

    const is25 = isPresentation25Kg(product);
    const rawCount = Number(req.body.cantidadQuintales || (is25 ? QUINTAL_PER_BAG_25KG : 1));
    if (is25) {
      if (!isValidHalfQuintal(rawCount)) {
        return res.status(400).json({
          error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
        });
      }
    }
    const count = is25 ? round2(rawCount) : Math.max(1, Math.floor(rawCount));
    if (product.quintalesCerrados < count) {
      return res.status(400).json({
        error: is25
          ? `No hay suficientes bolsas/quintales cerrados. Disponible: ${formatClosedStockWithEquivalence(product.quintalesCerrados, product)}.`
          : 'No hay suficientes quintales cerrados disponibles.',
      });
    }

    const kgPerQq = getKgPerQuintal(product);
    const addedKilos = round2(count * kgPerQq);
    product.quintalesCerrados = round2(product.quintalesCerrados - count);
    product.kilosSueltos = round2(product.kilosSueltos + addedKilos);

    const openMotivo = is25
      ? `Apertura de ${formatBagConversionSummary(count, product)} (= ${formatQqNum(count)} qq) a ${addedKilos} kg disponibles`
      : `Apertura de ${count} ${product.unidadLabel.toLowerCase()}(es) a ${addedKilos} kg disponibles`;

    db.movements.unshift({
      id: uid('mov'),
      negocioId: businessId,
      fecha: new Date().toISOString(),
      productoId: product.id,
      productoNombre: product.nombre,
      marca: product.marca,
      presentacionKg: product.presentacionKg,
      tipo: 'APERTURA_QUINTAL',
      deltaQuintales: -count,
      deltaKilos: addedKilos,
      saldoQuintales: product.quintalesCerrados,
      saldoKilos: product.kilosSueltos,
      referencia: `AP-${Date.now().toString().slice(-4)}`,
      motivo: req.body.motivo || openMotivo,
      usuarioNombre: user.nombre,
    });

    logAudit(
      db,
      businessId,
      user.nombre,
      'APERTURA_QUINTAL',
      'Inventario',
      product.sku,
      is25
        ? `Se abrió ${formatBagConversionSummary(count, product)} (${formatQqNum(count)} qq · +${addedKilos} kg) de ${product.nombre}`
        : `Se abrió ${count} qq (+${addedKilos} kg) de ${product.nombre}`
    );
    saveDb(db);
    res.json({ product });
  });

  // Inventory Adjustments & Returns
  app.post('/api/inventory/adjust', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'inventario_editar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const { productoId, tipo, cantidadQuintales, cantidadKilos, motivo } = req.body as {
      productoId: string;
      tipo: 'AJUSTE_POSITIVO' | 'AJUSTE_NEGATIVO' | 'DEVOLUCION_CLIENTE' | 'DEVOLUCION_PROVEEDOR';
      cantidadQuintales: number;
      cantidadKilos: number;
      motivo: string;
    };

    const product = db.products.find((p) => p.id === productoId && p.negocioId === businessId);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado.' });
    if (!motivo || !motivo.trim()) {
      return res.status(400).json({ error: 'Debe especificar un motivo para el ajuste o devolución.' });
    }

    const q = Math.max(0, Number(cantidadQuintales || 0));
    const k = Math.max(0, Number(cantidadKilos || 0));
    if (q === 0 && k === 0) {
      return res.status(400).json({ error: 'Ingrese una cantidad mayor a cero.' });
    }
    if (q > 0 && isPresentation25Kg(product) && !isValidHalfQuintal(q)) {
      return res.status(400).json({
        error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
      });
    }

    const isPositive = tipo === 'AJUSTE_POSITIVO' || tipo === 'DEVOLUCION_CLIENTE';
    const deltaQ = isPositive ? q : -q;
    const deltaK = isPositive ? k : -k;

    if (product.quintalesCerrados + deltaQ < 0 || product.kilosSueltos + deltaK < 0) {
      return res.status(400).json({ error: 'El ajuste negativo excede el stock disponible.' });
    }

    product.quintalesCerrados = round2(product.quintalesCerrados + deltaQ);
    product.kilosSueltos = round2(product.kilosSueltos + deltaK);

    const adjustMotivo =
      q > 0 && isPresentation25Kg(product)
        ? `${motivo.trim()} (${formatBagConversionSummary(q, product)})`
        : motivo.trim();

    db.movements.unshift({
      id: uid('mov'),
      negocioId: businessId,
      fecha: new Date().toISOString(),
      productoId: product.id,
      productoNombre: product.nombre,
      marca: product.marca,
      presentacionKg: product.presentacionKg,
      tipo,
      deltaQuintales: deltaQ,
      deltaKilos: deltaK,
      saldoQuintales: product.quintalesCerrados,
      saldoKilos: product.kilosSueltos,
      referencia: `AJ-${Date.now().toString().slice(-5)}`,
      motivo: adjustMotivo,
      usuarioNombre: user.nombre,
    });

    logAudit(db, businessId, user.nombre, tipo, 'Inventario', product.sku, `${adjustMotivo} (${deltaQ} qq / ${deltaK} kg)`);
    saveDb(db);
    res.json({ product });
  });

  // --- SUPPLIERS & PURCHASES ---
  app.post('/api/suppliers', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'compras_crear');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const { nombre, telefono, ciudad, nit } = req.body as Record<string, string>;
    if (!nombre?.trim()) return res.status(400).json({ error: 'Nombre del proveedor requerido.' });

    const supplier = {
      id: uid('sup'),
      negocioId: businessId,
      nombre: nombre.trim(),
      telefono: (telefono || '').trim(),
      ciudad: (ciudad || 'Santa Cruz, Bolivia').trim(),
      nit: (nit || '').trim(),
      tipo: 'EXTERNO' as const,
    };
    db.suppliers.push(supplier);
    logAudit(db, businessId, user.nombre, 'PROVEEDOR_CREADO', 'Proveedor', supplier.id, supplier.nombre);
    saveDb(db);
    res.json({ supplier });
  });

  app.post('/api/purchases', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'compras_crear');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const body = req.body as {
      proveedorId: string;
      intermediarioNombre?: string;
      items: Array<{ productoId: string; cantidadQuintales: number; precioQuintal: number }>;
      tipoPago: PaymentCondition;
      pagoInicial?: number;
      metodoPago?: PaymentMethod;
      pagadoPorOtroNegocioId?: BusinessId | '';
      nota?: string;
    };

    const supplier = db.suppliers.find((s) => s.id === body.proveedorId && s.negocioId === businessId);
    if (!supplier) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    if (!body.items || body.items.length === 0) {
      return res.status(400).json({ error: 'Debe incluir al menos un producto en la compra.' });
    }

    const builtItems = [];
    let total = 0;

    for (const line of body.items) {
      const prod = db.products.find((p) => p.id === line.productoId && p.negocioId === businessId);
      if (!prod) return res.status(404).json({ error: 'Producto de compra inválido.' });
      const qty = Math.max(0, Number(line.cantidadQuintales));
      const price = Math.max(0, Number(line.precioQuintal));
      if (qty <= 0) return res.status(400).json({ error: 'Cantidad debe ser mayor a cero.' });
      if (isPresentation25Kg(prod) && !isValidHalfQuintal(qty)) {
        return res.status(400).json({
          error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
        });
      }
      const subtotal = round2(qty * price);
      total = round2(total + subtotal);
      builtItems.push({
        productoId: prod.id,
        productoNombre: prod.nombre,
        marca: prod.marca,
        presentacionKg: prod.presentacionKg,
        cantidadQuintales: qty,
        precioQuintal: price,
        subtotal,
      });
    }

    const bizPrefix = businessId === 'neg_mama' ? 'COM-M' : businessId === 'neg_hermano' ? 'COM-H' : 'COM-P';
    const numero = nextDocNumber(
      bizPrefix,
      db.purchases.filter((p) => p.negocioId === businessId).map((p) => p.numero)
    );

    const pagadorExterno = body.pagadoPorOtroNegocioId
      ? db.businesses.find((b) => b.id === body.pagadoPorOtroNegocioId && b.id !== businessId)
      : undefined;

    let montoPagado = 0;
    let saldoPendiente = total;
    let estado: Purchase['estado'] = 'PENDIENTE';
    const abonos: Purchase['abonos'] = [];
    const metodo = body.metodoPago || 'EFECTIVO';
    const purchaseId = uid('pur');
    const nowIso = new Date().toISOString();

    if (pagadorExterno) {
      // Special case (Point 6): Another family business paid the supplier on our behalf!
      // External supplier balance is settled (0 owed to supplier), and debt is created toward the paying sibling business.
      montoPagado = total;
      saldoPendiente = 0;
      estado = 'PAGADO';
      abonos.push({
        id: uid('abo'),
        fecha: nowIso,
        monto: total,
        metodoPago: 'REEMBOLSO_INTERNO',
        nota: `Pagado al proveedor directamente por ${pagadorExterno.nombre} (Reembolso pendiente)`,
        usuarioNombre: user.nombre,
      });

      const myBiz = db.businesses.find((b) => b.id === businessId)!;
      const debt: InterBusinessDebt = {
        id: uid('int'),
        fecha: nowIso,
        tipo: 'REEMBOLSO_COMPRA',
        acreedorNegocioId: pagadorExterno.id,
        acreedorNombre: pagadorExterno.nombre,
        deudorNegocioId: businessId,
        deudorNombre: myBiz.nombre,
        concepto: `Reembolso compra ${numero} (${supplier.nombre}) pagada por ${pagadorExterno.nombre}`,
        referenciaDocumento: numero,
        compraDestinoId: purchaseId,
        confirmacionEstado: 'CONFIRMADA',
        confirmadoPor: user.nombre,
        fechaConfirmacion: nowIso,
        montoTotal: total,
        montoPagado: 0,
        saldoPendiente: total,
        estado: 'PENDIENTE',
        abonos: [],
      };
      db.interDebts.unshift(debt);

      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: pagadorExterno.id,
        fecha: nowIso,
        tipo: 'EGRESO',
        categoria: 'REEMBOLSO_INTERNO',
        concepto: `Pago a proveedor ${supplier.nombre} por cuenta de ${myBiz.nombre} (${numero})`,
        monto: total,
        metodoPago: metodo,
        referencia: numero,
        usuarioNombre: user.nombre,
      });
    } else {
      if (body.tipoPago === 'CONTADO') {
        montoPagado = total;
        saldoPendiente = 0;
        estado = 'PAGADO';
      } else if (body.tipoPago === 'PARCIAL') {
        montoPagado = Math.min(total, Math.max(0, round2(Number(body.pagoInicial || 0))));
        saldoPendiente = round2(total - montoPagado);
        estado = saldoPendiente === 0 ? 'PAGADO' : montoPagado > 0 ? 'PARCIAL' : 'PENDIENTE';
      }

      if (montoPagado > 0) {
        abonos.push({
          id: uid('abo'),
          fecha: nowIso,
          monto: montoPagado,
          metodoPago: metodo,
          nota: body.nota || (body.tipoPago === 'CONTADO' ? 'Pago total al contado' : 'Anticipo inicial de compra'),
          usuarioNombre: user.nombre,
        });
        db.cashMovements.unshift({
          id: uid('cash'),
          negocioId: businessId,
          fecha: nowIso,
          tipo: 'EGRESO',
          categoria: 'COMPRA_CONTADO',
          concepto: `Compra ${numero} · ${supplier.nombre}`,
          monto: montoPagado,
          metodoPago: metodo,
          referencia: numero,
          usuarioNombre: user.nombre,
        });
      }

      // If supplier is a sibling business, mirror InterBusinessDebt automatically without duplicate debt
      if (supplier.tipo === 'INTER_NEGOCIO' && supplier.negocioVinculadoId) {
        const myBiz = db.businesses.find((b) => b.id === businessId)!;
        const creditorBiz = db.businesses.find((b) => b.id === supplier.negocioVinculadoId)!;
        db.interDebts.unshift({
          id: uid('int'),
          fecha: nowIso,
          tipo: 'VENTA_INTERNA',
          acreedorNegocioId: creditorBiz.id,
          acreedorNombre: creditorBiz.nombre,
          deudorNegocioId: businessId,
          deudorNombre: myBiz.nombre,
          concepto: `Compra interna ${numero} a ${creditorBiz.nombre}`,
          referenciaDocumento: numero,
          compraDestinoId: purchaseId,
          confirmacionEstado: 'CONFIRMADA',
          confirmadoPor: user.nombre,
          fechaConfirmacion: nowIso,
          montoTotal: total,
          montoPagado,
          saldoPendiente,
          estado: saldoPendiente === 0 ? 'PAGADO' : montoPagado > 0 ? 'PARCIAL' : 'PENDIENTE',
          abonos: [...abonos],
        });
      }
    }

    // Update product inventory & weighted average cost
    for (const item of builtItems) {
      const prod = db.products.find((p) => p.id === item.productoId)!;
      const existingValue = prod.quintalesCerrados * prod.costoPromedioQuintal;
      const incomingValue = item.cantidadQuintales * item.precioQuintal;
      const totalQ = prod.quintalesCerrados + item.cantidadQuintales;
      if (totalQ > 0) {
        prod.costoPromedioQuintal = round2((existingValue + incomingValue) / totalQ);
      }
      prod.quintalesCerrados = round2(prod.quintalesCerrados + item.cantidadQuintales);

      db.movements.unshift({
        id: uid('mov'),
        negocioId: businessId,
        fecha: nowIso,
        productoId: prod.id,
        productoNombre: prod.nombre,
        marca: prod.marca,
        presentacionKg: prod.presentacionKg,
        tipo: supplier.tipo === 'INTER_NEGOCIO' ? 'COMPRA_INTERNA' : 'COMPRA',
        deltaQuintales: item.cantidadQuintales,
        deltaKilos: 0,
        saldoQuintales: prod.quintalesCerrados,
        saldoKilos: prod.kilosSueltos,
        referencia: numero,
        motivo: (() => {
          const base = body.intermediarioNombre
            ? `Compra a ${supplier.nombre} (Intermediario: ${body.intermediarioNombre})`
            : `Compra a ${supplier.nombre}`;
          return isPresentation25Kg(prod)
            ? `${base} (${formatBagConversionSummary(item.cantidadQuintales, prod)} · saldo: ${formatClosedStockWithEquivalence(prod.quintalesCerrados, prod)})`
            : base;
        })(),
        usuarioNombre: user.nombre,
      });
    }

    const purchase: Purchase = {
      id: purchaseId,
      numero,
      negocioId: businessId,
      fecha: nowIso,
      proveedorId: supplier.id,
      proveedorNombre: supplier.nombre,
      intermediarioNombre: body.intermediarioNombre?.trim() || undefined,
      items: builtItems,
      total,
      tipoPago: body.tipoPago,
      pagadoPorOtroNegocioId: pagadorExterno?.id,
      pagadoPorOtroNegocioNombre: pagadorExterno?.nombre,
      montoPagado,
      saldoPendiente,
      abonos,
      estado,
      usuarioNombre: user.nombre,
    };

    db.purchases.unshift(purchase);
    logAudit(
      db,
      businessId,
      user.nombre,
      'COMPRA_REGISTRADA',
      'Compra',
      numero,
      `Proveedor: ${supplier.nombre} · Total: Bs ${total}`
    );
    saveDb(db, `Respaldo automático tras compra ${numero}`);
    res.json({ purchase });
  });

  app.post('/api/purchases/:id/abonos', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'proveedores_pagar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const purchase = db.purchases.find((p) => p.id === req.params.id && p.negocioId === businessId);
    if (!purchase) return res.status(404).json({ error: 'Compra no encontrada.' });
    if (purchase.estado === 'ANULADO') return res.status(400).json({ error: 'La compra está anulada.' });

    const monto = round2(Number(req.body.monto || 0));
    if (monto <= 0 || monto > purchase.saldoPendiente + 0.01) {
      return res.status(400).json({ error: 'Monto de abono inválido o superior al saldo pendiente.' });
    }

    const applied = Math.min(monto, purchase.saldoPendiente);
    const nowIso = new Date().toISOString();
    const metodo = (req.body.metodoPago || 'EFECTIVO') as PaymentMethod;
    const nota = String(req.body.nota || 'Abono a cuenta de proveedor');

    const abono = {
      id: uid('abo'),
      fecha: nowIso,
      monto: applied,
      metodoPago: metodo,
      nota,
      usuarioNombre: user.nombre,
    };

    purchase.abonos.push(abono);
    purchase.montoPagado = round2(purchase.montoPagado + applied);
    purchase.saldoPendiente = round2(purchase.total - purchase.montoPagado);
    purchase.estado = purchase.saldoPendiente <= 0.01 ? 'PAGADO' : 'PARCIAL';
    if (purchase.saldoPendiente < 0.01) purchase.saldoPendiente = 0;

    db.cashMovements.unshift({
      id: uid('cash'),
      negocioId: businessId,
      fecha: nowIso,
      tipo: 'EGRESO',
      categoria: 'PAGO_PROVEEDOR',
      concepto: `Abono compra ${purchase.numero} · ${purchase.proveedorNombre}`,
      monto: applied,
      metodoPago: metodo,
      referencia: purchase.numero,
      usuarioNombre: user.nombre,
    });

    // Keep linked InterBusinessDebt and origin SaleOrder synchronized without creating duplicate debt
    const linkedDebt = db.interDebts.find(
      (d) =>
        d.estado !== 'ANULADO' &&
        (d.compraDestinoId === purchase.id ||
          (d.deudorNegocioId === businessId && d.referenciaDocumento.includes(purchase.numero)))
    );
    if (linkedDebt) {
      linkedDebt.abonos.push({ ...abono });
      linkedDebt.montoPagado = round2(linkedDebt.montoPagado + applied);
      linkedDebt.saldoPendiente = round2(linkedDebt.montoTotal - linkedDebt.montoPagado);
      if (linkedDebt.saldoPendiente < 0.01) linkedDebt.saldoPendiente = 0;
      linkedDebt.estado = linkedDebt.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';

      if (linkedDebt.ventaOrigenId) {
        const originSale = db.sales.find((s) => s.id === linkedDebt.ventaOrigenId);
        if (originSale && originSale.estado !== 'ANULADO') {
          originSale.pagos.push({ ...abono });
          originSale.montoPagado = round2(originSale.montoPagado + applied);
          originSale.saldoPendiente = round2(originSale.total - originSale.montoPagado);
          if (originSale.saldoPendiente < 0.01) originSale.saldoPendiente = 0;
          originSale.estado = originSale.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';
        }
      }

      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: linkedDebt.acreedorNegocioId,
        fecha: nowIso,
        tipo: 'INGRESO',
        categoria: 'REEMBOLSO_INTERNO',
        concepto: `Cobro compra interna de ${linkedDebt.deudorNombre} (${linkedDebt.referenciaDocumento})`,
        monto: applied,
        metodoPago: metodo,
        referencia: linkedDebt.referenciaDocumento,
        usuarioNombre: user.nombre,
      });
    }

    logAudit(db, businessId, user.nombre, 'ABONO_PROVEEDOR', 'Compra', purchase.numero, `Abono de Bs ${applied} (${metodo})`);
    saveDb(db);
    res.json({ purchase });
  });

  app.post('/api/purchases/:id/void', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'compras_crear');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const purchase = db.purchases.find((p) => p.id === req.params.id && p.negocioId === businessId);
    if (!purchase) return res.status(404).json({ error: 'Compra no encontrada.' });
    if (purchase.estado === 'ANULADO') return res.status(400).json({ error: 'Ya fue anulada.' });

    const motivo = String(req.body.motivo || '').trim();
    if (!motivo) return res.status(400).json({ error: 'Debe indicar el motivo de anulación.' });

    // Verify stock availability before reversing
    for (const item of purchase.items) {
      const prod = db.products.find((p) => p.id === item.productoId && p.negocioId === businessId);
      if (prod && prod.quintalesCerrados < item.cantidadQuintales) {
        return res.status(400).json({
          error: `No se puede anular: parte del stock de ${prod.nombre} ya fue vendido o utilizado.`,
        });
      }
    }

    const nowIso = new Date().toISOString();
    for (const item of purchase.items) {
      const prod = db.products.find((p) => p.id === item.productoId && p.negocioId === businessId);
      if (prod) {
        prod.quintalesCerrados = round2(prod.quintalesCerrados - item.cantidadQuintales);
        db.movements.unshift({
          id: uid('mov'),
          negocioId: businessId,
          fecha: nowIso,
          productoId: prod.id,
          productoNombre: prod.nombre,
          marca: prod.marca,
          presentacionKg: prod.presentacionKg,
          tipo: 'ANULACION',
          deltaQuintales: -item.cantidadQuintales,
          deltaKilos: 0,
          saldoQuintales: prod.quintalesCerrados,
          saldoKilos: prod.kilosSueltos,
          referencia: purchase.numero,
          motivo: `Anulación de compra: ${motivo}`,
          usuarioNombre: user.nombre,
        });
      }
    }

    if (purchase.montoPagado > 0 && !purchase.pagadoPorOtroNegocioId) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: businessId,
        fecha: nowIso,
        tipo: 'INGRESO',
        categoria: 'ANULACION',
        concepto: `Reversión caja por anulación ${purchase.numero}`,
        monto: purchase.montoPagado,
        metodoPago: 'EFECTIVO',
        referencia: purchase.numero,
        usuarioNombre: user.nombre,
      });
    }

    purchase.estado = 'ANULADO';
    purchase.motivoAnulacion = motivo;
    purchase.saldoPendiente = 0;

    logAudit(db, businessId, user.nombre, 'COMPRA_ANULADA', 'Compra', purchase.numero, motivo);
    saveDb(db);
    res.json({ purchase });
  });

  // --- CUSTOMERS & SALES ---
  app.post('/api/customers', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'clientes_ver');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const { nombre, telefono, direccion, ciNit } = req.body as Record<string, string>;
    if (!nombre?.trim()) return res.status(400).json({ error: 'El nombre del cliente es obligatorio.' });

    const customer = {
      id: uid('cli'),
      negocioId: businessId,
      nombre: nombre.trim(),
      telefono: (telefono || '').trim(),
      direccion: (direccion || '').trim(),
      ciNit: (ciNit || '').trim(),
      saldoAnticipo: 0,
    };
    db.customers.push(customer);
    logAudit(db, businessId, user.nombre, 'CLIENTE_CREADO', 'Cliente', customer.id, customer.nombre);
    saveDb(db);
    res.json({ customer });
  });

  app.post('/api/customers/:id/advance', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'clientes_cobrar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const customer = db.customers.find((c) => c.id === req.params.id && c.negocioId === businessId);
    if (!customer) return res.status(404).json({ error: 'Cliente no encontrado.' });

    const monto = round2(Number(req.body.monto || 0));
    if (monto <= 0) return res.status(400).json({ error: 'El anticipo debe ser mayor a cero.' });

    const metodo = (req.body.metodoPago || 'EFECTIVO') as PaymentMethod;
    const nowIso = new Date().toISOString();
    customer.saldoAnticipo = round2(customer.saldoAnticipo + monto);

    db.cashMovements.unshift({
      id: uid('cash'),
      negocioId: businessId,
      fecha: nowIso,
      tipo: 'INGRESO',
      categoria: 'ANTICIPO_CLIENTE',
      concepto: `Anticipo recibido de ${customer.nombre}`,
      monto,
      metodoPago: metodo,
      referencia: customer.id,
      usuarioNombre: user.nombre,
    });

    logAudit(db, businessId, user.nombre, 'ANTICIPO_CLIENTE', 'Cliente', customer.nombre, `Anticipo registrado: Bs ${monto}`);
    saveDb(db);
    res.json({ customer });
  });

  app.post('/api/sales', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'ventas_crear');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const biz = db.businesses.find((b) => b.id === businessId)!;

    const body = req.body as {
      clienteId?: string;
      destinoNegocioId?: BusinessId | '';
      items: Array<{
        productoId: string;
        modalidad: 'QUINTAL' | 'KILO';
        cantidad: number;
        precioUnitario?: number;
      }>;
      tipoPago: PaymentCondition;
      pagoInicial?: number;
      metodoPago?: PaymentMethod;
      nota?: string;
    };

    if (!body.items || body.items.length === 0) {
      return res.status(400).json({ error: 'Agregue al menos un producto al pedido.' });
    }

    const targetBiz = body.destinoNegocioId
      ? db.businesses.find((b) => b.id === body.destinoNegocioId && b.id !== businessId)
      : undefined;

    let customerNombre = 'Cliente Ocasional';
    let customerId = 'ocasional';
    if (targetBiz) {
      customerId = `biz_${targetBiz.id}`;
      customerNombre = `${targetBiz.nombre} (${targetBiz.titular})`;
    } else if (body.clienteId && body.clienteId !== 'ocasional') {
      const c = db.customers.find((cli) => cli.id === body.clienteId && cli.negocioId === businessId);
      if (!c) return res.status(404).json({ error: 'Cliente no encontrado.' });
      customerId = c.id;
      customerNombre = c.nombre;
    }

    // Pre-validate stock (including auto-opening quintales if enabled)
    const builtItems: SaleItem[] = [];
    let total = 0;
    let costoTotal = 0;
    const pendingOpens: Array<{ prod: Product; qqToOpen: number; addedKg: number }> = [];

    // Track simulated stock per product in case same product appears twice (e.g., 1 quintal + 5 kg)
    const simStock = new Map<string, { qq: number; kg: number }>();

    for (const line of body.items) {
      const prod = db.products.find((p) => p.id === line.productoId && p.negocioId === businessId);
      if (!prod) return res.status(404).json({ error: 'Producto no encontrado.' });

      if (!simStock.has(prod.id)) {
        simStock.set(prod.id, { qq: prod.quintalesCerrados, kg: prod.kilosSueltos });
      }
      const stock = simStock.get(prod.id)!;
      const qty = Math.max(0, Number(line.cantidad));
      if (qty <= 0) return res.status(400).json({ error: 'Cantidad debe ser mayor a cero.' });

      if (line.modalidad === 'KILO') {
        if (!biz.configuracion.permitirVentaPorKilo || !prod.permiteFraccionado) {
          return res.status(400).json({ error: `El producto ${prod.nombre} no permite venta por kilo en este negocio.` });
        }
        const kgPerQq = getKgPerQuintal(prod);
        const is25 = isPresentation25Kg(prod);
        if (stock.kg < qty) {
          const deficitKg = qty - stock.kg;
          const qqNeeded = is25
            ? round2(Math.ceil(deficitKg / BAG_25_KG) * QUINTAL_PER_BAG_25KG)
            : Math.ceil(deficitKg / prod.presentacionKg);
          if (biz.configuracion.autoAbrirQuintalEnVenta && stock.qq >= qqNeeded) {
            const addedKg = is25
              ? round2(Math.ceil(deficitKg / BAG_25_KG) * BAG_25_KG)
              : round2(qqNeeded * prod.presentacionKg);
            stock.qq = round2(stock.qq - qqNeeded);
            stock.kg = round2(stock.kg + addedKg);
            pendingOpens.push({ prod, qqToOpen: qqNeeded, addedKg });
          } else {
            return res.status(400).json({
              error: `Stock insuficiente en kilos para ${prod.nombre} (${prod.marca}). Disponible: ${stock.kg} kg y ${formatClosedStockWithEquivalence(stock.qq, prod)} cerrados.`,
            });
          }
        }
        stock.kg = round2(stock.kg - qty);
        const unitPrice = line.precioUnitario !== undefined ? Number(line.precioUnitario) : prod.precioKilo;
        const unitCost = kgPerQq > 0 ? round2(prod.costoPromedioQuintal / kgPerQq) : 0;
        const subtotal = round2(qty * unitPrice);
        total = round2(total + subtotal);
        costoTotal = round2(costoTotal + qty * unitCost);
        builtItems.push({
          productoId: prod.id,
          productoNombre: prod.nombre,
          marca: prod.marca,
          presentacionKg: prod.presentacionKg,
          modalidad: 'KILO',
          cantidad: qty,
          precioUnitario: unitPrice,
          costoUnitarioEstimado: unitCost,
          subtotal,
        });
      } else {
        if (isPresentation25Kg(prod) && !isValidHalfQuintal(qty)) {
          return res.status(400).json({
            error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
          });
        }
        if (stock.qq < qty) {
          return res.status(400).json({
            error: `Stock insuficiente en quintales cerrados para ${prod.nombre} (${prod.marca}). Disponible: ${formatClosedStockWithEquivalence(stock.qq, prod)}.`,
          });
        }
        stock.qq = round2(stock.qq - qty);
        const unitPrice = line.precioUnitario !== undefined ? Number(line.precioUnitario) : prod.precioQuintal;
        const unitCost = prod.costoPromedioQuintal;
        const subtotal = round2(qty * unitPrice);
        total = round2(total + subtotal);
        costoTotal = round2(costoTotal + qty * unitCost);
        builtItems.push({
          productoId: prod.id,
          productoNombre: prod.nombre,
          marca: prod.marca,
          presentacionKg: prod.presentacionKg,
          modalidad: 'QUINTAL',
          cantidad: qty,
          precioUnitario: unitPrice,
          costoUnitarioEstimado: unitCost,
          subtotal,
        });
      }
    }

    const nowIso = new Date().toISOString();
    const prefix = businessId === 'neg_mama' ? 'PED-M' : businessId === 'neg_hermano' ? 'PED-H' : 'PED-P';
    const numero = nextDocNumber(
      prefix,
      db.sales.filter((s) => s.negocioId === businessId).map((s) => s.numero)
    );

    // Apply stock updates and Kardex movements
    for (const openOp of pendingOpens) {
      openOp.prod.quintalesCerrados = round2(openOp.prod.quintalesCerrados - openOp.qqToOpen);
      openOp.prod.kilosSueltos = round2(openOp.prod.kilosSueltos + openOp.addedKg);
      db.movements.unshift({
        id: uid('mov'),
        negocioId: businessId,
        fecha: nowIso,
        productoId: openOp.prod.id,
        productoNombre: openOp.prod.nombre,
        marca: openOp.prod.marca,
        presentacionKg: openOp.prod.presentacionKg,
        tipo: 'APERTURA_QUINTAL',
        deltaQuintales: -openOp.qqToOpen,
        deltaKilos: openOp.addedKg,
        saldoQuintales: openOp.prod.quintalesCerrados,
        saldoKilos: openOp.prod.kilosSueltos,
        referencia: numero,
        motivo: isPresentation25Kg(openOp.prod)
          ? `Apertura automática de ${formatBagConversionSummary(openOp.qqToOpen, openOp.prod)} al vender fraccionado (${numero})`
          : `Apertura automática al vender fraccionado (${numero})`,
        usuarioNombre: user.nombre,
      });
    }

    for (const item of builtItems) {
      const prod = db.products.find((p) => p.id === item.productoId)!;
      if (item.modalidad === 'KILO') {
        prod.kilosSueltos = round2(prod.kilosSueltos - item.cantidad);
      } else {
        prod.quintalesCerrados = round2(prod.quintalesCerrados - item.cantidad);
      }

      const saleMotivo =
        item.modalidad === 'QUINTAL' && isPresentation25Kg(prod)
          ? `Pedido ${numero} · ${customerNombre} (${formatBagConversionSummary(item.cantidad, prod)} · saldo: ${formatClosedStockWithEquivalence(prod.quintalesCerrados, prod)})`
          : `Pedido ${numero} · ${customerNombre}`;

      db.movements.unshift({
        id: uid('mov'),
        negocioId: businessId,
        fecha: nowIso,
        productoId: prod.id,
        productoNombre: prod.nombre,
        marca: prod.marca,
        presentacionKg: prod.presentacionKg,
        tipo: targetBiz
          ? 'VENTA_INTERNA'
          : item.modalidad === 'KILO'
          ? 'VENTA_KILO'
          : 'VENTA_QUINTAL',
        deltaQuintales: item.modalidad === 'QUINTAL' ? -item.cantidad : 0,
        deltaKilos: item.modalidad === 'KILO' ? -item.cantidad : 0,
        saldoQuintales: prod.quintalesCerrados,
        saldoKilos: prod.kilosSueltos,
        referencia: numero,
        motivo: saleMotivo,
        usuarioNombre: user.nombre,
      });
    }

    let montoPagado = 0;
    if (body.tipoPago === 'CONTADO') {
      montoPagado = total;
    } else if (body.tipoPago === 'PARCIAL') {
      montoPagado = Math.min(total, Math.max(0, round2(Number(body.pagoInicial || 0))));
    }
    const saldoPendiente = round2(total - montoPagado);
    const estado: SaleOrder['estado'] =
      saldoPendiente <= 0.01 ? 'PAGADO' : montoPagado > 0 ? 'PARCIAL' : 'PENDIENTE';

    const metodo = body.metodoPago || 'EFECTIVO';
    const pagos =
      montoPagado > 0
        ? [
            {
              id: uid('pag'),
              fecha: nowIso,
              monto: montoPagado,
              metodoPago: metodo,
              nota: body.nota || (body.tipoPago === 'CONTADO' ? 'Pago completo al contado' : 'Pago inicial del pedido'),
              usuarioNombre: user.nombre,
            },
          ]
        : [];

    if (montoPagado > 0) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: businessId,
        fecha: nowIso,
        tipo: 'INGRESO',
        categoria: 'VENTA_CONTADO',
        concepto: `Pedido ${numero} · ${customerNombre}`,
        monto: montoPagado,
        metodoPago: metodo,
        referencia: numero,
        usuarioNombre: user.nombre,
      });
    }

    const sale: SaleOrder = {
      id: uid('sal'),
      numero,
      negocioId: businessId,
      fecha: nowIso,
      clienteId: customerId,
      clienteNombre: customerNombre,
      destinoNegocioId: targetBiz?.id,
      items: builtItems,
      total,
      costoTotalEstimado: round2(costoTotal),
      tipoPago: body.tipoPago,
      montoPagado,
      saldoPendiente: saldoPendiente < 0.01 ? 0 : saldoPendiente,
      pagos,
      estado,
      usuarioNombre: user.nombre,
    };

    db.sales.unshift(sale);

    // Inter-business Sale -> Create Pending Confirmation Purchase / Debt for destination business (without double-creating stock or duplicating supplier debt)
    let createdInterDebt: InterBusinessDebt | undefined;
    if (targetBiz) {
      const itemSummary = builtItems
        .map((it) => `${it.cantidad} ${it.modalidad === 'QUINTAL' ? 'qq' : 'kg'} ${it.productoNombre} (${it.marca})`)
        .join(', ');

      createdInterDebt = {
        id: uid('int'),
        fecha: nowIso,
        tipo: 'VENTA_INTERNA',
        acreedorNegocioId: businessId,
        acreedorNombre: biz.nombre,
        deudorNegocioId: targetBiz.id,
        deudorNombre: targetBiz.nombre,
        concepto: `Venta entre negocios: ${itemSummary}`,
        referenciaDocumento: numero,
        ventaOrigenId: sale.id,
        confirmacionEstado: 'PENDIENTE_CONFIRMACION',
        items: builtItems.map((it) => ({
          productoIdOrigen: it.productoId,
          productoNombre: it.productoNombre,
          marca: it.marca,
          presentacionKg: it.presentacionKg,
          modalidad: it.modalidad,
          cantidad: it.cantidad,
          precioUnitario: it.precioUnitario,
          subtotal: it.subtotal,
        })),
        montoTotal: total,
        montoPagado,
        saldoPendiente: sale.saldoPendiente,
        estado: sale.saldoPendiente === 0 ? 'PAGADO' : montoPagado > 0 ? 'PARCIAL' : 'PENDIENTE',
        abonos: [...pagos],
      };
      db.interDebts.unshift(createdInterDebt);
    }

    logAudit(db, businessId, user.nombre, 'VENTA_REGISTRADA', 'Pedido', numero, `Cliente: ${customerNombre} · Total: Bs ${total}`);
    saveDb(db, `Respaldo automático tras venta ${numero}`);
    res.json({ sale, interDebt: createdInterDebt });
  });

  // Alias for initiating an inter-business sale directly from "Préstamos y Operaciones Entre Negocios"
  app.post('/api/inter-sales', (req, res) => {
    const db = loadDb();
    const auth = resolveSessionAny(db, req, ['prestamos_gestionar', 'ventas_crear']);
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const biz = db.businesses.find((b) => b.id === businessId)!;
    const body = req.body as {
      destinoNegocioId: BusinessId;
      items: Array<{
        productoId: string;
        modalidad: 'QUINTAL' | 'KILO';
        cantidad: number;
        precioUnitario?: number;
      }>;
      tipoPago: PaymentCondition;
      pagoInicial?: number;
      metodoPago?: PaymentMethod;
      nota?: string;
    };

    const targetBiz = db.businesses.find((b) => b.id === body.destinoNegocioId && b.id !== businessId);
    if (!targetBiz) {
      return res.status(400).json({ error: 'Seleccione un negocio destinatario válido.' });
    }
    if (!body.items || body.items.length === 0) {
      return res.status(400).json({ error: 'Agregue al menos un producto a la venta entre negocios.' });
    }

    const builtItems: SaleItem[] = [];
    let total = 0;
    let costoTotal = 0;

    for (const line of body.items) {
      const prod = db.products.find((p) => p.id === line.productoId && p.negocioId === businessId);
      if (!prod) return res.status(404).json({ error: 'Producto no encontrado en su inventario.' });
      const qty = Math.max(0, Number(line.cantidad || 0));
      if (qty <= 0) return res.status(400).json({ error: 'La cantidad debe ser mayor a cero.' });

      if (line.modalidad === 'KILO') {
        if (prod.kilosSueltos < qty) {
          return res.status(400).json({ error: `Stock insuficiente en kilos para ${prod.nombre}.` });
        }
      } else {
        if (isPresentation25Kg(prod) && !isValidHalfQuintal(qty)) {
          return res.status(400).json({
            error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
          });
        }
        if (prod.quintalesCerrados < qty) {
          return res.status(400).json({
            error: `Stock insuficiente en quintales cerrados para ${prod.nombre} (${prod.marca}). Disponible: ${formatClosedStockWithEquivalence(prod.quintalesCerrados, prod)}.`,
          });
        }
      }

      const unitPrice =
        line.precioUnitario !== undefined
          ? Number(line.precioUnitario)
          : line.modalidad === 'KILO'
          ? prod.precioKilo
          : prod.precioQuintal;
      const kgPerQq = getKgPerQuintal(prod);
      const unitCost =
        line.modalidad === 'KILO' && kgPerQq > 0
          ? round2(prod.costoPromedioQuintal / kgPerQq)
          : prod.costoPromedioQuintal;
      const subtotal = round2(qty * unitPrice);
      total = round2(total + subtotal);
      costoTotal = round2(costoTotal + qty * unitCost);
      builtItems.push({
        productoId: prod.id,
        productoNombre: prod.nombre,
        marca: prod.marca,
        presentacionKg: prod.presentacionKg,
        modalidad: line.modalidad || 'QUINTAL',
        cantidad: qty,
        precioUnitario: unitPrice,
        costoUnitarioEstimado: unitCost,
        subtotal,
      });
    }

    const nowIso = new Date().toISOString();
    const prefix = businessId === 'neg_mama' ? 'PED-M' : businessId === 'neg_hermano' ? 'PED-H' : 'PED-P';
    const numero = nextDocNumber(
      prefix,
      db.sales.filter((s) => s.negocioId === businessId).map((s) => s.numero)
    );
    const customerNombre = `${targetBiz.nombre} (${targetBiz.titular})`;

    for (const item of builtItems) {
      const prod = db.products.find((p) => p.id === item.productoId)!;
      if (item.modalidad === 'KILO') {
        prod.kilosSueltos = round2(prod.kilosSueltos - item.cantidad);
      } else {
        prod.quintalesCerrados = round2(prod.quintalesCerrados - item.cantidad);
      }
      db.movements.unshift({
        id: uid('mov'),
        negocioId: businessId,
        fecha: nowIso,
        productoId: prod.id,
        productoNombre: prod.nombre,
        marca: prod.marca,
        presentacionKg: prod.presentacionKg,
        tipo: 'VENTA_INTERNA',
        deltaQuintales: item.modalidad === 'QUINTAL' ? -item.cantidad : 0,
        deltaKilos: item.modalidad === 'KILO' ? -item.cantidad : 0,
        saldoQuintales: prod.quintalesCerrados,
        saldoKilos: prod.kilosSueltos,
        referencia: numero,
        motivo:
          item.modalidad === 'QUINTAL' && isPresentation25Kg(prod)
            ? `Venta entre negocios a ${targetBiz.nombre} (${formatBagConversionSummary(item.cantidad, prod)} · pendiente de confirmar recepción)`
            : `Venta entre negocios a ${targetBiz.nombre} (pendiente de confirmar recepción)`,
        usuarioNombre: user.nombre,
      });
    }

    let montoPagado = 0;
    if (body.tipoPago === 'CONTADO') {
      montoPagado = total;
    } else if (body.tipoPago === 'PARCIAL') {
      montoPagado = Math.min(total, Math.max(0, round2(Number(body.pagoInicial || 0))));
    }
    const saldoPendiente = round2(total - montoPagado) < 0.01 ? 0 : round2(total - montoPagado);
    const estado: SaleOrder['estado'] =
      saldoPendiente === 0 ? 'PAGADO' : montoPagado > 0 ? 'PARCIAL' : 'PENDIENTE';
    const metodo = body.metodoPago || 'TRANSFERENCIA_QR';
    const pagos =
      montoPagado > 0
        ? [
            {
              id: uid('pag'),
              fecha: nowIso,
              monto: montoPagado,
              metodoPago: metodo,
              nota: body.nota || 'Pago inicial venta entre negocios',
              usuarioNombre: user.nombre,
            },
          ]
        : [];

    if (montoPagado > 0) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: businessId,
        fecha: nowIso,
        tipo: 'INGRESO',
        categoria: 'REEMBOLSO_INTERNO',
        concepto: `Cobro inicial venta interna ${numero} · ${targetBiz.nombre}`,
        monto: montoPagado,
        metodoPago: metodo,
        referencia: numero,
        usuarioNombre: user.nombre,
      });
    }

    const sale: SaleOrder = {
      id: uid('sal'),
      numero,
      negocioId: businessId,
      fecha: nowIso,
      clienteId: `biz_${targetBiz.id}`,
      clienteNombre: customerNombre,
      destinoNegocioId: targetBiz.id,
      items: builtItems,
      total,
      costoTotalEstimado: round2(costoTotal),
      tipoPago: body.tipoPago || 'CREDITO',
      montoPagado,
      saldoPendiente,
      pagos,
      estado,
      usuarioNombre: user.nombre,
    };
    db.sales.unshift(sale);

    const itemSummary = builtItems
      .map((it) => `${it.cantidad} ${it.modalidad === 'QUINTAL' ? 'qq' : 'kg'} ${it.productoNombre} (${it.marca})`)
      .join(', ');

    const interDebt: InterBusinessDebt = {
      id: uid('int'),
      fecha: nowIso,
      tipo: 'VENTA_INTERNA',
      acreedorNegocioId: businessId,
      acreedorNombre: biz.nombre,
      deudorNegocioId: targetBiz.id,
      deudorNombre: targetBiz.nombre,
      concepto: `Venta entre negocios: ${itemSummary}${body.nota ? ` · ${body.nota}` : ''}`,
      referenciaDocumento: numero,
      ventaOrigenId: sale.id,
      confirmacionEstado: 'PENDIENTE_CONFIRMACION',
      items: builtItems.map((it) => ({
        productoIdOrigen: it.productoId,
        productoNombre: it.productoNombre,
        marca: it.marca,
        presentacionKg: it.presentacionKg,
        modalidad: it.modalidad,
        cantidad: it.cantidad,
        precioUnitario: it.precioUnitario,
        subtotal: it.subtotal,
      })),
      montoTotal: total,
      montoPagado,
      saldoPendiente,
      estado,
      abonos: [...pagos],
    };
    db.interDebts.unshift(interDebt);

    logAudit(db, businessId, user.nombre, 'VENTA_ENTRE_NEGOCIOS', 'Venta Interna', numero, `${targetBiz.nombre} · Total Bs ${total}`);
    saveDb(db, `Venta entre negocios ${numero}`);
    res.json({ sale, interDebt });
  });

  app.post('/api/sales/:id/void', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'ventas_anular');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const sale = db.sales.find((s) => s.id === req.params.id && s.negocioId === businessId);
    if (!sale) return res.status(404).json({ error: 'Pedido no encontrado.' });
    if (sale.estado === 'ANULADO') return res.status(400).json({ error: 'El pedido ya está anulado.' });

    const linkedDebt = db.interDebts.find((d) => d.ventaOrigenId === sale.id);
    if (linkedDebt && linkedDebt.confirmacionEstado === 'CONFIRMADA') {
      return res.status(400).json({
        error: 'El negocio comprador ya confirmó el ingreso de esta mercadería al inventario.',
      });
    }

    const motivo = String(req.body.motivo || '').trim();
    if (!motivo) return res.status(400).json({ error: 'Debe indicar el motivo de anulación.' });

    const nowIso = new Date().toISOString();
    for (const item of sale.items) {
      const prod = db.products.find((p) => p.id === item.productoId && p.negocioId === businessId);
      if (prod) {
        if (item.modalidad === 'KILO') {
          prod.kilosSueltos = round2(prod.kilosSueltos + item.cantidad);
        } else {
          prod.quintalesCerrados = round2(prod.quintalesCerrados + item.cantidad);
        }
        db.movements.unshift({
          id: uid('mov'),
          negocioId: businessId,
          fecha: nowIso,
          productoId: prod.id,
          productoNombre: prod.nombre,
          marca: prod.marca,
          presentacionKg: prod.presentacionKg,
          tipo: 'ANULACION',
          deltaQuintales: item.modalidad === 'QUINTAL' ? item.cantidad : 0,
          deltaKilos: item.modalidad === 'KILO' ? item.cantidad : 0,
          saldoQuintales: prod.quintalesCerrados,
          saldoKilos: prod.kilosSueltos,
          referencia: sale.numero,
          motivo:
            item.modalidad === 'QUINTAL' && isPresentation25Kg(prod)
              ? `Anulación de pedido: ${motivo} (+${formatBagConversionSummary(item.cantidad, prod)})`
              : `Anulación de pedido: ${motivo}`,
          usuarioNombre: user.nombre,
        });
      }
    }

    if (sale.montoPagado > 0) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: businessId,
        fecha: nowIso,
        tipo: 'EGRESO',
        categoria: 'ANULACION',
        concepto: `Devolución/reversión por anulación de ${sale.numero}`,
        monto: sale.montoPagado,
        metodoPago: 'EFECTIVO',
        referencia: sale.numero,
        usuarioNombre: user.nombre,
      });
    }

    if (linkedDebt) {
      linkedDebt.confirmacionEstado = 'RECHAZADA';
      linkedDebt.estado = 'ANULADO';
      linkedDebt.saldoPendiente = 0;
    }

    sale.estado = 'ANULADO';
    sale.motivoAnulacion = motivo;
    sale.saldoPendiente = 0;

    logAudit(db, businessId, user.nombre, 'VENTA_ANULADA', 'Pedido', sale.numero, motivo);
    saveDb(db);
    res.json({ sale });
  });

  // Apply customer payment (FIFO oldest order OR specific order)
  app.post('/api/customers/:id/payments', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'clientes_cobrar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const customer = db.customers.find((c) => c.id === req.params.id && c.negocioId === businessId);
    if (!customer) return res.status(404).json({ error: 'Cliente no encontrado.' });

    const {
      monto,
      modo,
      saleId,
      metodoPago,
      nota,
      usarAnticipo,
    } = req.body as {
      monto: number;
      modo: 'FIFO' | 'ESPECIFICO';
      saleId?: string;
      metodoPago: PaymentMethod;
      nota?: string;
      usarAnticipo?: boolean;
    };

    let cashPaid = Math.max(0, round2(Number(monto || 0)));
    let advanceUsed = 0;
    if (usarAnticipo && customer.saldoAnticipo > 0) {
      advanceUsed = customer.saldoAnticipo;
    }
    let availableToApply = round2(cashPaid + advanceUsed);
    if (availableToApply <= 0) {
      return res.status(400).json({ error: 'Ingrese un monto válido para registrar el pago.' });
    }

    const openOrders = db.sales
      .filter(
        (s) =>
          s.negocioId === businessId &&
          s.clienteId === customer.id &&
          s.estado !== 'ANULADO' &&
          s.saldoPendiente > 0.01
      )
      .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

    if (openOrders.length === 0) {
      return res.status(400).json({ error: 'El cliente no tiene pedidos con saldo pendiente.' });
    }

    const targets =
      modo === 'ESPECIFICO' && saleId
        ? openOrders.filter((o) => o.id === saleId)
        : openOrders;

    if (targets.length === 0) {
      return res.status(404).json({ error: 'El pedido seleccionado no tiene saldo pendiente.' });
    }

    const nowIso = new Date().toISOString();
    const appliedDetails: Array<{ numero: string; aplicado: number }> = [];
    let totalApplied = 0;

    for (const order of targets) {
      if (availableToApply <= 0.009) break;
      const applyAmount = round2(Math.min(availableToApply, order.saldoPendiente));
      if (applyAmount <= 0) continue;

      order.pagos.push({
        id: uid('pag'),
        fecha: nowIso,
        monto: applyAmount,
        metodoPago: metodoPago || 'EFECTIVO',
        nota:
          nota?.trim() ||
          (modo === 'FIFO' ? 'Pago aplicado automáticamente al pedido más antiguo' : 'Pago directo al pedido'),
        usuarioNombre: user.nombre,
      });

      order.montoPagado = round2(order.montoPagado + applyAmount);
      order.saldoPendiente = round2(order.total - order.montoPagado);
      if (order.saldoPendiente < 0.01) order.saldoPendiente = 0;
      order.estado = order.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';

      availableToApply = round2(availableToApply - applyAmount);
      totalApplied = round2(totalApplied + applyAmount);
      appliedDetails.push({ numero: order.numero, aplicado: applyAmount });
    }

    // Consume advance first, then cash
    if (advanceUsed > 0) {
      const consumedAdv = Math.min(advanceUsed, totalApplied);
      customer.saldoAnticipo = round2(customer.saldoAnticipo - consumedAdv);
    }

    // If cashPaid exceeded total pending debt, put remainder into customer's saldoAnticipo
    if (cashPaid > totalApplied - advanceUsed && availableToApply > 0.01) {
      customer.saldoAnticipo = round2(customer.saldoAnticipo + availableToApply);
    }

    if (cashPaid > 0) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: businessId,
        fecha: nowIso,
        tipo: 'INGRESO',
        categoria: 'COBRO_CLIENTE',
        concepto: `Cobro a ${customer.nombre} (${appliedDetails.map((d) => d.numero).join(', ')})`,
        monto: cashPaid,
        metodoPago: metodoPago || 'EFECTIVO',
        referencia: appliedDetails.map((d) => d.numero).join(','),
        usuarioNombre: user.nombre,
      });
    }

    logAudit(
      db,
      businessId,
      user.nombre,
      'COBRO_REGISTRADO',
      'Cliente',
      customer.nombre,
      `Aplicado Bs ${totalApplied} (${modo}): ${appliedDetails.map((d) => `${d.numero}=Bs ${d.aplicado}`).join('; ')}`
    );
    saveDb(db);
    res.json({ appliedDetails, totalApplied, customer });
  });

  // --- INTER-BUSINESS LOANS (Point 5) ---
  app.post('/api/loans', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'prestamos_gestionar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const {
      negocioDestinoId,
      productoId,
      cantidadQuintales,
      notas,
    } = req.body as {
      negocioDestinoId: BusinessId;
      productoId: string;
      cantidadQuintales: number;
      notas?: string;
    };

    if (!negocioDestinoId || negocioDestinoId === businessId) {
      return res.status(400).json({ error: 'Seleccione un negocio hermano distinto como destinatario.' });
    }

    const originBiz = db.businesses.find((b) => b.id === businessId)!;
    const destBiz = db.businesses.find((b) => b.id === negocioDestinoId);
    if (!destBiz) return res.status(404).json({ error: 'Negocio destino no encontrado.' });

    const originProd = db.products.find((p) => p.id === productoId && p.negocioId === businessId);
    if (!originProd) return res.status(404).json({ error: 'Producto no encontrado en su inventario.' });

    const qty = Math.max(0, round2(Number(cantidadQuintales || 0)));
    if (qty <= 0 || originProd.quintalesCerrados < qty) {
      return res.status(400).json({ error: 'Cantidad inválida o stock insuficiente en quintales cerrados.' });
    }
    if (isPresentation25Kg(originProd) && !isValidHalfQuintal(qty)) {
      return res.status(400).json({
        error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
      });
    }

    const nowIso = new Date().toISOString();
    const codigo = nextDocNumber('PREST', db.loans.map((l) => l.codigo));

    // Deduct from lender
    originProd.quintalesCerrados = round2(originProd.quintalesCerrados - qty);
    db.movements.unshift({
      id: uid('mov'),
      negocioId: businessId,
      fecha: nowIso,
      productoId: originProd.id,
      productoNombre: originProd.nombre,
      marca: originProd.marca,
      presentacionKg: originProd.presentacionKg,
      tipo: 'PRESTAMO_OTORGADO',
      deltaQuintales: -qty,
      deltaKilos: 0,
      saldoQuintales: originProd.quintalesCerrados,
      saldoKilos: originProd.kilosSueltos,
      referencia: codigo,
      motivo: isPresentation25Kg(originProd)
        ? `Préstamo de mercadería entregado a ${destBiz.nombre} (${formatBagConversionSummary(qty, originProd)})`
        : `Préstamo de mercadería entregado a ${destBiz.nombre}`,
      usuarioNombre: user.nombre,
    });

    // Add to borrower
    let destProd = db.products.find(
      (p) =>
        p.negocioId === destBiz.id &&
        p.nombre.toLowerCase() === originProd.nombre.toLowerCase() &&
        p.marca.toLowerCase() === originProd.marca.toLowerCase() &&
        p.presentacionKg === originProd.presentacionKg
    );
    if (!destProd) {
      destProd = {
        ...originProd,
        id: uid('prod'),
        negocioId: destBiz.id,
        quintalesCerrados: 0,
        kilosSueltos: 0,
        permiteFraccionado: destBiz.configuracion.permitirVentaPorKilo,
      };
      db.products.push(destProd);
    }
    destProd.quintalesCerrados = round2(destProd.quintalesCerrados + qty);

    db.movements.unshift({
      id: uid('mov'),
      negocioId: destBiz.id,
      fecha: nowIso,
      productoId: destProd.id,
      productoNombre: destProd.nombre,
      marca: destProd.marca,
      presentacionKg: destProd.presentacionKg,
      tipo: 'PRESTAMO_RECIBIDO',
      deltaQuintales: qty,
      deltaKilos: 0,
      saldoQuintales: destProd.quintalesCerrados,
      saldoKilos: destProd.kilosSueltos,
      referencia: codigo,
      motivo: isPresentation25Kg(destProd)
        ? `Préstamo recibido de ${originBiz.nombre} (${formatBagConversionSummary(qty, destProd)} · no es compra)`
        : `Préstamo recibido de ${originBiz.nombre} (no es compra)`,
      usuarioNombre: user.nombre,
    });

    const loan = {
      id: uid('loan'),
      codigo,
      fecha: nowIso,
      negocioOrigenId: originBiz.id,
      negocioOrigenNombre: `${originBiz.nombre} (${originBiz.titular})`,
      negocioDestinoId: destBiz.id,
      negocioDestinoNombre: `${destBiz.nombre} (${destBiz.titular})`,
      productoOrigenId: originProd.id,
      productoNombre: originProd.nombre,
      marca: originProd.marca,
      presentacionKg: originProd.presentacionKg,
      cantidadPrestadaQuintales: qty,
      cantidadDevueltaQuintales: 0,
      cantidadPendienteQuintales: qty,
      estado: 'PENDIENTE' as const,
      notas: (notas || '').trim(),
      devoluciones: [],
      usuarioNombre: user.nombre,
    };

    db.loans.unshift(loan);
    logAudit(db, businessId, user.nombre, 'PRESTAMO_OTORGADO', 'Préstamo', codigo, `${qty} qq de ${originProd.nombre} a ${destBiz.nombre}`);
    saveDb(db);
    res.json({ loan });
  });

  app.post('/api/loans/:id/return', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'prestamos_gestionar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const loan = db.loans.find((l) => l.id === req.params.id);
    if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado.' });
    if (loan.negocioOrigenId !== businessId && loan.negocioDestinoId !== businessId) {
      return res.status(403).json({ error: 'No pertenece a este préstamo.' });
    }
    if (loan.estado === 'DEVUELTO' || loan.estado === 'ANULADO') {
      return res.status(400).json({ error: 'Este préstamo ya está cerrado.' });
    }

    const qty = round2(Number(req.body.cantidadQuintales || 0));
    if (qty <= 0 || qty > loan.cantidadPendienteQuintales + 0.01) {
      return res.status(400).json({ error: 'Cantidad de devolución inválida o excede lo pendiente.' });
    }
    if (isPresentation25Kg(loan) && !isValidHalfQuintal(qty)) {
      return res.status(400).json({
        error: 'Para productos de 25 kg, ingrese la cantidad en múltiplos de 0,5 qq (cada bolsa equivale a 0,5 qq).',
      });
    }
    const returnQty = Math.min(qty, loan.cantidadPendienteQuintales);

    const borrowerProd = db.products.find(
      (p) =>
        p.negocioId === loan.negocioDestinoId &&
        p.nombre.toLowerCase() === loan.productoNombre.toLowerCase() &&
        p.marca.toLowerCase() === loan.marca.toLowerCase() &&
        p.presentacionKg === loan.presentacionKg
    );
    if (!borrowerProd || borrowerProd.quintalesCerrados < returnQty) {
      return res.status(400).json({
        error: `El negocio receptor (${loan.negocioDestinoNombre}) no tiene suficientes quintales cerrados para devolver.`,
      });
    }

    const lenderProd = db.products.find((p) => p.id === loan.productoOrigenId);
    const nowIso = new Date().toISOString();

    borrowerProd.quintalesCerrados = round2(borrowerProd.quintalesCerrados - returnQty);
    db.movements.unshift({
      id: uid('mov'),
      negocioId: loan.negocioDestinoId,
      fecha: nowIso,
      productoId: borrowerProd.id,
      productoNombre: borrowerProd.nombre,
      marca: borrowerProd.marca,
      presentacionKg: borrowerProd.presentacionKg,
      tipo: 'DEVOLUCION_PRESTAMO_ENVIADA',
      deltaQuintales: -returnQty,
      deltaKilos: 0,
      saldoQuintales: borrowerProd.quintalesCerrados,
      saldoKilos: borrowerProd.kilosSueltos,
      referencia: loan.codigo,
      motivo: isPresentation25Kg(borrowerProd)
        ? `Devolución de préstamo a ${loan.negocioOrigenNombre} (${formatBagConversionSummary(returnQty, borrowerProd)})`
        : `Devolución de préstamo a ${loan.negocioOrigenNombre}`,
      usuarioNombre: user.nombre,
    });

    if (lenderProd) {
      lenderProd.quintalesCerrados = round2(lenderProd.quintalesCerrados + returnQty);
      db.movements.unshift({
        id: uid('mov'),
        negocioId: loan.negocioOrigenId,
        fecha: nowIso,
        productoId: lenderProd.id,
        productoNombre: lenderProd.nombre,
        marca: lenderProd.marca,
        presentacionKg: lenderProd.presentacionKg,
        tipo: 'DEVOLUCION_PRESTAMO_RECIBIDA',
        deltaQuintales: returnQty,
        deltaKilos: 0,
        saldoQuintales: lenderProd.quintalesCerrados,
        saldoKilos: lenderProd.kilosSueltos,
        referencia: loan.codigo,
        motivo: isPresentation25Kg(lenderProd)
          ? `Devolución recibida de ${loan.negocioDestinoNombre} (${formatBagConversionSummary(returnQty, lenderProd)})`
          : `Devolución recibida de ${loan.negocioDestinoNombre}`,
        usuarioNombre: user.nombre,
      });
    }

    loan.cantidadDevueltaQuintales = round2(loan.cantidadDevueltaQuintales + returnQty);
    loan.cantidadPendienteQuintales = round2(loan.cantidadPrestadaQuintales - loan.cantidadDevueltaQuintales);
    if (loan.cantidadPendienteQuintales < 0.01) loan.cantidadPendienteQuintales = 0;
    loan.estado = loan.cantidadPendienteQuintales === 0 ? 'DEVUELTO' : 'DEVOLUCION_PARCIAL';
    loan.devoluciones.push({
      id: uid('ret'),
      fecha: nowIso,
      cantidadQuintales: returnQty,
      nota: String(req.body.nota || 'Devolución de mercadería'),
      usuarioNombre: user.nombre,
    });

    logAudit(
      db,
      businessId,
      user.nombre,
      'DEVOLUCION_PRESTAMO',
      'Préstamo',
      loan.codigo,
      `Devueltos ${returnQty} qq (pendiente: ${loan.cantidadPendienteQuintales} qq)`
    );
    saveDb(db);
    res.json({ loan });
  });

  // --- INTER-BUSINESS DEBTS, CONFIRMATION & REIMBURSEMENTS ---
  app.post('/api/inter-debts/:id/confirm', (req, res) => {
    const db = loadDb();
    const auth = resolveSessionAny(db, req, ['prestamos_gestionar', 'compras_crear']);
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const debt = db.interDebts.find((d) => d.id === req.params.id);
    if (!debt) return res.status(404).json({ error: 'Operación entre negocios no encontrada.' });
    if (debt.deudorNegocioId !== businessId) {
      return res.status(403).json({
        error: 'Solo el negocio comprador/receptor puede confirmar el ingreso al inventario.',
      });
    }
    if (debt.confirmacionEstado !== 'PENDIENTE_CONFIRMACION' || debt.compraDestinoId) {
      return res.status(400).json({ error: 'Esta compra ya fue confirmada o rechazada anteriormente.' });
    }

    const sellerBiz = db.businesses.find((b) => b.id === debt.acreedorNegocioId)!;
    const buyerBiz = db.businesses.find((b) => b.id === businessId)!;
    const originSale = debt.ventaOrigenId
      ? db.sales.find((s) => s.id === debt.ventaOrigenId)
      : undefined;

    const sourceItems =
      debt.items && debt.items.length > 0
        ? debt.items
        : originSale
        ? originSale.items.map((it) => ({
            productoIdOrigen: it.productoId,
            productoNombre: it.productoNombre,
            marca: it.marca,
            presentacionKg: it.presentacionKg,
            modalidad: it.modalidad,
            cantidad: it.cantidad,
            precioUnitario: it.precioUnitario,
            subtotal: it.subtotal,
          }))
        : [];

    if (sourceItems.length === 0) {
      return res.status(400).json({ error: 'No hay ítems detallados para ingresar al inventario.' });
    }

    let siblingSupplier = db.suppliers.find(
      (s) => s.negocioId === buyerBiz.id && s.negocioVinculadoId === sellerBiz.id
    );
    if (!siblingSupplier) {
      siblingSupplier = {
        id: uid('sup'),
        negocioId: buyerBiz.id,
        nombre: `${sellerBiz.nombre} (${sellerBiz.titular})`,
        telefono: sellerBiz.telefono,
        ciudad: sellerBiz.ciudad,
        nit: sellerBiz.nit,
        tipo: 'INTER_NEGOCIO',
        negocioVinculadoId: sellerBiz.id,
      };
      db.suppliers.push(siblingSupplier);
    }

    const targetPrefix =
      buyerBiz.id === 'neg_mama' ? 'COM-M' : buyerBiz.id === 'neg_hermano' ? 'COM-H' : 'COM-P';
    const targetPurNum = nextDocNumber(
      targetPrefix,
      db.purchases.filter((p) => p.negocioId === buyerBiz.id).map((p) => p.numero)
    );
    const nowIso = new Date().toISOString();
    const targetPurItems = [];

    for (const sItem of sourceItems) {
      let destProd = db.products.find(
        (p) =>
          p.negocioId === buyerBiz.id &&
          p.nombre.toLowerCase() === sItem.productoNombre.toLowerCase() &&
          p.marca.toLowerCase() === sItem.marca.toLowerCase() &&
          p.presentacionKg === sItem.presentacionKg
      );
      if (!destProd) {
        const kgPerQqNew = getKgPerQuintal({ presentacionKg: sItem.presentacionKg });
        destProd = {
          id: uid('prod'),
          negocioId: buyerBiz.id,
          sku: `${sItem.productoNombre.slice(0, 3)}-${sItem.marca.slice(0, 3)}-${sItem.presentacionKg}`.toUpperCase(),
          nombre: sItem.productoNombre,
          marca: sItem.marca,
          categoria: 'Abarrotes',
          presentacionKg: sItem.presentacionKg,
          unidadLabel: isPresentation25Kg({ presentacionKg: sItem.presentacionKg }) ? 'Bolsa' : 'Quintal',
          quintalesCerrados: 0,
          kilosSueltos: 0,
          permiteFraccionado: buyerBiz.configuracion.permitirVentaPorKilo,
          precioQuintal: round2(sItem.precioUnitario * 1.1),
          precioKilo: buyerBiz.configuracion.permitirVentaPorKilo
            ? round2((sItem.precioUnitario / kgPerQqNew) * 1.15)
            : 0,
          costoPromedioQuintal:
            sItem.modalidad === 'QUINTAL'
              ? sItem.precioUnitario
              : round2(sItem.precioUnitario * kgPerQqNew),
          stockMinimoQuintales: 5,
          activo: true,
        };
        db.products.push(destProd);
      }

      if (sItem.modalidad === 'QUINTAL') {
        const prevVal = destProd.quintalesCerrados * destProd.costoPromedioQuintal;
        const addVal = sItem.cantidad * sItem.precioUnitario;
        const totalQ = destProd.quintalesCerrados + sItem.cantidad;
        if (totalQ > 0) destProd.costoPromedioQuintal = round2((prevVal + addVal) / totalQ);
        destProd.quintalesCerrados = round2(destProd.quintalesCerrados + sItem.cantidad);
      } else {
        destProd.kilosSueltos = round2(destProd.kilosSueltos + sItem.cantidad);
      }

      const confirmMotivo =
        sItem.modalidad === 'QUINTAL' && isPresentation25Kg(destProd)
          ? `Compra interna confirmada desde ${sellerBiz.nombre} (${debt.referenciaDocumento} · ${formatBagConversionSummary(sItem.cantidad, destProd)})`
          : `Compra interna confirmada desde ${sellerBiz.nombre} (${debt.referenciaDocumento})`;

      db.movements.unshift({
        id: uid('mov'),
        negocioId: buyerBiz.id,
        fecha: nowIso,
        productoId: destProd.id,
        productoNombre: destProd.nombre,
        marca: destProd.marca,
        presentacionKg: destProd.presentacionKg,
        tipo: 'COMPRA_INTERNA',
        deltaQuintales: sItem.modalidad === 'QUINTAL' ? sItem.cantidad : 0,
        deltaKilos: sItem.modalidad === 'KILO' ? sItem.cantidad : 0,
        saldoQuintales: destProd.quintalesCerrados,
        saldoKilos: destProd.kilosSueltos,
        referencia: targetPurNum,
        motivo: confirmMotivo,
        usuarioNombre: user.nombre,
      });

      const kgPerQq = getKgPerQuintal(destProd);
      targetPurItems.push({
        productoId: destProd.id,
        productoNombre: destProd.nombre,
        marca: destProd.marca,
        presentacionKg: destProd.presentacionKg,
        cantidadQuintales:
          sItem.modalidad === 'QUINTAL'
            ? sItem.cantidad
            : round2(sItem.cantidad / kgPerQq),
        precioQuintal:
          sItem.modalidad === 'QUINTAL'
            ? sItem.precioUnitario
            : round2(sItem.precioUnitario * kgPerQq),
        subtotal: sItem.subtotal,
      });
    }

    const purId = uid('pur');
    const purchase: Purchase = {
      id: purId,
      numero: targetPurNum,
      negocioId: buyerBiz.id,
      fecha: nowIso,
      proveedorId: siblingSupplier.id,
      proveedorNombre: siblingSupplier.nombre,
      items: targetPurItems,
      total: debt.montoTotal,
      tipoPago: originSale?.tipoPago || (debt.saldoPendiente === 0 ? 'CONTADO' : debt.montoPagado > 0 ? 'PARCIAL' : 'CREDITO'),
      montoPagado: debt.montoPagado,
      saldoPendiente: debt.saldoPendiente,
      abonos: [...debt.abonos],
      estado: debt.estado,
      usuarioNombre: user.nombre,
    };
    db.purchases.unshift(purchase);

    if (debt.montoPagado > 0) {
      db.cashMovements.unshift({
        id: uid('cash'),
        negocioId: buyerBiz.id,
        fecha: nowIso,
        tipo: 'EGRESO',
        categoria: 'REEMBOLSO_INTERNO',
        concepto: `Pago inicial compra interna ${targetPurNum} a ${sellerBiz.nombre}`,
        monto: debt.montoPagado,
        metodoPago: debt.abonos[0]?.metodoPago || 'TRANSFERENCIA_QR',
        referencia: targetPurNum,
        usuarioNombre: user.nombre,
      });
    }

    const originRef = originSale ? originSale.numero : debt.referenciaDocumento;
    debt.confirmacionEstado = 'CONFIRMADA';
    debt.compraDestinoId = purId;
    debt.confirmadoPor = user.nombre;
    debt.fechaConfirmacion = nowIso;
    debt.referenciaDocumento = `${originRef} / ${targetPurNum}`;
    debt.concepto = `Venta entre negocios (${originRef} → ${targetPurNum}) · Deuda con ${sellerBiz.nombre}`;

    logAudit(
      db,
      businessId,
      user.nombre,
      'COMPRA_INTERNA_CONFIRMADA',
      'Compra Interna',
      targetPurNum,
      `Confirmado ingreso desde ${sellerBiz.nombre} (${originRef}) por Bs ${debt.montoTotal}`
    );
    saveDb(db, `Confirmación de compra interna ${targetPurNum}`);
    res.json({ debt, purchase });
  });

  app.post('/api/inter-debts/:id/reject', (req, res) => {
    const db = loadDb();
    const auth = resolveSessionAny(db, req, ['prestamos_gestionar', 'compras_crear', 'ventas_anular']);
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const debt = db.interDebts.find((d) => d.id === req.params.id);
    if (!debt) return res.status(404).json({ error: 'Operación no encontrada.' });
    if (debt.deudorNegocioId !== businessId && debt.acreedorNegocioId !== businessId) {
      return res.status(403).json({ error: 'No autorizado para esta operación.' });
    }
    if (debt.confirmacionEstado !== 'PENDIENTE_CONFIRMACION') {
      return res.status(400).json({ error: 'Solo se pueden rechazar operaciones pendientes de confirmación.' });
    }

    const motivo = String(req.body.motivo || 'Rechazada por el negocio receptor').trim();
    const nowIso = new Date().toISOString();

    if (debt.ventaOrigenId) {
      const originSale = db.sales.find((s) => s.id === debt.ventaOrigenId);
      if (originSale && originSale.estado !== 'ANULADO') {
        for (const item of originSale.items) {
          const prod = db.products.find(
            (p) => p.id === item.productoId && p.negocioId === originSale.negocioId
          );
          if (prod) {
            if (item.modalidad === 'KILO') {
              prod.kilosSueltos = round2(prod.kilosSueltos + item.cantidad);
            } else {
              prod.quintalesCerrados = round2(prod.quintalesCerrados + item.cantidad);
            }
            db.movements.unshift({
              id: uid('mov'),
              negocioId: originSale.negocioId,
              fecha: nowIso,
              productoId: prod.id,
              productoNombre: prod.nombre,
              marca: prod.marca,
              presentacionKg: prod.presentacionKg,
              tipo: 'ANULACION',
              deltaQuintales: item.modalidad === 'QUINTAL' ? item.cantidad : 0,
              deltaKilos: item.modalidad === 'KILO' ? item.cantidad : 0,
              saldoQuintales: prod.quintalesCerrados,
              saldoKilos: prod.kilosSueltos,
              referencia: originSale.numero,
              motivo: `Venta interna rechazada/anulada: ${motivo}`,
              usuarioNombre: user.nombre,
            });
          }
        }
        if (originSale.montoPagado > 0) {
          db.cashMovements.unshift({
            id: uid('cash'),
            negocioId: originSale.negocioId,
            fecha: nowIso,
            tipo: 'EGRESO',
            categoria: 'ANULACION',
            concepto: `Reversión por rechazo de venta interna ${originSale.numero}`,
            monto: originSale.montoPagado,
            metodoPago: 'TRANSFERENCIA_QR',
            referencia: originSale.numero,
            usuarioNombre: user.nombre,
          });
        }
        originSale.estado = 'ANULADO';
        originSale.motivoAnulacion = motivo;
        originSale.saldoPendiente = 0;
      }
    }

    debt.confirmacionEstado = 'RECHAZADA';
    debt.estado = 'ANULADO';
    debt.saldoPendiente = 0;
    debt.concepto = `${debt.concepto} · RECHAZADA: ${motivo}`;

    logAudit(
      db,
      businessId,
      user.nombre,
      'VENTA_INTERNA_RECHAZADA',
      'Cuenta Interna',
      debt.referenciaDocumento,
      motivo
    );
    saveDb(db);
    res.json({ debt });
  });

  app.post('/api/inter-debts/:id/pay', (req, res) => {
    const db = loadDb();
    const auth = resolveSessionAny(db, req, ['prestamos_gestionar', 'caja_reportes', 'proveedores_pagar']);
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const debt = db.interDebts.find((d) => d.id === req.params.id);
    if (!debt) return res.status(404).json({ error: 'Cuenta entre negocios no encontrada.' });
    if (debt.acreedorNegocioId !== businessId && debt.deudorNegocioId !== businessId) {
      return res.status(403).json({ error: 'No autorizado para esta cuenta.' });
    }
    if (debt.confirmacionEstado === 'PENDIENTE_CONFIRMACION') {
      return res.status(400).json({
        error: 'El negocio receptor debe confirmar primero la compra e ingreso al inventario antes de registrar pagos.',
      });
    }
    if (debt.estado === 'ANULADO' || debt.confirmacionEstado === 'RECHAZADA') {
      return res.status(400).json({ error: 'Esta cuenta está anulada.' });
    }

    const monto = round2(Number(req.body.monto || 0));
    if (monto <= 0 || monto > debt.saldoPendiente + 0.01) {
      return res.status(400).json({ error: 'Monto inválido o superior al saldo pendiente.' });
    }
    const applied = Math.min(monto, debt.saldoPendiente);
    const nowIso = new Date().toISOString();
    const metodo = (req.body.metodoPago || 'TRANSFERENCIA_QR') as PaymentMethod;
    const nota = String(req.body.nota || 'Pago / reembolso entre negocios');

    const abonoRecord = {
      id: uid('int_abo'),
      fecha: nowIso,
      monto: applied,
      metodoPago: metodo,
      nota,
      usuarioNombre: user.nombre,
    };

    debt.abonos.push(abonoRecord);
    debt.montoPagado = round2(debt.montoPagado + applied);
    debt.saldoPendiente = round2(debt.montoTotal - debt.montoPagado);
    if (debt.saldoPendiente < 0.01) debt.saldoPendiente = 0;
    debt.estado = debt.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';

    // Sync linked Purchase in debtor business without creating duplicate debt
    const linkedPur = debt.compraDestinoId
      ? db.purchases.find((p) => p.id === debt.compraDestinoId)
      : db.purchases.find(
          (p) =>
            p.negocioId === debt.deudorNegocioId &&
            p.estado !== 'ANULADO' &&
            debt.referenciaDocumento.includes(p.numero)
        );
    if (linkedPur && linkedPur.estado !== 'ANULADO' && !linkedPur.pagadoPorOtroNegocioId) {
      linkedPur.abonos.push({ ...abonoRecord });
      linkedPur.montoPagado = round2(linkedPur.montoPagado + applied);
      linkedPur.saldoPendiente = round2(linkedPur.total - linkedPur.montoPagado);
      if (linkedPur.saldoPendiente < 0.01) linkedPur.saldoPendiente = 0;
      linkedPur.estado = linkedPur.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';
    }

    // Sync linked SaleOrder in creditor business
    if (debt.ventaOrigenId) {
      const linkedSale = db.sales.find((s) => s.id === debt.ventaOrigenId);
      if (linkedSale && linkedSale.estado !== 'ANULADO') {
        linkedSale.pagos.push({ ...abonoRecord });
        linkedSale.montoPagado = round2(linkedSale.montoPagado + applied);
        linkedSale.saldoPendiente = round2(linkedSale.total - linkedSale.montoPagado);
        if (linkedSale.saldoPendiente < 0.01) linkedSale.saldoPendiente = 0;
        linkedSale.estado = linkedSale.saldoPendiente === 0 ? 'PAGADO' : 'PARCIAL';
      }
    }

    // Mirror cash impact for both businesses
    db.cashMovements.unshift({
      id: uid('cash'),
      negocioId: debt.deudorNegocioId,
      fecha: nowIso,
      tipo: 'EGRESO',
      categoria: 'REEMBOLSO_INTERNO',
      concepto: `Pago/reembolso a ${debt.acreedorNombre} (${debt.referenciaDocumento})`,
      monto: applied,
      metodoPago: metodo,
      referencia: debt.referenciaDocumento,
      usuarioNombre: user.nombre,
    });
    db.cashMovements.unshift({
      id: uid('cash'),
      negocioId: debt.acreedorNegocioId,
      fecha: nowIso,
      tipo: 'INGRESO',
      categoria: 'REEMBOLSO_INTERNO',
      concepto: `Cobro/reembolso de ${debt.deudorNombre} (${debt.referenciaDocumento})`,
      monto: applied,
      metodoPago: metodo,
      referencia: debt.referenciaDocumento,
      usuarioNombre: user.nombre,
    });

    logAudit(
      db,
      businessId,
      user.nombre,
      'PAGO_INTER_NEGOCIO',
      'Cuenta Interna',
      debt.referenciaDocumento,
      `Pago de Bs ${applied} entre ${debt.deudorNombre} y ${debt.acreedorNombre}`
    );
    saveDb(db);
    res.json({ debt });
  });

  // --- CASH MOVEMENTS ---
  app.post('/api/cash/movement', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'caja_reportes');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const { tipo, concepto, monto, metodoPago } = req.body as {
      tipo: 'INGRESO' | 'EGRESO';
      concepto: string;
      monto: number;
      metodoPago: PaymentMethod;
    };
    const m = round2(Number(monto || 0));
    if (!concepto?.trim() || m <= 0) {
      return res.status(400).json({ error: 'Concepto y monto válido son obligatorios.' });
    }

    const entry = {
      id: uid('cash'),
      negocioId: businessId,
      fecha: new Date().toISOString(),
      tipo,
      categoria: 'GASTO_OPERATIVO' as const,
      concepto: concepto.trim(),
      monto: m,
      metodoPago: metodoPago || 'EFECTIVO',
      referencia: 'CAJA-MANUAL',
      usuarioNombre: user.nombre,
    };
    db.cashMovements.unshift(entry);
    logAudit(db, businessId, user.nombre, `CAJA_${tipo}`, 'Caja', 'CAJA-MANUAL', `${concepto.trim()} · Bs ${m}`);
    saveDb(db);
    res.json({ entry });
  });

  // --- USERS & PERMISSIONS ---
  app.post('/api/users', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'usuarios_gestionar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const { nombre, cargo, email, pin, rol, permisos } = req.body as Partial<UserAccount>;
    if (!nombre?.trim() || !pin?.trim()) {
      return res.status(400).json({ error: 'Nombre y PIN son obligatorios.' });
    }

    const newUser: UserAccount = {
      id: uid('usr'),
      negocioId: businessId,
      nombre: nombre.trim(),
      cargo: (cargo || 'Colaborador').trim(),
      email: (email || '').trim(),
      pin: pin.trim(),
      rol: rol || 'VENDEDOR_CAJERO',
      activo: true,
      accesoSoloSuNegocio: true,
      permisos: permisos || ['dashboard', 'inventario_ver', 'ventas_crear', 'clientes_ver'],
    };
    db.users.push(newUser);
    logAudit(db, businessId, user.nombre, 'USUARIO_CREADO', 'Usuario', newUser.nombre, `Rol: ${newUser.rol}`);
    saveDb(db);
    res.json({ user: newUser });
  });

  app.patch('/api/users/:id', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'usuarios_gestionar');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const target = db.users.find((u) => u.id === req.params.id && u.negocioId === businessId);
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado en este negocio.' });

    const { permisos, rol, activo, cargo } = req.body as Partial<UserAccount>;
    if (permisos !== undefined) target.permisos = permisos;
    if (rol !== undefined) target.rol = rol;
    if (activo !== undefined) target.activo = activo;
    if (cargo !== undefined) target.cargo = cargo;

    logAudit(db, businessId, user.nombre, 'PERMISOS_ACTUALIZADOS', 'Usuario', target.nombre, `Permisos actualizados (${target.permisos.length})`);
    saveDb(db);
    res.json({ user: target });
  });

  // --- BUSINESS CONFIG, BACKUPS & IMPORT SIMULATOR ---
  app.patch('/api/business/config', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'configuracion_respaldos');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const biz = db.businesses.find((b) => b.id === businessId)!;
    const { nombre, ciudad, telefono, permitirVentaPorKilo, autoAbrirQuintalEnVenta } = req.body as {
      nombre?: string;
      ciudad?: string;
      telefono?: string;
      permitirVentaPorKilo?: boolean;
      autoAbrirQuintalEnVenta?: boolean;
    };

    if (nombre) biz.nombre = nombre.trim();
    if (ciudad) biz.ciudad = ciudad.trim();
    if (telefono) biz.telefono = telefono.trim();
    if (permitirVentaPorKilo !== undefined) {
      biz.configuracion.permitirVentaPorKilo = Boolean(permitirVentaPorKilo);
    }
    if (autoAbrirQuintalEnVenta !== undefined) {
      biz.configuracion.autoAbrirQuintalEnVenta = Boolean(autoAbrirQuintalEnVenta);
    }

    logAudit(db, businessId, user.nombre, 'CONFIG_NEGOCIO', 'Configuración', biz.id, `Venta por kilo: ${biz.configuracion.permitirVentaPorKilo ? 'Activada' : 'Desactivada'}`);
    saveDb(db);
    res.json({ business: biz });
  });

  app.post('/api/backups/create', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'configuracion_respaldos');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const snapshot = createBackupSnapshot(db, 'MANUAL', `Respaldo manual generado por ${user.nombre}`);
    logAudit(db, businessId, user.nombre, 'RESPALDO_MANUAL', 'Sistema', snapshot.archivo, 'Copia de seguridad manual creada');
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
    res.json({ snapshot, backups: db.backups });
  });

  app.get('/api/backups/download', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'configuracion_respaldos');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    res.setHeader('Content-Disposition', `attachment; filename="respaldo_abarrotes_${new Date().toISOString().slice(0, 10)}.json"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(db, null, 2));
  });

  app.post('/api/backups/reset-demo', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'configuracion_respaldos');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const fresh = createInitialDatabase();
    createBackupSnapshot(fresh, 'MANUAL', 'Restauración de datos iniciales de demostración');
    fs.writeFileSync(DB_FILE, JSON.stringify(fresh, null, 2), 'utf-8');
    res.json({ ok: true });
  });

  app.post('/api/imports/simulate', (req, res) => {
    const db = loadDb();
    const auth = resolveSession(db, req, 'importaciones_ver');
    if ('error' in auth) return res.status(auth.errorStatus).json({ error: auth.error });

    const { user, businessId } = auth;
    const {
      proveedorArgentina,
      productoNombre,
      cantidadQuintales,
      precioFobUsd,
      tipoCambioBs,
      tipoCambioArsPorUsd,
      fleteInternacionalBs,
      aduanaDespachanteBs,
      estibajeDescargaBs,
      otrosGastosBs,
      monedaFob,
      monedaFlete,
      monedaAduana,
      monedaEstibaje,
      monedaOtros,
    } = req.body as Record<string, string | number | undefined>;

    const qty = Math.max(1, Number(cantidadQuintales || 1));
    const rateBob =
      Number(tipoCambioBs) > 0 ? Number(tipoCambioBs) : db.exchangeRates?.usdToBob || 6.96;
    const rateArs =
      Number(tipoCambioArsPorUsd) > 0
        ? Number(tipoCambioArsPorUsd)
        : db.exchangeRates?.usdToArs || 1200;

    const validCurrency = (val: unknown, fallback: CurrencyCode): CurrencyCode =>
      val === 'BOB' || val === 'USD' || val === 'ARS' ? val : fallback;

    const fobBs = qty * Number(precioFobUsd || 0) * rateBob;
    const total = round2(
      fobBs +
        Number(fleteInternacionalBs || 0) +
        Number(aduanaDespachanteBs || 0) +
        Number(estibajeDescargaBs || 0) +
        Number(otrosGastosBs || 0)
    );
    const costoPorQuintalBs = round2(total / qty);

    const sim = {
      id: uid('imp'),
      negocioId: businessId,
      fecha: new Date().toISOString(),
      proveedorArgentina: String(proveedorArgentina || 'Proveedor Argentina'),
      productoNombre: String(productoNombre || 'Harina 000'),
      cantidadQuintales: qty,
      precioFobUsd: round2(Number(precioFobUsd || 0)),
      tipoCambioBs: round2(rateBob),
      tipoCambioArsPorUsd: round2(rateArs),
      fleteInternacionalBs: round2(Number(fleteInternacionalBs || 0)),
      aduanaDespachanteBs: round2(Number(aduanaDespachanteBs || 0)),
      estibajeDescargaBs: round2(Number(estibajeDescargaBs || 0)),
      otrosGastosBs: round2(Number(otrosGastosBs || 0)),
      monedaFob: validCurrency(monedaFob, 'USD'),
      monedaFlete: validCurrency(monedaFlete, 'BOB'),
      monedaAduana: validCurrency(monedaAduana, 'BOB'),
      monedaEstibaje: validCurrency(monedaEstibaje, 'BOB'),
      monedaOtros: validCurrency(monedaOtros, 'BOB'),
      costoTotalBs: total,
      costoPorQuintalBs,
    };

    db.importSimulations.unshift(sim);
    logAudit(
      db,
      businessId,
      user.nombre,
      'SIMULACION_IMPORTACION',
      'Importaciones',
      sim.id,
      `${sim.productoNombre}: Bs ${costoPorQuintalBs}/qq (TC ${sim.tipoCambioBs} Bs / ${sim.tipoCambioArsPorUsd} ARS)`
    );
    saveDb(db);
    res.json({ simulation: sim });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // Vite Dev Middleware or Static Production Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port} (bound to 0.0.0.0:${port})`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}
