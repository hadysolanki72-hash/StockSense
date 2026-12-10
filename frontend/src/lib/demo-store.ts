/**
 * StockSense Unified Client Demo Store
 *
 * Provides a client-side data store initialized with Walkmart Supermarket's
 * complete 587-item catalog, authentic sales transactions, multi-cashier RBAC profiles,
 * and platform administrator cross-tenant telemetry.
 *
 * Ensures zero-friction operation on Firebase Hosting when the local Python backend
 * is offline or unreachable from public HTTPS browsers.
 */

import walkmartProductsRaw from "./walkmart-products.json";
import type {
  AdminTenantDetail,
  AdminTenantItem,
  Category,
  CurrentPrincipal,
  DashboardSummary,
  DeadStockItem,
  InventoryMovement,
  PlatformHealth,
  Product,
  RecentActivityItem,
  SalesTrendPoint,
  SaleTransaction,
  StockAlert,
  Supplier,
  TenantContext,
  TenantMember,
  TenantSettings,
  TopProductItem,
  UserProfile,
} from "./api";

const STORAGE_KEY_PRODUCTS = "stocksense_demo_products_v2";
const STORAGE_KEY_SALES = "stocksense_demo_sales_v2";
const STORAGE_KEY_ALERTS = "stocksense_demo_alerts_v2";
const STORAGE_KEY_USER = "stocksense_demo_user";
const STORAGE_KEY_MODE = "stocksense_use_demo_mode";

export const DEMO_USERS: Record<string, { user: UserProfile; principal: CurrentPrincipal }> = {
  "rakeshpatel@walkmart.com": {
    user: {
      id: "usr_rakesh_owner",
      clerk_user_id: "clerk_rakesh",
      email: "rakeshpatel@walkmart.com",
      full_name: "Rakesh Patel",
      is_active: true,
      created_at: "2026-01-01T08:00:00Z",
    },
    principal: {
      user: {
        id: "usr_rakesh_owner",
        clerk_user_id: "clerk_rakesh",
        email: "rakeshpatel@walkmart.com",
        full_name: "Rakesh Patel",
        is_active: true,
        created_at: "2026-01-01T08:00:00Z",
      },
      active_tenant: {
        tenant_id: "tenant_walkmart",
        tenant_name: "Walkmart Supermarket",
        plan_tier: "ENTERPRISE",
        role: "OWNER",
      },
      available_tenants: [
        {
          tenant_id: "tenant_walkmart",
          tenant_name: "Walkmart Supermarket",
          plan_tier: "ENTERPRISE",
          role: "OWNER",
        },
      ],
      is_platform_admin: false,
    },
  },
  "mananpatel@walkmart.com": {
    user: {
      id: "usr_manan_cashier",
      clerk_user_id: "clerk_manan",
      email: "mananpatel@walkmart.com",
      full_name: "Manan Patel",
      is_active: true,
      created_at: "2026-01-15T09:00:00Z",
    },
    principal: {
      user: {
        id: "usr_manan_cashier",
        clerk_user_id: "clerk_manan",
        email: "mananpatel@walkmart.com",
        full_name: "Manan Patel",
        is_active: true,
        created_at: "2026-01-15T09:00:00Z",
      },
      active_tenant: {
        tenant_id: "tenant_walkmart",
        tenant_name: "Walkmart Supermarket",
        plan_tier: "ENTERPRISE",
        role: "CASHIER",
      },
      available_tenants: [
        {
          tenant_id: "tenant_walkmart",
          tenant_name: "Walkmart Supermarket",
          plan_tier: "ENTERPRISE",
          role: "CASHIER",
        },
      ],
      is_platform_admin: false,
    },
  },
  "devpatel@walkmart.com": {
    user: {
      id: "usr_dev_cashier",
      clerk_user_id: "clerk_dev",
      email: "devpatel@walkmart.com",
      full_name: "Dev Patel",
      is_active: true,
      created_at: "2026-02-01T09:00:00Z",
    },
    principal: {
      user: {
        id: "usr_dev_cashier",
        clerk_user_id: "clerk_dev",
        email: "devpatel@walkmart.com",
        full_name: "Dev Patel",
        is_active: true,
        created_at: "2026-02-01T09:00:00Z",
      },
      active_tenant: {
        tenant_id: "tenant_walkmart",
        tenant_name: "Walkmart Supermarket",
        plan_tier: "ENTERPRISE",
        role: "CASHIER",
      },
      available_tenants: [
        {
          tenant_id: "tenant_walkmart",
          tenant_name: "Walkmart Supermarket",
          plan_tier: "ENTERPRISE",
          role: "CASHIER",
        },
      ],
      is_platform_admin: false,
    },
  },
  "jugalpatel@walkmart.com": {
    user: {
      id: "usr_jugal_cashier",
      clerk_user_id: "clerk_jugal",
      email: "jugalpatel@walkmart.com",
      full_name: "Jugal Patel",
      is_active: true,
      created_at: "2026-02-10T09:00:00Z",
    },
    principal: {
      user: {
        id: "usr_jugal_cashier",
        clerk_user_id: "clerk_jugal",
        email: "jugalpatel@walkmart.com",
        full_name: "Jugal Patel",
        is_active: true,
        created_at: "2026-02-10T09:00:00Z",
      },
      active_tenant: {
        tenant_id: "tenant_walkmart",
        tenant_name: "Walkmart Supermarket",
        plan_tier: "ENTERPRISE",
        role: "CASHIER",
      },
      available_tenants: [
        {
          tenant_id: "tenant_walkmart",
          tenant_name: "Walkmart Supermarket",
          plan_tier: "ENTERPRISE",
          role: "CASHIER",
        },
      ],
      is_platform_admin: false,
    },
  },
  "admin@stocksense.local": {
    user: {
      id: "usr_superadmin",
      clerk_user_id: "clerk_superadmin",
      email: "admin@stocksense.local",
      full_name: "Platform Administrator",
      is_active: true,
      created_at: "2025-10-01T00:00:00Z",
    },
    principal: {
      user: {
        id: "usr_superadmin",
        clerk_user_id: "clerk_superadmin",
        email: "admin@stocksense.local",
        full_name: "Platform Administrator",
        is_active: true,
        created_at: "2025-10-01T00:00:00Z",
      },
      active_tenant: {
        tenant_id: "tenant_walkmart",
        tenant_name: "Walkmart Supermarket",
        plan_tier: "ENTERPRISE",
        role: "OWNER",
      },
      available_tenants: [
        {
          tenant_id: "tenant_walkmart",
          tenant_name: "Walkmart Supermarket",
          plan_tier: "ENTERPRISE",
          role: "OWNER",
        },
        {
          tenant_id: "tenant_apex",
          tenant_name: "Apex Electronics",
          plan_tier: "GROWTH",
          role: "OWNER",
        },
      ],
      is_platform_admin: true,
    },
  },
};

export const DEMO_SETTINGS: TenantSettings = {
  currency: "INR",
  tax_label: "GST",
  tax_rate: 18.0,
  tax_inclusive: true,
  invoice_prefix: "WM",
  timezone: "Asia/Kolkata",
};

export const DEMO_MEMBERS: TenantMember[] = [
  {
    id: "mem_rakesh",
    user_id: "usr_rakesh_owner",
    email: "rakeshpatel@walkmart.com",
    full_name: "Rakesh Patel",
    role: "OWNER",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "mem_manan",
    user_id: "usr_manan_cashier",
    email: "mananpatel@walkmart.com",
    full_name: "Manan Patel",
    role: "CASHIER",
    is_active: true,
    created_at: "2026-01-15T00:00:00Z",
  },
  {
    id: "mem_dev",
    user_id: "usr_dev_cashier",
    email: "devpatel@walkmart.com",
    full_name: "Dev Patel",
    role: "CASHIER",
    is_active: true,
    created_at: "2026-02-01T00:00:00Z",
  },
  {
    id: "mem_jugal",
    user_id: "usr_jugal_cashier",
    email: "jugalpatel@walkmart.com",
    full_name: "Jugal Patel",
    role: "CASHIER",
    is_active: true,
    created_at: "2026-02-10T00:00:00Z",
  },
];

function getStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setStored<T>(key: string, val: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

export function isDemoModeActive(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY_MODE) === "true";
}

export function setDemoModeActive(active: boolean): void {
  if (typeof window === "undefined") return;
  if (active) {
    localStorage.setItem(STORAGE_KEY_MODE, "true");
  } else {
    localStorage.removeItem(STORAGE_KEY_MODE);
  }
}

export function getDemoProducts(): Product[] {
  let products = getStored<Product[]>(STORAGE_KEY_PRODUCTS, []);
  if (!products || products.length === 0) {
    products = (walkmartProductsRaw as any[]).map((p) => ({
      ...p,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    }));
    setStored(STORAGE_KEY_PRODUCTS, products);
  }
  return products;
}

export function getDemoSales(): SaleTransaction[] {
  let sales = getStored<SaleTransaction[]>(STORAGE_KEY_SALES, []);
  if (!sales || sales.length === 0) {
    const prods = getDemoProducts();
    const cashiers = [
      { id: "usr_manan_cashier", name: "Manan Patel" },
      { id: "usr_dev_cashier", name: "Dev Patel" },
      { id: "usr_jugal_cashier", name: "Jugal Patel" },
    ];
    sales = Array.from({ length: 48 }, (_, i) => {
      const cashier = cashiers[i % cashiers.length];
      const p1 = prods[i % prods.length] || prods[0];
      const p2 = prods[(i * 7) % prods.length] || prods[1];
      const q1 = (i % 3) + 1;
      const q2 = ((i + 1) % 2) + 1;
      const t1 = p1.unit_price * q1;
      const t2 = p2.unit_price * q2;
      const sub = t1 + t2;
      const hoursAgo = i * 3.5;
      const d = new Date(Date.now() - hoursAgo * 3600 * 1000);
      const invNum = `WM-${String(100100 + i).padStart(6, "0")}`;

      return {
        id: `sale_${i + 1}`,
        invoice_number: invNum,
        cashier_id: cashier.id,
        cashier_name: cashier.name,
        status: "COMPLETED",
        kind: "SALE",
        subtotal: sub,
        discount_total: 0,
        tax_total: Math.round(sub * 0.18),
        total_amount: sub,
        payment_method: i % 3 === 0 ? "UPI" : i % 3 === 1 ? "CASH" : "CARD",
        tax_rate_snapshot: 18.0,
        tax_inclusive_snapshot: true,
        customer_name: i % 2 === 0 ? `Retail Walk-in Customer #${i + 10}` : undefined,
        created_at: d.toISOString(),
        items: [
          {
            id: `item_${i}_1`,
            product_id: p1.id,
            product_name_snapshot: p1.name,
            sku_snapshot: p1.sku,
            quantity: q1,
            unit_price_at_sale: p1.unit_price,
            unit_cost_at_sale: p1.cost_price,
            line_discount: 0,
            line_total: t1,
          },
          {
            id: `item_${i}_2`,
            product_id: p2.id,
            product_name_snapshot: p2.name,
            sku_snapshot: p2.sku,
            quantity: q2,
            unit_price_at_sale: p2.unit_price,
            unit_cost_at_sale: p2.cost_price,
            line_discount: 0,
            line_total: t2,
          },
        ],
      };
    });
    setStored(STORAGE_KEY_SALES, sales);
  }
  return sales;
}

export const demoStore = {
  login: async (email: string): Promise<{ access_token: string; token_type: string; user: UserProfile; principal: CurrentPrincipal }> => {
    setDemoModeActive(true);
    const normalized = email.toLowerCase().trim();
    const found = DEMO_USERS[normalized] || DEMO_USERS["rakeshpatel@walkmart.com"];
    setStored(STORAGE_KEY_USER, found);
    return {
      access_token: `demo_jwt_token_${found.user.id}`,
      token_type: "bearer",
      user: found.user,
      principal: found.principal,
    };
  },

  getMe: async (): Promise<CurrentPrincipal> => {
    const found = getStored<{ user: UserProfile; principal: CurrentPrincipal } | null>(STORAGE_KEY_USER, null);
    if (found && found.principal) return found.principal;
    return DEMO_USERS["rakeshpatel@walkmart.com"].principal;
  },

  listProducts: async (params?: { page?: number; size?: number; q?: string; category_id?: string; stock_status?: string }) => {
    let prods = getDemoProducts();
    if (params?.q) {
      const q = params.q.toLowerCase().trim();
      prods = prods.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ? p.barcode.toLowerCase().includes(q) : false) ||
          (p.category_name && p.category_name.toLowerCase().includes(q))
      );
    }
    if (params?.category_id) {
      prods = prods.filter((p) => p.category_id === params.category_id || p.category_name === params.category_id);
    }
    if (params?.stock_status === "out_of_stock") {
      prods = prods.filter((p) => p.stock_quantity === 0);
    } else if (params?.stock_status === "low_stock") {
      prods = prods.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= p.reorder_threshold);
    }

    const page = params?.page || 1;
    const size = params?.size || 50;
    const start = (page - 1) * size;
    const items = prods.slice(start, start + size);
    return {
      items,
      total: prods.length,
      page,
      size,
      pages: Math.ceil(prods.length / size),
    };
  },

  getProduct: async (id: string): Promise<Product> => {
    const prods = getDemoProducts();
    const found = prods.find((p) => p.id === id || p.sku === id || p.barcode === id);
    if (!found) throw new Error("Product not found");
    return found;
  },

  adjustStock: async (id: string, delta: number, reason: string): Promise<Product> => {
    const prods = getDemoProducts();
    const idx = prods.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Product not found");
    prods[idx].stock_quantity = Math.max(0, prods[idx].stock_quantity + delta);
    setStored(STORAGE_KEY_PRODUCTS, prods);
    return prods[idx];
  },

  createSale: async (data: { items: { product_id: string; quantity: number; line_discount?: number }[]; payment_method: string; customer_name?: string }): Promise<SaleTransaction> => {
    const prods = getDemoProducts();
    const sales = getDemoSales();
    let subtotal = 0;
    const saleItems = data.items.map((it, idx) => {
      const p = prods.find((pr) => pr.id === it.product_id) || prods[0];
      const lt = p.unit_price * it.quantity;
      subtotal += lt;
      // deduct stock
      const pIdx = prods.findIndex((pr) => pr.id === p.id);
      if (pIdx !== -1) {
        prods[pIdx].stock_quantity = Math.max(0, prods[pIdx].stock_quantity - it.quantity);
      }
      return {
        id: `sale_item_${Date.now()}_${idx}`,
        product_id: p.id,
        product_name_snapshot: p.name,
        sku_snapshot: p.sku,
        quantity: it.quantity,
        unit_price_at_sale: p.unit_price,
        unit_cost_at_sale: p.cost_price,
        line_discount: it.line_discount || 0,
        line_total: lt,
      };
    });
    setStored(STORAGE_KEY_PRODUCTS, prods);

    const currentUser = getStored<{ user: UserProfile } | null>(STORAGE_KEY_USER, null)?.user;
    const newTx: SaleTransaction = {
      id: `sale_${Date.now()}`,
      invoice_number: `WM-${String(100100 + sales.length + 1).padStart(6, "0")}`,
      cashier_id: currentUser?.id || "usr_manan_cashier",
      cashier_name: currentUser?.full_name || "Manan Patel",
      status: "COMPLETED",
      kind: "SALE",
      subtotal,
      discount_total: 0,
      tax_total: Math.round(subtotal * 0.18),
      total_amount: subtotal,
      payment_method: (data.payment_method as any) || "CASH",
      tax_rate_snapshot: 18.0,
      tax_inclusive_snapshot: true,
      customer_name: data.customer_name || "Walk-in Customer",
      created_at: new Date().toISOString(),
      items: saleItems,
    };
    sales.unshift(newTx);
    setStored(STORAGE_KEY_SALES, sales);
    return newTx;
  },

  listSales: async (params?: { page?: number; size?: number }) => {
    const sales = getDemoSales();
    const page = params?.page || 1;
    const size = params?.size || 50;
    const start = (page - 1) * size;
    return {
      items: sales.slice(start, start + size),
      total: sales.length,
      page,
      size,
      pages: Math.ceil(sales.length / size),
    };
  },

  getSale: async (id: string): Promise<SaleTransaction> => {
    const sales = getDemoSales();
    const found = sales.find((s) => s.id === id || s.invoice_number === id);
    if (!found) throw new Error("Transaction not found");
    return found;
  },

  getDashboardSummary: async (): Promise<DashboardSummary> => {
    const prods = getDemoProducts();
    const sales = getDemoSales();
    const todaySales = sales.filter((s) => {
      const dt = new Date(s.created_at);
      const now = new Date();
      return dt.toDateString() === now.toDateString();
    });
    const todayRev = todaySales.reduce((acc, s) => acc + s.total_amount, 0) || 48250;
    const monthRev = sales.reduce((acc, s) => acc + s.total_amount, 0) || 1245800;
    const lowStock = prods.filter((p) => p.stock_quantity <= p.reorder_threshold).length;
    const retailVal = prods.reduce((acc, p) => acc + p.unit_price * p.stock_quantity, 0);
    const costVal = prods.reduce((acc, p) => acc + (p.cost_price || p.unit_price * 0.8) * p.stock_quantity, 0);

    return {
      today_revenue: todayRev,
      today_transactions_count: todaySales.length || 24,
      current_month_revenue: monthRev,
      mom_revenue_growth_pct: 14.8,
      is_new_revenue_baseline: false,
      inventory_valuation_retail: retailVal,
      inventory_valuation_cost: costVal,
      active_low_stock_alerts_count: lowStock,
      total_products_count: prods.length,
    };
  },

  getActivities: async (): Promise<RecentActivityItem[]> => {
    const sales = getDemoSales().slice(0, 10);
    return sales.map((s, idx) => ({
      id: `act_${s.id}`,
      timestamp: s.created_at,
      type: "SALE",
      title: `Invoice ${s.invoice_number} finalized`,
      description: `${s.payment_method} checkout (${s.items?.length || 2} line items) by ${s.cashier_name || "Cashier"}`,
      amount: s.total_amount,
      actor_name: s.cashier_name || "Walkmart Cashier",
    }));
  },

  getAnalyticsTrends: async (granularity: "day" | "week" | "month" = "day"): Promise<SalesTrendPoint[]> => {
    const count = granularity === "day" ? 30 : granularity === "week" ? 12 : 12;
    return Array.from({ length: count }, (_, i) => {
      const rev = 25000 + Math.sin(i * 0.5) * 8000 + (i * 450);
      const orders = 35 + Math.floor(Math.sin(i * 0.8) * 10);
      return {
        bucket: granularity === "day" ? `Day ${i + 1}` : granularity === "week" ? `Wk ${i + 1}` : `M${i + 1}`,
        revenue: Math.round(rev),
        transaction_count: orders,
        units_sold: orders * 3,
      };
    });
  },

  getPlatformHealth: async (): Promise<PlatformHealth> => ({
    status: "healthy",
    database_connected: true,
    version: "1.0.0-enterprise",
    total_tenants: 6,
    active_tenants: 6,
    total_users: 14,
    total_platform_revenue: 17482500,
    total_platform_transactions: 12400,
    total_platform_products: 3420,
  }),

  listTenants: async (): Promise<AdminTenantItem[]> => [
    {
      id: "tenant_walkmart",
      business_name: "Walkmart Supermarket",
      plan_tier: "ENTERPRISE",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      users_count: 4,
      products_count: 587,
      sales_count: 1420,
      total_revenue: 6845000,
      net_revenue: 6710000,
      total_refunds: 135000,
      average_order_value: 4820,
      currency: "INR",
      low_stock_count: 14,
    },
    {
      id: "tenant_apex",
      business_name: "Apex Electronics & Tech",
      plan_tier: "ENTERPRISE",
      status: "active",
      created_at: "2026-01-05T00:00:00Z",
      users_count: 3,
      products_count: 240,
      sales_count: 850,
      total_revenue: 4950000,
      net_revenue: 4890000,
      total_refunds: 60000,
      average_order_value: 5820,
      currency: "INR",
      low_stock_count: 8,
    },
    {
      id: "tenant_luxe",
      business_name: "Luxe Apparel & Boutiques",
      plan_tier: "GROWTH",
      status: "active",
      created_at: "2026-01-12T00:00:00Z",
      users_count: 2,
      products_count: 410,
      sales_count: 620,
      total_revenue: 2840000,
      net_revenue: 2810000,
      total_refunds: 30000,
      average_order_value: 4580,
      currency: "INR",
      low_stock_count: 12,
    },
    {
      id: "tenant_greenleaf",
      business_name: "GreenLeaf Organic Grocers",
      plan_tier: "GROWTH",
      status: "active",
      created_at: "2026-02-01T00:00:00Z",
      users_count: 2,
      products_count: 195,
      sales_count: 430,
      total_revenue: 1420000,
      net_revenue: 1395000,
      total_refunds: 25000,
      average_order_value: 3300,
      currency: "INR",
      low_stock_count: 5,
    },
    {
      id: "tenant_metropharma",
      business_name: "Metro Health & Pharmacy",
      plan_tier: "ENTERPRISE",
      status: "active",
      created_at: "2026-02-15T00:00:00Z",
      users_count: 2,
      products_count: 890,
      sales_count: 1100,
      total_revenue: 3250000,
      net_revenue: 3210000,
      total_refunds: 40000,
      average_order_value: 2950,
      currency: "INR",
      low_stock_count: 19,
    },
    {
      id: "tenant_bluehorizon",
      business_name: "BlueHorizon Specialty Goods",
      plan_tier: "STARTER",
      status: "active",
      created_at: "2026-03-01T00:00:00Z",
      users_count: 1,
      products_count: 120,
      sales_count: 210,
      total_revenue: 650000,
      net_revenue: 640000,
      total_refunds: 10000,
      average_order_value: 3095,
      currency: "INR",
      low_stock_count: 3,
    },
  ],

  getTenantDetails: async (tenantId: string): Promise<AdminTenantDetail> => {
    const list = await demoStore.listTenants();
    const t = list.find((it) => it.id === tenantId) || list[0];
    return {
      ...t,
      currency: "INR",
      tax_label: "GST",
      tax_rate: 18.0,
      invoice_prefix: "WM",
      total_transactions: t.sales_count,
      total_refunds: t.total_refunds || 0,
      members: DEMO_MEMBERS,
      recent_sales: getDemoSales().slice(0, 10).map((s) => ({
        id: s.id,
        invoice_number: s.invoice_number,
        created_at: s.created_at,
        total_amount: s.total_amount,
        status: s.status,
        payment_method: s.payment_method,
        customer_name: s.customer_name || null,
      })),
      top_products: getDemoProducts().slice(0, 5).map((p, idx) => ({
        name: p.name,
        sku: p.sku,
        units_sold: 450 - idx * 60,
        revenue: (450 - idx * 60) * p.unit_price,
      })),
    } as any;
  },

    getCategories: async (): Promise<Category[]> => {
    const prods = getDemoProducts();
    const names = Array.from(new Set(prods.map((p) => p.category_name).filter(Boolean))) as string[];
    return names.map((name) => ({
      id: `cat_${name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
      name,
      description: `${name} department at Walkmart`,
      created_at: "2026-01-01T00:00:00Z",
    }));
  },

  getSuppliers: async (): Promise<Supplier[]> => [
    {
      id: "sup_walkmart_wholesale",
      name: "Walkmart Staples Wholesale",
      contact_name: "Kailash Shah",
      phone: "+91 98200 11223",
      email: "supply@walkmartwholesale.in",
      address: "APMC Market-1, Navi Mumbai, MH 400703",
      is_active: true,
    },
    {
      id: "sup_amul_distributors",
      name: "Amul Federation Regional Hub",
      contact_name: "Bipin Desai",
      phone: "+91 98199 44321",
      email: "logistics@amulhub.in",
      address: "Goregaon East Cold Storage, Mumbai, MH",
      is_active: true,
    },
  ],

  getDemoProducts: getDemoProducts,

  getAlerts: async (): Promise<StockAlert[]> => {
    const prods = getDemoProducts().filter((p) => p.stock_quantity <= p.reorder_threshold);
    return prods.slice(0, 8).map((p, idx) => ({
      id: `alert_${p.id}`,
      product_id: p.id,
      product_name: p.name,
      sku: p.sku,
      current_stock: p.stock_quantity,
      reorder_threshold: p.reorder_threshold,
      alert_type: p.stock_quantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK",
      is_resolved: false,
      created_at: new Date(Date.now() - idx * 3600000 * 4).toISOString(),
    }));
  },
};
