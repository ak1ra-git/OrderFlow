export type TableArea = "Interna" | "Externa";

export type OrderStatus =
  | "Recebido"
  | "EmPreparo"
  | "Pronto"
  | "Finalizado"
  | "Cancelado";

export type PaymentStatus = "Pendente" | "Pago";

export type PaymentMethod = "Pix" | "Dinheiro" | "Debito" | "Credito";

export type ConsumptionType = "ComerNaHora" | "ParaLevar";

export interface DiningTable {
  id: number;
  number: number;
  name: string;
  area: TableArea;
  isActive: boolean;
}

export interface CustomizationOption {
  id: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
  displayOrder: number;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  description?: string | null;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  displayOrder: number;
  isActive: boolean;
  options: CustomizationOption[];
}

export interface Product {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description?: string | null;
  price: number;
  costPrice: number;
  imageUrl?: string | null;
  isAvailable: boolean;
  displayOrder: number;
  customizationGroups: CustomizationGroup[];
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface MenuResponse {
  categories: Category[];
  products: Product[];
}

export interface OrderItemCustomization {
  id: string;
  customizationOptionId: string;
  groupName: string;
  optionName: string;
  priceDelta: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  notes?: string | null;
  totalPrice: number;
  totalCost: number;
  customizations: OrderItemCustomization[];
}

export interface Order {
  id: string;
  orderNumber: number;
  tableId: number;
  tableNumber: number;
  tableName: string;
  tableArea: TableArea;
  customerName: string;
  notes?: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  consumptionType: ConsumptionType;
  totalAmount: number;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt: string;
  readyAt?: string | null;
  finalizedAt?: string | null;
  canceledAt?: string | null;
  paidAt?: string | null;
  items: OrderItem[];
}

export interface TopProduct {
  productId: string;
  productName: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface LeastSellingProduct {
  productId: string;
  productName: string;
  categoryName: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface PaymentMethodBreakdown {
  method: PaymentMethod;
  count: number;
  totalAmount: number;
}

export interface HourlyMetric {
  hour: number;
  orderCount: number;
  revenue: number;
}

export interface PeriodComparison {
  previousFromDate: string;
  previousToDate: string;
  previousPaidRevenue: number;
  previousValidOrders: number;
  previousAverageTicket: number;
  revenueDeltaPercent?: number | null;
  ordersDeltaPercent?: number | null;
  ticketDeltaPercent?: number | null;
}

export interface Expense {
  id: string;
  description: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes?: string | null;
  createdAt: string;
}

export interface FinancialSummary {
  fromDate: string;
  toDate: string;
  paidRevenue: number;
  pendingRevenue: number;
  canceledAmount: number;
  totalValidOrders: number;
  paidOrdersCount: number;
  pendingPaymentOrdersCount: number;
  canceledOrdersCount: number;
  averageTicket: number;
  topProducts: TopProduct[];
  leastSellingProducts: LeastSellingProduct[];
  paymentBreakdown: PaymentMethodBreakdown[];
  hourlyMovement: HourlyMetric[];
  comparison: PeriodComparison;
  estimatedProductCost: number;
  estimatedGrossProfit: number;
  totalExpenses: number;
  estimatedNetProfit: number;
}

export interface CartItem {
  cartItemId: string;
  product: Product;
  quantity: number;
  notes: string;
  selectedOptions: {
    groupId: string;
    groupName: string;
    option: CustomizationOption;
  }[];
}

export interface StoreSettings {
  storeName: string;
  subtitle?: string | null;
  isAcceptingOrders: boolean;
  themePreset?: string;
  updatedAt: string;
}

export interface CreateOrderPayload {
  tableId: number;
  customerName: string;
  notes: string | null;
  paymentMethod?: PaymentMethod | null;
  consumptionType: ConsumptionType;
  items: {
    productId: string;
    quantity: number;
    notes: string | null;
    customizationOptionIds: string[];
  }[];
}
