import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Cloud,
  CloudOff,
  Moon,
  Package,
  Settings,
  Shield,
  ShoppingCart,
  Sun,
  User,
  Wallet,
} from 'lucide-react';
import type { AppView } from '../types/models';
import { useApp } from '../store/AppContext';
import { computeInventoryAlerts } from '../domain/stock';

interface LayoutProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeView, onChangeView, children }) => {
  const { products, orders, settings, theme, toggleTheme, role, switchRole, isCloudConnected } =
    useApp();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const alerts = useMemo(
    () =>
      computeInventoryAlerts(products, {
        warningDays: settings.expiryWarningDays,
        urgentDays: settings.expiryUrgentDays,
      }),
    [products, settings.expiryWarningDays, settings.expiryUrgentDays]
  );

  const urgentBadgeCount = alerts.expired.length + alerts.urgentExpiry.length + alerts.outOfStock.length;
  const pendingOrdersCount = orders.filter(
    (o) => o.status !== 'entregado' && o.status !== 'cancelado'
  ).length;

  const navItems: { id: AppView; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'catalogo', label: 'Catálogo', shortLabel: 'Catálogo', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'pos', label: 'Venta Rápida', shortLabel: 'Vender', icon: <ShoppingCart className="h-4 w-4" /> },
    {
      id: 'stock',
      label: 'Stock y Venc.',
      shortLabel: 'Stock',
      icon: <Package className="h-4 w-4" />,
      badge: urgentBadgeCount,
    },
    {
      id: 'pedidos',
      label: 'Pedidos / Preventas',
      shortLabel: 'Pedidos',
      icon: <ClipboardList className="h-4 w-4" />,
      badge: pendingOrdersCount,
    },
    { id: 'caja', label: 'Caja y Reportes', shortLabel: 'Caja', icon: <Wallet className="h-4 w-4" /> },
    { id: 'config', label: 'Config', shortLabel: 'Config', icon: <Settings className="h-4 w-4" /> },
  ];

  const handleRoleToggle = () => {
    if (role === 'dueno') {
      switchRole('empleado');
    } else {
      setPinInput('');
      setPinError('');
      setPinModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen pb-20 lg:pb-6">
      {/* Top Header con sutil trama halftone */}
      <header
        className={`sticky top-0 z-30 border-b-2 transition-colors ${
          theme === 'dark'
            ? 'halftone-dark border-slate-800 bg-[#0B1120]/95'
            : 'halftone-light border-[#0B1120] bg-white/95'
        } backdrop-blur-md`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          {/* Logo & Brand */}
          <button
            type="button"
            onClick={() => onChangeView('catalogo')}
            className="flex items-center gap-3 text-left"
          >
            <div className="logo-3d-badge h-11 w-11 shrink-0 bg-[#0B1120]">
              <img
                src={settings.logoUrl || './logo-tienda.svg'}
                alt={settings.storeName}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                {settings.storeName}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isCloudConnected ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Cloud className="h-3 w-3" /> En vivo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <CloudOff className="h-3 w-3" /> Modo Local
                  </span>
                )}
                <span>·</span>
                <span>{settings.catalogPublic ? 'Catálogo Público' : 'Catálogo Interno'}</span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition-all ${
                    active
                      ? 'bg-yellow-400 text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active
                          ? 'bg-slate-950 text-yellow-400'
                          : 'bg-red-500 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Controls: Role + Theme */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRoleToggle}
              title="Cambiar entre Dueño y Empleado"
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                role === 'dueno'
                  ? 'border-yellow-500/40 bg-yellow-400/15 text-yellow-700 dark:text-yellow-300'
                  : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {role === 'dueno' ? <Shield className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{role === 'dueno' ? 'Dueño' : 'Empleado'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Cambiar modo claro u oscuro"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-800 hover:border-yellow-400 dark:border-slate-700 dark:bg-slate-800 dark:text-yellow-300"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5">{children}</main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 border-t-2 border-[#0B1120] bg-white/95 px-1 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1120]/95 lg:hidden">
        <div className="grid grid-cols-6 gap-0.5">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${
                  active
                    ? 'bg-yellow-400 text-slate-950'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.shortLabel}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-0.5 right-1.5 h-4 min-w-4 rounded-full bg-red-500 px-1 text-center text-[9px] leading-4 font-extrabold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {/* PIN Modal para volver a modo Dueño */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="comic-card w-full max-w-xs rounded-2xl p-5">
            <h3 className="font-display mb-1 text-lg font-bold">Ingresar como Dueño</h3>
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              PIN por defecto: <span className="font-mono-num font-bold">1234</span> (editable en Config)
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (switchRole('dueno', pinInput)) {
                  setPinModalOpen(false);
                } else {
                  setPinError('PIN incorrecto');
                }
              }}
              className="space-y-3"
            >
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN de Dueño"
                autoFocus
                className="w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-center font-mono-num text-lg tracking-widest outline-none focus:border-yellow-400 dark:border-slate-700"
              />
              {pinError && <p className="text-center text-xs font-semibold text-red-500">{pinError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-2 text-sm font-bold dark:border-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-yellow-400 py-2 text-sm font-extrabold text-slate-950"
                >
                  Entrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
