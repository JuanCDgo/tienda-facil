import type { Product } from '../types/models';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function parseMoneyInput(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? roundMoney(Math.max(0, raw)) : 0;
  }
  if (typeof raw !== 'string') return 0;

  const cleaned = raw.trim().replace(/[$\s]/g, '');
  if (!cleaned) return 0;

  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // Formato AR: 12.500,50 -> 12500.50
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  } else if (hasDot) {
    // Si tiene punto seguido de exactamente 3 dígitos al final (ej: 12.500), es separador de miles AR
    if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return roundMoney(parsed);
}

export function formatARS(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(safe);
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'promoActive' | 'promoPrice'>): number {
  const regular = Number.isFinite(product.price) && product.price >= 0 ? product.price : 0;
  if (
    product.promoActive &&
    typeof product.promoPrice === 'number' &&
    Number.isFinite(product.promoPrice) &&
    product.promoPrice > 0 &&
    product.promoPrice < regular
  ) {
    return roundMoney(product.promoPrice);
  }
  return roundMoney(regular);
}

export function getDiscountPercent(regularPrice: number, promoPrice: number | null): number {
  if (!Number.isFinite(regularPrice) || regularPrice <= 0) return 0;
  if (typeof promoPrice !== 'number' || !Number.isFinite(promoPrice) || promoPrice <= 0) return 0;
  if (promoPrice >= regularPrice) return 0;
  return Math.round(((regularPrice - promoPrice) / regularPrice) * 100);
}
