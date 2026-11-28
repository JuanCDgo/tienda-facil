export type ProductCategory = string;

export interface CategoryItem {
  id: string;
  label: string;
  emoji: string;
  defaultPerishable: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  barcode: string;
  imageUrl: string;
  brandOrEditorial: string;
  volumeOrSeries: string;
  isPerishable: boolean;
  expiryDate: string; // YYYY-MM-DD or ''
  promoActive: boolean;
  promoPrice: number | null;
  visibleInCatalog: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'efectivo' | 'transferencia' | 'tarjeta' | 'qr';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  qr: 'QR / MP',
};

export interface SaleItem {
  productId: string;
  name: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
  wasPromo: boolean;
}

export interface Sale {
  id: string;
  ticketNumber: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  profit: number;
  paymentMethod: PaymentMethod;
  customerName: string;
  customerPhone: string;
  cashierRole: UserRole;
  createdAt: string;
}

export type OrderType = 'encargo_cliente' | 'preventa' | 'proveedor';
export type OrderStatus = 'pendiente' | 'pedido' | 'llego' | 'entregado' | 'cancelado';

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  encargo_cliente: 'Encargo Cliente',
  preventa: 'Preventa',
  proveedor: 'Reposición Proveedor',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: 'Pendiente',
  pedido: 'Pedido',
  llego: 'Llegó al local',
  entregado: 'Entregado / Ingresado',
  cancelado: 'Cancelado',
};

export interface Order {
  id: string;
  type: OrderType;
  status: OrderStatus;
  customerOrSupplier: string;
  phone: string;
  productName: string;
  productId?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  deposit: number;
  expectedDate: string;
  notes: string;
  stockUpdated?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CashExpense {
  id: string;
  description: string;
  amount: number;
  category: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface CashSession {
  id: string;
  openedAt: string;
  closedAt: string | null;
  openingAmount: number;
  closingAmount: number | null;
  status: 'open' | 'closed';
  notes: string;
}

export type UserRole = 'dueno' | 'empleado';

export interface StoreSettings {
  storeName: string;
  logoUrl: string;
  whatsappNumber: string;
  instagramHandle: string;
  address: string;
  catalogPublic: boolean;
  expiryWarningDays: number;
  expiryUrgentDays: number;
  ownerPin: string;
  employeePin: string;
  categories: CategoryItem[];
}

export type AppView =
  | 'catalogo'
  | 'pos'
  | 'stock'
  | 'pedidos'
  | 'caja'
  | 'config';
