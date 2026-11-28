import type { Product } from '../types/models';
import { getExpiryInfo } from './expiry';

export type StockLevel = 'out' | 'low' | 'ok';

export function getStockLevel(product: Pick<Product, 'stock' | 'minStock'>): StockLevel {
  const stock = Number.isFinite(product.stock) ? product.stock : 0;
  const minStock = Number.isFinite(product.minStock) ? Math.max(0, product.minStock) : 0;
  if (stock <= 0) return 'out';
  if (stock <= minStock) return 'low';
  return 'ok';
}

export function deductStock(currentStock: number, quantitySold: number): number {
  const safeCurrent = Number.isFinite(currentStock) ? Math.max(0, Math.floor(currentStock)) : 0;
  const safeQty = Number.isFinite(quantitySold) ? Math.max(0, Math.floor(quantitySold)) : 0;
  return Math.max(0, safeCurrent - safeQty);
}

export function addStock(currentStock: number, quantityAdded: number): number {
  const safeCurrent = Number.isFinite(currentStock) ? Math.max(0, Math.floor(currentStock)) : 0;
  const safeQty = Number.isFinite(quantityAdded) ? Math.max(0, Math.floor(quantityAdded)) : 0;
  return safeCurrent + safeQty;
}

export interface InventoryAlerts {
  outOfStock: Product[];
  lowStock: Product[];
  expired: Product[];
  urgentExpiry: Product[];
  warningExpiry: Product[];
}

export function computeInventoryAlerts(
  products: Product[],
  options: { warningDays?: number; urgentDays?: number; referenceDate?: Date } = {}
): InventoryAlerts {
  const outOfStock: Product[] = [];
  const lowStock: Product[] = [];
  const expired: Product[] = [];
  const urgentExpiry: Product[] = [];
  const warningExpiry: Product[] = [];

  for (const p of products) {
    const stockLvl = getStockLevel(p);
    if (stockLvl === 'out') outOfStock.push(p);
    else if (stockLvl === 'low') lowStock.push(p);

    if (p.stock > 0) {
      const exp = getExpiryInfo(p, options);
      if (exp.level === 'expired') expired.push(p);
      else if (exp.level === 'urgent') urgentExpiry.push(p);
      else if (exp.level === 'warning') warningExpiry.push(p);
    }
  }

  return { outOfStock, lowStock, expired, urgentExpiry, warningExpiry };
}
