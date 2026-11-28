import type { CashExpense, PaymentMethod, Product, Sale, SaleItem } from '../types/models';
import { getEffectivePrice, roundMoney } from './money';

export interface CartLineInput {
  product: Product;
  quantity: number;
}

export interface CalculatedSale {
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  profit: number;
}

export function calculateSaleTotals(lines: CartLineInput[], rawDiscount = 0): CalculatedSale {
  const items: SaleItem[] = [];
  let subtotal = 0;
  let totalCost = 0;

  for (const line of lines) {
    const qty = Number.isFinite(line.quantity) ? Math.floor(line.quantity) : 0;
    if (qty <= 0) continue;

    const unitPrice = getEffectivePrice(line.product);
    const unitCost = Number.isFinite(line.product.cost) && line.product.cost >= 0 ? line.product.cost : 0;
    const lineSubtotal = roundMoney(unitPrice * qty);
    const lineCost = roundMoney(unitCost * qty);

    items.push({
      productId: line.product.id,
      name: line.product.name,
      category: line.product.category,
      quantity: qty,
      unitPrice,
      unitCost,
      subtotal: lineSubtotal,
      wasPromo: unitPrice < line.product.price,
    });

    subtotal = roundMoney(subtotal + lineSubtotal);
    totalCost = roundMoney(totalCost + lineCost);
  }

  const safeDiscount = Number.isFinite(rawDiscount) ? Math.max(0, roundMoney(rawDiscount)) : 0;
  const clampedDiscount = Math.min(safeDiscount, subtotal);
  const total = roundMoney(subtotal - clampedDiscount);
  const profit = roundMoney(total - totalCost);

  return {
    items,
    subtotal,
    discount: clampedDiscount,
    total,
    totalCost,
    profit,
  };
}

export interface CashSummary {
  salesCount: number;
  grossRevenue: number;
  totalCost: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  byMethod: Record<PaymentMethod, number>;
  cashExpenses: number;
  expectedCashInDrawer: number;
}

export function computeCashSummary(
  sales: Sale[],
  expenses: CashExpense[],
  openingAmount = 0
): CashSummary {
  const byMethod: Record<PaymentMethod, number> = {
    efectivo: 0,
    transferencia: 0,
    tarjeta: 0,
    qr: 0,
  };

  let grossRevenue = 0;
  let totalCost = 0;

  for (const sale of sales) {
    const t = Number.isFinite(sale.total) ? sale.total : 0;
    const c = Number.isFinite(sale.totalCost) ? sale.totalCost : 0;
    grossRevenue = roundMoney(grossRevenue + t);
    totalCost = roundMoney(totalCost + c);
    if (sale.paymentMethod in byMethod) {
      byMethod[sale.paymentMethod] = roundMoney(byMethod[sale.paymentMethod] + t);
    }
  }

  let totalExpenses = 0;
  let cashExpenses = 0;
  for (const exp of expenses) {
    const amt = Number.isFinite(exp.amount) ? Math.max(0, exp.amount) : 0;
    totalExpenses = roundMoney(totalExpenses + amt);
    if (exp.paymentMethod === 'efectivo') {
      cashExpenses = roundMoney(cashExpenses + amt);
    }
  }

  const grossProfit = roundMoney(grossRevenue - totalCost);
  const netProfit = roundMoney(grossProfit - totalExpenses);
  const safeOpening = Number.isFinite(openingAmount) ? Math.max(0, openingAmount) : 0;
  const expectedCashInDrawer = roundMoney(safeOpening + byMethod.efectivo - cashExpenses);

  return {
    salesCount: sales.length,
    grossRevenue,
    totalCost,
    grossProfit,
    totalExpenses,
    netProfit,
    byMethod,
    cashExpenses,
    expectedCashInDrawer,
  };
}
