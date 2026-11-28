import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  CashExpense,
  CashSession,
  CategoryItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Sale,
  StoreSettings,
  UserRole,
} from '../types/models';
import { db, isFirebaseConfigured } from '../services/firebase';
import { createSeedOrders, createSeedProducts, DEFAULT_SETTINGS } from '../data/seedData';
import { normalizeCategories } from '../domain/categories';
import { calculateSaleTotals, type CartLineInput } from '../domain/sales';
import { addStock, deductStock } from '../domain/stock';

const LS_PREFIX = 'tienda_facil_v1_';

function loadLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export interface AppContextValue {
  products: Product[];
  sales: Sale[];
  orders: Order[];
  expenses: CashExpense[];
  cashSession: CashSession | null;
  settings: StoreSettings;
  categories: CategoryItem[];
  theme: 'dark' | 'light';
  role: UserRole;
  isCloudConnected: boolean;
  isPublicCatalogRoute: boolean;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  switchRole: (role: UserRole, pin?: string) => boolean;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;
  registerSale: (params: {
    lines: CartLineInput[];
    discount: number;
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
  }) => Promise<Sale>;
  saveOrder: (order: Order) => Promise<void>;
  updateOrderStatus: (order: Order, status: OrderStatus, autoAddStock?: boolean) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  addExpense: (expense: Omit<CashExpense, 'id' | 'createdAt'>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  openCashSession: (openingAmount: number, notes?: string) => Promise<void>;
  closeCashSession: (closingAmount: number, notes?: string) => Promise<void>;
  updateSettings: (next: StoreSettings) => Promise<void>;
  loadDemoData: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = loadLS<Product[] | null>('products', null);
    return saved ?? createSeedProducts();
  });
  const [sales, setSales] = useState<Sale[]>(() => loadLS<Sale[]>('sales', []));
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = loadLS<Order[] | null>('orders', null);
    return saved ?? createSeedOrders();
  });
  const [expenses, setExpenses] = useState<CashExpense[]>(() => loadLS<CashExpense[]>('expenses', []));
  const [cashSession, setCashSession] = useState<CashSession | null>(() =>
    loadLS<CashSession | null>('cashSession', null)
  );
  const [settings, setSettings] = useState<StoreSettings>(() => {
    const saved = loadLS<Partial<StoreSettings>>('settings', DEFAULT_SETTINGS);
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      categories: normalizeCategories(saved.categories),
    };
  });
  const categories = useMemo(
    () => normalizeCategories(settings.categories),
    [settings.categories]
  );
  const [theme, setThemeState] = useState<'dark' | 'light'>(() =>
    loadLS<'dark' | 'light'>('theme', 'dark')
  );
  const [role, setRole] = useState<UserRole>(() => loadLS<UserRole>('role', 'dueno'));

  const isPublicCatalogRoute = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('catalogo') === 'publico' || window.location.pathname === '/catalogo';
  }, []);

  // Apply dark/light class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveLS('theme', theme);
  }, [theme]);

  // Persist localStorage whenever state changes in local mode
  useEffect(() => {
    if (!isFirebaseConfigured) {
      saveLS('products', products);
    }
  }, [products]);

  useEffect(() => {
    if (!isFirebaseConfigured) saveLS('sales', sales);
  }, [sales]);

  useEffect(() => {
    if (!isFirebaseConfigured) saveLS('orders', orders);
  }, [orders]);

  useEffect(() => {
    if (!isFirebaseConfigured) saveLS('expenses', expenses);
  }, [expenses]);

  useEffect(() => {
    if (!isFirebaseConfigured) saveLS('cashSession', cashSession);
  }, [cashSession]);

  useEffect(() => {
    if (!isFirebaseConfigured) saveLS('settings', settings);
  }, [settings]);

  // Real-time Firestore listeners when configured
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(collection(db, 'products'), (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
        setProducts(list.sort((a, b) => a.name.localeCompare(b.name)));
      })
    );

    unsubs.push(
      onSnapshot(collection(db, 'sales'), (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Sale), id: d.id }));
        setSales(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      })
    );

    unsubs.push(
      onSnapshot(collection(db, 'orders'), (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
        setOrders(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      })
    );

    unsubs.push(
      onSnapshot(collection(db, 'expenses'), (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as CashExpense), id: d.id }));
        setExpenses(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      })
    );

    unsubs.push(
      onSnapshot(doc(db, 'meta', 'settings'), (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StoreSettings>;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...data,
            categories: normalizeCategories(data.categories),
          });
        }
      })
    );

    unsubs.push(
      onSnapshot(doc(db, 'meta', 'cashSession'), (snap) => {
        if (snap.exists()) {
          setCashSession(snap.data() as CashSession);
        } else {
          setCashSession(null);
        }
      })
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  const setTheme = (t: 'dark' | 'light') => setThemeState(t);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const switchRole = (nextRole: UserRole, pin?: string): boolean => {
    if (nextRole === 'empleado') {
      setRole('empleado');
      saveLS('role', 'empleado');
      return true;
    }
    if (!pin || pin === settings.ownerPin) {
      setRole('dueno');
      saveLS('role', 'dueno');
      return true;
    }
    return false;
  };

  const saveProduct = async (product: Product) => {
    const clean: Product = { ...product, updatedAt: new Date().toISOString() };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'products', clean.id), clean);
    } else {
      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.id === clean.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = clean;
          return copy;
        }
        return [clean, ...prev];
      });
    }
  };

  const deleteProduct = async (id: string) => {
    if (isFirebaseConfigured && db) {
      await deleteDoc(doc(db, 'products', id));
    } else {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const adjustStock = async (id: string, delta: number) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    const nextStock = delta >= 0 ? addStock(target.stock, delta) : deductStock(target.stock, -delta);
    await saveProduct({ ...target, stock: nextStock });
  };

  const registerSale = async (params: {
    lines: CartLineInput[];
    discount: number;
    paymentMethod: PaymentMethod;
    customerName?: string;
    customerPhone?: string;
  }): Promise<Sale> => {
    const calc = calculateSaleTotals(params.lines, params.discount);
    const ticketNum = String(sales.length + 1).padStart(4, '0');
    const sale: Sale = {
      id: `sale-${Date.now()}`,
      ticketNumber: ticketNum,
      items: calc.items,
      subtotal: calc.subtotal,
      discount: calc.discount,
      total: calc.total,
      totalCost: calc.totalCost,
      profit: calc.profit,
      paymentMethod: params.paymentMethod,
      customerName: params.customerName?.trim() || '',
      customerPhone: params.customerPhone?.trim() || '',
      cashierRole: role,
      createdAt: new Date().toISOString(),
    };

    if (isFirebaseConfigured && db) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'sales', sale.id), sale);
      for (const line of params.lines) {
        if (line.quantity <= 0) continue;
        const nextStock = deductStock(line.product.stock, line.quantity);
        batch.set(
          doc(db, 'products', line.product.id),
          { ...line.product, stock: nextStock, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
      await batch.commit();
    } else {
      setSales((prev) => [sale, ...prev]);
      setProducts((prev) =>
        prev.map((p) => {
          const soldLine = params.lines.find((l) => l.product.id === p.id);
          if (!soldLine) return p;
          return {
            ...p,
            stock: deductStock(p.stock, soldLine.quantity),
            updatedAt: new Date().toISOString(),
          };
        })
      );
    }

    return sale;
  };

  const saveOrder = async (order: Order) => {
    const clean: Order = { ...order, updatedAt: new Date().toISOString() };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'orders', clean.id), clean);
    } else {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === clean.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = clean;
          return copy;
        }
        return [clean, ...prev];
      });
    }
  };

  const updateOrderStatus = async (order: Order, status: OrderStatus, autoAddStock = false) => {
    let stockUpdated = order.stockUpdated ?? false;
    if (
      autoAddStock &&
      !stockUpdated &&
      order.type === 'proveedor' &&
      status === 'entregado' &&
      order.productId
    ) {
      await adjustStock(order.productId, order.quantity);
      stockUpdated = true;
    }
    await saveOrder({ ...order, status, stockUpdated });
  };

  const deleteOrder = async (id: string) => {
    if (isFirebaseConfigured && db) {
      await deleteDoc(doc(db, 'orders', id));
    } else {
      setOrders((prev) => prev.filter((o) => o.id !== id));
    }
  };

  const addExpense = async (expense: Omit<CashExpense, 'id' | 'createdAt'>) => {
    const next: CashExpense = {
      ...expense,
      id: `exp-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'expenses', next.id), next);
    } else {
      setExpenses((prev) => [next, ...prev]);
    }
  };

  const deleteExpense = async (id: string) => {
    if (isFirebaseConfigured && db) {
      await deleteDoc(doc(db, 'expenses', id));
    } else {
      setExpenses((prev) => prev.filter((e) => e.id !== id));
    }
  };

  const openCashSession = async (openingAmount: number, notes = '') => {
    const session: CashSession = {
      id: `cash-${Date.now()}`,
      openedAt: new Date().toISOString(),
      closedAt: null,
      openingAmount,
      closingAmount: null,
      status: 'open',
      notes,
    };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'meta', 'cashSession'), session);
    } else {
      setCashSession(session);
    }
  };

  const closeCashSession = async (closingAmount: number, notes = '') => {
    if (!cashSession) return;
    const closed: CashSession = {
      ...cashSession,
      closedAt: new Date().toISOString(),
      closingAmount,
      status: 'closed',
      notes: notes || cashSession.notes,
    };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'meta', 'cashSession'), closed);
    } else {
      setCashSession(closed);
    }
  };

  const updateSettings = async (next: StoreSettings) => {
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'meta', 'settings'), next);
    } else {
      setSettings(next);
    }
  };

  const loadDemoData = async () => {
    const demoProducts = createSeedProducts();
    const demoOrders = createSeedOrders();
    if (isFirebaseConfigured && db) {
      const batch = writeBatch(db);
      for (const p of demoProducts) batch.set(doc(db, 'products', p.id), p);
      for (const o of demoOrders) batch.set(doc(db, 'orders', o.id), o);
      batch.set(doc(db, 'meta', 'settings'), settings, { merge: true });
      await batch.commit();
    } else {
      setProducts(demoProducts);
      setOrders(demoOrders);
    }
  };

  const exportBackupJson = () => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'TiendaFácil',
        products,
        sales,
        orders,
        expenses,
        settings,
      },
      null,
      2
    );
  };

  const importBackupJson = async (jsonText: string): Promise<boolean> => {
    try {
      const parsed = JSON.parse(jsonText) as {
        products?: Product[];
        sales?: Sale[];
        orders?: Order[];
        expenses?: CashExpense[];
        settings?: StoreSettings;
      };
      if (!Array.isArray(parsed.products)) return false;

      if (isFirebaseConfigured && db) {
        const batch = writeBatch(db);
        for (const p of parsed.products) batch.set(doc(db, 'products', p.id), p);
        if (Array.isArray(parsed.orders)) {
          for (const o of parsed.orders) batch.set(doc(db, 'orders', o.id), o);
        }
        if (parsed.settings) {
          batch.set(doc(db, 'meta', 'settings'), { ...DEFAULT_SETTINGS, ...parsed.settings });
        }
        await batch.commit();
      } else {
        setProducts(parsed.products);
        if (Array.isArray(parsed.sales)) setSales(parsed.sales);
        if (Array.isArray(parsed.orders)) setOrders(parsed.orders);
        if (Array.isArray(parsed.expenses)) setExpenses(parsed.expenses);
        if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      }
      return true;
    } catch {
      return false;
    }
  };

  return (
    <AppContext.Provider
      value={{
        products,
        sales,
        orders,
        expenses,
        cashSession,
        settings,
        categories,
        theme,
        role,
        isCloudConnected: isFirebaseConfigured,
        isPublicCatalogRoute,
        setTheme,
        toggleTheme,
        switchRole,
        saveProduct,
        deleteProduct,
        adjustStock,
        registerSale,
        saveOrder,
        updateOrderStatus,
        deleteOrder,
        addExpense,
        deleteExpense,
        openCashSession,
        closeCashSession,
        updateSettings,
        loadDemoData,
        exportBackupJson,
        importBackupJson,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
