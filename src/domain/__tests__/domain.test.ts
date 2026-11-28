import { describe, expect, it } from 'vitest';
import type { CashExpense, Product, Sale } from '../../types/models';
import { getDiscountPercent, getEffectivePrice, parseMoneyInput } from '../money';
import { daysUntilExpiry, getExpiryInfo } from '../expiry';
import { addStock, computeInventoryAlerts, deductStock, getStockLevel } from '../stock';
import { calculateSaleTotals, computeCashSummary } from '../sales';
import {
  buildCatalogWhatsAppMessage,
  buildSaleReceiptWhatsAppMessage,
  getOrderRemainingBalance,
  sanitizeWhatsAppPhone,
} from '../orders';
import {
  DEFAULT_CATEGORIES,
  getCategoryMeta,
  normalizeCategories,
  slugifyCategoryId,
} from '../categories';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Ramen Buldak Carbonara',
    category: 'ramen',
    price: 4500,
    cost: 2800,
    stock: 10,
    minStock: 3,
    barcode: '8801073141223',
    imageUrl: '',
    brandOrEditorial: 'Samyang',
    volumeOrSeries: '',
    isPerishable: true,
    expiryDate: '2026-12-10',
    promoActive: false,
    promoPrice: null,
    visibleInCatalog: true,
    notes: '',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('money domain', () => {
  it('parses Argentine and standard currency inputs safely', () => {
    expect(parseMoneyInput('12.500,50')).toBe(12500.5);
    expect(parseMoneyInput('12.500')).toBe(12500);
    expect(parseMoneyInput('$ 4500,25')).toBe(4500.25);
    expect(parseMoneyInput('4500.50')).toBe(4500.5);
    expect(parseMoneyInput('-500')).toBe(0);
    expect(parseMoneyInput('')).toBe(0);
    expect(parseMoneyInput('abc')).toBe(0);
  });

  it('applies promo price only when active, positive, and lower than regular price', () => {
    expect(getEffectivePrice({ price: 5000, promoActive: true, promoPrice: 3500 })).toBe(3500);
    expect(getEffectivePrice({ price: 5000, promoActive: false, promoPrice: 3500 })).toBe(5000);
    expect(getEffectivePrice({ price: 5000, promoActive: true, promoPrice: 5500 })).toBe(5000);
    expect(getEffectivePrice({ price: 5000, promoActive: true, promoPrice: 0 })).toBe(5000);
    expect(getDiscountPercent(5000, 3500)).toBe(30);
    expect(getDiscountPercent(5000, 5000)).toBe(0);
  });
});

describe('expiry domain', () => {
  const ref = new Date(2026, 10, 28); // 28 Nov 2026

  it('returns none for non-perishable or invalid dates', () => {
    expect(getExpiryInfo({ isPerishable: false, expiryDate: '2026-11-29' }, { referenceDate: ref }).level).toBe('none');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '' }, { referenceDate: ref }).level).toBe('none');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-02-31' }, { referenceDate: ref }).level).toBe('none');
  });

  it('handles exact day boundaries for expired, urgent (7d), warning (30d), and ok', () => {
    expect(daysUntilExpiry('2026-11-27', ref)).toBe(-1);
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-11-27' }, { referenceDate: ref }).level).toBe('expired');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-11-28' }, { referenceDate: ref })).toMatchObject({
      level: 'urgent',
      daysLeft: 0,
      label: 'Vence hoy',
    });
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-12-05' }, { referenceDate: ref, urgentDays: 7, warningDays: 30 }).level).toBe('urgent');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-12-06' }, { referenceDate: ref, urgentDays: 7, warningDays: 30 }).level).toBe('warning');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-12-28' }, { referenceDate: ref, urgentDays: 7, warningDays: 30 }).level).toBe('warning');
    expect(getExpiryInfo({ isPerishable: true, expiryDate: '2026-12-29' }, { referenceDate: ref, urgentDays: 7, warningDays: 30 }).level).toBe('ok');
  });
});

describe('stock domain', () => {
  it('evaluates stock levels and clamps deductions at zero', () => {
    expect(getStockLevel({ stock: 0, minStock: 2 })).toBe('out');
    expect(getStockLevel({ stock: 2, minStock: 2 })).toBe('low');
    expect(getStockLevel({ stock: 3, minStock: 2 })).toBe('ok');
    expect(deductStock(5, 8)).toBe(0);
    expect(deductStock(5, 2)).toBe(3);
    expect(addStock(5, 4)).toBe(9);
    expect(addStock(5, -3)).toBe(5);
  });

  it('ignores expiry alerts when stock is 0', () => {
    const ref = new Date(2026, 10, 28);
    const alerts = computeInventoryAlerts(
      [
        makeProduct({ id: 'a', stock: 0, expiryDate: '2026-11-20' }),
        makeProduct({ id: 'b', stock: 2, minStock: 3, expiryDate: '2026-12-01' }),
      ],
      { referenceDate: ref }
    );
    expect(alerts.outOfStock).toHaveLength(1);
    expect(alerts.expired).toHaveLength(0);
    expect(alerts.lowStock).toHaveLength(1);
    expect(alerts.urgentExpiry).toHaveLength(1);
  });
});

describe('sales & cash domain', () => {
  it('computes totals, clamped discount, cost, and profit', () => {
    const ramen = makeProduct({ price: 4500, promoActive: true, promoPrice: 3500, cost: 2500 });
    const manga = makeProduct({ id: 'p2', category: 'mangas', price: 9500, cost: 6000, isPerishable: false });

    const res = calculateSaleTotals(
      [
        { product: ramen, quantity: 2 },
        { product: manga, quantity: 1 },
      ],
      1000
    );

    expect(res.subtotal).toBe(16500);
    expect(res.discount).toBe(1000);
    expect(res.total).toBe(15500);
    expect(res.totalCost).toBe(11000);
    expect(res.profit).toBe(4500);
    expect(res.items[0].wasPromo).toBe(true);

    const overDiscount = calculateSaleTotals([{ product: manga, quantity: 1 }], 99999);
    expect(overDiscount.total).toBe(0);
    expect(overDiscount.discount).toBe(9500);
  });

  it('computes daily cash summary and expected cash in drawer', () => {
    const sales: Sale[] = [
      {
        id: 's1',
        ticketNumber: '0001',
        items: [],
        subtotal: 10000,
        discount: 0,
        total: 10000,
        totalCost: 6000,
        profit: 4000,
        paymentMethod: 'efectivo',
        customerName: '',
        customerPhone: '',
        cashierRole: 'dueno',
        createdAt: '2026-11-28T12:00:00.000Z',
      },
      {
        id: 's2',
        ticketNumber: '0002',
        items: [],
        subtotal: 15000,
        discount: 0,
        total: 15000,
        totalCost: 9000,
        profit: 6000,
        paymentMethod: 'qr',
        customerName: '',
        customerPhone: '',
        cashierRole: 'dueno',
        createdAt: '2026-11-28T12:30:00.000Z',
      },
    ];
    const expenses: CashExpense[] = [
      { id: 'e1', description: 'Bolsas', amount: 2000, category: 'Insumos', paymentMethod: 'efectivo', createdAt: '2026-11-28T13:00:00.000Z' },
      { id: 'e2', description: 'Internet', amount: 3000, category: 'Servicios', paymentMethod: 'transferencia', createdAt: '2026-11-28T13:05:00.000Z' },
    ];

    const summary = computeCashSummary(sales, expenses, 5000);
    expect(summary.grossRevenue).toBe(25000);
    expect(summary.grossProfit).toBe(10000);
    expect(summary.totalExpenses).toBe(5000);
    expect(summary.netProfit).toBe(5000);
    expect(summary.expectedCashInDrawer).toBe(13000); // 5000 + 10000 - 2000
  });
});

describe('orders & WhatsApp domain', () => {
  it('calculates remaining balance and formats AR WhatsApp numbers', () => {
    expect(getOrderRemainingBalance({ total: 45000, deposit: 15000 })).toBe(30000);
    expect(getOrderRemainingBalance({ total: 10000, deposit: 15000 })).toBe(0);
    expect(sanitizeWhatsAppPhone('11 2345-6789')).toBe('5491123456789');
    expect(sanitizeWhatsAppPhone('+54 9 11 2345-6789')).toBe('5491123456789');
  });

  it('builds readable WhatsApp catalog and receipt messages', () => {
    const msg = buildCatalogWhatsAppMessage(
      'TiendaFácil',
      [{ name: 'Termo de Acero 1L', quantity: 2, unitPrice: 28900 }],
      'Juan'
    );
    expect(msg).toContain('TiendaFácil');
    expect(msg).toContain('2x Termo de Acero 1L');
    expect(msg).toContain('Juan');

    const receipt = buildSaleReceiptWhatsAppMessage('TiendaFácil', {
      id: 's1',
      ticketNumber: '0042',
      items: [
        {
          productId: 'p1',
          name: 'Pocky Frutilla',
          category: 'golosinas',
          quantity: 1,
          unitPrice: 3800,
          unitCost: 2200,
          subtotal: 3800,
          wasPromo: false,
        },
      ],
      subtotal: 3800,
      discount: 0,
      total: 3800,
      totalCost: 2200,
      profit: 1600,
      paymentMethod: 'transferencia',
      customerName: '',
      customerPhone: '',
      cashierRole: 'dueno',
      createdAt: '2026-11-28T13:00:00.000Z',
    });
    expect(receipt).toContain('#0042');
    expect(receipt).toContain('Transferencia');
  });
});

describe('categories domain', () => {
  it('slugifies custom category names and deduplicates/normalizes cleanly', () => {
    expect(slugifyCategoryId('Cartas Pokémon TCG')).toBe('cartas_pokemon_tcg');
    expect(normalizeCategories([])).toEqual(DEFAULT_CATEGORIES);
    const custom = normalizeCategories([
      { id: 'tcg', label: 'Cartas TCG', emoji: '🃏', defaultPerishable: false },
      { id: 'tcg', label: 'Duplicada', emoji: '❌', defaultPerishable: true },
      { id: 'te', label: 'Té Matcha', emoji: '', defaultPerishable: true },
    ]);
    expect(custom).toHaveLength(2);
    expect(custom[1].emoji).toBe('🏷️');
    expect(getCategoryMeta(custom, 'tcg').label).toBe('Cartas TCG');
    expect(getCategoryMeta(custom, 'legacy_cat').label).toBe('legacy cat');
  });
});
