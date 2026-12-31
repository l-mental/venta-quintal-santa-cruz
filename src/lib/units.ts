export const BAG_25_KG = 25;
export const BAGS_PER_QUINTAL_25KG = 2; // 2 bolsas de 25 kg = 1 quintal
export const QUINTAL_PER_BAG_25KG = 0.5; // 1 bolsa de 25 kg = 0.5 quintal
export const KG_PER_QUINTAL_25KG = 50; // 2 bolsas de 25 kg = 50 kg = 1 quintal

export function isPresentation25Kg(product?: { presentacionKg?: number } | null): boolean {
  if (!product) return false;
  return Math.abs(Number(product.presentacionKg) - BAG_25_KG) < 0.001;
}

export function getKgPerQuintal(product: { presentacionKg: number }): number {
  return isPresentation25Kg(product) ? KG_PER_QUINTAL_25KG : product.presentacionKg;
}

export function isValidHalfQuintal(qty: number): boolean {
  if (!Number.isFinite(qty) || qty <= 0) return false;
  return Math.abs(qty * BAGS_PER_QUINTAL_25KG - Math.round(qty * BAGS_PER_QUINTAL_25KG)) < 0.0001;
}

export function quintalesToBags25(qq: number): number {
  return Math.round(qq * BAGS_PER_QUINTAL_25KG * 100) / 100;
}

export function bags25ToQuintales(bags: number): number {
  return Math.round(bags * QUINTAL_PER_BAG_25KG * 100) / 100;
}

export function formatBagWord(count: number, unidadLabel?: string): string {
  const abs = Math.abs(count);
  const raw = (unidadLabel || 'Bolsa').trim().toLowerCase();
  const base = raw === 'quintal' || raw === 'qq' ? 'bolsa' : raw;
  if (abs === 1) return base;
  if (base.endsWith('s')) return base;
  return `${base}s`;
}

export function formatQqNum(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
  return safe.toLocaleString('es-BO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatBagConversionSummary(
  qq: number,
  product: { presentacionKg: number; unidadLabel?: string }
): string {
  const bags = quintalesToBags25(qq);
  return `${formatQqNum(bags)} ${formatBagWord(bags, product.unidadLabel)} de 25 kg`;
}

export function formatClosedStockWithEquivalence(
  qq: number,
  product: { presentacionKg: number; unidadLabel?: string }
): string {
  if (isPresentation25Kg(product)) {
    const bags = quintalesToBags25(qq);
    return `${formatQqNum(bags)} ${formatBagWord(bags, product.unidadLabel)} (= ${formatQqNum(qq)} qq)`;
  }
  return `${formatQqNum(qq)} qq`;
}
