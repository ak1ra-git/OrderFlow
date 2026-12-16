import {
  Category,
  CreateOrderPayload,
  CustomizationGroup,
  DiningTable,
  Expense,
  FinancialSummary,
  MenuResponse,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  StoreSettings,
  TableArea,
} from "@/types/orderflow";
import { getTimezoneOffsetMinutes } from "@/lib/format";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:5079";

const TOKEN_STORAGE_KEY = "orderflow_admin_token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!reqHeaders.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    reqHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAdminToken();
    if (!token) {
      throw new ApiError("Sessão administrativa expirada.", 401);
    }
    reqHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
    cache: "no-store",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearAdminToken();
    }
    const message = data?.error || data?.title || "Erro ao comunicar com o servidor.";
    throw new ApiError(message, response.status);
  }

  return data as T;
}

// Public endpoints
export const publicApi = {
  getStoreSettings: () => request<StoreSettings>("/api/store"),
  getTables: () => request<DiningTable[]>("/api/tables"),
  getMenu: () => request<MenuResponse>("/api/menu"),
  createOrder: (payload: CreateOrderPayload) =>
    request<Order>("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

// Admin auth
export const authApi = {
  login: async (password: string) => {
    const res = await request<{ token: string; expiresAt: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    setAdminToken(res.token);
    return res;
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    const res = await request<{ token: string; expiresAt: string }>("/api/auth/change-password", {
      method: "POST",
      auth: true,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setAdminToken(res.token);
    return res;
  },
  me: () => request<{ authenticated: boolean; role: string }>("/api/auth/me", { auth: true }),
};

export interface OrdersFilter {
  fromDate?: string;
  toDate?: string;
  status?: OrderStatus | "";
  paymentStatus?: PaymentStatus | "";
  paymentMethod?: PaymentMethod | "";
  tableId?: number | "";
  search?: string;
}

export interface UpsertTablePayload {
  number: number;
  name: string;
  area: TableArea;
  isActive: boolean;
}

export interface UpsertCategoryPayload {
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface UpsertProductPayload {
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  costPrice: number;
  imageUrl: string | null;
  isAvailable: boolean;
  displayOrder: number;
  customizationGroupIds: string[];
}

export interface UpsertCustomizationGroupPayload {
  name: string;
  description: string | null;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  displayOrder: number;
  isActive: boolean;
  options: {
    id?: string | null;
    name: string;
    priceDelta: number;
    isAvailable: boolean;
    displayOrder: number;
  }[];
}

export interface UpsertExpensePayload {
  description: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
}

async function downloadAuthenticatedFile(path: string, fallbackName: string): Promise<void> {
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Sessão administrativa expirada.", 401);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401) clearAdminToken();
    throw new ApiError("Não foi possível exportar o arquivo.", response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
  const fileName = match ? match[1].replace(/['"]/g, "") : fallbackName;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// Admin endpoints
export const adminApi = {
  updateStoreSettings: (payload: {
    storeName: string;
    subtitle: string | null;
    isAcceptingOrders: boolean;
    themePreset?: string;
  }) =>
    request<StoreSettings>("/api/admin/store", {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  uploadProductImage: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string; storage: string }>("/api/admin/uploads/image", {
      method: "POST",
      auth: true,
      body: form,
    });
  },
  downloadBackupJson: () =>
    downloadAuthenticatedFile("/api/admin/backup/export", "orderflow-backup.json"),
  downloadOrdersCsv: (filters: OrdersFilter = {}) => {
    const params = new URLSearchParams();
    if (filters.fromDate) params.set("fromDate", filters.fromDate);
    if (filters.toDate) params.set("toDate", filters.toDate);
    if (filters.status) params.set("status", filters.status);
    if (filters.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    if (filters.tableId) params.set("tableId", String(filters.tableId));
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    params.set("tzOffsetMinutes", String(getTimezoneOffsetMinutes()));
    return downloadAuthenticatedFile(
      `/api/admin/orders/export-csv?${params.toString()}`,
      "pedidos-orderflow.csv"
    );
  },
  getOrders: (filters: OrdersFilter = {}) => {
    const params = new URLSearchParams();
    if (filters.fromDate) params.set("fromDate", filters.fromDate);
    if (filters.toDate) params.set("toDate", filters.toDate);
    if (filters.status) params.set("status", filters.status);
    if (filters.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    if (filters.tableId) params.set("tableId", String(filters.tableId));
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    params.set("tzOffsetMinutes", String(getTimezoneOffsetMinutes()));
    return request<Order[]>(`/api/admin/orders?${params.toString()}`, { auth: true });
  },
  updateOrderStatus: (id: string, status: OrderStatus) =>
    request<Order>(`/api/admin/orders/${id}/status`, {
      method: "PATCH",
      auth: true,
      body: JSON.stringify({ status }),
    }),
  cancelOrder: (id: string, reason: string) =>
    request<Order>(`/api/admin/orders/${id}/cancel`, {
      method: "POST",
      auth: true,
      body: JSON.stringify({ reason }),
    }),
  updatePaymentStatus: (
    id: string,
    paymentStatus: PaymentStatus,
    paymentMethod?: PaymentMethod
  ) =>
    request<Order>(`/api/admin/orders/${id}/payment`, {
      method: "PATCH",
      auth: true,
      body: JSON.stringify({ paymentStatus, paymentMethod: paymentMethod ?? null }),
    }),
  getFinancialSummary: (fromDate?: string, toDate?: string) => {
    const params = new URLSearchParams();
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    params.set("tzOffsetMinutes", String(getTimezoneOffsetMinutes()));
    return request<FinancialSummary>(`/api/admin/reports/financial?${params.toString()}`, {
      auth: true,
    });
  },

  // Tables config
  getTables: () => request<DiningTable[]>("/api/admin/tables", { auth: true }),
  createTable: (payload: UpsertTablePayload) =>
    request<DiningTable>("/api/admin/tables", {
      method: "POST",
      auth: true,
      body: JSON.stringify(payload),
    }),
  updateTable: (id: number, payload: UpsertTablePayload) =>
    request<DiningTable>(`/api/admin/tables/${id}`, {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  toggleTable: (id: number) =>
    request<DiningTable>(`/api/admin/tables/${id}/toggle`, {
      method: "PATCH",
      auth: true,
    }),
  deleteTable: (id: number) =>
    request<void>(`/api/admin/tables/${id}`, {
      method: "DELETE",
      auth: true,
    }),

  // Expenses
  getExpenses: (fromDate?: string, toDate?: string) => {
    const params = new URLSearchParams();
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    return request<Expense[]>(`/api/admin/expenses?${params.toString()}`, { auth: true });
  },
  createExpense: (payload: UpsertExpensePayload) =>
    request<Expense>("/api/admin/expenses", {
      method: "POST",
      auth: true,
      body: JSON.stringify(payload),
    }),
  updateExpense: (id: string, payload: UpsertExpensePayload) =>
    request<Expense>(`/api/admin/expenses/${id}`, {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  deleteExpense: (id: string) =>
    request<void>(`/api/admin/expenses/${id}`, {
      method: "DELETE",
      auth: true,
    }),

  // Menu config
  getCategories: () => request<Category[]>("/api/admin/categories", { auth: true }),
  createCategory: (payload: UpsertCategoryPayload) =>
    request<Category>("/api/admin/categories", {
      method: "POST",
      auth: true,
      body: JSON.stringify(payload),
    }),
  updateCategory: (id: string, payload: UpsertCategoryPayload) =>
    request<Category>(`/api/admin/categories/${id}`, {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    request<void>(`/api/admin/categories/${id}`, {
      method: "DELETE",
      auth: true,
    }),

  getProducts: () => request<Product[]>("/api/admin/products", { auth: true }),
  createProduct: (payload: UpsertProductPayload) =>
    request<Product>("/api/admin/products", {
      method: "POST",
      auth: true,
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: UpsertProductPayload) =>
    request<Product>(`/api/admin/products/${id}`, {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  toggleProductAvailability: (id: string) =>
    request<Product>(`/api/admin/products/${id}/availability`, {
      method: "PATCH",
      auth: true,
    }),
  deleteProduct: (id: string) =>
    request<void>(`/api/admin/products/${id}`, {
      method: "DELETE",
      auth: true,
    }),

  getCustomizations: () =>
    request<CustomizationGroup[]>("/api/admin/customizations", { auth: true }),
  createCustomizationGroup: (payload: UpsertCustomizationGroupPayload) =>
    request<CustomizationGroup>("/api/admin/customizations", {
      method: "POST",
      auth: true,
      body: JSON.stringify(payload),
    }),
  updateCustomizationGroup: (id: string, payload: UpsertCustomizationGroupPayload) =>
    request<CustomizationGroup>(`/api/admin/customizations/${id}`, {
      method: "PUT",
      auth: true,
      body: JSON.stringify(payload),
    }),
  deleteCustomizationGroup: (id: string) =>
    request<void>(`/api/admin/customizations/${id}`, {
      method: "DELETE",
      auth: true,
    }),
};
