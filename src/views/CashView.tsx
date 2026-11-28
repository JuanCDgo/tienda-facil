import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  Lock,
  MessageCircle,
  Plus,
  Trash2,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '../types/models';
import { useApp } from '../store/AppContext';
import { formatARS, parseMoneyInput } from '../domain/money';
import { computeCashSummary } from '../domain/sales';
import { buildSaleReceiptWhatsAppMessage, buildWhatsAppUrl } from '../domain/orders';

export const CashView: React.FC = () => {
  const {
    sales,
    expenses,
    cashSession,
    settings,
    role,
    addExpense,
    deleteExpense,
    openCashSession,
    closeCashSession,
  } = useApp();

  const [period, setPeriod] = useState<'hoy' | 'mes' | 'todo'>('hoy');
  const [openingStr, setOpeningStr] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmtStr, setExpAmtStr] = useState('');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('efectivo');

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const monthPrefix = new Date().toISOString().slice(0, 7);

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (period === 'hoy') return s.createdAt.slice(0, 10) === todayPrefix;
      if (period === 'mes') return s.createdAt.slice(0, 7) === monthPrefix;
      return true;
    });
  }, [sales, period, todayPrefix, monthPrefix]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (period === 'hoy') return e.createdAt.slice(0, 10) === todayPrefix;
      if (period === 'mes') return e.createdAt.slice(0, 7) === monthPrefix;
      return true;
    });
  }, [expenses, period, todayPrefix, monthPrefix]);

  const summary = useMemo(
    () =>
      computeCashSummary(
        filteredSales,
        filteredExpenses,
        cashSession?.status === 'open' ? cashSession.openingAmount : 0
      ),
    [filteredSales, filteredExpenses, cashSession]
  );

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const sale of filteredSales) {
      for (const item of sale.items) {
        const prev = map.get(item.productId) ?? { name: item.name, qty: 0, revenue: 0 };
        prev.qty += item.quantity;
        prev.revenue += item.subtotal;
        map.set(item.productId, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [filteredSales]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseMoneyInput(expAmtStr);
    if (!expDesc.trim() || amount <= 0) return;
    await addExpense({
      description: expDesc.trim(),
      amount,
      category: 'Gasto Operativo',
      paymentMethod: expMethod,
    });
    setExpDesc('');
    setExpAmtStr('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Caja y Reportes</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control de ingresos por medio de pago, gastos del local y ganancia neta
          </p>
        </div>

        <div className="flex gap-1.5">
          {[
            { id: 'hoy', label: 'Hoy' },
            { id: 'mes', label: 'Este Mes' },
            { id: 'todo', label: 'Histórico' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id as 'hoy' | 'mes' | 'todo')}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                period === p.id
                  ? 'bg-yellow-400 text-slate-950'
                  : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Apertura / Cierre de Caja */}
      <div className="comic-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          {cashSession?.status === 'open' ? (
            <Unlock className="h-6 w-6 text-emerald-500" />
          ) : (
            <Lock className="h-6 w-6 text-amber-500" />
          )}
          <div>
            <div className="text-sm font-extrabold">
              {cashSession?.status === 'open'
                ? `Caja Abierta (Inicio: ${formatARS(cashSession.openingAmount)})`
                : 'Caja Cerrada'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {cashSession?.status === 'open'
                ? `Efectivo esperado en cajón: ${formatARS(summary.expectedCashInDrawer)}`
                : 'Abrí turno con el cambio inicial para controlar el efectivo del día'}
            </div>
          </div>
        </div>

        {cashSession?.status === 'open' ? (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `¿Cerrar caja con efectivo esperado de ${formatARS(summary.expectedCashInDrawer)}?`
                )
              ) {
                void closeCashSession(summary.expectedCashInDrawer);
              }
            }}
            className="rounded-xl bg-red-500 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-600"
          >
            Cerrar Turno de Caja
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={openingStr}
              onChange={(e) => setOpeningStr(e.target.value)}
              placeholder="Cambio inicial ($)"
              className="font-mono-num w-36 rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-xs dark:border-slate-700"
            />
            <button
              type="button"
              onClick={() => {
                void openCashSession(parseMoneyInput(openingStr));
                setOpeningStr('');
              }}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white"
            >
              Abrir Caja
            </button>
          </div>
        )}
      </div>

      {/* KPIs principales */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="comic-card rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">Facturación ({summary.salesCount} ventas)</div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-950 dark:text-yellow-400">
            {formatARS(summary.grossRevenue)}
          </div>
        </div>
        <div className="comic-card rounded-2xl p-4">
          <div className="text-xs font-bold text-red-500">Gastos Registrados</div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold text-red-500">
            {formatARS(summary.totalExpenses)}
          </div>
        </div>
        <div className="comic-card rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">Efectivo en Cajón</div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold">
            {formatARS(summary.expectedCashInDrawer)}
          </div>
        </div>
        <div className="comic-card rounded-2xl p-4">
          <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <TrendingUp className="h-3.5 w-3.5" />
            {role === 'dueno' ? 'Ganancia Neta Real' : 'Solo visible Dueño'}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {role === 'dueno' ? formatARS(summary.netProfit) : '••••••'}
          </div>
        </div>
      </div>

      {/* Desglose por medio de pago */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
          <div key={m} className="comic-card rounded-xl p-3">
            <div className="text-[11px] font-bold text-slate-500">{PAYMENT_METHOD_LABELS[m]}</div>
            <div className="font-mono-num mt-0.5 text-lg font-extrabold">
              {formatARS(summary.byMethod[m])}
            </div>
          </div>
        ))}
      </div>

      {/* Gastos + Más Vendidos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card rounded-2xl p-4">
          <h2 className="font-display mb-3 flex items-center gap-2 text-base font-extrabold">
            <ArrowDownCircle className="h-4 w-4 text-red-500" /> Registrar Gasto
          </h2>
          <form onSubmit={handleAddExpense} className="mb-3 flex flex-wrap gap-2">
            <input
              required
              type="text"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Ej: Bolsas, envío, alquiler..."
              className="min-w-[160px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-xs dark:border-slate-700"
            />
            <input
              required
              type="text"
              inputMode="decimal"
              value={expAmtStr}
              onChange={(e) => setExpAmtStr(e.target.value)}
              placeholder="Monto"
              className="font-mono-num w-24 rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-xs dark:border-slate-700"
            />
            <select
              value={expMethod}
              onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
              className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-red-500 px-3 py-2 text-xs font-extrabold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Cargar
            </button>
          </form>

          <div className="max-h-48 space-y-1.5 overflow-y-auto">
            {filteredExpenses.length === 0 ? (
              <p className="text-xs text-slate-400">Sin gastos en este período.</p>
            ) : (
              filteredExpenses.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                >
                  <div>
                    <span className="font-bold">{e.description}</span>
                    <span className="ml-2 text-slate-400">({PAYMENT_METHOD_LABELS[e.paymentMethod]})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-extrabold text-red-500">
                      -{formatARS(e.amount)}
                    </span>
                    {role === 'dueno' && (
                      <button
                        type="button"
                        onClick={() => void deleteExpense(e.id)}
                        className="text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Ranking más vendidos */}
        <div className="comic-card rounded-2xl p-4">
          <h2 className="font-display mb-3 text-base font-extrabold">Top 5 Más Vendidos</h2>
          {topProducts.length === 0 ? (
            <p className="text-xs text-slate-400">Todavía no hay ventas en este período.</p>
          ) : (
            <div className="space-y-2">
              {topProducts.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-yellow-400 font-mono-num font-extrabold text-slate-950">
                      #{idx + 1}
                    </span>
                    <span className="font-bold">{item.name}</span>
                  </div>
                  <div className="font-mono-num text-right">
                    <span className="font-extrabold">{item.qty} u.</span>
                    <span className="ml-2 text-slate-500">{formatARS(item.revenue)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Últimas ventas */}
      <div className="comic-card rounded-2xl p-4">
        <h2 className="font-display mb-3 text-base font-extrabold">Historial de Ventas</h2>
        {filteredSales.length === 0 ? (
          <p className="text-xs text-slate-400">Aún no se registraron ventas.</p>
        ) : (
          <div className="space-y-2">
            {filteredSales.slice(0, 15).map((sale) => (
              <div
                key={sale.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs dark:border-slate-700"
              >
                <div>
                  <span className="font-mono-num font-extrabold text-yellow-600 dark:text-yellow-400">
                    #{sale.ticketNumber}
                  </span>
                  <span className="ml-2 text-slate-500">
                    {new Date(sale.createdAt).toLocaleString('es-AR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span className="ml-2 font-semibold">
                    {sale.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold dark:bg-slate-800">
                    {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                  </span>
                  <span className="font-mono-num text-sm font-extrabold">{formatARS(sale.total)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = buildSaleReceiptWhatsAppMessage(settings.storeName, sale);
                      window.open(buildWhatsAppUrl(sale.customerPhone, msg), '_blank', 'noopener,noreferrer');
                    }}
                    className="rounded-lg bg-emerald-600/15 p-1.5 text-emerald-600 dark:text-emerald-400"
                    title="Reenviar comprobante por WhatsApp"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
