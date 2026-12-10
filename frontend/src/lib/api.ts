/**
 * StockSense API Client & Shared Types
 * 
 * Supports dual-mode authentication:
 * 1. Clerk session token (Bearer token from Clerk useAuth)
 * 2. Local development JWT token (from localStorage 'stocksense_token')
 */

import {
  demoStore,
  isDemoModeActive,
  setDemoModeActive,
  DEMO_SETTINGS,
  DEMO_MEMBERS,
} from "./demo-store";
import { downloadInvoicePdf as downloadInvoicePdfHelper } from "./pdf-generator";

// In Vercel, the backend is exposed through the root-level /api rewrite.
// Keep NEXT_PUBLIC_API_URL as an override for local development or a separate API host.
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

// Auth & Tenant Context
export interface UserProfile {
  id: string;
  clerk_user_id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface TenantContext {
  tenant_id: string;
  tenant_name: string;
  plan_tier: string;
  role: "OWNER" | "CASHIER";
}

export interface CurrentPrincipal {
  user: UserProfile;
  active_tenant?: TenantContext;
  available_tenants: TenantContext[];
  is_platform_admin?: boolean;
}

export interface TenantSettings {
  currency: string;
  tax_label: string;
  tax_rate: number;
  tax_inclusive: boolean;
  invoice_prefix: string;
  timezone: string;
}

export interface TenantMember {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: "OWNER" | "CASHIER";
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  created_at: string;
  product_count?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active: boolean;
  product_count?: number;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  category_id: string;
  category_name?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  unit_price: number;
  cost_price?: number | null; // Masked for Cashiers (Decision D4)
  stock_quantity: number;
  reorder_threshold: number;
  is_active: boolean;
  stock_status: "in_stock" | "low_stock" | "out_of_stock";
  created_at: string;
  updated_at: string;
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  product_name?: string | null;
  sku?: string | null;
  movement_type: "SALE" | "RESTOCK" | "ADJUSTMENT" | "RETURN";
  quantity_delta: number;
  quantity_after: number;
  reason?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface StockAlert {
  id: string;
  product_id: string;
  product_name?: string | null;
  sku?: string | null;
  current_stock: number;
  reorder_threshold: number;
  alert_type: string;
  is_resolved: boolean;
  created_at: string;
  resolved_at?: string | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
  line_discount: number;
}

export interface SaleItem {
  id: string;
  product_id: string;
  product_name_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  unit_price_at_sale: number;
  unit_cost_at_sale?: number | null;
  line_discount: number;
  line_total: number;
}

export interface SaleTransaction {
  id: string;
  invoice_number: string;
  cashier_id: string;
  cashier_name?: string | null;
  status: "COMPLETED" | "REFUNDED" | "VOIDED";
  kind: "SALE" | "REFUND";
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total_amount: number;
  payment_method: "CASH" | "CARD" | "UPI";
  tax_rate_snapshot: number;
  tax_inclusive_snapshot: boolean;
  customer_name?: string | null;
  created_at: string;
  items?: SaleItem[];
}

export interface DashboardSummary {
  today_revenue: number;
  today_transactions_count: number;
  current_month_revenue: number;
  mom_revenue_growth_pct?: number | null;
  is_new_revenue_baseline: boolean;
  inventory_valuation_retail: number;
  inventory_valuation_cost?: number | null;
  active_low_stock_alerts_count: number;
  total_products_count: number;
}

export interface SalesTrendPoint {
  bucket: string;
  revenue: number;
  transaction_count: number;
  units_sold: number;
}

export interface DeadStockItem {
  product_id: string;
  name: string;
  sku: string;
  category_name?: string | null;
  classification: "NEVER_SOLD" | "NO_RECENT_SALES" | "INSUFFICIENT_HISTORY";
  stock_quantity: number;
  unit_cost?: number | null;
  unit_price: number;
  capital_locked: number;
  capital_basis: string;
  days_since_last_sale?: number | null;
  last_sale_date?: string | null;
}

export interface TopProductItem {
  product_id: string;
  name: string;
  sku: string;
  category_name?: string | null;
  units_sold: number;
  revenue: number;
  revenue_share_pct: number;
  gross_margin_pct?: number | null;
}

export interface CategoryPerformanceItem {
  category_id: string;
  name: string;
  units_sold: number;
  revenue: number;
  product_count: number;
  revenue_share_pct: number;
}

export interface RevenueComparison {
  period_a_label: string;
  period_a_revenue: number;
  period_b_label: string;
  period_b_revenue: number;
  absolute_change: number;
  change_pct?: number | null;
  is_new: boolean;
}

export interface RecentActivityItem {
  id: string;
  timestamp: string;
  type: "SALE" | "REFUND" | "ALERT" | "AUDIT";
  title: string;
  description: string;
  amount?: number | null;
  actor_name?: string | null;
}

export interface PlatformHealth {
  status: string;
  database_connected: boolean;
  version: string;
  total_tenants: number;
  active_tenants: number;
  total_users: number;
  total_platform_revenue?: number;
  total_platform_transactions?: number;
  total_platform_products?: number;
}

export interface AdminTenantItem {
  id: string;
  business_name: string;
  plan_tier: string;
  status: string;
  created_at: string;
  users_count: number;
  members_count?: number;
  products_count: number;
  sales_count: number;
  total_revenue?: number;
  net_revenue?: number;
  total_refunds?: number;
  average_order_value?: number;
  currency?: string;
  low_stock_count?: number;
}

export interface AdminMemberSummary {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

export interface AdminTopProductSummary {
  name: string;
  sku: string;
  units_sold: number;
  revenue: number;
}

export interface AdminSaleSummary {
  id: string;
  invoice_number: string;
  created_at: string;
  total_amount: number;
  status: string;
  payment_method: string;
  customer_name?: string | null;
}

export interface AdminTenantDetail {
  id: string;
  business_name: string;
  plan_tier: string;
  status: string;
  created_at: string;
  currency: string;
  tax_label: string;
  tax_rate: number;
  invoice_prefix: string;
  address?: string | null;
  phone?: string | null;
  gstin_or_tax_id?: string | null;
  total_revenue: number;
  net_revenue: number;
  total_refunds: number;
  total_transactions: number;
  average_order_value: number;
  products_count: number;
  users_count: number;
  members: AdminMemberSummary[];
  top_products: AdminTopProductSummary[];
  recent_sales: AdminSaleSummary[];
}

// Token & Session Storage
export function getLocalToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("stocksense_token");
}

export function setLocalToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("stocksense_token", token);
}

export function removeLocalToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("stocksense_token");
  localStorage.removeItem("stocksense_active_tenant");
}

export function getSelectedTenantId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("stocksense_active_tenant");
}

export function setSelectedTenantId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("stocksense_active_tenant", id);
}

async function handleDemoEndpoint<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const [path, queryString] = endpoint.split("?");
  const query = new URLSearchParams(queryString || "");
  let body: any = null;
  if (options.body && typeof options.body === "string") {
    try {
      body = JSON.parse(options.body);
    } catch {}
  }

  // Auth endpoints
  if (path === "/auth/login") {
    return (await demoStore.login(body?.email || "rakeshpatel@walkmart.com")) as unknown as T;
  }
  if (path === "/auth/register") {
    return (await demoStore.login(body?.email || "rakeshpatel@walkmart.com")) as unknown as T;
  }
  if (path === "/auth/me") {
    return (await demoStore.getMe()) as unknown as T;
  }
  if (path === "/auth/onboard") {
    return (await demoStore.getMe()).active_tenant as unknown as T;
  }

  // Business endpoints
  if (path === "/business/tenants") {
    return (await demoStore.getMe()).available_tenants as unknown as T;
  }
  if (path === "/business/settings") {
    return DEMO_SETTINGS as unknown as T;
  }
  if (path === "/business/members") {
    return DEMO_MEMBERS as unknown as T;
  }

  // Products
  if (path === "/products") {
    if (method === "GET") {
      const page = Number(query.get("page") || "1");
      const size = Number(query.get("size") || "50");
      const q = query.get("q") || undefined;
      const category_id = query.get("category_id") || undefined;
      const stock_status = query.get("stock_status") || undefined;
      return (await demoStore.listProducts({ page, size, q, category_id, stock_status })) as unknown as T;
    }
  }
  if (path.startsWith("/products/") && path.endsWith("/adjust-stock")) {
    const id = path.split("/")[2];
    return (await demoStore.adjustStock(id, body?.quantity_delta || 0, body?.reason || "Adjustment")) as unknown as T;
  }
  if (path.startsWith("/products/")) {
    const id = path.split("/")[2];
    return (await demoStore.getProduct(id)) as unknown as T;
  }

  // Categories & Suppliers
  if (path === "/categories") {
    return (await demoStore.getCategories()) as unknown as T;
  }
  if (path === "/suppliers") {
    return (await demoStore.getSuppliers()) as unknown as T;
  }

  // Sales
  if (path === "/sales") {
    if (method === "GET") {
      const page = Number(query.get("page") || "1");
      const size = Number(query.get("size") || "50");
      return (await demoStore.listSales({ page, size })) as unknown as T;
    }
    if (method === "POST") {
      return (await demoStore.createSale(body)) as unknown as T;
    }
  }
  if (path.startsWith("/sales/")) {
    const id = path.split("/")[2];
    return (await demoStore.getSale(id)) as unknown as T;
  }

  // Alerts
  if (path === "/alerts") {
    return (await demoStore.getAlerts()) as unknown as T;
  }

  // Dashboard
  if (path === "/dashboard/summary") {
    return (await demoStore.getDashboardSummary()) as unknown as T;
  }
  if (path === "/dashboard/recent-activity") {
    return (await demoStore.getActivities()) as unknown as T;
  }

  // Analytics
  if (path === "/analytics/sales-trend") {
    const granularity = (query.get("granularity") || "day") as "day" | "week" | "month";
    return (await demoStore.getAnalyticsTrends(granularity)) as unknown as T;
  }
  if (path === "/analytics/revenue-comparison") {
    return {
      period_a_label: "Current Period",
      period_a_revenue: 1245800,
      period_b_label: "Previous Period",
      period_b_revenue: 1085000,
      absolute_change: 160800,
      change_pct: 14.8,
      is_new: false,
    } as unknown as T;
  }
  if (path === "/analytics/dead-stock") {
    return [] as unknown as T;
  }
  if (path === "/analytics/top-products") {
    const prods = demoStore.getDemoProducts().slice(0, 5);
    return prods.map((p: Product, idx: number) => ({
      product_id: p.id,
      name: p.name,
      sku: p.sku,
      category_name: p.category_name,
      units_sold: 450 - idx * 60,
      revenue: (450 - idx * 60) * p.unit_price,
    })) as unknown as T;
  }
  if (path === "/analytics/categories") {
    return [
      { category_id: "cat_staples", name: "Staples & Grains", units_sold: 840, revenue: 142000, product_count: 85, revenue_share_pct: 32 },
      { category_id: "cat_dairy", name: "Dairy & Eggs", units_sold: 620, revenue: 98000, product_count: 42, revenue_share_pct: 22 },
      { category_id: "cat_beverages", name: "Beverages", units_sold: 450, revenue: 76000, product_count: 55, revenue_share_pct: 17 },
      { category_id: "cat_snacks", name: "Snacks & Packaged Food", units_sold: 510, revenue: 64000, product_count: 70, revenue_share_pct: 14 },
      { category_id: "cat_household", name: "Household & Cleaning", units_sold: 290, revenue: 67000, product_count: 48, revenue_share_pct: 15 },
    ] as unknown as T;
  }

  // Admin
  if (path === "/admin/platform-health") {
    return (await demoStore.getPlatformHealth()) as unknown as T;
  }
  if (path === "/admin/tenants") {
    return (await demoStore.listTenants()) as unknown as T;
  }
  if (path.startsWith("/admin/tenants/") && path.endsWith("/details")) {
    const id = path.split("/")[3];
    return (await demoStore.getTenantDetails(id)) as unknown as T;
  }

  return {} as T;
}

// Universal API Fetcher
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // If demo mode is active, directly serve from demo store
  if (isDemoModeActive()) {
    return handleDemoEndpoint<T>(endpoint, options);
  }

  const token = getLocalToken();
  const selectedTenant = getSelectedTenantId();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (selectedTenant) {
    headers["X-Tenant-ID"] = selectedTenant;
  }

  const url = `${API_BASE_URL}${endpoint}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      let errorData: any = null;
      try {
        errorData = await response.json();
      } catch {
        // Non-JSON response
      }
      const message = errorData?.error?.message || errorData?.detail || `Request failed with status ${response.status}`;
      throw new Error(message);
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  } catch (err: any) {
    const msg = (err?.message || "").toLowerCase();
    // If backend connection fails due to network, CORS, or offline server, gracefully fall back to Demo Store
    if (
      msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("connection refused") ||
      msg.includes("load failed") ||
      msg.includes("aborted")
    ) {
      console.warn(`[StockSense] Network fetch to ${url} failed. Gracefully routing to Demo Store.`);
      setDemoModeActive(true);
      return handleDemoEndpoint<T>(endpoint, options);
    }
    throw err;
  }
}

// API Methods
export const api = {
  // Auth
  auth: {
    login: (data: { email: string; password?: string }) =>
      apiRequest<{ access_token: string; token_type: string; user: UserProfile; principal: CurrentPrincipal }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    register: (data: { email: string; password?: string; full_name: string }) =>
      apiRequest<{ access_token: string; token_type: string; user: UserProfile }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onboard: (data: { business_name: string; currency?: string; tax_rate?: number; tax_inclusive?: boolean }) =>
      apiRequest<TenantContext>("/auth/onboard", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    getMe: () => apiRequest<CurrentPrincipal>("/auth/me"),
    acceptInvitation: (token: string) =>
      apiRequest<any>("/auth/accept-invitation", {
        method: "POST",
        body: JSON.stringify({ token }),
      }),
  },

  // Business & Settings
  business: {
    getTenants: () => apiRequest<TenantContext[]>("/business/tenants"),
    getSettings: () => apiRequest<TenantSettings>("/business/settings"),
    updateSettings: (data: Partial<TenantSettings>) =>
      apiRequest<TenantSettings>("/business/settings", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    getMembers: () => apiRequest<TenantMember[]>("/business/members"),
    inviteCashier: (email: string) =>
      apiRequest<{ invitation_id: string; email: string; token: string; expires_at: string }>("/business/invite-cashier", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
  },

  // Products
  products: {
    list: (params?: { page?: number; size?: number; q?: string; category_id?: string; stock_status?: string; is_active?: boolean }) => {
      const search = new URLSearchParams();
      if (params?.page) search.set("page", params.page.toString());
      if (params?.size) search.set("size", params.size.toString());
      if (params?.q) search.set("q", params.q);
      if (params?.category_id) search.set("category_id", params.category_id);
      if (params?.stock_status) search.set("stock_status", params.stock_status);
      if (params?.is_active !== undefined) search.set("is_active", params.is_active.toString());
      return apiRequest<{ items: Product[]; total: number; page: number; size: number; pages: number }>(`/products?${search.toString()}`);
    },
    get: (id: string) => apiRequest<Product>(`/products/${id}`),
    create: (data: Partial<Product>) =>
      apiRequest<Product>("/products", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<Product>) =>
      apiRequest<Product>(`/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    deleteOrArchive: (id: string) =>
      apiRequest<{ status: "deleted" | "archived"; message: string }>(`/products/${id}`, {
        method: "DELETE",
      }),
    adjustStock: (id: string, quantity_delta: number, reason: string) =>
      apiRequest<Product>(`/products/${id}/adjust-stock`, {
        method: "POST",
        body: JSON.stringify({ quantity_delta, reason }),
      }),
    getMovements: (id: string) => apiRequest<InventoryMovement[]>(`/products/${id}/movements`),
  },

  // Categories & Suppliers
  categories: {
    list: () => apiRequest<Category[]>("/categories"),
    create: (name: string) =>
      apiRequest<Category>("/categories", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    delete: (id: string) =>
      apiRequest<{ status: string; message: string }>(`/categories/${id}`, {
        method: "DELETE",
      }),
  },
  suppliers: {
    list: () => apiRequest<Supplier[]>("/suppliers"),
    create: (data: Partial<Supplier>) =>
      apiRequest<Supplier>("/suppliers", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<Supplier>) =>
      apiRequest<Supplier>(`/suppliers/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      apiRequest<{ status: string; message: string }>(`/suppliers/${id}`, {
        method: "DELETE",
      }),
  },

  // Sales & POS
  sales: {
    create: (data: { items: { product_id: string; quantity: number; line_discount?: number }[]; payment_method: string; whole_bill_discount?: number; customer_name?: string }, idempotencyKey: string) =>
      apiRequest<SaleTransaction>("/sales", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(data),
      }),
    list: (params?: { page?: number; size?: number; from_date?: string; to_date?: string }) => {
      const search = new URLSearchParams();
      if (params?.page) search.set("page", params.page.toString());
      if (params?.size) search.set("size", params.size.toString());
      if (params?.from_date) search.set("from_date", params.from_date);
      if (params?.to_date) search.set("to_date", params.to_date);
      return apiRequest<{ items: SaleTransaction[]; total: number; page: number; size: number; pages: number }>(`/sales?${search.toString()}`);
    },
    get: (id: string) => apiRequest<SaleTransaction>(`/sales/${id}`),
    refund: (saleId: string, reason: string, restock: boolean = true) =>
      apiRequest<SaleTransaction>(`/sales/${saleId}/refund`, {
        method: "POST",
        body: JSON.stringify({ reason, restock }),
      }),
    downloadInvoicePdfUrl: (saleId: string) => {
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      const p = new URLSearchParams();
      if (token) p.set("token", token);
      if (tenantId) p.set("tenant_id", tenantId);
      const q = p.toString();
      return `${API_BASE_URL}/sales/${saleId}/invoice.pdf${q ? `?${q}` : ""}`;
    },
    downloadInvoicePdf: async (
      saleIdOrSale: string | SaleTransaction,
      invoiceNumber?: string,
      storeName?: string
    ) => {
      let sale: SaleTransaction;
      if (typeof saleIdOrSale === "string") {
        try {
          sale = await api.sales.get(saleIdOrSale);
        } catch {
          sale = {
            id: saleIdOrSale,
            invoice_number: invoiceNumber || saleIdOrSale,
            cashier_id: "usr_cashier",
            cashier_name: "Authorized Cashier",
            status: "COMPLETED",
            kind: "SALE",
            subtotal: 0,
            discount_total: 0,
            tax_total: 0,
            total_amount: 0,
            payment_method: "CASH",
            tax_rate_snapshot: 18,
            tax_inclusive_snapshot: true,
            created_at: new Date().toISOString(),
            items: [],
          };
        }
      } else {
        sale = saleIdOrSale;
      }
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      await downloadInvoicePdfHelper(sale, API_BASE_URL, token, tenantId, storeName);
    },
  },

  // Alerts
  alerts: {
    list: (resolved: boolean = false) => apiRequest<StockAlert[]>(`/alerts?resolved=${resolved}`),
    resolve: (id: string) =>
      apiRequest<StockAlert>(`/alerts/${id}/resolve`, {
        method: "POST",
      }),
  },

  // Dashboard & Analytics
  dashboard: {
    getSummary: () => apiRequest<DashboardSummary>("/dashboard/summary"),
    getActivities: () => apiRequest<RecentActivityItem[]>("/dashboard/recent-activity"),
  },
  analytics: {
    getTrends: (granularity: "day" | "week" | "month" = "day", from_date?: string, to_date?: string) => {
      const search = new URLSearchParams({ granularity });
      if (from_date) search.set("from_date", from_date);
      if (to_date) search.set("to_date", to_date);
      return apiRequest<SalesTrendPoint[]>(`/analytics/sales-trend?${search.toString()}`);
    },
    getRevenueComparison: (period_a_from: string, period_a_to: string, period_b_from: string, period_b_to: string) =>
      apiRequest<RevenueComparison>(
        `/analytics/revenue-comparison?period_a_from=${period_a_from}&period_a_to=${period_a_to}&period_b_from=${period_b_from}&period_b_to=${period_b_to}`
      ),
    getDeadStock: (days: number = 90) => apiRequest<DeadStockItem[]>(`/analytics/dead-stock?days=${days}`),
    getTopProducts: (limit: number = 10) => apiRequest<TopProductItem[]>(`/analytics/top-products?limit=${limit}`),
    getCategoryPerformance: () => apiRequest<CategoryPerformanceItem[]>("/analytics/categories"),
    getTurnover: () => apiRequest<any[]>("/analytics/inventory-turnover"),
  },

  // Reports
  reports: {
    downloadSalesCsvUrl: (fromDate: string, toDate: string) => {
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      const p = new URLSearchParams({ from_date: fromDate, to_date: toDate });
      if (token) p.set("token", token);
      if (tenantId) p.set("tenant_id", tenantId);
      return `${API_BASE_URL}/reports/sales.csv?${p.toString()}`;
    },
    downloadSalesPdfUrl: (fromDate: string, toDate: string) => {
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      const p = new URLSearchParams({ from_date: fromDate, to_date: toDate });
      if (token) p.set("token", token);
      if (tenantId) p.set("tenant_id", tenantId);
      return `${API_BASE_URL}/reports/sales.pdf?${p.toString()}`;
    },
    downloadInventoryCsvUrl: () => {
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      const p = new URLSearchParams();
      if (token) p.set("token", token);
      if (tenantId) p.set("tenant_id", tenantId);
      return `${API_BASE_URL}/reports/inventory.csv?${p.toString()}`;
    },
    downloadInventoryPdfUrl: () => {
      const token = getLocalToken();
      const tenantId = getSelectedTenantId();
      const p = new URLSearchParams();
      if (token) p.set("token", token);
      if (tenantId) p.set("tenant_id", tenantId);
      return `${API_BASE_URL}/reports/inventory.pdf?${p.toString()}`;
    },
  },

  // Admin
  admin: {
    getHealth: () => apiRequest<PlatformHealth>("/admin/platform-health"),
    listTenants: () => apiRequest<AdminTenantItem[]>("/admin/tenants"),
    getDetails: (tenantId: string) => apiRequest<AdminTenantDetail>(`/admin/tenants/${tenantId}/details`),
    updateStatus: (tenantId: string, status: "active" | "suspended", suspension_reason?: string) =>
      apiRequest<AdminTenantItem>(`/admin/tenants/${tenantId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, suspension_reason }),
      }),
  },
};
