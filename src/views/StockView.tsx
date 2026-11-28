import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Edit3,
  Flame,
  Minus,
  PackagePlus,
  Plus,
  Search,
  Tags,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Product, ProductCategory } from '../types/models';
import { useApp } from '../store/AppContext';
import { formatARS, getEffectivePrice, parseMoneyInput } from '../domain/money';
import { getExpiryInfo } from '../domain/expiry';
import { computeInventoryAlerts, getStockLevel } from '../domain/stock';
import { getCategoryMeta } from '../domain/categories';
import { compressImageFile } from '../services/imageUtils';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { CategoryManager } from '../components/CategoryManager';

type StockFilter = 'todos' | 'bajo' | 'vencimientos' | 'promos';

const EMPTY_FORM = (): Omit<Product, 'id' | 'createdAt' | 'updatedAt'> => ({
  name: '',
  category: 'almacen',
  price: 0,
  cost: 0,
  stock: 1,
  minStock: 2,
  barcode: '',
  imageUrl: '',
  brandOrEditorial: '',
  volumeOrSeries: '',
  isPerishable: false,
  expiryDate: '',
  promoActive: false,
  promoPrice: null,
  visibleInCatalog: true,
  notes: '',
});

export const StockView: React.FC = () => {
  const { products, settings, categories, role, saveProduct, deleteProduct, adjustStock, updateSettings } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM());
  const [priceStr, setPriceStr] = useState('');
  const [costStr, setCostStr] = useState('');
  const [promoStr, setPromoStr] = useState('');
  const [scannerTarget, setScannerTarget] = useState<'search' | 'form' | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const alerts = useMemo(
    () =>
      computeInventoryAlerts(products, {
        warningDays: settings.expiryWarningDays,
        urgentDays: settings.expiryUrgentDays,
      }),
    [products, settings]
  );

  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.stock * p.cost, 0),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'bajo' && getStockLevel(p) === 'ok') return false;
      if (filter === 'promos' && !p.promoActive) return false;
      if (filter === 'vencimientos') {
        const exp = getExpiryInfo(p, {
          warningDays: settings.expiryWarningDays,
          urgentDays: settings.expiryUrgentDays,
        });
        if (exp.level === 'none' || exp.level === 'ok' || p.stock <= 0) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brandOrEditorial.toLowerCase().includes(q)
      );
    });
  }, [products, search, filter, settings]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM());
    setPriceStr('');
    setCostStr('');
    setPromoStr('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      price: p.price,
      cost: p.cost,
      stock: p.stock,
      minStock: p.minStock,
      barcode: p.barcode,
      imageUrl: p.imageUrl,
      brandOrEditorial: p.brandOrEditorial,
      volumeOrSeries: p.volumeOrSeries,
      isPerishable: p.isPerishable,
      expiryDate: p.expiryDate,
      promoActive: p.promoActive,
      promoPrice: p.promoPrice,
      visibleInCatalog: p.visibleInCatalog,
      notes: p.notes,
    });
    setPriceStr(String(p.price));
    setCostStr(String(p.cost));
    setPromoStr(p.promoPrice ? String(p.promoPrice) : '');
    setModalOpen(true);
  };

  const handleQuickLiquidationPromo = async (p: Product) => {
    const discounted = Math.round((p.price * 0.75) / 100) * 100;
    await saveProduct({
      ...p,
      promoActive: !p.promoActive,
      promoPrice: p.promoPrice && p.promoPrice < p.price ? p.promoPrice : discounted,
    });
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const compressed = await compressImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch {
      alert('No se pudo procesar la imagen');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const now = new Date().toISOString();
    const existing = editingId ? products.find((p) => p.id === editingId) : null;
    const price = parseMoneyInput(priceStr);
    const cost = parseMoneyInput(costStr);
    const promoParsed = parseMoneyInput(promoStr);

    await saveProduct({
      ...form,
      id: editingId ?? `prod-${Date.now()}`,
      name: form.name.trim(),
      price,
      cost,
      promoPrice: form.promoActive && promoParsed > 0 ? promoParsed : null,
      expiryDate: form.isPerishable ? form.expiryDate : '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setModalOpen(false);
  };

  const expiryAlertsCount =
    alerts.expired.length + alerts.urgentExpiry.length + alerts.warningExpiry.length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Stock y Vencimientos</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control ágil de productos, reposición y semáforo de vencimientos
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role === 'dueno' && (
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-xs font-extrabold hover:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
            >
              <Tags className="h-4 w-4 text-yellow-500" /> Editar Categorías
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-sm hover:bg-yellow-300"
          >
            <PackagePlus className="h-4 w-4" /> Nuevo Producto
          </button>
        </div>
      </div>

      {/* KPIs de Stock y Semáforo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter('todos')}
          className={`comic-card rounded-2xl p-3.5 text-left ${filter === 'todos' ? 'ring-2 ring-yellow-400' : ''}`}
        >
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Productos</div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold">{products.length}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('bajo')}
          className={`comic-card rounded-2xl p-3.5 text-left ${filter === 'bajo' ? 'ring-2 ring-amber-400' : ''}`}
        >
          <div className="text-xs font-bold text-amber-600 dark:text-amber-400">Stock Bajo / Agotado</div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold">
            {alerts.lowStock.length + alerts.outOfStock.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('vencimientos')}
          className={`comic-card rounded-2xl p-3.5 text-left ${filter === 'vencimientos' ? 'ring-2 ring-red-500' : ''}`}
        >
          <div className="flex items-center gap-1 text-xs font-bold text-red-500">
            <AlertTriangle className="h-3.5 w-3.5" /> Alertas Vencimiento
          </div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold text-red-500">
            {expiryAlertsCount}
          </div>
        </button>

        <div className="comic-card rounded-2xl p-3.5">
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {role === 'dueno' ? 'Capital en Stock (Costo)' : 'En Promo Activa'}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {role === 'dueno'
              ? formatARS(inventoryValue)
              : products.filter((p) => p.promoActive).length}
          </div>
        </div>
      </div>

      {/* Buscador + Filtros */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, marca o código..."
            className="w-full rounded-xl border-2 border-slate-300 bg-white py-2 pr-3 pl-10 text-sm outline-none focus:border-yellow-400 dark:border-slate-700 dark:bg-[#131C31]"
          />
        </div>
        <button
          type="button"
          onClick={() => setScannerTarget('search')}
          className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-bold dark:border-slate-700 dark:bg-[#131C31]"
        >
          <Camera className="h-4 w-4 text-yellow-500" /> Escanear
        </button>
        {(['todos', 'bajo', 'vencimientos', 'promos'] as StockFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-xl px-3 py-2 text-xs font-extrabold capitalize ${
              filter === f
                ? 'bg-yellow-400 text-slate-950'
                : 'border border-slate-300 dark:border-slate-700'
            }`}
          >
            {f === 'bajo' ? 'Bajo stock' : f === 'vencimientos' ? 'Por vencer' : f}
          </button>
        ))}
      </div>

      {/* Lista de productos */}
      <div className="space-y-2.5">
        {filtered.map((p) => {
          const exp = getExpiryInfo(p, {
            warningDays: settings.expiryWarningDays,
            urgentDays: settings.expiryUrgentDays,
          });
          const stockLvl = getStockLevel(p);
          const catMeta = getCategoryMeta(categories, p.category);

          return (
            <div
              key={p.id}
              className="comic-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5"
            >
              <div className="flex min-w-[220px] flex-1 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-xl dark:bg-slate-800">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" />
                  ) : (
                    catMeta.emoji
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold">{p.name}</span>
                    {p.promoActive && (
                      <span className="rounded-md bg-red-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        PROMO
                      </span>
                    )}
                    {exp.level !== 'none' && p.stock > 0 && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                          exp.level === 'expired' || exp.level === 'urgent'
                            ? 'bg-red-600 text-white'
                            : exp.level === 'warning'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {exp.label}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {catMeta.label}
                    {p.brandOrEditorial ? ` · ${p.brandOrEditorial}` : ''}
                    {p.barcode ? ` · EAN: ${p.barcode}` : ''}
                  </div>
                </div>
              </div>

              {/* Precios */}
              <div className="text-right">
                <div className="font-mono-num text-sm font-extrabold text-slate-950 dark:text-yellow-400">
                  {formatARS(getEffectivePrice(p))}
                </div>
                {role === 'dueno' && (
                  <div className="font-mono-num text-[11px] text-slate-500">
                    Costo: {formatARS(p.cost)}
                  </div>
                )}
              </div>

              {/* Control rápido de stock */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustStock(p.id, -1)}
                  className="rounded-lg border border-slate-300 p-1.5 hover:border-yellow-400 dark:border-slate-700"
                  aria-label="Restar 1"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span
                  className={`font-mono-num min-w-[3.2rem] rounded-lg px-2 py-1 text-center text-xs font-extrabold ${
                    stockLvl === 'out'
                      ? 'bg-red-500/20 text-red-500'
                      : stockLvl === 'low'
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {p.stock} u.
                </span>
                <button
                  type="button"
                  onClick={() => adjustStock(p.id, 1)}
                  className="rounded-lg border border-slate-300 p-1.5 hover:border-yellow-400 dark:border-slate-700"
                  aria-label="Sumar 1"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Acciones */}
              <div className="flex items-center gap-1">
                {(exp.level === 'urgent' || exp.level === 'warning' || p.promoActive) && (
                  <button
                    type="button"
                    onClick={() => handleQuickLiquidationPromo(p)}
                    title={p.promoActive ? 'Quitar promo' : 'Activar promo -25% liquidación'}
                    className={`rounded-lg p-2 text-xs font-bold ${
                      p.promoActive
                        ? 'bg-red-500 text-white'
                        : 'border border-red-500/40 text-red-500 hover:bg-red-500/10'
                    }`}
                  >
                    <Flame className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="rounded-lg border border-slate-300 p-2 hover:border-yellow-400 dark:border-slate-700"
                  aria-label="Editar producto"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                {role === 'dueno' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar "${p.name}"?`)) void deleteProduct(p.id);
                    }}
                    className="rounded-lg border border-red-500/30 p-2 text-red-500 hover:bg-red-500/10"
                    aria-label="Eliminar producto"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Alta / Edición */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
          <div className="comic-card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">
                {editingId ? 'Editar Producto' : 'Nuevo Producto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              {/* Foto */}
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-slate-100 text-2xl dark:border-slate-700 dark:bg-slate-800">
                  {form.imageUrl ? (
                    <img src={form.imageUrl} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    getCategoryMeta(categories, form.category).emoji
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImg ? 'Comprimiendo...' : 'Sacar foto / Subir imagen'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="O pegá un link de imagen (https://...)"
                    className="w-full rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-xs outline-none dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold">Nombre del producto *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ej: Termo Acero 1L / Yerba Mate 500g"
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-yellow-400 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Categoría</label>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const catId = e.target.value as ProductCategory;
                      const catMeta = getCategoryMeta(categories, catId);
                      setForm({
                        ...form,
                        category: catId,
                        isPerishable: catMeta.defaultPerishable,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-900"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.emoji} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Código de barras / ISBN</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                      placeholder="Escanear o escribir"
                      className="flex-1 rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setScannerTarget('form')}
                      className="rounded-xl border border-slate-300 px-2.5 dark:border-slate-700"
                    >
                      <Camera className="h-4 w-4 text-yellow-500" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Editorial / Marca</label>
                  <input
                    type="text"
                    value={form.brandOrEditorial}
                    onChange={(e) => setForm({ ...form, brandOrEditorial: e.target.value })}
                    placeholder="Ivrea, Bandai, Samyang..."
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Tomo / Serie / Sabor</label>
                  <input
                    type="text"
                    value={form.volumeOrSeries}
                    onChange={(e) => setForm({ ...form, volumeOrSeries: e.target.value })}
                    placeholder="Tomo 105 · Picante · 1/144"
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Precio Venta (ARS) *</label>
                  <input
                    required
                    type="text"
                    inputMode="decimal"
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    placeholder="9500"
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-yellow-400 dark:border-slate-700"
                  />
                </div>

                {role === 'dueno' && (
                  <div>
                    <label className="mb-1 block text-xs font-bold">Precio Costo (ARS)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={costStr}
                      onChange={(e) => setCostStr(e.target.value)}
                      placeholder="6000"
                      className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold">Stock Actual</label>
                  <input
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Math.max(0, Number(e.target.value)) })}
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Stock Mínimo (Alerta)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.minStock}
                    onChange={(e) => setForm({ ...form, minStock: Math.max(0, Number(e.target.value)) })}
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none dark:border-slate-700"
                  />
                </div>
              </div>

              {/* Vencimiento opcional */}
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={form.isPerishable}
                    onChange={(e) => setForm({ ...form, isPerishable: e.target.checked })}
                    className="accent-yellow-400"
                  />
                  Producto alimenticio / con fecha de vencimiento
                </label>
                {form.isPerishable && (
                  <div className="mt-2">
                    <label className="mb-1 block text-xs text-slate-500">Próxima fecha de vencimiento</label>
                    <input
                      type="date"
                      value={form.expiryDate}
                      onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-sm dark:border-slate-700"
                    />
                  </div>
                )}
              </div>

              {/* Promo liquidación */}
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={form.promoActive}
                      onChange={(e) => setForm({ ...form, promoActive: e.target.checked })}
                      className="accent-red-500"
                    />
                    Activar precio Promo / Liquidación
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={form.visibleInCatalog}
                      onChange={(e) => setForm({ ...form, visibleInCatalog: e.target.checked })}
                      className="accent-yellow-400"
                    />
                    Visible en catálogo público
                  </label>
                </div>
                {form.promoActive && (
                  <div className="mt-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={promoStr}
                      onChange={(e) => setPromoStr(e.target.value)}
                      placeholder="Precio promo (ej: 3500)"
                      className="font-mono-num w-full rounded-lg border border-red-500/40 bg-transparent px-3 py-1.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold dark:border-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-yellow-400 px-5 py-2 text-sm font-extrabold text-slate-950 hover:bg-yellow-300"
                >
                  Guardar Producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {catModalOpen && role === 'dueno' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
          <div className="comic-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-extrabold">Categorías del Local</h2>
                <p className="text-xs text-slate-500">Editá nombre, emoji o si lleva vencimiento por defecto</p>
              </div>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <CategoryManager
              categories={categories}
              onSave={async (next) => {
                await updateSettings({ ...settings, categories: next });
              }}
            />
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerTarget !== null}
        onClose={() => setScannerTarget(null)}
        onDetected={(code) => {
          if (scannerTarget === 'search') setSearch(code);
          if (scannerTarget === 'form') setForm((prev) => ({ ...prev, barcode: code }));
        }}
      />
    </div>
  );
};
