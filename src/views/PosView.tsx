import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type Sale,
} from '../types/models';
import { useApp } from '../store/AppContext';
import { formatARS, getEffectivePrice, parseMoneyInput } from '../domain/money';
import { getCategoryMeta } from '../domain/categories';
import { calculateSaleTotals } from '../domain/sales';
import { computeInventoryAlerts } from '../domain/stock';
import { buildSaleReceiptWhatsAppMessage, buildWhatsAppUrl } from '../domain/orders';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';

export const PosView: React.FC = () => {
  const { products, sales, orders, settings, categories, registerSale } = useApp();
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<ProductCategory | 'todos'>('todos');
  const [cart, setCart] = useState<{ productId: string; quantity: number }[]>([]);
  const [discountStr, setDiscountStr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [customerPhone, setCustomerPhone] = useState('');
  const [sendWaAfter, setSendWaAfter] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaySales = useMemo(
    () => sales.filter((s) => s.createdAt.slice(0, 10) === todayIso),
    [sales, todayIso]
  );
  const todayTotal = useMemo(() => todaySales.reduce((acc, s) => acc + s.total, 0), [todaySales]);

  const alerts = useMemo(
    () =>
      computeInventoryAlerts(products, {
        warningDays: settings.expiryWarningDays,
        urgentDays: settings.expiryUrgentDays,
      }),
    [products, settings]
  );
  const expiryAlertCount = alerts.expired.length + alerts.urgentExpiry.length + alerts.warningExpiry.length;
  const pendingOrdersCount = orders.filter(
    (o) => o.status !== 'entregado' && o.status !== 'cancelado'
  ).length;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'todos' && p.category !== selectedCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brandOrEditorial.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCat]);

  const cartLines = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        return { product, quantity: item.quantity };
      })
      .filter(Boolean) as { product: Product; quantity: number }[];
  }, [cart, products]);

  const totals = useMemo(
    () => calculateSaleTotals(cartLines, parseMoneyInput(discountStr)),
    [cartLines, discountStr]
  );

  const addProductToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const changeQty = (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const next = i.quantity + delta;
          if (prod && next > prod.stock) return i;
          return { ...i, quantity: next };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const handleBarcodeMatch = (code: string) => {
    const exact = products.find((p) => p.barcode && p.barcode.toLowerCase() === code.toLowerCase());
    if (exact) {
      addProductToCart(exact);
      setSearch('');
    } else {
      setSearch(code);
    }
  };

  const handleCheckout = async () => {
    if (cartLines.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const sale = await registerSale({
        lines: cartLines,
        discount: parseMoneyInput(discountStr),
        paymentMethod,
        customerPhone,
      });
      setLastSale(sale);
      setCart([]);
      setDiscountStr('');
      if (sendWaAfter) {
        const msg = buildSaleReceiptWhatsAppMessage(settings.storeName, sale);
        window.open(buildWhatsAppUrl(customerPhone, msg), '_blank', 'noopener,noreferrer');
      }
      setCustomerPhone('');
      searchInputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  // Atajos F2 buscar y F9 cobrar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        void handleCheckout();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="space-y-4">
      {/* KPIs rápidos de mostrador */}
      <div className="grid grid-cols-3 gap-3">
        <div className="comic-card rounded-2xl p-3">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Ventas de Hoy ({todaySales.length})
          </div>
          <div className="font-mono-num mt-0.5 text-lg font-extrabold text-emerald-600 dark:text-emerald-400 sm:text-2xl">
            {formatARS(todayTotal)}
          </div>
        </div>
        <div className="comic-card rounded-2xl p-3">
          <div className="flex items-center gap-1 text-[11px] font-bold text-red-500">
            <AlertTriangle className="h-3.5 w-3.5" /> Vencimientos
          </div>
          <div className="font-mono-num mt-0.5 text-lg font-extrabold text-red-500 sm:text-2xl">
            {expiryAlertCount} <span className="text-xs font-semibold">próx.</span>
          </div>
        </div>
        <div className="comic-card rounded-2xl p-3">
          <div className="flex items-center gap-1 text-[11px] font-bold text-yellow-600 dark:text-yellow-400">
            <ClipboardList className="h-3.5 w-3.5" /> Preventas/Encargos
          </div>
          <div className="font-mono-num mt-0.5 text-lg font-extrabold sm:text-2xl">
            {pendingOrdersCount} <span className="text-xs font-semibold">pend.</span>
          </div>
        </div>
      </div>

      {/* Confirmación de última venta */}
      {lastSale && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" />
            Venta #{lastSale.ticketNumber} cobrada ({formatARS(lastSale.total)} ·{' '}
            {PAYMENT_METHOD_LABELS[lastSale.paymentMethod]})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const msg = buildSaleReceiptWhatsAppMessage(settings.storeName, lastSale);
                window.open(buildWhatsAppUrl(lastSale.customerPhone, msg), '_blank', 'noopener,noreferrer');
              }}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Enviar Comprobante WA
            </button>
            <button
              type="button"
              onClick={() => setLastSale(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Split Layout 65% Productos / 35% Ticket */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Izquierda: Buscador + Grid táctil */}
        <div className="space-y-3 lg:col-span-8">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    e.preventDefault();
                    handleBarcodeMatch(search.trim());
                  }
                }}
                placeholder="F2 · Escanear código de barras (USB) o buscar manga / snack..."
                className="w-full rounded-xl border-2 border-slate-300 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 text-sm font-bold hover:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
            >
              <Camera className="h-4 w-4 text-yellow-500" />
              <span className="hidden sm:inline">Cámara</span>
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCat('todos')}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                selectedCat === 'todos'
                  ? 'bg-yellow-400 text-slate-950'
                  : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              Todos
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                  selectedCat === cat.id
                    ? 'bg-yellow-400 text-slate-950'
                    : 'border border-slate-300 dark:border-slate-700'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filteredProducts.map((p) => {
              const effective = getEffectivePrice(p);
              const out = p.stock <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => addProductToCart(p)}
                  className="comic-card flex flex-col rounded-2xl p-3 text-left disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-lg">{getCategoryMeta(categories, p.category).emoji}</span>
                    <span
                      className={`font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        out
                          ? 'bg-red-500/20 text-red-500'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {out ? 'Sin stock' : `x${p.stock}`}
                    </span>
                  </div>
                  <div className="mt-1.5 line-clamp-2 text-xs font-extrabold leading-snug sm:text-sm">
                    {p.name}
                  </div>
                  <div className="mt-auto flex items-baseline justify-between pt-2">
                    <span className="font-mono-num text-sm font-extrabold text-slate-950 dark:text-yellow-400 sm:text-base">
                      {formatARS(effective)}
                    </span>
                    {p.promoActive && (
                      <span className="rounded bg-red-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                        PROMO
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Derecha: Ticket en vivo */}
        <div className="comic-card flex flex-col rounded-2xl p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-yellow-500" />
              <h2 className="font-display text-base font-extrabold">Ticket de Mostrador</h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-bold text-red-500 hover:underline"
              >
                Limpiar
              </button>
            )}
          </div>

          {totals.items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-slate-400">
              <ShoppingCart className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-xs font-semibold">Tocá un producto o escaneá un código para empezar</p>
            </div>
          ) : (
            <div className="max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
              {totals.items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold">{item.name}</div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {formatARS(item.unitPrice)} c/u
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQty(item.productId, -1)}
                      className="rounded-md bg-slate-200 p-1 dark:bg-slate-800"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="font-mono-num w-5 text-center text-xs font-extrabold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => changeQty(item.productId, 1)}
                      className="rounded-md bg-slate-200 p-1 dark:bg-slate-800"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeQty(item.productId, -item.quantity)}
                      className="ml-1 text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Totales y pago */}
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-500">Descuento (ARS)</span>
              <input
                type="text"
                inputMode="decimal"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
                placeholder="0"
                className="font-mono-num w-28 rounded-lg border border-slate-300 bg-transparent px-2 py-1 text-right text-xs outline-none focus:border-yellow-400 dark:border-slate-700"
              />
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-extrabold">TOTAL</span>
              <span className="font-mono-num text-2xl font-extrabold text-slate-950 dark:text-yellow-400">
                {formatARS(totals.total)}
              </span>
            </div>

            {/* Medios de pago */}
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-xl py-2 text-xs font-extrabold transition-colors ${
                    paymentMethod === method
                      ? 'bg-yellow-400 text-slate-950'
                      : 'border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[method]}
                </button>
              ))}
            </div>

            {/* Comprobante WhatsApp opcional */}
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-2.5 dark:border-slate-700">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={sendWaAfter}
                  onChange={(e) => setSendWaAfter(e.target.checked)}
                  className="accent-emerald-500"
                />
                Enviar comprobante por WhatsApp
              </label>
              {sendWaAfter && (
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="WhatsApp cliente (ej: 1122334455)"
                  className="w-full rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-xs outline-none dark:border-slate-700"
                />
              )}
            </div>

            <button
              type="button"
              disabled={totals.items.length === 0 || submitting}
              onClick={() => void handleCheckout()}
              className="w-full rounded-xl bg-yellow-400 py-3.5 text-sm font-extrabold tracking-wide text-slate-950 shadow-md transition-colors hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? 'REGISTRANDO...' : 'COBRAR VENTA (F9)'}
            </button>
          </div>
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeMatch}
      />
    </div>
  );
};
