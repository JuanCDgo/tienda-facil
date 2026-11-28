import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Flame,
  Globe,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { Product, ProductCategory } from '../types/models';
import { useApp } from '../store/AppContext';
import { formatARS, getDiscountPercent, getEffectivePrice } from '../domain/money';
import { getCategoryMeta } from '../domain/categories';
import { getExpiryInfo } from '../domain/expiry';
import { getStockLevel } from '../domain/stock';
import { buildCatalogWhatsAppMessage, buildWhatsAppUrl } from '../domain/orders';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';

interface CatalogViewProps {
  publicMode?: boolean;
  onExitPublicPreview?: () => void;
  onEnterPublicPreview?: () => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  publicMode = false,
  onExitPublicPreview,
  onEnterPublicPreview,
}) => {
  const { products, settings, categories, updateSettings, theme, toggleTheme } = useApp();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'todos' | 'promos'>('todos');
  const [onlyAvailable, setOnlyAvailable] = useState(publicMode);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (publicMode && !p.visibleInCatalog) return false;
      if (onlyAvailable && p.stock <= 0) return false;
      if (selectedCategory === 'promos') {
        const exp = getExpiryInfo(p, {
          warningDays: settings.expiryWarningDays,
          urgentDays: settings.expiryUrgentDays,
        });
        if (!p.promoActive && exp.level !== 'urgent' && exp.level !== 'warning') return false;
      } else if (selectedCategory !== 'todos' && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandOrEditorial.toLowerCase().includes(q) ||
        p.volumeOrSeries.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, publicMode, onlyAvailable, selectedCategory, search, settings]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = products.find((p) => p.id === id);
        if (!product) return null;
        return { product, quantity: qty, unitPrice: getEffectivePrice(product) };
      })
      .filter(Boolean) as { product: Product; quantity: number; unitPrice: number }[];
  }, [cart, products]);

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [cartItems]
  );
  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.quantity, 0), [cartItems]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const current = prev[product.id] ?? 0;
      if (product.stock > 0 && current >= product.stock) return prev;
      return { ...prev, [product.id]: current + 1 };
    });
  };

  const updateCartQty = (productId: string, delta: number, maxStock: number) => {
    setCart((prev) => {
      const next = (prev[productId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      if (maxStock > 0 && next > maxStock) return prev;
      return { ...prev, [productId]: next };
    });
  };

  const handleCopyPublicLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?catalogo=publico`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('Copiá el link del catálogo para Instagram / WhatsApp:', url);
    }
  };

  const handleSendWhatsApp = () => {
    const msg = buildCatalogWhatsAppMessage(
      settings.storeName,
      cartItems.map((i) => ({ name: i.product.name, quantity: i.quantity, unitPrice: i.unitPrice })),
      customerName
    );
    window.open(buildWhatsAppUrl(settings.whatsappNumber, msg), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={publicMode ? 'mx-auto min-h-screen max-w-6xl px-4 py-5 pb-24' : 'space-y-5'}>
      {/* Header especial si está en modo público */}
      {publicMode && (
        <div
          className={`comic-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
            theme === 'dark' ? 'halftone-dark' : 'halftone-light'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="logo-3d-badge h-12 w-12 shrink-0 bg-[#0B1120]">
              <img
                src={settings.logoUrl || './logo-tienda.svg'}
                alt={settings.storeName}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold">{settings.storeName}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catálogo online · Pedidos directos por WhatsApp · {settings.instagramHandle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold dark:border-slate-700"
            >
              {theme === 'dark' ? '☀️ Claro' : '🌙 Oscuro'}
            </button>
            {onExitPublicPreview && (
              <button
                type="button"
                onClick={onExitPublicPreview}
                className="rounded-xl bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-slate-950"
              >
                Volver al Panel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra superior del catálogo (solo en vista interna) */}
      {!publicMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">Catálogo Visual</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {visibleProducts.length} productos mostrados · listo para control interno o compartir en redes
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => updateSettings({ ...settings, catalogPublic: !settings.catalogPublic })}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                settings.catalogPublic
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.catalogPublic ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {settings.catalogPublic ? 'Catálogo Público ON' : 'Solo Interno'}
            </button>

            <button
              type="button"
              onClick={handleCopyPublicLink}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold hover:border-yellow-400 dark:border-slate-700"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedLink ? 'Link copiado' : 'Copiar link IG/WA'}
            </button>

            {onEnterPublicPreview && (
              <button
                type="button"
                onClick={onEnterPublicPreview}
                className="flex items-center gap-1.5 rounded-xl bg-yellow-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-yellow-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ver como cliente
              </button>
            )}
          </div>
        </div>
      )}

      {/* Buscador + Escáner + Filtros */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto, marca o código de barras..."
              className="w-full rounded-xl border-2 border-slate-300 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            title="Escanear código de barras con cámara"
            className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 text-sm font-bold hover:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
          >
            <Camera className="h-4 w-4 text-yellow-500" />
            <span className="hidden sm:inline">Escanear</span>
          </button>
        </div>

        {/* Categorías */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('todos')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              selectedCategory === 'todos'
                ? 'bg-yellow-400 text-slate-950'
                : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#131C31] dark:text-slate-300'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('promos')}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              selectedCategory === 'promos'
                ? 'bg-red-500 text-white'
                : 'border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
            }`}
          >
            <Flame className="h-3.5 w-3.5" /> Promos / Vence Pronto
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                selectedCategory === cat.id
                  ? 'bg-yellow-400 text-slate-950'
                  : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#131C31] dark:text-slate-300'
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
          <label className="ml-auto flex shrink-0 cursor-pointer items-center gap-1.5 pl-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-yellow-400"
            />
            Solo en stock
          </label>
        </div>
      </div>

      {/* Grilla de Productos */}
      {visibleProducts.length === 0 ? (
        <div className="comic-card rounded-2xl p-10 text-center">
          <p className="font-display text-lg font-bold">No encontramos productos con ese filtro</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Probá limpiando la búsqueda o cargando productos en la pestaña Stock.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visibleProducts.map((product) => {
            const effectivePrice = getEffectivePrice(product);
            const discountPct = getDiscountPercent(product.price, product.promoActive ? product.promoPrice : null);
            const stockLvl = getStockLevel(product);
            const expiry = getExpiryInfo(product, {
              warningDays: settings.expiryWarningDays,
              urgentDays: settings.expiryUrgentDays,
            });
            const inCartQty = cart[product.id] ?? 0;
            const catMeta = getCategoryMeta(categories, product.category);

            return (
              <article key={product.id} className="comic-card flex flex-col overflow-hidden rounded-2xl">
                {/* Imagen o placeholder estético */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white">
                      <span className="text-4xl">{catMeta.emoji}</span>
                      <span className="mt-1 text-[11px] font-bold tracking-wider text-yellow-400 uppercase">
                        {product.brandOrEditorial || catMeta.label}
                      </span>
                    </div>
                  )}

                  {/* Badges superiores */}
                  <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                    <span className="rounded-md bg-slate-950/85 px-2 py-0.5 text-[10px] font-bold text-white">
                      {catMeta.label}
                    </span>
                    {discountPct > 0 && (
                      <span className="rounded-md bg-red-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        -{discountPct}%
                      </span>
                    )}
                  </div>

                  {/* Semáforo vencimiento (solo alimentos/bebidas) */}
                  {expiry.level !== 'none' && product.stock > 0 && (
                    <span
                      className={`absolute right-2 bottom-2 rounded-md px-2 py-0.5 text-[10px] font-extrabold shadow-xs ${
                        expiry.level === 'expired' || expiry.level === 'urgent'
                          ? 'bg-red-600 text-white'
                          : expiry.level === 'warning'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-emerald-600/90 text-white'
                      }`}
                    >
                      {expiry.label}
                    </span>
                  )}
                </div>

                {/* Cuerpo de tarjeta */}
                <div className="flex flex-1 flex-col p-3">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {product.brandOrEditorial || catMeta.label}
                    {product.volumeOrSeries ? ` · ${product.volumeOrSeries}` : ''}
                  </div>
                  <h3 className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug">
                    {product.name}
                  </h3>

                  <div className="mt-auto pt-3">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        {discountPct > 0 && (
                          <div className="font-mono-num text-xs text-slate-400 line-through">
                            {formatARS(product.price)}
                          </div>
                        )}
                        <div className="font-mono-num text-lg font-extrabold text-slate-950 dark:text-yellow-400">
                          {formatARS(effectivePrice)}
                        </div>
                      </div>

                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                          stockLvl === 'out'
                            ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                            : stockLvl === 'low'
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {stockLvl === 'out'
                          ? 'Agotado'
                          : publicMode
                            ? 'Disponible'
                            : `Stock: ${product.stock}`}
                      </span>
                    </div>

                    {/* Botón agregar a pedido WhatsApp */}
                    <div className="mt-2.5">
                      {inCartQty > 0 ? (
                        <div className="flex items-center justify-between rounded-xl bg-yellow-400 px-2 py-1 text-slate-950">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, -1, product.stock)}
                            className="rounded-lg p-1 hover:bg-black/10"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono-num text-xs font-extrabold">{inCartQty} en pedido</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 1, product.stock)}
                            className="rounded-lg p-1 hover:bg-black/10"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={stockLvl === 'out'}
                          onClick={() => addToCart(product)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 py-2 text-xs font-extrabold text-yellow-400 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-yellow-400 dark:text-slate-950 dark:hover:bg-yellow-300"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {stockLvl === 'out' ? 'Sin stock' : 'Sumar al pedido'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Barra flotante de pedido WhatsApp */}
      {cartCount > 0 && (
        <div className="fixed right-4 bottom-20 left-4 z-40 mx-auto max-w-md lg:bottom-6 lg:left-auto">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-slate-950 bg-yellow-400 px-5 py-3.5 text-slate-950 shadow-xl transition-transform hover:scale-[1.01]"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-5 w-5" />
              <div className="text-left">
                <div className="text-xs font-bold">{cartCount} producto(s) en tu pedido</div>
                <div className="font-mono-num text-base font-extrabold">{formatARS(cartTotal)}</div>
              </div>
            </div>
            <span className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white">
              <MessageCircle className="h-4 w-4" /> Pedir por WA
            </span>
          </button>
        </div>
      )}

      {/* Drawer / Modal de Pedido WhatsApp */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
          <div className="comic-card w-full max-w-md rounded-t-3xl p-5 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold">Tu Pedido para WhatsApp</h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {cartItems.map(({ product, quantity, unitPrice }) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-700"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{product.name}</div>
                    <div className="font-mono-num text-xs text-slate-500">
                      {formatARS(unitPrice)} c/u
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(product.id, -1, product.stock)}
                      className="rounded-lg bg-slate-200 p-1 dark:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-num w-6 text-center text-sm font-bold">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(product.id, 1, product.stock)}
                      className="rounded-lg bg-slate-200 p-1 dark:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Tu nombre (opcional)"
                className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-yellow-400 dark:border-slate-700"
              />
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Total estimado</span>
                <span className="font-mono-num text-xl font-extrabold text-yellow-500 dark:text-yellow-400">
                  {formatARS(cartTotal)}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCart({});
                    setCartOpen(false);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold dark:border-slate-700"
                >
                  Vaciar
                </button>
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  Enviar por WhatsApp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => setSearch(code)}
      />
    </div>
  );
};
