import type { Product } from '../types/models';

export type ExpiryLevel = 'none' | 'ok' | 'warning' | 'urgent' | 'expired';

export interface ExpiryInfo {
  level: ExpiryLevel;
  daysLeft: number | null;
  label: string;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseCalendarDate(isoDate: string): Date | null {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d;
}

export function daysUntilExpiry(expiryDate: string, referenceDate: Date = new Date()): number | null {
  if (!expiryDate) return null;
  const target = parseCalendarDate(expiryDate);
  if (!target) return null;

  const refMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffMs = target.getTime() - refMidnight.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function getExpiryInfo(
  product: Pick<Product, 'isPerishable' | 'expiryDate'>,
  options: { warningDays?: number; urgentDays?: number; referenceDate?: Date } = {}
): ExpiryInfo {
  if (!product.isPerishable || !product.expiryDate) {
    return { level: 'none', daysLeft: null, label: '' };
  }

  const warningDays = Math.max(1, options.warningDays ?? 30);
  const urgentDays = Math.max(0, Math.min(warningDays, options.urgentDays ?? 7));
  const daysLeft = daysUntilExpiry(product.expiryDate, options.referenceDate);

  if (daysLeft === null) {
    return { level: 'none', daysLeft: null, label: '' };
  }

  if (daysLeft < 0) {
    const absDays = Math.abs(daysLeft);
    return {
      level: 'expired',
      daysLeft,
      label: absDays === 1 ? 'Venció ayer' : `Vencido hace ${absDays}d`,
    };
  }

  if (daysLeft === 0) {
    return { level: 'urgent', daysLeft: 0, label: 'Vence hoy' };
  }

  if (daysLeft <= urgentDays) {
    return { level: 'urgent', daysLeft, label: `Vence en ${daysLeft}d` };
  }

  if (daysLeft <= warningDays) {
    return { level: 'warning', daysLeft, label: `Vence en ${daysLeft}d` };
  }

  return { level: 'ok', daysLeft, label: `Vence ${formatShortDateAR(product.expiryDate)}` };
}

export function formatShortDateAR(isoDate: string): string {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1].slice(2)}`;
}
