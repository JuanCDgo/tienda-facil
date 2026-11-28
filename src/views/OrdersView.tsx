import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPlus,
  MessageCircle,
  PackageCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  type Order,
  type OrderStatus,
  type OrderType,
} from '../types/models';
import { useApp } from '../store/AppContext';
import { formatARS, parseMoneyInput } from '../domain/money';
import { buildWhatsAppUrl, getOrderRemainingBalance } from '../domain/orders';

export const OrdersView: React.FC = () => {
  const { orders, products, settings, saveOrder, updateOrderStatus, deleteOrder } = useApp();
  const [tab, setTab] = useState<'todos' | 'clientes' | 'proveedores'>('todos');
  const [modalOpen, setModalOpen] = useState(false);

  const [type, setType] = useState<OrderType>('encargo_cliente');
  const [customerOrSupplier, setCustomerOrSupplier] = useState('');
  const [phone, setPhone] = useState('');
  const [productId, setProductId] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPriceStr, setUnitPriceStr] = useState('');
  const [depositStr, setDepositStr] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (tab === 'clientes') return o.type === 'encargo_cliente' || o.type === 'preventa';
      if (tab === 'proveedores') return o.type === 'proveedor';
      return true;
    });
  }, [orders, tab]);

  const resetForm = () => {
    setType('encargo_cliente');
    setCustomerOrSupplier('');
    setPhone('');
    setProductId('');
    setProductName('');
    setQuantity(1);
    setUnitPriceStr('');
    setDepositStr('');
    setExpectedDate('');
    setNotes('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerOrSupplier.trim() || !productName.trim()) return;
    const unitPrice = parseMoneyInput(unitPriceStr);
    const deposit = parseMoneyInput(depositStr);
    const total = unitPrice * Math.max(1, quantity);
    const now = new Date().toISOString();

    await saveOrder({
      id: `ord-${Date.now()}`,
      type,
      status: 'pendiente',
      customerOrSupplier: customerOrSupplier.trim(),
      phone: phone.trim(),
      productId: productId || undefined,
      productName: productName.trim(),
      quantity: Math.max(1, quantity),
      unitPrice,
      total,
      deposit,
      expectedDate,
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    });
    resetForm();
    setModalOpen(false);
  };

  const notifyClientArrived = (order: Order) => {
    const balance = getOrderRemainingBalance(order);
    const msg = `¡Hola ${order.customerOrSupplier}! Te avisamos de *${settings.storeName}* que ya llegó tu ${
      order.type === 'preventa' ? 'preventa' : 'encargo'
    }: *${order.quantity}x ${order.productName}*.${
      balance > 0 ? ` Saldo pendiente: ${formatARS(balance)}.` : ' Ya está abonado.'
    } ¡Cuando quieras podés pasar a retirarlo! 🙌`;
    window.open(buildWhatsAppUrl(order.phone, msg), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Pedidos, Preventas y Reposición</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Encargos de clientes con seña + pedidos a proveedores que suman stock al ingresar
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setModalOpen(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-yellow-300"
        >
          <ClipboardPlus className="h-4 w-4" /> Nuevo Pedido / Preventa
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          { id: 'todos', label: `Todos (${orders.length})` },
          {
            id: 'clientes',
            label: `Encargos y Preventas (${
              orders.filter((o) => o.type !== 'proveedor').length
            })`,
          },
          {
            id: 'proveedores',
            label: `Reposición Proveedores (${
              orders.filter((o) => o.type === 'proveedor').length
            })`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'todos' | 'clientes' | 'proveedores')}
            className={`rounded-xl px-3.5 py-2 text-xs font-extrabold ${
              tab === t.id
                ? 'bg-yellow-400 text-slate-950'
                : 'border border-slate-300 dark:border-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div className="comic-card rounded-2xl p-10 text-center">
          <p className="font-display text-base font-bold">No hay pedidos cargados en esta vista</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((order) => {
            const remaining = getOrderRemainingBalance(order);
            return (
              <div key={order.id} className="comic-card flex flex-col justify-between rounded-2xl p-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        order.type === 'preventa'
                          ? 'bg-purple-500/20 text-purple-600 dark:text-purple-300'
                          : order.type === 'proveedor'
                            ? 'bg-sky-500/20 text-sky-600 dark:text-sky-300'
                            : 'bg-yellow-400/20 text-yellow-700 dark:text-yellow-300'
                      }`}
                    >
                      {ORDER_TYPE_LABELS[order.type]}
                    </span>

                    <select
                      value={order.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as OrderStatus;
                        const autoAdd =
                          order.type === 'proveedor' &&
                          nextStatus === 'entregado' &&
                          Boolean(order.productId);
                        void updateOrderStatus(order, nextStatus, autoAdd);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                    >
                      {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <h3 className="mt-2 text-base font-extrabold">
                    {order.quantity}x {order.productName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {order.type === 'proveedor' ? 'Proveedor:' : 'Cliente:'}{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {order.customerOrSupplier}
                    </strong>
                    {order.phone ? ` · ${order.phone}` : ''}
                    {order.expectedDate ? ` · Est: ${order.expectedDate}` : ''}
                  </p>
                  {order.notes && (
                    <p className="mt-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs dark:bg-slate-800/70">
                      {order.notes}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <div className="font-mono-num text-xs">
                    <span>Total: <strong>{formatARS(order.total)}</strong></span>
                    {order.type !== 'proveedor' && (
                      <>
                        <span className="mx-1.5">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Seña: {formatARS(order.deposit)}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span className="font-extrabold text-amber-600 dark:text-yellow-400">
                          Saldo: {formatARS(remaining)}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {order.type !== 'proveedor' && order.phone && (
                      <button
                        type="button"
                        onClick={() => notifyClientArrived(order)}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Avisar WA
                      </button>
                    )}
                    {order.type === 'proveedor' && order.status !== 'entregado' && (
                      <button
                        type="button"
                        onClick={() => void updateOrderStatus(order, 'entregado', Boolean(order.productId))}
                        className="flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        <PackageCheck className="h-3.5 w-3.5" /> Recibir Stock
                      </button>
                    )}
                    {order.stockUpdated && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-500">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Sumado
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('¿Eliminar este pedido?')) void deleteOrder(order.id);
                      }}
                      className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nuevo Pedido */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
          <div className="comic-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">Cargar Pedido / Preventa</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(ORDER_TYPE_LABELS) as OrderType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-xl py-2 text-xs font-extrabold ${
                      type === t
                        ? 'bg-yellow-400 text-slate-950'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {ORDER_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    {type === 'proveedor' ? 'Proveedor / Editorial *' : 'Nombre del Cliente *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={customerOrSupplier}
                    onChange={(e) => setCustomerOrSupplier(e.target.value)}
                    placeholder={type === 'proveedor' ? 'Ej: Distribuidora Ivrea' : 'Ej: Lucas Pérez'}
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">WhatsApp / Teléfono</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="1122334455"
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold">
                    Vincular a producto existente (opcional)
                  </label>
                  <select
                    value={productId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setProductId(id);
                      const found = products.find((p) => p.id === id);
                      if (found) {
                        setProductName(found.name);
                        setUnitPriceStr(String(type === 'proveedor' ? found.cost : found.price));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Producto nuevo / no listado --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold">Producto solicitado *</label>
                  <input
                    required
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="Ej: Chainsaw Man #17 / Figura Gojo"
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Cantidad</label>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">Precio Unitario (ARS)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={unitPriceStr}
                    onChange={(e) => setUnitPriceStr(e.target.value)}
                    placeholder="9500"
                    className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>

                {type !== 'proveedor' && (
                  <div>
                    <label className="mb-1 block text-xs font-bold">Seña dejada (ARS)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={depositStr}
                      onChange={(e) => setDepositStr(e.target.value)}
                      placeholder="0"
                      className="font-mono-num w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold">Fecha estimada de llegada</label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold">Notas</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Medio de seña, edición especial, etc."
                    className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
                  />
                </div>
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
                  className="rounded-xl bg-yellow-400 px-5 py-2 text-sm font-extrabold text-slate-950"
                >
                  Guardar Pedido
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
