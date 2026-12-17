/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Full Cloud-Synced Storage & Atomic Commerce Engine
 */

import {
  Store,
  Category,
  Brand,
  Product,
  ProductReview,
  Branch,
  StockTransfer,
  Customer,
  Order,
  OrderStatus,
  Invoice,
  CashierShift,
  Supplier,
  PurchaseOrder,
  StockCountSession,
  ReturnRecord,
  DeliveryRecord,
  Coupon,
  Offer,
  Expense,
  User,
  AuditLog,
  AppSettings,
  InventoryMovement,
  InventoryMovementType,
  CustomAttributeDefinition,
  StoreId,
  HeldPOSCart,
  OfflinePOSInvoice,
  RestockAlert,
  Poll,
  MagazineArticle,
} from '../types';

import {
  INITIAL_STORES,
  INITIAL_CATEGORIES,
  INITIAL_BRANDS,
  INITIAL_PRODUCTS,
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_COUPONS,
  INITIAL_OFFERS,
  INITIAL_EXPENSES,
  INITIAL_USERS,
  DEFAULT_SETTINGS,
  INITIAL_POLLS,
  INITIAL_ARTICLES,
} from '../data/initialData';
import { supabase, isSupabaseConfigured } from './supabase';
import { UserRole } from '../types/auth';

const KEYS = {
  STORES: 'albasha_stores_v1',
  CATEGORIES: 'albasha_categories_v1',
  BRANDS: 'albasha_brands_v1',
  PRODUCTS: 'albasha_products_v1',
  REVIEWS: 'albasha_reviews_v1',
  BRANCHES: 'albasha_branches_v1',
  STOCK_TRANSFERS: 'albasha_stock_transfers_v1',
  INVENTORY_MOVEMENTS: 'albasha_movements_v1',
  CUSTOMERS: 'albasha_customers_v1',
  ORDERS: 'albasha_orders_v1',
  INVOICES: 'albasha_invoices_v1',
  SHIFTS: 'albasha_shifts_v1',
  ACTIVE_SHIFT_ID: 'albasha_active_shift_id_v1',
  SUPPLIERS: 'albasha_suppliers_v1',
  PURCHASE_ORDERS: 'albasha_po_v1',
  STOCK_COUNTS: 'albasha_stock_counts_v1',
  RETURNS: 'albasha_returns_v1',
  DELIVERIES: 'albasha_deliveries_v1',
  COUPONS: 'albasha_coupons_v1',
  OFFERS: 'albasha_offers_v1',
  EXPENSES: 'albasha_expenses_v1',
  USERS: 'albasha_users_v1',
  CURRENT_USER_ID: 'albasha_current_user_v1',
  AUDIT_LOGS: 'albasha_audit_logs_v1',
  SETTINGS: 'albasha_settings_v1',
  CUSTOM_ATTRIBUTES: 'albasha_custom_attributes_v1',
  PROCESSED_OPS: 'albasha_processed_ops_v1',
  WISHLIST: 'albasha_wishlist_v1',
  HELD_CARTS: 'albasha_pos_held_carts_v1',
  OFFLINE_POS_QUEUE: 'albasha_pos_offline_queue_v1',
  RESTOCK_ALERTS: 'albasha_restock_alerts_v1',
  POLLS: 'albasha_polls_v1',
  POLL_VOTES: 'albasha_poll_votes_v1',
  ARTICLES: 'albasha_articles_v1',
  COMPARE: 'albasha_compare_v1',
};

const INITIAL_BRANCHES: Branch[] = [
  {
    id: 'branch-khor',
    nameAr: 'المركز الرئيسي - خور مكسر',
    code: 'ADN-KHM',
    city: 'عدن',
    address: 'خور مكسر - الشارع الرئيسي',
    phone: '777313313',
    isDefault: true,
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'branch-mansoura',
    nameAr: 'فرع ومستودع المنصورة',
    code: 'ADN-MNS',
    city: 'عدن',
    address: 'المنصورة - شارع التسعين',
    phone: '777313314',
    isDefault: false,
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'branch-crater',
    nameAr: 'فرع كريتر التجاري',
    code: 'ADN-CRT',
    city: 'عدن',
    address: 'كريتر - سوق الطويل',
    phone: '777313315',
    isDefault: false,
    active: true,
    createdAt: '2026-01-01',
  },
];

function getJSON<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    if (!item) return fallback;
    return JSON.parse(item);
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return fallback;
  }
}

function setJSON<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (err) {
    console.error(`Error saving ${key} to storage:`, err);
  }
}

/**
 * Deeply sanitizes any object for cloud JSONB storage (strips undefined values)
 */
export function sanitizeForCloud(val: any): any {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.filter((item) => item !== undefined).map((item) => sanitizeForCloud(item));
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(val)) {
    if (value !== undefined) {
      clean[key] = sanitizeForCloud(value);
    }
  }
  return clean;
}

export const sanitizeForFirestore = sanitizeForCloud;

function mergeCloudDocs<T extends { id: string }>(local: T[], cloud: T[], preferCloud = true): T[] {
  const map = new Map<string, T>();
  if (preferCloud) {
    for (const item of local) map.set(item.id, item);
    for (const item of cloud) map.set(item.id, item);
  } else {
    for (const item of cloud) map.set(item.id, item);
    for (const item of local) if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

async function withAuthenticatedCloud(
  fn: (client: NonNullable<typeof supabase>, uid: string) => Promise<void>
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return;
    await fn(supabase, uid);
  } catch (e) {
    console.warn('Cloud sync notice:', e);
  }
}

async function withPublicCloud(fn: (client: NonNullable<typeof supabase>) => Promise<void>): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await fn(supabase);
  } catch (e) {
    console.warn('Cloud sync notice:', e);
  }
}

async function cloudFetchDataList<T>(table: string, limitCount = 250): Promise<T[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase.from(table).select('data').limit(limitCount);
    if (error) {
      console.warn(`Supabase fetch warning (${table}):`, error.message);
      return [];
    }
    return (data || []).map((r: { data: T }) => r.data).filter(Boolean);
  } catch (e) {
    console.warn(`Supabase fetch error (${table}):`, e);
    return [];
  }
}

export class StorageService {
  private static isSyncingWithCloud = false;

  // ==========================================================
  // Supabase Cloud Sync Engine (All Operational Tables)
  // ==========================================================
  static async syncWithCloud(realRole?: UserRole | null): Promise<void> {
    if (this.isSyncingWithCloud || !supabase || !isSupabaseConfigured) return;
    this.isSyncingWithCloud = true;
    try {
      const canManageCatalog = realRole === 'owner' || realRole === 'admin';
      const canReadOrders =
        realRole === 'owner' || realRole === 'admin' || realRole === 'cashier' || realRole === 'delivery';
      const canReadPosData = realRole === 'owner' || realRole === 'admin' || realRole === 'cashier';
      const canReadInventory =
        realRole === 'owner' || realRole === 'admin' || realRole === 'inventory_manager' || realRole === 'cashier';
      const canReadAdminOps = realRole === 'owner' || realRole === 'admin';

      // 1. Global Settings (app_settings/global)
      try {
        const { data: settingsRow } = await supabase
          .from('app_settings')
          .select('data')
          .eq('id', 'global')
          .maybeSingle();
        if (settingsRow?.data) {
          setJSON(KEYS.SETTINGS, { ...this.getSettings(), ...(settingsRow.data as AppSettings) });
        } else if (canManageCatalog) {
          await supabase.from('app_settings').upsert({
            id: 'global',
            data: sanitizeForCloud({ ...this.getSettings(), updatedAt: new Date().toISOString() }),
            updated_at: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn('Settings cloud sync notice:', e);
      }

      // 1B. Stores
      try {
        const cloudStores = await cloudFetchDataList<Store>('stores', 20);
        if (cloudStores.length > 0) {
          setJSON(KEYS.STORES, mergeCloudDocs(this.getStores(), cloudStores));
        } else if (canManageCatalog) {
          const rows = this.getStores().map((s) => ({
            id: s.id,
            data: sanitizeForCloud(s),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('stores').upsert(rows);
        }
      } catch (e) {
        console.warn('Stores cloud sync notice:', e);
      }

      // 2. Public Products Catalog
      try {
        const cloudProds = await cloudFetchDataList<Product>('products', 250);
        if (cloudProds.length > 0) {
          setJSON(KEYS.PRODUCTS, cloudProds);
        } else if (canManageCatalog) {
          const rows = this.getProducts().map((p) => ({
            id: p.id,
            store_id: p.storeId,
            status: p.status || 'active',
            stock: p.stock ?? 0,
            data: sanitizeForCloud(p),
            updated_at: p.updatedAt || new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('products').upsert(rows);
        }
      } catch (e) {
        console.warn('Products cloud sync notice:', e);
      }

      // 3. Public Coupons & Offers
      try {
        const cloudCoupons = await cloudFetchDataList<Coupon>('coupons', 100);
        if (cloudCoupons.length > 0) {
          setJSON(KEYS.COUPONS, cloudCoupons);
        } else if (canManageCatalog) {
          const rows = this.getCoupons().map((c) => ({
            id: c.id,
            active: c.active ?? true,
            data: sanitizeForCloud(c),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('coupons').upsert(rows);
        }
      } catch (e) {
        console.warn('Coupons cloud sync notice:', e);
      }

      try {
        const cloudOffers = await cloudFetchDataList<Offer>('offers', 50);
        if (cloudOffers.length > 0) {
          setJSON(KEYS.OFFERS, cloudOffers);
        } else if (canManageCatalog) {
          const rows = this.getOffers().map((o) => ({
            id: o.id,
            active: o.active ?? true,
            data: sanitizeForCloud(o),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('offers').upsert(rows);
        }
      } catch (e) {
        console.warn('Offers cloud sync notice:', e);
      }

      // 3B. Public Polls & Magazine Articles
      try {
        const cloudPolls = await cloudFetchDataList<Poll>('polls', 30);
        if (cloudPolls.length > 0) {
          setJSON(KEYS.POLLS, cloudPolls);
        } else if (canManageCatalog) {
          const rows = this.getPolls().map((p) => ({
            id: p.id,
            active: p.active ?? true,
            data: sanitizeForCloud(p),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('polls').upsert(rows);
        }
      } catch (e) {
        console.warn('Polls cloud sync notice:', e);
      }

      try {
        const cloudArticles = await cloudFetchDataList<MagazineArticle>('articles', 50);
        if (cloudArticles.length > 0) {
          setJSON(KEYS.ARTICLES, cloudArticles);
        } else if (canManageCatalog) {
          const rows = this.getArticles().map((a) => ({
            id: a.id,
            active: a.active ?? true,
            data: sanitizeForCloud(a),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('articles').upsert(rows);
        }
      } catch (e) {
        console.warn('Articles cloud sync notice:', e);
      }

      // 4. Public Product Reviews
      try {
        const cloudReviews = await cloudFetchDataList<ProductReview>('reviews', 250);
        if (cloudReviews.length > 0) {
          setJSON(KEYS.REVIEWS, mergeCloudDocs(this.getAllReviews(), cloudReviews));
        }
      } catch (e) {
        console.warn('Reviews cloud sync notice:', e);
      }

      // 5. Orders & Deliveries (Owner, Admin, Cashier, Delivery)
      if (canReadOrders) {
        const cloudOrders = await cloudFetchDataList<Order>('orders', 200);
        if (cloudOrders.length > 0) {
          setJSON(KEYS.ORDERS, mergeCloudDocs(this.getOrders(), cloudOrders));
        }

        const cloudDeliveries = await cloudFetchDataList<DeliveryRecord>('deliveries', 200);
        if (cloudDeliveries.length > 0) {
          setJSON(KEYS.DELIVERIES, mergeCloudDocs(this.getDeliveries(), cloudDeliveries));
        }
      }

      // 6. POS Invoices, Customers & Shifts (Owner, Admin, Cashier)
      if (canReadPosData) {
        const cloudInvs = await cloudFetchDataList<Invoice>('invoices', 200);
        if (cloudInvs.length > 0) {
          setJSON(KEYS.INVOICES, mergeCloudDocs(this.getInvoices(), cloudInvs));
        }

        const cloudCusts = await cloudFetchDataList<Customer>('customers', 250);
        if (cloudCusts.length > 0) {
          setJSON(KEYS.CUSTOMERS, mergeCloudDocs(this.getCustomers(), cloudCusts));
        } else if (canManageCatalog) {
          const rows = this.getCustomers().map((c) => ({
            id: c.id,
            phone: c.phone || '',
            data: sanitizeForCloud(c),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('customers').upsert(rows);
        }

        const cloudShifts = await cloudFetchDataList<CashierShift>('shifts', 100);
        if (cloudShifts.length > 0) {
          setJSON(KEYS.SHIFTS, mergeCloudDocs(this.getShifts(), cloudShifts));
        }
      }

      // 7. Inventory Movements, Branches, Stock Counts & Transfers
      if (canReadInventory) {
        const cloudMovs = await cloudFetchDataList<InventoryMovement>('inventory_movements', 250);
        if (cloudMovs.length > 0) {
          setJSON(KEYS.INVENTORY_MOVEMENTS, mergeCloudDocs(this.getInventoryMovements(), cloudMovs));
        }

        const cloudCounts = await cloudFetchDataList<StockCountSession>('stock_counts', 100);
        if (cloudCounts.length > 0) {
          setJSON(KEYS.STOCK_COUNTS, mergeCloudDocs(this.getStockCounts(), cloudCounts));
        }

        const cloudBranches = await cloudFetchDataList<Branch>('branches', 50);
        if (cloudBranches.length > 0) {
          setJSON(KEYS.BRANCHES, cloudBranches);
        } else if (canManageCatalog) {
          const rows = this.getBranches().map((b) => ({
            id: b.id,
            data: sanitizeForCloud(b),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('branches').upsert(rows);
        }

        const cloudTransfers = await cloudFetchDataList<StockTransfer>('stock_transfers', 150);
        if (cloudTransfers.length > 0) {
          setJSON(KEYS.STOCK_TRANSFERS, mergeCloudDocs(this.getStockTransfers(), cloudTransfers));
        }
      }

      // 8. Admin ERP Tables (Suppliers, Purchase Orders, Returns, Expenses, Audit Logs)
      if (canReadAdminOps) {
        const cloudSups = await cloudFetchDataList<Supplier>('suppliers', 150);
        if (cloudSups.length > 0) {
          setJSON(KEYS.SUPPLIERS, cloudSups);
        } else {
          const rows = this.getSuppliers().map((s) => ({
            id: s.id,
            data: sanitizeForCloud(s),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('suppliers').upsert(rows);
        }

        const cloudPos = await cloudFetchDataList<PurchaseOrder>('purchase_orders', 150);
        if (cloudPos.length > 0) {
          setJSON(KEYS.PURCHASE_ORDERS, mergeCloudDocs(this.getPurchaseOrders(), cloudPos));
        } else {
          const rows = this.getPurchaseOrders().map((po) => ({
            id: po.id,
            store_id: po.storeId || '',
            status: po.status || 'draft',
            data: sanitizeForCloud(po),
            updated_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('purchase_orders').upsert(rows);
        }

        const cloudRets = await cloudFetchDataList<ReturnRecord>('returns', 150);
        if (cloudRets.length > 0) {
          setJSON(KEYS.RETURNS, mergeCloudDocs(this.getReturns(), cloudRets));
        }

        const cloudExps = await cloudFetchDataList<Expense>('expenses', 200);
        if (cloudExps.length > 0) {
          setJSON(KEYS.EXPENSES, mergeCloudDocs(this.getExpenses(), cloudExps));
        } else {
          const rows = this.getExpenses().map((e) => ({
            id: e.id,
            store_id: e.storeId || '',
            data: sanitizeForCloud(e),
            created_at: new Date().toISOString(),
          }));
          if (rows.length > 0) await supabase.from('expenses').upsert(rows);
        }

        const cloudLogs = await cloudFetchDataList<AuditLog>('audit_logs', 200);
        if (cloudLogs.length > 0) {
          setJSON(KEYS.AUDIT_LOGS, mergeCloudDocs(this.getAuditLogs(), cloudLogs));
        }
      }
    } catch (err) {
      console.warn('Supabase initial sync notice:', err);
    } finally {
      this.isSyncingWithCloud = false;
    }
  }

  static async syncWithFirestore(realRole?: UserRole | null): Promise<void> {
    return this.syncWithCloud(realRole);
  }

  static subscribeToRealtimeUpdates(
    realRole?: UserRole | null,
    onProductChange?: () => void,
    onOrderChange?: () => void
  ): () => void {
    if (!supabase || !isSupabaseConfigured) return () => {};

    const canReadOrders =
      realRole === 'owner' || realRole === 'admin' || realRole === 'cashier' || realRole === 'delivery';
    const canReadInvoices = realRole === 'owner' || realRole === 'admin' || realRole === 'cashier';

    const reloadTable = async (table: string, key: string, cb?: () => void) => {
      const items = await cloudFetchDataList<any>(table, 250);
      if (items.length > 0) {
        setJSON(key, items);
        if (cb) cb();
      }
    };

    const channel = supabase.channel(`albasha-realtime-${realRole || 'guest'}`);

    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        reloadTable('products', KEYS.PRODUCTS, onProductChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, async () => {
        if (!supabase) return;
        const { data } = await supabase.from('app_settings').select('data').eq('id', 'global').maybeSingle();
        if (data?.data) {
          setJSON(KEYS.SETTINGS, { ...this.getSettings(), ...(data.data as AppSettings) });
          if (onProductChange) onProductChange();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, () => {
        reloadTable('stores', KEYS.STORES, onProductChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, () => {
        reloadTable('offers', KEYS.OFFERS, onProductChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls' }, () => {
        reloadTable('polls', KEYS.POLLS, onProductChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'articles' }, () => {
        reloadTable('articles', KEYS.ARTICLES, onProductChange);
      });

    if (canReadOrders) {
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
          reloadTable('orders', KEYS.ORDERS, onOrderChange);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => {
          reloadTable('deliveries', KEYS.DELIVERIES, onOrderChange);
        });
    }

    if (canReadInvoices) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, () => {
        reloadTable('invoices', KEYS.INVOICES, onOrderChange);
      });
    }

    channel.subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }

  // Initialize local defaults if empty
  static init(): void {
    if (!localStorage.getItem(KEYS.STORES)) setJSON(KEYS.STORES, INITIAL_STORES);
    if (!localStorage.getItem(KEYS.CATEGORIES)) setJSON(KEYS.CATEGORIES, INITIAL_CATEGORIES);
    if (!localStorage.getItem(KEYS.BRANDS)) setJSON(KEYS.BRANDS, INITIAL_BRANDS);
    if (!localStorage.getItem(KEYS.PRODUCTS)) setJSON(KEYS.PRODUCTS, INITIAL_PRODUCTS);
    if (!localStorage.getItem(KEYS.BRANCHES)) setJSON(KEYS.BRANCHES, INITIAL_BRANCHES);
    if (!localStorage.getItem(KEYS.STOCK_TRANSFERS)) setJSON(KEYS.STOCK_TRANSFERS, []);
    if (!localStorage.getItem(KEYS.REVIEWS)) setJSON(KEYS.REVIEWS, []);
    if (!localStorage.getItem(KEYS.CUSTOMERS)) setJSON(KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
    if (!localStorage.getItem(KEYS.SUPPLIERS)) setJSON(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
    if (!localStorage.getItem(KEYS.PURCHASE_ORDERS)) setJSON(KEYS.PURCHASE_ORDERS, INITIAL_PURCHASE_ORDERS);
    if (!localStorage.getItem(KEYS.COUPONS)) setJSON(KEYS.COUPONS, INITIAL_COUPONS);
    if (!localStorage.getItem(KEYS.OFFERS)) setJSON(KEYS.OFFERS, INITIAL_OFFERS);
    if (!localStorage.getItem(KEYS.POLLS)) setJSON(KEYS.POLLS, INITIAL_POLLS);
    if (!localStorage.getItem(KEYS.POLL_VOTES)) setJSON(KEYS.POLL_VOTES, {});
    if (!localStorage.getItem(KEYS.ARTICLES)) setJSON(KEYS.ARTICLES, INITIAL_ARTICLES);
    if (!localStorage.getItem(KEYS.EXPENSES)) setJSON(KEYS.EXPENSES, INITIAL_EXPENSES);
    if (!localStorage.getItem(KEYS.USERS)) setJSON(KEYS.USERS, INITIAL_USERS);
    if (!localStorage.getItem(KEYS.SETTINGS)) setJSON(KEYS.SETTINGS, DEFAULT_SETTINGS);
    if (!localStorage.getItem(KEYS.ORDERS)) setJSON(KEYS.ORDERS, []);
    if (!localStorage.getItem(KEYS.INVOICES)) setJSON(KEYS.INVOICES, []);
    if (!localStorage.getItem(KEYS.SHIFTS)) setJSON(KEYS.SHIFTS, []);
    if (!localStorage.getItem(KEYS.RETURNS)) setJSON(KEYS.RETURNS, []);
    if (!localStorage.getItem(KEYS.DELIVERIES)) setJSON(KEYS.DELIVERIES, []);
    if (!localStorage.getItem(KEYS.STOCK_COUNTS)) setJSON(KEYS.STOCK_COUNTS, []);
    if (!localStorage.getItem(KEYS.AUDIT_LOGS)) setJSON(KEYS.AUDIT_LOGS, []);
    if (!localStorage.getItem(KEYS.INVENTORY_MOVEMENTS)) setJSON(KEYS.INVENTORY_MOVEMENTS, []);
    if (!localStorage.getItem(KEYS.WISHLIST)) setJSON(KEYS.WISHLIST, []);
    if (!localStorage.getItem(KEYS.COMPARE)) setJSON(KEYS.COMPARE, []);
    if (!localStorage.getItem(KEYS.HELD_CARTS)) setJSON(KEYS.HELD_CARTS, []);
    if (!localStorage.getItem(KEYS.OFFLINE_POS_QUEUE)) setJSON(KEYS.OFFLINE_POS_QUEUE, []);
    if (!localStorage.getItem(KEYS.RESTOCK_ALERTS)) setJSON(KEYS.RESTOCK_ALERTS, []);
    if (!localStorage.getItem(KEYS.CURRENT_USER_ID)) setJSON(KEYS.CURRENT_USER_ID, 'usr-1');
  }

  static resetToDefaults(): void {
    localStorage.clear();
    this.init();
  }

  static resetDemoData(): void {
    this.resetToDefaults();
  }

  // Audit Logger
  static logAudit(
    userName: string,
    userRole: string,
    action: string,
    entity: string,
    oldValue?: string,
    newValue?: string
  ): void {
    const logs = getJSON<AuditLog[]>(KEYS.AUDIT_LOGS, []);
    const now = new Date();
    const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newLog: AuditLog = {
      id: logId,
      userName,
      userRole,
      action,
      entity,
      oldValue,
      newValue,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('ar-YE'),
    };
    logs.unshift(newLog);
    setJSON(KEYS.AUDIT_LOGS, logs.slice(0, 500));

    withAuthenticatedCloud(async (client, uid) => {
      await client.from('audit_logs').insert({
        id: logId,
        actor_uid: uid,
        data: sanitizeForCloud({
          ...newLog,
          userName: userName.slice(0, 120),
          userRole: userRole.slice(0, 40),
          action: action.slice(0, 200),
          entity: entity.slice(0, 160),
          oldValue: (oldValue || '').slice(0, 200) || undefined,
          newValue: (newValue || '').slice(0, 200) || undefined,
        }),
        created_at: now.toISOString(),
      });
    });
  }

  static getAuditLogs(): AuditLog[] {
    return getJSON<AuditLog[]>(KEYS.AUDIT_LOGS, []);
  }

  // Users (UI display legacy list - NOT authoritative RBAC)
  static getCurrentUser(): User {
    const users = this.getUsers();
    const currentId = getJSON<string>(KEYS.CURRENT_USER_ID, 'usr-1');
    return users.find((u) => u.id === currentId) || users[0];
  }

  static setCurrentUserId(id: string): void {
    setJSON(KEYS.CURRENT_USER_ID, id);
  }

  static getUsers(): User[] {
    return getJSON<User[]>(KEYS.USERS, INITIAL_USERS);
  }

  static saveUser(user: User): void {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx >= 0) users[idx] = user;
    else users.push(user);
    setJSON(KEYS.USERS, users);
  }

  // Settings (Cloud synced to settings/global)
  static getSettings(): AppSettings {
    const saved = getJSON<Partial<AppSettings> | null>(KEYS.SETTINGS, null);
    if (!saved) return DEFAULT_SETTINGS;

    const isOldSaudi = saved.address?.includes('الرياض') || saved.currency === 'ر.س';
    const hasLegacyThreeSlides =
      Array.isArray(saved.heroSlides) &&
      saved.heroSlides.length === 3 &&
      saved.heroSlides.every((s) => ['slide-1', 'slide-2', 'slide-3'].includes(s.id));

    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      address: isOldSaudi ? DEFAULT_SETTINGS.address : saved.address || DEFAULT_SETTINGS.address,
      currency: isOldSaudi ? DEFAULT_SETTINGS.currency : saved.currency || DEFAULT_SETTINGS.currency,
      phone: isOldSaudi ? DEFAULT_SETTINGS.phone : saved.phone || DEFAULT_SETTINGS.phone,
      whatsapp: isOldSaudi ? DEFAULT_SETTINGS.whatsapp : saved.whatsapp || DEFAULT_SETTINGS.whatsapp,
      branchOrigin: saved.branchOrigin || DEFAULT_SETTINGS.branchOrigin,
      paymentWallets:
        saved.paymentWallets && saved.paymentWallets.length > 0
          ? saved.paymentWallets
          : DEFAULT_SETTINGS.paymentWallets,
      shippingZones:
        saved.shippingZones && saved.shippingZones.length > 0
          ? saved.shippingZones
          : DEFAULT_SETTINGS.shippingZones,
      heroSlides:
        saved.heroSlides && saved.heroSlides.length > 0 && !hasLegacyThreeSlides
          ? saved.heroSlides
          : DEFAULT_SETTINGS.heroSlides,
      newsTickerItems:
        saved.newsTickerItems && saved.newsTickerItems.length > 0
          ? saved.newsTickerItems
          : DEFAULT_SETTINGS.newsTickerItems,
      popupConfig: { ...DEFAULT_SETTINGS.popupConfig, ...(saved.popupConfig || {}) } as any,
      exchangeRates: { ...DEFAULT_SETTINGS.exchangeRates, ...(saved.exchangeRates || {}) } as any,
      socialLinks: { ...DEFAULT_SETTINGS.socialLinks, ...(saved.socialLinks || {}) },
    };
  }

  static saveSettings(settings: AppSettings): void {
    const stamped: AppSettings = { ...settings, updatedAt: new Date().toISOString() };
    setJSON(KEYS.SETTINGS, stamped);
    withAuthenticatedCloud(async (client) => {
      await client.from('app_settings').upsert({
        id: 'global',
        data: sanitizeForCloud(stamped),
        updated_at: stamped.updatedAt,
      });
    });
  }

  // Stores & Categories & Brands
  static getStores(): Store[] {
    return getJSON<Store[]>(KEYS.STORES, INITIAL_STORES);
  }

  static saveStores(stores: Store[]): void {
    setJSON(KEYS.STORES, stores);
    withAuthenticatedCloud(async (client) => {
      const rows = stores.map((s) => ({
        id: s.id,
        data: sanitizeForCloud(s),
        updated_at: new Date().toISOString(),
      }));
      if (rows.length > 0) {
        await client.from('stores').upsert(rows);
      }
    });
  }

  static saveStore(store: Store): void {
    const list = this.getStores();
    const idx = list.findIndex((s) => s.id === store.id);
    if (idx >= 0) list[idx] = store;
    else list.push(store);
    this.saveStores(list);
  }

  static getCategories(storeId?: StoreId): Category[] {
    const cats = getJSON<Category[]>(KEYS.CATEGORIES, INITIAL_CATEGORIES);
    if (storeId) return cats.filter((c) => c.storeId === storeId);
    return cats;
  }

  static saveCategory(cat: Category): void {
    const cats = this.getCategories();
    const idx = cats.findIndex((c) => c.id === cat.id);
    if (idx >= 0) cats[idx] = cat;
    else cats.push(cat);
    setJSON(KEYS.CATEGORIES, cats);
  }

  static getBrands(storeId?: StoreId): Brand[] {
    const brands = getJSON<Brand[]>(KEYS.BRANDS, INITIAL_BRANDS);
    if (storeId) return brands.filter((b) => b.storeId === storeId);
    return brands;
  }

  // Wishlist (Storefront customer saved items)
  static getWishlistIds(): string[] {
    return getJSON<string[]>(KEYS.WISHLIST, []);
  }

  static toggleWishlistItem(productId: string): { saved: boolean; ids: string[] } {
    const current = this.getWishlistIds();
    const exists = current.includes(productId);
    const updated = exists ? current.filter((id) => id !== productId) : [productId, ...current];
    setJSON(KEYS.WISHLIST, updated);
    return { saved: !exists, ids: updated };
  }

  // Product Comparison (up to 4 items)
  static getCompareIds(): string[] {
    return getJSON<string[]>(KEYS.COMPARE, []);
  }

  static toggleCompareItem(productId: string): { added: boolean; ids: string[]; limitReached?: boolean } {
    const current = this.getCompareIds();
    const exists = current.includes(productId);
    if (exists) {
      const updated = current.filter((id) => id !== productId);
      setJSON(KEYS.COMPARE, updated);
      return { added: false, ids: updated };
    }
    if (current.length >= 4) {
      return { added: false, ids: current, limitReached: true };
    }
    const updated = [...current, productId];
    setJSON(KEYS.COMPARE, updated);
    return { added: true, ids: updated };
  }

  static clearCompareIds(): void {
    setJSON(KEYS.COMPARE, []);
  }

  // Restock Alerts (Back-in-stock notifications)
  static getRestockAlerts(): RestockAlert[] {
    return getJSON<RestockAlert[]>(KEYS.RESTOCK_ALERTS, []);
  }

  static subscribeRestockAlert(productId: string, productName: string, phone: string): RestockAlert {
    const alerts = this.getRestockAlerts();
    const existing = alerts.find((a) => a.productId === productId && a.phone === phone.trim());
    if (existing) return existing;
    const alert: RestockAlert = {
      id: `alert-${Date.now()}`,
      productId,
      productName,
      phone: phone.trim(),
      createdAt: new Date().toISOString(),
    };
    alerts.unshift(alert);
    setJSON(KEYS.RESTOCK_ALERTS, alerts);
    return alert;
  }

  // Product Reviews (Customer ratings + Cloud sync)
  static getAllReviews(): ProductReview[] {
    return getJSON<ProductReview[]>(KEYS.REVIEWS, []);
  }

  static getProductReviews(productId: string): ProductReview[] {
    return this.getAllReviews().filter((r) => r.productId === productId);
  }

  static addProductReview(data: {
    productId: string;
    customerName: string;
    customerPhone?: string;
    rating: number;
    comment: string;
  }): ProductReview {
    const reviews = this.getAllReviews();
    const rating = Math.min(5, Math.max(1, Math.round(data.rating)));
    const orders = this.getOrders();
    const verifiedPurchase = data.customerPhone
      ? orders.some(
          (o) =>
            o.customerPhone === data.customerPhone &&
            o.items.some((i) => i.productId === data.productId)
        )
      : false;

    const review: ProductReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: data.productId,
      customerName: data.customerName.trim(),
      customerPhone: data.customerPhone?.trim() || undefined,
      rating,
      comment: data.comment.trim(),
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };
    reviews.unshift(review);
    setJSON(KEYS.REVIEWS, reviews);

    withPublicCloud(async (client) => {
      await client.from('reviews').upsert({
        id: review.id,
        product_id: review.productId,
        rating: review.rating,
        data: sanitizeForCloud(review),
        created_at: review.createdAt,
      });
    });

    return review;
  }

  // Branches & Inter-Branch Stock Transfers
  static getBranches(): Branch[] {
    return getJSON<Branch[]>(KEYS.BRANCHES, INITIAL_BRANCHES);
  }

  static saveBranch(branch: Branch): Branch {
    const list = this.getBranches();
    const idx = list.findIndex((b) => b.id === branch.id);
    if (idx >= 0) list[idx] = branch;
    else list.push(branch);
    setJSON(KEYS.BRANCHES, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('branches').upsert({
        id: branch.id,
        data: sanitizeForCloud(branch),
        updated_at: new Date().toISOString(),
      });
    });
    return branch;
  }

  static getStockTransfers(): StockTransfer[] {
    return getJSON<StockTransfer[]>(KEYS.STOCK_TRANSFERS, []);
  }

  static createStockTransfer(
    data: Omit<StockTransfer, 'id' | 'transferNumber' | 'status' | 'createdAt'>
  ): StockTransfer {
    const transfers = this.getStockTransfers();
    const transfer: StockTransfer = {
      ...data,
      id: `trf-${Date.now()}`,
      transferNumber: `TRF-${Date.now().toString().slice(-6)}`,
      status: 'in_transit',
      createdAt: new Date().toISOString(),
    };
    transfers.unshift(transfer);
    setJSON(KEYS.STOCK_TRANSFERS, transfers);

    withAuthenticatedCloud(async (client) => {
      await client.from('stock_transfers').upsert({
        id: transfer.id,
        data: sanitizeForCloud(transfer),
        updated_at: transfer.createdAt,
      });
    });

    this.logAudit(
      data.createdBy,
      'Inventory Manager',
      `إنشاء أمر تحويل مخزني ${transfer.transferNumber}`,
      transfer.id,
      data.fromBranchName,
      data.toBranchName
    );
    return transfer;
  }

  static receiveStockTransfer(transferId: string, receivedBy: string): StockTransfer {
    const transfers = this.getStockTransfers();
    const idx = transfers.findIndex((t) => t.id === transferId);
    if (idx === -1) throw new Error('أمر التحويل غير موجود');
    const transfer = transfers[idx];
    if (transfer.status === 'received') return transfer;

    const products = this.getProducts();
    for (const item of transfer.items) {
      const pIdx = products.findIndex((p) => p.id === item.productId);
      if (pIdx >= 0) {
        const prod = products[pIdx];
        const branchStock: Record<string, number> = {
          ...(prod.branchStock || { 'branch-khor': prod.stock }),
        };
        const fromQty = branchStock[transfer.fromBranchId] ?? prod.stock;
        const toQty = branchStock[transfer.toBranchId] ?? 0;
        branchStock[transfer.fromBranchId] = Math.max(0, fromQty - item.quantity);
        branchStock[transfer.toBranchId] = toQty + item.quantity;
        prod.branchStock = branchStock;
        prod.updatedAt = new Date().toISOString();
        products[pIdx] = prod;

        withAuthenticatedCloud(async (client) => {
          await client.from('products').upsert({
            id: prod.id,
            store_id: prod.storeId,
            status: prod.status || 'active',
            stock: prod.stock ?? 0,
            data: sanitizeForCloud(prod),
            updated_at: prod.updatedAt,
          });
        });

        this.recordInventoryMovement({
          productId: prod.id,
          productName: prod.nameAr,
          type: 'transfer',
          quantity: item.quantity,
          beforeStock: toQty,
          afterStock: branchStock[transfer.toBranchId],
          reason: `تحويل مخزني ${transfer.transferNumber} (${transfer.fromBranchName} ← ${transfer.toBranchName})`,
          userName: receivedBy,
          referenceId: transfer.id,
        });
      }
    }
    setJSON(KEYS.PRODUCTS, products);

    transfer.status = 'received';
    transfer.receivedBy = receivedBy;
    transfer.receivedAt = new Date().toISOString();
    transfers[idx] = transfer;
    setJSON(KEYS.STOCK_TRANSFERS, transfers);

    withAuthenticatedCloud(async (client) => {
      await client.from('stock_transfers').upsert({
        id: transfer.id,
        data: sanitizeForCloud(transfer),
        updated_at: transfer.receivedAt,
      });
    });

    this.logAudit(
      receivedBy,
      'Inventory Manager',
      `استلام التحويل المخزني ${transfer.transferNumber}`,
      transfer.id,
      'in_transit',
      'received'
    );
    return transfer;
  }

  // Products
  static getProducts(filter?: { storeId?: StoreId; categoryId?: string; search?: string }): Product[] {
    let list = getJSON<Product[]>(KEYS.PRODUCTS, INITIAL_PRODUCTS);
    if (filter) {
      if (filter.storeId) list = list.filter((p) => p.storeId === filter.storeId);
      if (filter.categoryId && filter.categoryId !== 'all') list = list.filter((p) => p.categoryId === filter.categoryId);
      if (filter.search && filter.search.trim()) {
        const q = filter.search.trim().toLowerCase();
        list = list.filter(
          (p) =>
            p.nameAr.toLowerCase().includes(q) ||
            (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
            p.sku.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
        );
      }
    }
    return list;
  }

  static getProductById(id: string): Product | undefined {
    return this.getProducts().find((p) => p.id === id);
  }

  static getProductByBarcode(barcode: string): Product | undefined {
    const clean = barcode.trim().toLowerCase();
    return this.getProducts().find(
      (p) =>
        p.barcode.toLowerCase() === clean ||
        p.sku.toLowerCase() === clean ||
        p.variants?.some((v) => v.barcode.toLowerCase() === clean || v.sku.toLowerCase() === clean)
    );
  }

  static checkSkuBarcodeUnique(
    sku: string,
    barcode: string,
    excludeProductId?: string,
    variants?: { sku: string; barcode: string; id?: string }[]
  ): { unique: boolean; errorField?: 'sku' | 'barcode'; conflictItem?: string } {
    const products = this.getProducts();
    const cleanSku = sku.trim().toLowerCase();
    const cleanBarcode = barcode.trim().toLowerCase();

    for (const p of products) {
      if (excludeProductId && p.id === excludeProductId) continue;
      if (cleanSku && p.sku.toLowerCase() === cleanSku) return { unique: false, errorField: 'sku', conflictItem: p.nameAr };
      if (cleanBarcode && p.barcode.toLowerCase() === cleanBarcode)
        return { unique: false, errorField: 'barcode', conflictItem: p.nameAr };
      if (p.variants) {
        for (const v of p.variants) {
          if (cleanSku && v.sku.toLowerCase() === cleanSku)
            return { unique: false, errorField: 'sku', conflictItem: `${p.nameAr} (${v.title})` };
          if (cleanBarcode && v.barcode.toLowerCase() === cleanBarcode)
            return { unique: false, errorField: 'barcode', conflictItem: `${p.nameAr} (${v.title})` };
        }
      }
    }

    if (variants && variants.length > 0) {
      const skuSet = new Set<string>();
      const barSet = new Set<string>();
      if (cleanSku) skuSet.add(cleanSku);
      if (cleanBarcode) barSet.add(cleanBarcode);

      for (const v of variants) {
        const vSku = v.sku.trim().toLowerCase();
        const vBar = v.barcode.trim().toLowerCase();
        if (vSku) {
          if (skuSet.has(vSku)) return { unique: false, errorField: 'sku', conflictItem: `خيار مكرر: ${v.sku}` };
          skuSet.add(vSku);
        }
        if (vBar) {
          if (barSet.has(vBar)) return { unique: false, errorField: 'barcode', conflictItem: `باركود خيار مكرر: ${v.barcode}` };
          barSet.add(vBar);
        }
      }
    }

    return { unique: true };
  }

  static saveProduct(product: Product, actorName = 'النظام'): Product {
    const products = this.getProducts();
    const stampedProduct: Product = { ...product, updatedAt: new Date().toISOString() };
    const idx = products.findIndex((p) => p.id === stampedProduct.id);
    if (idx >= 0) {
      const old = products[idx];
      if (old.sellingPrice !== stampedProduct.sellingPrice) {
        this.logAudit(
          actorName,
          'Admin',
          'تعديل سعر المنتج',
          stampedProduct.nameAr,
          `${old.sellingPrice}`,
          `${stampedProduct.sellingPrice}`
        );
      }
      if (old.stock !== stampedProduct.stock) {
        const diff = stampedProduct.stock - old.stock;
        this.recordInventoryMovement({
          productId: stampedProduct.id,
          productName: stampedProduct.nameAr,
          type: 'adjustment',
          quantity: diff,
          beforeStock: old.stock,
          afterStock: stampedProduct.stock,
          reason: 'تعديل يدوي من إدارة المنتجات',
          userName: actorName,
        });
      }
      products[idx] = stampedProduct;
    } else {
      products.unshift(stampedProduct);
      this.recordInventoryMovement({
        productId: stampedProduct.id,
        productName: stampedProduct.nameAr,
        type: 'adjustment',
        quantity: stampedProduct.stock,
        beforeStock: 0,
        afterStock: stampedProduct.stock,
        reason: 'إضافة منتج جديد للمتجر',
        userName: actorName,
      });
    }
    setJSON(KEYS.PRODUCTS, products);
    withAuthenticatedCloud(async (client) => {
      await client.from('products').upsert({
        id: stampedProduct.id,
        store_id: stampedProduct.storeId,
        status: stampedProduct.status || 'active',
        stock: stampedProduct.stock ?? 0,
        data: sanitizeForCloud(stampedProduct),
        updated_at: stampedProduct.updatedAt,
      });
    });
    return stampedProduct;
  }

  static duplicateProduct(productId: string, actorName = 'المدير'): Product | null {
    const original = this.getProductById(productId);
    if (!original) return null;
    const now = Date.now();
    const copy: Product = {
      ...original,
      id: `prod-${now}`,
      nameAr: `${original.nameAr} (نسخة)`,
      sku: `${original.sku}-CPY`,
      barcode: `628${now.toString().slice(-9)}`,
      status: 'draft',
      variants: original.variants?.map((v, i) => ({
        ...v,
        id: `var-${now}-${i}`,
        sku: `${v.sku}-CPY`,
        barcode: `629${(now + i).toString().slice(-9)}`,
      })),
    };
    return this.saveProduct(copy, actorName);
  }

  static setProductStatus(
    productId: string,
    status: 'active' | 'draft' | 'archived',
    actorName = 'المدير'
  ): boolean {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === productId);
    if (idx === -1) return false;
    products[idx].status = status;
    products[idx].updatedAt = new Date().toISOString();
    setJSON(KEYS.PRODUCTS, products);
    const updatedProd = products[idx];
    withAuthenticatedCloud(async (client) => {
      await client.from('products').upsert({
        id: updatedProd.id,
        store_id: updatedProd.storeId,
        status,
        stock: updatedProd.stock ?? 0,
        data: sanitizeForCloud(updatedProd),
        updated_at: updatedProd.updatedAt,
      });
    });
    this.logAudit(actorName, 'Admin', 'تغيير حالة المنتج', products[idx].nameAr, '', status);
    return true;
  }

  // Dynamic Custom Attribute Definitions
  static getCustomAttributeDefinitions(storeId?: StoreId | 'all'): CustomAttributeDefinition[] {
    const defaults: CustomAttributeDefinition[] = [
      { id: 'attr-perf-vol', storeId: 'perfume', nameAr: 'حجم العبوة / التولة', key: 'perfumeSize', type: 'text' },
      {
        id: 'attr-perf-conc',
        storeId: 'perfume',
        nameAr: 'التركيز والنوع',
        key: 'perfumeConcentration',
        type: 'select',
        options: ['دهن بيور معتق 100%', 'Extrait de Parfum', 'Eau de Parfum', 'Eau de Toilette', 'مخلط خاص'],
      },
      { id: 'attr-perf-notes', storeId: 'perfume', nameAr: 'الهرم العطري والنوتات', key: 'scentNotes', type: 'text' },
      { id: 'attr-perf-family', storeId: 'perfume', nameAr: 'العائلة العطرية', key: 'scentFamily', type: 'text' },
      { id: 'attr-perf-gender', storeId: 'perfume', nameAr: 'الجنس المناسب', key: 'gender', type: 'select', options: ['للجنسين (Unisex)', 'رجالي فاخر', 'نسائي ملكي'] },
      { id: 'attr-perf-origin', storeId: 'perfume', nameAr: 'بلد المنشأ للدهن/الزيت', key: 'originCountry', type: 'text' },
      { id: 'attr-vape-watt', storeId: 'vape', nameAr: 'قدرة الواط (Wattage)', key: 'wattage', type: 'text' },
      { id: 'attr-vape-res', storeId: 'vape', nameAr: 'مقاومة الكويل (Resistance)', key: 'coilResistance', type: 'text' },
      { id: 'attr-vape-bat', storeId: 'vape', nameAr: 'سعة البطارية (Battery)', key: 'batteryCapacity', type: 'text' },
      { id: 'attr-vape-nic', storeId: 'vape', nameAr: 'نسبة النيكوتين (Nicotine)', key: 'nicotineStrength', type: 'text' },
      { id: 'attr-vape-puffs', storeId: 'vape', nameAr: 'عدد السحبات (Puff Count)', key: 'puffCount', type: 'text' },
      { id: 'attr-sh-type', storeId: 'shisha', nameAr: 'نوع الشيشة / المستلزم', key: 'shishaType', type: 'text' },
      { id: 'attr-sh-height', storeId: 'shisha', nameAr: 'الارتفاع الإجمالي', key: 'shishaHeight', type: 'text' },
      { id: 'attr-sh-mat', storeId: 'shisha', nameAr: 'الخامة ومعدن الصنع', key: 'shishaMaterial', type: 'text' },
      { id: 'attr-sh-hoses', storeId: 'shisha', nameAr: 'عدد الليات / الخراطيم', key: 'hoseCount', type: 'number' },
      { id: 'attr-sh-origin', storeId: 'shisha', nameAr: 'بلد المنشأ / الصنع', key: 'flavorOrigin', type: 'text' },
      { id: 'attr-pet-type', storeId: 'pets', nameAr: 'نوع الحيوان الأليف', key: 'animalType', type: 'select', options: ['قطط', 'كلاب', 'طيور', 'أسماك وزواحف'] },
      { id: 'attr-pet-age', storeId: 'pets', nameAr: 'المرحلة العمرية', key: 'petAgeRange', type: 'text' },
      { id: 'attr-pet-wt', storeId: 'pets', nameAr: 'الوزن الصافي / العبوة', key: 'petWeight', type: 'text' },
      { id: 'attr-pet-usage', storeId: 'pets', nameAr: 'نوع الاستخدام / الغرض', key: 'petUsageType', type: 'text' },
      { id: 'attr-bq-mat', storeId: 'boutique', nameAr: 'الخامة والمواد الرئيسية', key: 'boutiqueMaterial', type: 'text' },
      { id: 'attr-bq-occ', storeId: 'boutique', nameAr: 'المناسبة الملائمة', key: 'occasion', type: 'text' },
      { id: 'attr-bq-dim', storeId: 'boutique', nameAr: 'الأبعاد والمقاسات', key: 'dimensions', type: 'text' },
      { id: 'attr-bq-col', storeId: 'boutique', nameAr: 'اللون والطلاء', key: 'color', type: 'text' },
    ];

    const saved = getJSON<CustomAttributeDefinition[]>(KEYS.CUSTOM_ATTRIBUTES, defaults);
    if (storeId && storeId !== 'all') {
      return saved.filter((a) => !a.storeId || a.storeId === 'all' || a.storeId === storeId);
    }
    return saved;
  }

  static addCustomAttributeDefinition(attr: Omit<CustomAttributeDefinition, 'id'>): CustomAttributeDefinition {
    const saved = this.getCustomAttributeDefinitions();
    const newAttr: CustomAttributeDefinition = { ...attr, id: `attr-dyn-${Date.now()}` };
    saved.push(newAttr);
    setJSON(KEYS.CUSTOM_ATTRIBUTES, saved);
    return newAttr;
  }

  // Inventory Movements (Synced to Supabase)
  static getInventoryMovements(productId?: string): InventoryMovement[] {
    const list = getJSON<InventoryMovement[]>(KEYS.INVENTORY_MOVEMENTS, []);
    if (productId) return list.filter((m) => m.productId === productId);
    return list;
  }

  static recordInventoryMovement(data: Omit<InventoryMovement, 'id' | 'date'>): InventoryMovement {
    const movements = getJSON<InventoryMovement[]>(KEYS.INVENTORY_MOVEMENTS, []);
    const movement: InventoryMovement = {
      ...data,
      id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      date: new Date().toISOString(),
    };
    movements.unshift(movement);
    setJSON(KEYS.INVENTORY_MOVEMENTS, movements);

    withPublicCloud(async (client) => {
      await client.from('inventory_movements').upsert({
        id: movement.id,
        product_id: movement.productId,
        data: sanitizeForCloud(movement),
        created_at: movement.date,
      });
    });
    return movement;
  }

  static adjustProductStock(
    productId: string,
    delta: number,
    type: InventoryMovementType,
    reason: string,
    userName: string,
    referenceId?: string
  ): Product {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === productId);
    if (idx === -1) throw new Error('المنتج غير موجود');

    const prod = products[idx];
    const beforeStock = prod.stock;
    const afterStock = Math.max(0, beforeStock + delta);

    prod.stock = afterStock;
    prod.updatedAt = new Date().toISOString();
    products[idx] = prod;
    setJSON(KEYS.PRODUCTS, products);

    // Atomic PostgreSQL RPC stock adjustment
    withPublicCloud(async (client) => {
      await client.rpc('adjust_product_stock_atomic', {
        p_product_id: prod.id,
        p_delta: Math.trunc(delta),
      });
    });

    this.recordInventoryMovement({
      productId: prod.id,
      productName: prod.nameAr,
      type,
      quantity: delta,
      beforeStock,
      afterStock,
      reason,
      userName,
      referenceId,
    });

    return prod;
  }

  // Customers CRM (Synced to Supabase)
  static getCustomers(search?: string): Customer[] {
    let list = getJSON<Customer[]>(KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          (c.email && c.email.toLowerCase().includes(q))
      );
    }
    return list;
  }

  static getCustomerById(id: string): Customer | undefined {
    return this.getCustomers().find((c) => c.id === id);
  }

  static findCustomerByPhone(phone: string): Customer | undefined {
    const clean = phone.replace(/\D/g, '');
    if (!clean) return undefined;
    return this.getCustomers().find((c) => c.phone.replace(/\D/g, '') === clean);
  }

  static saveCustomer(cust: Customer): Customer {
    const customers = this.getCustomers();
    const existing = customers.find(
      (c) => c.id !== cust.id && (c.phone === cust.phone || (cust.email && c.email === cust.email))
    );
    if (existing) {
      throw new Error(`يوجد عميل مسجل مسبقًا بنفس رقم الهاتف (${cust.phone}) باسم: ${existing.name}`);
    }

    const idx = customers.findIndex((c) => c.id === cust.id);
    if (idx >= 0) customers[idx] = cust;
    else customers.unshift(cust);
    setJSON(KEYS.CUSTOMERS, customers);

    withPublicCloud(async (client) => {
      await client.from('customers').upsert({
        id: cust.id,
        phone: cust.phone || '',
        data: sanitizeForCloud(cust),
        updated_at: new Date().toISOString(),
      });
    });
    return cust;
  }

  static updateCustomerStats(
    customerId: string | undefined,
    spentAmount: number,
    preferredStore?: StoreId,
    redeemedPoints = 0
  ): void {
    if (!customerId) return;
    const customers = this.getCustomers();
    const idx = customers.findIndex((c) => c.id === customerId);
    if (idx === -1) return;

    const c = customers[idx];
    c.ordersCount += 1;
    c.totalSpent += spentAmount;
    c.averageOrderValue = Math.round(c.totalSpent / c.ordersCount);
    c.lastOrderDate = new Date().toISOString().split('T')[0];
    if (preferredStore) c.preferredStoreId = preferredStore;

    const settings = this.getSettings();
    const earnedPoints = Math.floor(spentAmount / (settings.loyaltyPointsRatio || 500));
    c.loyaltyPoints = Math.max(0, c.loyaltyPoints - redeemedPoints + earnedPoints);

    if (c.totalSpent >= 250000) c.tier = 'vip';
    else if (c.totalSpent >= 100000) c.tier = 'gold';
    else if (c.totalSpent >= 40000) c.tier = 'silver';
    else c.tier = 'bronze';

    customers[idx] = c;
    setJSON(KEYS.CUSTOMERS, customers);

    withAuthenticatedCloud(async (client) => {
      await client.from('customers').upsert({
        id: c.id,
        phone: c.phone || '',
        data: sanitizeForCloud(c),
        updated_at: new Date().toISOString(),
      });
    });
  }

  // Orders Workflow + Public Safe Order Tracking + Transfer Proof Verification
  static getOrders(filter?: { status?: OrderStatus; search?: string }): Order[] {
    let list = getJSON<Order[]>(KEYS.ORDERS, []);
    if (filter) {
      if (filter.status) list = list.filter((o) => o.status === filter.status);
      if (filter.search && filter.search.trim()) {
        const q = filter.search.trim().toLowerCase();
        list = list.filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.customerPhone.includes(q)
        );
      }
    }
    return list;
  }

  static getOrderById(id: string): Order | undefined {
    return this.getOrders().find((o) => o.id === id);
  }

  static getOrdersByPhone(phone: string): Order[] {
    const clean = phone.replace(/\D/g, '');
    if (clean.length < 4) return [];
    return this.getOrders().filter((o) => o.customerPhone.replace(/\D/g, '').endsWith(clean.slice(-7)));
  }

  static async trackOrder(orderNumber: string, phone: string): Promise<Order | null> {
    const cleanNum = orderNumber.trim().toUpperCase();
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanNum || cleanPhone.length < 4) return null;

    // 1. Check local cache first
    const localMatch = this.getOrders().find(
      (o) =>
        o.orderNumber.toUpperCase() === cleanNum &&
        o.customerPhone.replace(/\D/g, '').slice(-4) === cleanPhone.slice(-4)
    );

    // 2. Fetch live non-PII cloud tracking row from Supabase
    try {
      if (supabase && isSupabaseConfigured) {
        const { data: row } = await supabase
          .from('order_tracking')
          .select('data')
          .eq('order_number', cleanNum)
          .maybeSingle();

        if (row?.data) {
          const data = row.data as {
            orderNumber: string;
            phoneLast4: string;
            status: OrderStatus;
            customerArea?: string;
            total: number;
            paymentMethod: Order['paymentMethod'];
            paymentStatus: Order['paymentStatus'];
            paymentVerificationStatus?: Order['paymentVerificationStatus'];
            timeline: Order['timeline'];
            itemsSummary: Array<{ nameAr: string; quantity: number; totalPrice: number }>;
            createdAt: string;
            updatedAt: string;
          };
          if (data.phoneLast4 === cleanPhone.slice(-4)) {
            if (localMatch) {
              return {
                ...localMatch,
                status: data.status,
                paymentStatus: data.paymentStatus,
                paymentVerificationStatus: data.paymentVerificationStatus,
                timeline: data.timeline || localMatch.timeline,
                updatedAt: data.updatedAt,
              };
            }
            return {
              id: cleanNum,
              orderNumber: data.orderNumber,
              customerName: 'عميل عالم الباشا',
              customerPhone: `****${data.phoneLast4}`,
              customerAddress: data.customerArea || 'عدن',
              customerCity: 'عدن',
              customerArea: data.customerArea,
              items: (data.itemsSummary || []).map((i) => ({
                productId: '',
                nameAr: i.nameAr,
                storeId: 'perfume',
                quantity: i.quantity,
                unitPrice: Math.round(i.totalPrice / Math.max(1, i.quantity)),
                costPrice: 0,
                totalPrice: i.totalPrice,
              })),
              subtotal: data.total,
              discount: 0,
              shippingFee: 0,
              total: data.total,
              status: data.status,
              paymentMethod: data.paymentMethod,
              paymentStatus: data.paymentStatus,
              paymentVerificationStatus: data.paymentVerificationStatus,
              timeline: data.timeline || [],
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          }
        }
      }
    } catch (e) {
      console.warn('Order tracking lookup notice:', e);
    }

    return localMatch || null;
  }

  private static syncOrderTrackingDoc(order: Order): void {
    const cleanPhone = order.customerPhone.replace(/\D/g, '');
    const phoneLast4 = cleanPhone.slice(-4) || '0000';
    const trackPayload = sanitizeForCloud({
      orderNumber: order.orderNumber,
      phoneLast4,
      status: order.status,
      customerArea: order.customerArea || order.customerCity,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      paymentVerificationStatus: order.paymentVerificationStatus || 'not_required',
      timeline: order.timeline,
      itemsSummary: order.items.map((i) => ({
        nameAr: i.nameAr,
        quantity: i.quantity,
        totalPrice: i.totalPrice,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    });
    withPublicCloud(async (client) => {
      await client.from('order_tracking').upsert(
        {
          order_number: order.orderNumber,
          phone_last4: phoneLast4,
          data: trackPayload,
          updated_at: order.updatedAt,
        },
        { onConflict: 'order_number' }
      );
    });
  }

  static createOrder(
    data: Omit<Order, 'id' | 'orderNumber' | 'timeline' | 'createdAt' | 'updatedAt' | 'status'> & {
      status?: OrderStatus;
    },
    idempotencyKey?: string
  ): Order {
    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      if (processed[idempotencyKey]) {
        const found = this.getOrderById(processed[idempotencyKey]);
        if (found) return found;
      }
    }

    // Validate stock availability before creating order
    for (const item of data.items) {
      const prod = this.getProductById(item.productId);
      if (prod && !prod.allowBackorder && prod.stock < item.quantity) {
        throw new Error(`الكمية المطلوبة من "${prod.nameAr}" غير متوفرة حالياً (المتوفر: ${prod.stock})`);
      }
    }

    const orders = this.getOrders();
    const now = new Date().toISOString();
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
    const id = `order-${Date.now()}`;
    const initialStatus = data.status || 'pending';
    const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));

    for (const item of data.items) {
      this.adjustProductStock(
        item.productId,
        -item.quantity,
        'online_order',
        `طلب إلكتروني ${orderNumber}`,
        'متجر عالم الباشا',
        id
      );
    }

    // Increment coupon usage locally & in cloud if staff
    if (data.couponCode) {
      const coupons = this.getCoupons();
      const cIdx = coupons.findIndex((c) => c.code.toUpperCase() === data.couponCode!.toUpperCase());
      if (cIdx >= 0) {
        coupons[cIdx].timesUsed += 1;
        setJSON(KEYS.COUPONS, coupons);
      }
    }

    // Associate or create customer
    let custId = data.customerId;
    if (!custId && data.customerPhone) {
      const existing = this.getCustomers().find((c) => c.phone === data.customerPhone);
      if (existing) {
        custId = existing.id;
      } else {
        const newCust: Customer = {
          id: `cust-${Date.now()}`,
          name: data.customerName,
          phone: data.customerPhone,
          address: data.customerAddress,
          city: data.customerCity,
          area: data.customerArea,
          ordersCount: 0,
          totalSpent: 0,
          averageOrderValue: 0,
          loyaltyPoints: 0,
          tier: 'bronze',
          walletBalance: 0,
          tags: ['طلب جديد'],
          createdAt: now.split('T')[0],
        };
        this.saveCustomer(newCust);
        custId = newCust.id;
      }
    }

    const order: Order = {
      ...data,
      id,
      orderNumber,
      customerId: custId,
      status: initialStatus,
      deliveryOtp,
      paymentVerificationStatus:
        data.paymentVerificationStatus ||
        (data.paymentMethod === 'wallet' || data.paymentMethod === 'bank_transfer'
          ? data.transferReference || data.transferReceiptUrl
            ? 'pending_review'
            : 'not_required'
          : 'not_required'),
      timeline: [
        {
          status: 'pending',
          timestamp: now,
          userName: 'العميل',
          note: 'تم إنشاء الطلب بنجاح وهو قيد التأكيد والمراجعة',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    orders.unshift(order);
    setJSON(KEYS.ORDERS, orders);

    withPublicCloud(async (client) => {
      await client.from('orders').insert({
        id: order.id,
        order_number: order.orderNumber,
        status: order.status,
        customer_phone: order.customerPhone || '',
        data: sanitizeForCloud(order),
        created_at: order.createdAt,
        updated_at: order.updatedAt,
      });
    });
    this.syncOrderTrackingDoc(order);

    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      processed[idempotencyKey] = id;
      setJSON(KEYS.PROCESSED_OPS, processed);
    }

    this.updateCustomerStats(custId, order.total, data.items[0]?.storeId, data.loyaltyPointsUsed || 0);

    this.createDelivery({
      orderId: order.id,
      orderNumber: order.orderNumber,
      driverName: 'في انتظار التعيين',
      driverPhone: '',
      status: 'waiting',
      address: `${order.customerCity} - ${order.customerArea || ''} ${order.customerAddress}`.trim(),
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryFee: order.shippingFee,
    });

    return order;
  }

  static verifyOrderPayment(
    orderId: string,
    decision: 'verified' | 'rejected',
    actorName: string,
    note?: string
  ): Order {
    const orders = this.getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('الطلب غير موجود');

    const order = orders[idx];
    order.paymentVerificationStatus = decision;
    order.paymentStatus = decision === 'verified' ? 'paid' : 'unpaid';
    order.updatedAt = new Date().toISOString();
    order.timeline.push({
      status: decision === 'verified' ? 'confirmed' : order.status,
      timestamp: order.updatedAt,
      userName: actorName,
      note:
        note ||
        (decision === 'verified'
          ? 'تم التحقق من إيصال/رقم الحوالة واعتماد الدفع'
          : 'تم رفض إثبات التحويل المرفق - يرجى مراجعة العميل'),
    });
    if (decision === 'verified' && order.status === 'pending') {
      order.status = 'confirmed';
    }
    orders[idx] = order;
    setJSON(KEYS.ORDERS, orders);

    withAuthenticatedCloud(async (client) => {
      await client.from('orders').upsert({
        id: order.id,
        order_number: order.orderNumber,
        status: order.status,
        customer_phone: order.customerPhone || '',
        data: sanitizeForCloud(order),
        created_at: order.createdAt,
        updated_at: order.updatedAt,
      });
      this.syncOrderTrackingDoc(order);
    });

    this.logAudit(
      actorName,
      'Admin',
      `مراجعة إثبات دفع الطلب ${order.orderNumber}`,
      order.id,
      'pending_review',
      decision
    );
    return order;
  }

  static updateOrderStatus(orderId: string, newStatus: OrderStatus, userName: string, note?: string): Order {
    const orders = this.getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('الطلب غير موجود');

    const order = orders[idx];
    const prevStatus = order.status;
    if (prevStatus === newStatus) return order;

    if (newStatus === 'cancelled' && prevStatus !== 'cancelled') {
      for (const item of order.items) {
        this.adjustProductStock(
          item.productId,
          item.quantity,
          'adjustment',
          `إلغاء الطلب ${order.orderNumber}`,
          userName,
          order.id
        );
      }
    }

    order.status = newStatus;
    if (newStatus === 'delivered' && order.paymentMethod === 'cash_on_delivery') {
      order.paymentStatus = 'paid';
    }
    order.updatedAt = new Date().toISOString();
    order.timeline.push({
      status: newStatus,
      timestamp: order.updatedAt,
      userName,
      note: note || `تم تغيير حالة الطلب من ${prevStatus} إلى ${newStatus}`,
    });

    orders[idx] = order;
    setJSON(KEYS.ORDERS, orders);
    withAuthenticatedCloud(async (client) => {
      await client.from('orders').upsert({
        id: order.id,
        order_number: order.orderNumber,
        status: order.status,
        customer_phone: order.customerPhone || '',
        data: sanitizeForCloud(order),
        created_at: order.createdAt,
        updated_at: order.updatedAt,
      });
      this.syncOrderTrackingDoc(order);
    });

    this.logAudit(userName, 'Staff', `تحديث حالة الطلب ${order.orderNumber}`, order.id, prevStatus, newStatus);
    return order;
  }

  // POS & Invoices + Held Carts + Offline Queue
  static getHeldCarts(): HeldPOSCart[] {
    return getJSON<HeldPOSCart[]>(KEYS.HELD_CARTS, []);
  }

  static saveHeldCart(cart: HeldPOSCart): HeldPOSCart[] {
    const list = this.getHeldCarts();
    list.unshift(cart);
    setJSON(KEYS.HELD_CARTS, list.slice(0, 20));
    return list;
  }

  static removeHeldCart(id: string): HeldPOSCart[] {
    const list = this.getHeldCarts().filter((c) => c.id !== id);
    setJSON(KEYS.HELD_CARTS, list);
    return list;
  }

  static getOfflinePOSQueue(): OfflinePOSInvoice[] {
    return getJSON<OfflinePOSInvoice[]>(KEYS.OFFLINE_POS_QUEUE, []);
  }

  static queueOfflinePOSInvoice(
    payload: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>
  ): OfflinePOSInvoice {
    const queueList = this.getOfflinePOSQueue();
    const item: OfflinePOSInvoice = {
      id: `off-inv-${Date.now()}`,
      queuedAt: new Date().toISOString(),
      payload,
    };
    queueList.push(item);
    setJSON(KEYS.OFFLINE_POS_QUEUE, queueList);
    return item;
  }

  static async syncOfflinePOSQueue(): Promise<number> {
    const queueList = this.getOfflinePOSQueue();
    if (queueList.length === 0 || !navigator.onLine || !supabase || !isSupabaseConfigured) return 0;

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return 0;

    let syncedCount = 0;
    const remaining: OfflinePOSInvoice[] = [];
    for (const item of queueList) {
      try {
        this.createInvoice(item.payload);
        syncedCount++;
      } catch {
        remaining.push(item);
      }
    }
    setJSON(KEYS.OFFLINE_POS_QUEUE, remaining);
    return syncedCount;
  }

  static getInvoices(filter?: { storeId?: StoreId; search?: string }): Invoice[] {
    let list = getJSON<Invoice[]>(KEYS.INVOICES, []);
    if (filter) {
      if (filter.storeId) list = list.filter((i) => i.storeId === filter.storeId);
      if (filter.search && filter.search.trim()) {
        const q = filter.search.trim().toLowerCase();
        list = list.filter(
          (i) =>
            i.invoiceNumber.toLowerCase().includes(q) ||
            i.customerName.toLowerCase().includes(q) ||
            (i.customerPhone && i.customerPhone.includes(q))
        );
      }
    }
    return list;
  }

  static getInvoiceById(id: string): Invoice | undefined {
    return this.getInvoices().find((i) => i.id === id);
  }

  static createInvoice(
    data: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>
  ): Invoice {
    const invoices = this.getInvoices();
    const now = new Date();
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
    const id = `inv-${Date.now()}`;

    for (const item of data.items) {
      this.adjustProductStock(
        item.productId,
        -item.quantity,
        'sale',
        `فاتورة بيع نقطة بيع ${invoiceNumber}`,
        data.cashierName,
        id
      );
    }

    const qrData = JSON.stringify({
      seller: 'عالم الباشا | ALBASHA WORLD',
      invoice: invoiceNumber,
      store: data.storeId,
      total: data.total,
      tax: data.tax,
      cashier: data.cashierName,
      time: now.toISOString(),
    });

    const invoice: Invoice = {
      ...data,
      id,
      invoiceNumber,
      qrData,
      barcode: invoiceNumber,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('ar-YE'),
      createdAt: now.toISOString(),
    };

    invoices.unshift(invoice);
    setJSON(KEYS.INVOICES, invoices);

    withAuthenticatedCloud(async (client) => {
      await client.from('invoices').upsert({
        id: invoice.id,
        store_id: invoice.storeId || '',
        status: invoice.status || 'completed',
        data: sanitizeForCloud(invoice),
        created_at: invoice.createdAt,
      });
    });

    this.recordShiftSale(data.shiftId, data.total, data.paymentMethod);
    this.updateCustomerStats(data.customerId, data.total, data.storeId);
    this.logAudit(
      data.cashierName,
      'Cashier',
      `إصدار فاتورة نقدية ${invoiceNumber}`,
      id,
      '',
      `${data.total}`
    );

    return invoice;
  }

  static voidInvoice(invoiceId: string, actorName: string, reason: string): Invoice {
    const invoices = this.getInvoices();
    const idx = invoices.findIndex((i) => i.id === invoiceId);
    if (idx === -1) throw new Error('الفاتورة غير موجودة');

    const inv = invoices[idx];
    if (inv.status === 'voided') throw new Error('الفاتورة ملغاة مسبقًا');

    for (const item of inv.items) {
      this.adjustProductStock(
        item.productId,
        item.quantity,
        'adjustment',
        `إلغاء الفاتورة ${inv.invoiceNumber}: ${reason}`,
        actorName,
        inv.id
      );
    }

    inv.status = 'voided';
    invoices[idx] = inv;
    setJSON(KEYS.INVOICES, invoices);
    withAuthenticatedCloud(async (client) => {
      await client.from('invoices').upsert({
        id: inv.id,
        store_id: inv.storeId || '',
        status: 'voided',
        data: sanitizeForCloud(inv),
        created_at: inv.createdAt,
      });
    });

    this.logAudit(actorName, 'Admin', `إلغاء فاتورة ${inv.invoiceNumber}`, inv.id, 'completed', 'voided');
    return inv;
  }

  // Cashier Shifts (Synced to Supabase)
  static getShifts(): CashierShift[] {
    return getJSON<CashierShift[]>(KEYS.SHIFTS, []);
  }

  static getActiveShift(storeId?: StoreId): CashierShift | undefined {
    const shifts = this.getShifts();
    const activeId = getJSON<string | null>(KEYS.ACTIVE_SHIFT_ID, null);
    if (activeId) {
      const s = shifts.find((sh) => sh.id === activeId && sh.status === 'open');
      if (s && (!storeId || s.storeId === storeId)) return s;
    }
    return shifts.find((sh) => sh.status === 'open' && (!storeId || sh.storeId === storeId));
  }

  static openShift(storeId: StoreId, cashierId: string, cashierName: string, openingCash: number): CashierShift {
    const active = this.getActiveShift(storeId);
    if (active) return active;

    const shifts = this.getShifts();
    const newShift: CashierShift = {
      id: `shift-${Date.now()}`,
      storeId,
      cashierId,
      cashierName,
      startTime: new Date().toISOString(),
      openingCash,
      expectedCash: openingCash,
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      expensesTotal: 0,
      returnsTotal: 0,
      status: 'open',
    };

    shifts.unshift(newShift);
    setJSON(KEYS.SHIFTS, shifts);
    setJSON(KEYS.ACTIVE_SHIFT_ID, newShift.id);

    withAuthenticatedCloud(async (client) => {
      await client.from('shifts').upsert({
        id: newShift.id,
        store_id: newShift.storeId || '',
        status: newShift.status,
        data: sanitizeForCloud(newShift),
        updated_at: new Date().toISOString(),
      });
    });

    this.logAudit(cashierName, 'Cashier', `فتح وردية كاشير لمتجر ${storeId}`, newShift.id, '', `عهدة البداية: ${openingCash}`);
    return newShift;
  }

  static recordShiftSale(shiftId: string, amount: number, paymentMethod: string): void {
    const shifts = this.getShifts();
    const idx = shifts.findIndex((s) => s.id === shiftId);
    if (idx === -1) return;

    const shift = shifts[idx];
    shift.totalSales += amount;
    if (paymentMethod === 'cash') {
      shift.cashSales += amount;
      shift.expectedCash += amount;
    } else {
      shift.cardSales += amount;
    }
    shifts[idx] = shift;
    setJSON(KEYS.SHIFTS, shifts);

    withAuthenticatedCloud(async (client) => {
      await client.from('shifts').upsert({
        id: shift.id,
        store_id: shift.storeId || '',
        status: shift.status,
        data: sanitizeForCloud(shift),
        updated_at: new Date().toISOString(),
      });
    });
  }

  static closeShift(shiftId: string, actualCash: number, notes?: string): CashierShift {
    const shifts = this.getShifts();
    const idx = shifts.findIndex((s) => s.id === shiftId);
    if (idx === -1) throw new Error('الوردية غير موجودة');

    const shift = shifts[idx];
    shift.status = 'closed';
    shift.endTime = new Date().toISOString();
    shift.actualCash = actualCash;
    shift.difference = actualCash - shift.expectedCash;
    shift.notes = notes;

    shifts[idx] = shift;
    setJSON(KEYS.SHIFTS, shifts);
    setJSON(KEYS.ACTIVE_SHIFT_ID, null);

    withAuthenticatedCloud(async (client) => {
      await client.from('shifts').upsert({
        id: shift.id,
        store_id: shift.storeId || '',
        status: shift.status,
        data: sanitizeForCloud(shift),
        updated_at: shift.endTime,
      });
    });

    this.logAudit(
      shift.cashierName,
      'Cashier',
      `إغلاق وردية كاشير`,
      shift.id,
      `المتوقع: ${shift.expectedCash}`,
      `الفعلي: ${actualCash} (فارق: ${shift.difference})`
    );
    return shift;
  }

  // Stock Counts (Synced to Supabase)
  static getStockCounts(storeId?: StoreId): StockCountSession[] {
    const list = getJSON<StockCountSession[]>(KEYS.STOCK_COUNTS, []);
    if (storeId) return list.filter((s) => s.storeId === storeId);
    return list;
  }

  static startStockCount(storeId: StoreId, conductedBy: string): StockCountSession {
    const products = this.getProducts({ storeId });
    const items = products.map((p) => ({
      productId: p.id,
      productName: p.nameAr,
      sku: p.sku,
      barcode: p.barcode,
      systemStock: p.stock,
      countedStock: p.stock,
      difference: 0,
      adjusted: false,
    }));

    const session: StockCountSession = {
      id: `count-${Date.now()}`,
      sessionNumber: `STK-${Date.now().toString().slice(-6)}`,
      storeId,
      startedAt: new Date().toISOString(),
      status: 'in_progress',
      items,
      conductedBy,
    };

    const counts = this.getStockCounts();
    counts.unshift(session);
    setJSON(KEYS.STOCK_COUNTS, counts);

    withAuthenticatedCloud(async (client) => {
      await client.from('stock_counts').upsert({
        id: session.id,
        store_id: session.storeId || '',
        status: session.status,
        data: sanitizeForCloud(session),
        updated_at: session.startedAt,
      });
    });

    this.logAudit(conductedBy, 'Inventory Manager', `بدء جلسة جرد لمتجر ${storeId}`, session.id);
    return session;
  }

  static updateStockCountItem(sessionId: string, productId: string, countedQty: number): StockCountSession {
    const counts = this.getStockCounts();
    const idx = counts.findIndex((c) => c.id === sessionId);
    if (idx === -1) throw new Error('جلسة الجرد غير موجودة');

    const session = counts[idx];
    const item = session.items.find((i) => i.productId === productId);
    if (item) {
      item.countedStock = countedQty;
      item.difference = countedQty - item.systemStock;
    }
    counts[idx] = session;
    setJSON(KEYS.STOCK_COUNTS, counts);

    withAuthenticatedCloud(async (client) => {
      await client.from('stock_counts').upsert({
        id: session.id,
        store_id: session.storeId || '',
        status: session.status,
        data: sanitizeForCloud(session),
        updated_at: new Date().toISOString(),
      });
    });
    return session;
  }

  static reconcileStockCount(sessionId: string, approvedBy: string): StockCountSession {
    const counts = this.getStockCounts();
    const idx = counts.findIndex((c) => c.id === sessionId);
    if (idx === -1) throw new Error('جلسة الجرد غير موجودة');

    const session = counts[idx];
    for (const item of session.items) {
      if (item.difference !== 0 && !item.adjusted) {
        this.adjustProductStock(
          item.productId,
          item.difference,
          'stock_count',
          `تسوية جرد ${session.sessionNumber}`,
          approvedBy,
          session.id
        );
        item.adjusted = true;
      }
    }

    session.status = 'approved';
    session.completedAt = new Date().toISOString();
    session.approvedBy = approvedBy;
    counts[idx] = session;
    setJSON(KEYS.STOCK_COUNTS, counts);

    withAuthenticatedCloud(async (client) => {
      await client.from('stock_counts').upsert({
        id: session.id,
        store_id: session.storeId || '',
        status: session.status,
        data: sanitizeForCloud(session),
        updated_at: session.completedAt,
      });
    });

    this.logAudit(approvedBy, 'Owner', `اعتماد وتسوية جلسة الجرد ${session.sessionNumber}`, session.id);
    return session;
  }

  // Suppliers & Purchase Orders (Synced to Supabase)
  static getSuppliers(): Supplier[] {
    return getJSON<Supplier[]>(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
  }

  static saveSupplier(sup: Supplier): Supplier {
    const list = this.getSuppliers();
    const idx = list.findIndex((s) => s.id === sup.id);
    if (idx >= 0) list[idx] = sup;
    else list.unshift(sup);
    setJSON(KEYS.SUPPLIERS, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('suppliers').upsert({
        id: sup.id,
        data: sanitizeForCloud(sup),
        updated_at: new Date().toISOString(),
      });
    });
    return sup;
  }

  static getPurchaseOrders(storeId?: StoreId): PurchaseOrder[] {
    const list = getJSON<PurchaseOrder[]>(KEYS.PURCHASE_ORDERS, INITIAL_PURCHASE_ORDERS);
    if (storeId) return list.filter((p) => p.storeId === storeId);
    return list;
  }

  static createPurchaseOrder(data: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt'>): PurchaseOrder {
    const list = this.getPurchaseOrders();
    const poNumber = `PO-${Date.now().toString().slice(-6)}`;
    const newPO: PurchaseOrder = {
      ...data,
      id: `po-${Date.now()}`,
      poNumber,
      createdAt: new Date().toISOString(),
    };
    list.unshift(newPO);
    setJSON(KEYS.PURCHASE_ORDERS, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('purchase_orders').upsert({
        id: newPO.id,
        store_id: newPO.storeId || '',
        status: newPO.status || 'draft',
        data: sanitizeForCloud(newPO),
        updated_at: newPO.createdAt,
      });
    });
    return newPO;
  }

  static receivePurchaseOrder(poId: string, actorName: string): PurchaseOrder {
    const list = this.getPurchaseOrders();
    const idx = list.findIndex((p) => p.id === poId);
    if (idx === -1) throw new Error('أمر الشراء غير موجود');

    const po = list[idx];
    if (po.status === 'received') return po;

    for (const item of po.items) {
      item.receivedQty = item.quantity;
      this.adjustProductStock(
        item.productId,
        item.quantity,
        'purchase',
        `استلام أمر توريد ${po.poNumber} من ${po.supplierName}`,
        actorName,
        po.id
      );
    }

    po.status = 'received';
    po.receivedAt = new Date().toISOString();
    list[idx] = po;
    setJSON(KEYS.PURCHASE_ORDERS, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('purchase_orders').upsert({
        id: po.id,
        store_id: po.storeId || '',
        status: po.status,
        data: sanitizeForCloud(po),
        updated_at: po.receivedAt,
      });
    });

    this.logAudit(actorName, 'Inventory Manager', `استلام وتخزين أمر شراء ${po.poNumber}`, po.id, 'ordered', 'received');
    return po;
  }

  // Returns (Synced to Supabase)
  static getReturns(): ReturnRecord[] {
    return getJSON<ReturnRecord[]>(KEYS.RETURNS, []);
  }

  static processReturn(data: Omit<ReturnRecord, 'id' | 'returnNumber' | 'createdAt'>, actorName: string): ReturnRecord {
    const list = this.getReturns();
    const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
    const ret: ReturnRecord = {
      ...data,
      id: `ret-${Date.now()}`,
      returnNumber,
      createdAt: new Date().toISOString(),
    };

    if (data.returnedToInventory && data.condition !== 'damaged') {
      this.adjustProductStock(
        data.productId,
        data.quantity,
        'return',
        `مرتجع رقم ${returnNumber} (${data.reason})`,
        actorName,
        ret.id
      );
    }

    list.unshift(ret);
    setJSON(KEYS.RETURNS, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('returns').upsert({
        id: ret.id,
        data: sanitizeForCloud(ret),
        created_at: ret.createdAt,
      });
    });

    this.logAudit(actorName, 'Cashier', `تسجيل مرتجع ${returnNumber}`, ret.id, '', `${data.refundAmount}`);
    return ret;
  }

  // Deliveries (Synced to Supabase + Proof-of-Delivery OTP verification)
  static getDeliveries(): DeliveryRecord[] {
    return getJSON<DeliveryRecord[]>(KEYS.DELIVERIES, []);
  }

  static createDelivery(data: Omit<DeliveryRecord, 'id' | 'updatedAt'>): DeliveryRecord {
    const list = this.getDeliveries();
    const delivery: DeliveryRecord = {
      ...data,
      id: `del-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    list.unshift(delivery);
    setJSON(KEYS.DELIVERIES, list);

    withPublicCloud(async (client) => {
      await client.from('deliveries').upsert({
        id: delivery.id,
        order_id: delivery.orderId || '',
        status: delivery.status || 'waiting',
        data: sanitizeForCloud(delivery),
        updated_at: delivery.updatedAt,
      });
    });
    return delivery;
  }

  static updateDeliveryStatus(
    deliveryId: string,
    status: DeliveryRecord['status'],
    driverName?: string,
    driverPhone?: string,
    proofNote?: string
  ): DeliveryRecord {
    const list = this.getDeliveries();
    const idx = list.findIndex((d) => d.id === deliveryId);
    if (idx === -1) throw new Error('سجل التوصيل غير موجود');

    const d = list[idx];
    d.status = status;
    if (driverName) d.driverName = driverName;
    if (driverPhone) d.driverPhone = driverPhone;
    if (proofNote) d.notes = proofNote;
    d.updatedAt = new Date().toISOString();

    list[idx] = d;
    setJSON(KEYS.DELIVERIES, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('deliveries').upsert({
        id: d.id,
        order_id: d.orderId || '',
        status: d.status,
        data: sanitizeForCloud(d),
        updated_at: d.updatedAt,
      });
    });

    if (status === 'on_the_way') {
      this.updateOrderStatus(d.orderId, 'out_for_delivery', driverName || 'مندوب التوصيل', 'الشحنة في طريقها للعميل');
    } else if (status === 'delivered') {
      this.updateOrderStatus(
        d.orderId,
        'delivered',
        driverName || 'مندوب التوصيل',
        proofNote || 'تم تسليم الشحنة للعميل بنجاح'
      );
    }

    return d;
  }

  // Coupons (Synced to Supabase)
  static getCoupons(): Coupon[] {
    return getJSON<Coupon[]>(KEYS.COUPONS, INITIAL_COUPONS);
  }

  static validateCoupon(
    code: string,
    subtotal: number,
    storeId?: StoreId
  ): { valid: boolean; discount: number; message: string; coupon?: Coupon } {
    const coupons = this.getCoupons();
    const c = coupons.find((cp) => cp.code.toUpperCase() === code.trim().toUpperCase() && cp.active);
    if (!c) {
      return { valid: false, discount: 0, message: 'كوبون الخصم غير صحيح أو منتهي الصلاحية' };
    }

    if (c.usageLimit > 0 && c.timesUsed >= c.usageLimit) {
      return { valid: false, discount: 0, message: 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون' };
    }

    if (subtotal < c.minOrder) {
      return { valid: false, discount: 0, message: `الحد الأدنى لاستخدام هذا الكوبون هو ${c.minOrder}` };
    }

    if (c.applicableStores && c.applicableStores.length > 0 && storeId && !c.applicableStores.includes(storeId)) {
      return { valid: false, discount: 0, message: 'هذا الكوبون غير متاح لهذا القسم' };
    }

    let discount = 0;
    if (c.discountType === 'percentage') {
      discount = (subtotal * c.discountValue) / 100;
      if (c.maxDiscount && discount > c.maxDiscount) discount = c.maxDiscount;
    } else if (c.discountType === 'fixed') {
      discount = c.discountValue;
    }

    return { valid: true, discount, message: 'تم تفعيل الكوبون بنجاح!', coupon: c };
  }

  static saveCoupon(coupon: Coupon): Coupon {
    const list = this.getCoupons();
    const idx = list.findIndex((c) => c.id === coupon.id);
    if (idx >= 0) list[idx] = coupon;
    else list.unshift(coupon);
    setJSON(KEYS.COUPONS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('coupons').upsert({
        id: coupon.id,
        active: coupon.active ?? true,
        data: sanitizeForCloud(coupon),
        updated_at: new Date().toISOString(),
      });
    });
    return coupon;
  }

  // Offers (Synced to Supabase)
  static getOffers(): Offer[] {
    return getJSON<Offer[]>(KEYS.OFFERS, INITIAL_OFFERS);
  }

  static saveOffer(offer: Offer): Offer {
    const list = this.getOffers();
    const idx = list.findIndex((o) => o.id === offer.id);
    if (idx >= 0) list[idx] = offer;
    else list.unshift(offer);
    setJSON(KEYS.OFFERS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('offers').upsert({
        id: offer.id,
        active: offer.active ?? true,
        data: sanitizeForCloud(offer),
        updated_at: new Date().toISOString(),
      });
    });
    return offer;
  }

  static deleteOffer(id: string): void {
    const list = this.getOffers().filter((o) => o.id !== id);
    setJSON(KEYS.OFFERS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('offers').delete().eq('id', id);
    });
  }

  // Interactive Polls (Synced to Supabase)
  static getPolls(): Poll[] {
    return getJSON<Poll[]>(KEYS.POLLS, INITIAL_POLLS);
  }

  static savePoll(poll: Poll): Poll {
    const list = this.getPolls();
    const idx = list.findIndex((p) => p.id === poll.id);
    if (idx >= 0) list[idx] = poll;
    else list.unshift(poll);
    setJSON(KEYS.POLLS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('polls').upsert({
        id: poll.id,
        active: poll.active ?? true,
        data: sanitizeForCloud(poll),
        updated_at: new Date().toISOString(),
      });
    });
    return poll;
  }

  static deletePoll(id: string): void {
    const list = this.getPolls().filter((p) => p.id !== id);
    setJSON(KEYS.POLLS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('polls').delete().eq('id', id);
    });
  }

  static getUserPollVotes(): Record<string, string> {
    return getJSON<Record<string, string>>(KEYS.POLL_VOTES, {});
  }

  static voteInPoll(pollId: string, optionId: string): Poll | null {
    const votesMap = this.getUserPollVotes();
    if (votesMap[pollId]) return null;

    const polls = this.getPolls();
    const idx = polls.findIndex((p) => p.id === pollId);
    if (idx === -1) return null;

    const target = polls[idx];
    const updatedPoll: Poll = {
      ...target,
      options: target.options.map((opt) =>
        opt.id === optionId ? { ...opt, votes: (opt.votes || 0) + 1 } : opt
      ),
    };
    polls[idx] = updatedPoll;
    setJSON(KEYS.POLLS, polls);
    votesMap[pollId] = optionId;
    setJSON(KEYS.POLL_VOTES, votesMap);

    withPublicCloud(async (client) => {
      await client.rpc('vote_in_poll', {
        p_poll_id: pollId,
        p_option_id: optionId,
      });
    });

    return updatedPoll;
  }

  // Albasha Magazine / Blog Articles (Synced to Supabase)
  static getArticles(storeId?: StoreId): MagazineArticle[] {
    const list = getJSON<MagazineArticle[]>(KEYS.ARTICLES, INITIAL_ARTICLES);
    if (storeId) return list.filter((a) => a.storeId === storeId);
    return list;
  }

  static saveArticle(article: MagazineArticle): MagazineArticle {
    const list = this.getArticles();
    const idx = list.findIndex((a) => a.id === article.id);
    if (idx >= 0) list[idx] = article;
    else list.unshift(article);
    setJSON(KEYS.ARTICLES, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('articles').upsert({
        id: article.id,
        active: article.active ?? true,
        data: sanitizeForCloud(article),
        updated_at: new Date().toISOString(),
      });
    });
    return article;
  }

  static deleteArticle(id: string): void {
    const list = this.getArticles().filter((a) => a.id !== id);
    setJSON(KEYS.ARTICLES, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('articles').delete().eq('id', id);
    });
  }

  // Expenses (Synced to Supabase)
  static getExpenses(storeId?: StoreId): Expense[] {
    const list = getJSON<Expense[]>(KEYS.EXPENSES, INITIAL_EXPENSES);
    if (storeId) return list.filter((e) => e.storeId === storeId);
    return list;
  }

  static addExpense(expense: Omit<Expense, 'id'>): Expense {
    const list = this.getExpenses();
    const newExp: Expense = { ...expense, id: `exp-${Date.now()}` };
    list.unshift(newExp);
    setJSON(KEYS.EXPENSES, list);

    withAuthenticatedCloud(async (client) => {
      await client.from('expenses').upsert({
        id: newExp.id,
        store_id: newExp.storeId || '',
        data: sanitizeForCloud(newExp),
        created_at: new Date().toISOString(),
      });
    });

    const shift = this.getActiveShift(expense.storeId);
    if (shift) {
      shift.expensesTotal += expense.amount;
      shift.expectedCash -= expense.amount;
      const shifts = this.getShifts();
      const sIdx = shifts.findIndex((s) => s.id === shift.id);
      if (sIdx >= 0) {
        shifts[sIdx] = shift;
        setJSON(KEYS.SHIFTS, shifts);
        withAuthenticatedCloud(async (client) => {
          await client.from('shifts').upsert({
            id: shift.id,
            store_id: shift.storeId || '',
            status: shift.status,
            data: sanitizeForCloud(shift),
            updated_at: new Date().toISOString(),
          });
        });
      }
    }

    this.logAudit(expense.createdBy, 'Cashier', `تسجيل مصروف ${expense.title}`, newExp.id, '', `${expense.amount}`);
    return newExp;
  }

  static deleteExpense(id: string): void {
    const list = this.getExpenses().filter((e) => e.id !== id);
    setJSON(KEYS.EXPENSES, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('expenses').delete().eq('id', id);
    });
  }

  static deleteCoupon(id: string): void {
    const list = this.getCoupons().filter((c) => c.id !== id);
    setJSON(KEYS.COUPONS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('coupons').delete().eq('id', id);
    });
  }

  static deleteSupplier(id: string): void {
    const list = this.getSuppliers().filter((s) => s.id !== id);
    setJSON(KEYS.SUPPLIERS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('suppliers').delete().eq('id', id);
    });
  }

  static deleteCustomer(id: string): void {
    const list = this.getCustomers().filter((c) => c.id !== id);
    setJSON(KEYS.CUSTOMERS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('customers').delete().eq('id', id);
    });
  }

  static deletePurchaseOrder(id: string): void {
    const list = this.getPurchaseOrders().filter((p) => p.id !== id);
    setJSON(KEYS.PURCHASE_ORDERS, list);
    withAuthenticatedCloud(async (client) => {
      await client.from('purchase_orders').delete().eq('id', id);
    });
  }
}
