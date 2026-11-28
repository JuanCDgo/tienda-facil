import type { Order, Sale } from '../types/models';
import { PAYMENT_METHOD_LABELS } from '../types/models';
import { formatARS, roundMoney } from './money';

export function getOrderRemainingBalance(order: Pick<Order, 'total' | 'deposit'>): number {
  const total = Number.isFinite(order.total) ? Math.max(0, order.total) : 0;
  const deposit = Number.isFinite(order.deposit) ? Math.max(0, order.deposit) : 0;
  return roundMoney(Math.max(0, total - deposit));
}

export function sanitizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // Si es número argentino local sin código de país (10 dígitos), anteponer 549
  if (digits.length === 10) return `549${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `549${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = sanitizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildCatalogWhatsAppMessage(
  storeName: string,
  items: { name: string; quantity: number; unitPrice: number }[],
  customerName?: string
): string {
  const lines: string[] = [
    `Hola *${storeName || 'TiendaFácil'}*! Quiero hacer el siguiente pedido:`,
    '',
  ];

  let total = 0;
  for (const item of items) {
    if (item.quantity <= 0) continue;
    const sub = roundMoney(item.quantity * item.unitPrice);
    total = roundMoney(total + sub);
    lines.push(`• ${item.quantity}x ${item.name} — ${formatARS(sub)}`);
  }

  lines.push('');
  lines.push(`*Total estimado:* ${formatARS(total)}`);
  if (customerName?.trim()) {
    lines.push(`*Nombre:* ${customerName.trim()}`);
  }
  return lines.join('\n');
}

export function buildSaleReceiptWhatsAppMessage(storeName: string, sale: Sale): string {
  const dateStr = new Date(sale.createdAt).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines: string[] = [
    `*${storeName || 'TiendaFácil'}*`,
    `Comprobante #${sale.ticketNumber} · ${dateStr}`,
    '------------------------------',
  ];

  for (const item of sale.items) {
    lines.push(`${item.quantity}x ${item.name} — ${formatARS(item.subtotal)}`);
  }

  lines.push('------------------------------');
  if (sale.discount > 0) {
    lines.push(`Subtotal: ${formatARS(sale.subtotal)}`);
    lines.push(`Descuento: -${formatARS(sale.discount)}`);
  }
  lines.push(`*TOTAL: ${formatARS(sale.total)}*`);
  lines.push(`Pago: ${PAYMENT_METHOD_LABELS[sale.paymentMethod]}`);
  lines.push('');
  lines.push('¡Gracias por tu compra! 🙌');
  return lines.join('\n');
}
