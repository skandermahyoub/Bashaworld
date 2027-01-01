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
  calculateEarnedPoints,
  getEffectiveLoyaltyConfig,
  normalizeLoyaltyConfig,
  resolveTierRule,
} from '../utils/loyaltyEngine';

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
import { REAL_PRODUCTS_CATALOG } from '../data/realProductsCatalog';
import { supabase, isSupabaseConfigured } from './supabase';
import { UserRole } from '../types/auth';

export const LEGACY_DEMO_PRODUCT_IDS: string[] = [
  'prod-sh-1', 'prod-sh-2', 'prod-sh-3', 'prod-sh-4', 'prod-sh-5',
  'prod-vp-1', 'prod-vp-2', 'prod-vp-3', 'prod-vp-4', 'prod-vp-5',
  'prod-pf-1', 'prod-pf-2', 'prod-pf-3', 'prod-pf-4', 'prod-pf-5',
  'prod-bq-1', 'prod-bq-2', 'prod-bq-3', 'prod-bq-4', 'prod-bq-5',
];

const UPGRADED_STORE_BANNERS: Record<string, string> = {
  '/assets/images/store_shisha_luxury_1790188141619.jpg': '/assets/images/store_shisha_royal_1798399589922.jpg',
  '/assets/images/store_vape_modern_1790188151910.jpg': '/assets/images/store_vape_royal_1798399592488.jpg',
  '/assets/images/store_perfume_oud_1790188162019.jpg': '/assets/images/store_perfume_royal_1798399592026.jpg',
  '/assets/images/store_boutique_gifts_1790188172111.jpg': '/assets/images/store_boutique_royal_1798399592973.jpg',
  '/assets/images/store_pets_luxury_1790188182688.jpg': '/assets/images/store_pets_royal_1798399593286.jpg',
};

const UPGRADED_HERO_SLIDE_IMAGES: Record<string, string> = {
  '/assets/images/hero_welcome_albasha_1797243673890.jpg': '/assets/images/hero_slide_welcome_1798544751667.jpg',
  '/assets/images/hero_albasha_luxury_1790188129193.jpg': '/assets/images/hero_slide_shisha_1798544754181.jpg',
  '/assets/images/hero_offers_royal_1797243674864.jpg': '/assets/images/hero_slide_offers_1798544753905.jpg',
  'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=1600&q=80': '/assets/images/hero_slide_flowers_1798544754104.jpg',
};

const UPGRADED_HERO_BY_SLIDE_ID: Record<string, { oldUrls: string[]; nextUrl: string }> = {
  'slide-vape': {
    oldUrls: ['/assets/images/store_vape_royal_1798399592488.jpg', '/assets/images/store_vape_modern_1790188151910.jpg'],
    nextUrl: '/assets/images/hero_slide_vape_1798544755817.jpg',
  },
  'slide-perfume': {
    oldUrls: ['/assets/images/store_perfume_royal_1798399592026.jpg', '/assets/images/store_perfume_oud_1790188162019.jpg'],
    nextUrl: '/assets/images/hero_slide_perfume_1798544755555.jpg',
  },
  'slide-boutique': {
    oldUrls: ['/assets/images/store_boutique_royal_1798399592973.jpg', '/assets/images/store_boutique_gifts_1790188172111.jpg'],
    nextUrl: '/assets/images/hero_slide_flowers_1798544754104.jpg',
  },
  'slide-shisha': {
    oldUrls: ['/assets/images/store_shisha_royal_1798399589922.jpg', '/assets/images/store_shisha_luxury_1790188141619.jpg'],
    nextUrl: '/assets/images/hero_slide_shisha_1798544754181.jpg',
  },
};

function upgradeBannerUrl(url: string | undefined): string {
  if (!url) return '';
  return UPGRADED_STORE_BANNERS[url] || url;
}

function upgradeHeroSlideUrl(slideId: string, url: string | undefined): string {
  if (!url) return '';
  if (UPGRADED_HERO_SLIDE_IMAGES[url]) return UPGRADED_HERO_SLIDE_IMAGES[url];
  const byId = UPGRADED_HERO_BY_SLIDE_ID[slideId];
  if (byId && byId.oldUrls.includes(url)) return byId.nextUrl;
  return UPGRADED_STORE_BANNERS[url] || url;
}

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
  VOTER_TOKEN: 'albasha_voter_token_v1',
  ARTICLES: 'albasha_articles_v1',
  COMPARE: 'albasha_compare_v1',
  PENDING_SYNC_QUEUE: 'albasha_pending_sync_v1',
  TRACKED_ORDERS: 'albasha_tracked_orders_v1',
  CLOUD_BOOTSTRAPPED: 'albasha_cloud_bootstrapped_v1',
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

let seqCounter = 0;

export function generateUniqueId(prefix: string): string {
  seqCounter = (seqCounter + 1) % 100000;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${seqCounter.toString(36)}-${rand}`;
}

export function generateDocNumber(prefix: string): string {
  seqCounter = (seqCounter + 1) % 1296;
  const d = new Date();
  const stamp =
    String(d.getFullYear()).slice(-2) +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0') +
    String(d.getHours()).padStart(2, '0') +
    String(d.getMinutes()).padStart(2, '0') +
    String(d.getSeconds()).padStart(2, '0');
  const seqPart = seqCounter.toString(36).toUpperCase().padStart(2, '0');
  const randPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 4).toUpperCase()
      : Math.random().toString(36).slice(2, 6).toUpperCase().padStart(4, '0');
  return `${prefix}-${stamp}-${seqPart}${randPart}`;
}

interface PendingSyncItem {
  id: string;
  table: string;
  op: 'upsert' | 'delete' | 'rpc';
  rowId?: string;
  payload?: any;
  rpcName?: string;
  createdAt: string;
}

type SyncWarningListener = (message: string) => void;
const syncWarningListeners = new Set<SyncWarningListener>();

function emitSyncWarning(message: string): void {
  console.warn('Cloud sync warning:', message);
  syncWarningListeners.forEach((cb) => {
    try {
      cb(message);
    } catch {
      // ignore listener errors
    }
  });
}

function getPendingSyncQueue(): PendingSyncItem[] {
  return getJSON<PendingSyncItem[]>(KEYS.PENDING_SYNC_QUEUE, []);
}

function savePendingSyncQueue(queue: PendingSyncItem[]): void {
  setJSON(KEYS.PENDING_SYNC_QUEUE, queue.slice(0, 250));
}

function enqueuePendingSync(item: Omit<PendingSyncItem, 'id' | 'createdAt'>): void {
  const queue = getPendingSyncQueue();
  const filtered = queue.filter((q) => {
    if (item.op === 'rpc') {
      return !(q.op === 'rpc' && q.rpcName === item.rpcName && JSON.stringify(q.payload) === JSON.stringify(item.payload));
    }
    if (item.rowId) {
      return !(q.table === item.table && q.rowId === item.rowId);
    }
    return true;
  });
  filtered.push({
    ...item,
    id: generateUniqueId('sync'),
    createdAt: new Date().toISOString(),
  });
  savePendingSyncQueue(filtered);
}

function getPendingIdsForTable(table: string): Set<string> {
  const ids = new Set<string>();
  for (const item of getPendingSyncQueue()) {
    if (item.table === table && item.rowId) {
      ids.add(item.rowId);
    }
  }
  return ids;
}

function getPendingDeletesForTable(table: string): Set<string> {
  const ids = new Set<string>();
  for (const item of getPendingSyncQueue()) {
    if (item.table === table && item.op === 'delete' && item.rowId) {
      ids.add(item.rowId);
    }
  }
  return ids;
}

function getDocTimestamp(doc: any): number {
  if (!doc || typeof doc !== 'object') return 0;
  const raw = doc.updatedAt || doc.completedAt || doc.receivedAt || doc.createdAt || doc.date;
  if (!raw) return 0;
  const ms = Date.parse(String(raw));
  return Number.isFinite(ms) ? ms : 0;
}

function mergeCloudDocs<T extends { id: string }>(
  local: T[],
  cloud: T[],
  pendingIds?: Set<string>,
  pendingDeleteIds?: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const item of cloud) {
    if (!pendingDeleteIds?.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const localItem of local) {
    if (pendingDeleteIds?.has(localItem.id)) continue;
    const cloudItem = map.get(localItem.id);
    if (!cloudItem) {
      if (pendingIds?.has(localItem.id)) {
        map.set(localItem.id, localItem);
      }
      continue;
    }
    if (pendingIds?.has(localItem.id) || getDocTimestamp(localItem) > getDocTimestamp(cloudItem)) {
      map.set(localItem.id, localItem);
    }
  }
  return Array.from(map.values());
}

async function withAuthenticatedCloud(
  fn: (client: NonNullable<typeof supabase>, uid: string) => Promise<void>,
  fallbackQueue?: Omit<PendingSyncItem, 'id' | 'createdAt'>
): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return false;
    await fn(supabase, uid);
    return true;
  } catch (e) {
    if (fallbackQueue) {
      enqueuePendingSync(fallbackQueue);
    }
    const msg = e instanceof Error ? e.message : 'تعذر مزامنة التغييرات مع الخادم؛ تم حفظها لإعادة المحاولة';
    emitSyncWarning(msg);
    return false;
  }
}

async function checkSupabaseResult<T>(
  promise: PromiseLike<{ data?: T; error: { message: string } | null }>,
  contextLabel: string
): Promise<T | undefined> {
  const { data, error } = await promise;
  if (error) {
    throw new Error(`${contextLabel}: ${error.message}`);
  }
  return data;
}

async function cloudFetchDataList<T>(table: string, limitCount = 250): Promise<{ ok: boolean; items: T[] }> {
  if (!supabase || !isSupabaseConfigured) return { ok: false, items: [] };
  try {
    const pageSize = Math.min(limitCount, 500);
    const items: T[] = [];
    let from = 0;

    while (from < limitCount) {
      const to = Math.min(from + pageSize - 1, limitCount - 1);
      const { data, error } = await supabase.from(table).select('data').range(from, to);
      if (error) {
        console.warn(`Supabase fetch warning (${table}):`, error.message);
        return { ok: false, items: [] };
      }
      const batch = (data || []).map((r: { data: T }) => r.data).filter(Boolean);
      items.push(...batch);
      if (batch.length < pageSize) break;
      from += pageSize;
    }

    return { ok: true, items };
  } catch (e) {
    console.warn(`Supabase fetch error (${table}):`, e);
    return { ok: false, items: [] };
  }
}

export class StorageService {
  private static isSyncingWithCloud = false;

  static subscribeSyncWarnings(listener: SyncWarningListener): () => void {
    syncWarningListeners.add(listener);
    return () => syncWarningListeners.delete(listener);
  }

  static getPendingSyncCount(): number {
    return getPendingSyncQueue().length;
  }

  static async flushPendingSyncQueue(): Promise<number> {
    if (!supabase || !isSupabaseConfigured || !navigator.onLine) return 0;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return 0;

    const queue = getPendingSyncQueue();
    if (queue.length === 0) return 0;

    let flushed = 0;
    const remaining: PendingSyncItem[] = [];
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        if (item.op === 'upsert') {
          await checkSupabaseResult(
            supabase.from(item.table).upsert(item.payload),
            `Pending upsert (${item.table})`
          );
        } else if (item.op === 'delete' && item.rowId) {
          await checkSupabaseResult(
            supabase.from(item.table).delete().eq('id', item.rowId),
            `Pending delete (${item.table})`
          );
        } else if (item.op === 'rpc' && item.rpcName) {
          await checkSupabaseResult(
            supabase.rpc(item.rpcName, item.payload),
            `Pending RPC (${item.rpcName})`
          );
        }
        flushed++;
      } catch (err) {
        console.warn('Pending sync item deferred:', item.table, item.op, err);
        remaining.push(item);
      }
    }
    savePendingSyncQueue(remaining);
    return flushed;
  }

  static clearSensitiveStaffData(): void {
    const sensitiveKeys = [
      KEYS.ORDERS,
      KEYS.INVOICES,
      KEYS.CUSTOMERS,
      KEYS.SHIFTS,
      KEYS.ACTIVE_SHIFT_ID,
      KEYS.AUDIT_LOGS,
      KEYS.SUPPLIERS,
      KEYS.PURCHASE_ORDERS,
      KEYS.EXPENSES,
      KEYS.RETURNS,
      KEYS.DELIVERIES,
      KEYS.INVENTORY_MOVEMENTS,
      KEYS.STOCK_COUNTS,
      KEYS.STOCK_TRANSFERS,
      KEYS.OFFLINE_POS_QUEUE,
      KEYS.HELD_CARTS,
      KEYS.COUPONS,
      KEYS.PROCESSED_OPS,
      KEYS.PENDING_SYNC_QUEUE,
      KEYS.TRACKED_ORDERS,
      'albasha_customer_phone_v1',
    ];
    for (const key of sensitiveKeys) {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore storage errors
      }
    }
    setJSON(KEYS.ORDERS, []);
    setJSON(KEYS.INVOICES, []);
    setJSON(KEYS.CUSTOMERS, []);
    setJSON(KEYS.SHIFTS, []);
    setJSON(KEYS.AUDIT_LOGS, []);
    setJSON(KEYS.SUPPLIERS, []);
    setJSON(KEYS.PURCHASE_ORDERS, []);
    setJSON(KEYS.EXPENSES, []);
    setJSON(KEYS.RETURNS, []);
    setJSON(KEYS.DELIVERIES, []);
    setJSON(KEYS.INVENTORY_MOVEMENTS, []);
    setJSON(KEYS.STOCK_COUNTS, []);
    setJSON(KEYS.STOCK_TRANSFERS, []);
    setJSON(KEYS.OFFLINE_POS_QUEUE, []);
    setJSON(KEYS.HELD_CARTS, []);
    setJSON(KEYS.COUPONS, []);
  }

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

      // Flush queued offline staff edits before pulling cloud snapshots
      if (realRole) {
        await this.flushPendingSyncQueue();
      }

      // 1. Global Settings (app_settings/global) & first-time bootstrap detection
      let isCloudBootstrapped = getJSON<boolean>(KEYS.CLOUD_BOOTSTRAPPED, false);
      let isFreshDatabase = false;
      try {
        const { data: settingsRow, error: settingsErr } = await supabase
          .from('app_settings')
          .select('data')
          .eq('id', 'global')
          .maybeSingle();

        if (!settingsErr && settingsRow?.data) {
          isCloudBootstrapped = true;
          setJSON(KEYS.CLOUD_BOOTSTRAPPED, true);
          const pendingSettings = getPendingIdsForTable('app_settings').has('global');
          if (!pendingSettings) {
            setJSON(KEYS.SETTINGS, { ...this.getSettings(), ...(settingsRow.data as AppSettings) });
          }
        } else if (!settingsErr && !settingsRow) {
          isFreshDatabase = !isCloudBootstrapped;
          if (canManageCatalog && isFreshDatabase) {
            await checkSupabaseResult(
              supabase.from('app_settings').upsert({
                id: 'global',
                data: sanitizeForCloud({ ...this.getSettings(), updatedAt: new Date().toISOString() }),
                updated_at: new Date().toISOString(),
              }),
              'Bootstrap settings'
            );
            setJSON(KEYS.CLOUD_BOOTSTRAPPED, true);
            isCloudBootstrapped = true;
          }
        }
      } catch (e) {
        console.warn('Settings cloud sync notice:', e);
      }

      const allowInitialSeed = canManageCatalog && isFreshDatabase;

      // 1B. Stores
      try {
        const storesRes = await cloudFetchDataList<Store>('stores', 20);
        if (storesRes.ok) {
          if (storesRes.items.length > 0) {
            setJSON(
              KEYS.STORES,
              mergeCloudDocs(
                this.getStores(),
                storesRes.items,
                getPendingIdsForTable('stores'),
                getPendingDeletesForTable('stores')
              )
            );
          } else if (allowInitialSeed) {
            const rows = this.getStores().map((s) => ({
              id: s.id,
              data: sanitizeForCloud(s),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('stores').upsert(rows), 'Seed stores');
            }
          }
        }
      } catch (e) {
        console.warn('Stores cloud sync notice:', e);
      }

      // 2. Public Products Catalog (supports large catalogs up to 2,000 items)
      try {
        const prodsRes = await cloudFetchDataList<Product>('products', 2000);
        if (prodsRes.ok) {
          const pendingProdIds = getPendingIdsForTable('products');
          const pendingProdDeletes = getPendingDeletesForTable('products');
          if (prodsRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.PRODUCTS,
              mergeCloudDocs(this.getProducts(), prodsRes.items, pendingProdIds, pendingProdDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getProducts().map((p) => ({
              id: p.id,
              store_id: p.storeId,
              status: p.status || 'active',
              stock: p.stock ?? 0,
              data: sanitizeForCloud(p),
              updated_at: p.updatedAt || new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('products').upsert(rows), 'Seed products');
            }
          }
        }
      } catch (e) {
        console.warn('Products cloud sync notice:', e);
      }

      // 3. Coupons (Staff-only direct read; guests use validate_coupon_public RPC)
      if (canManageCatalog) {
        try {
          const couponsRes = await cloudFetchDataList<Coupon>('coupons', 100);
          if (couponsRes.ok) {
            const pendingIds = getPendingIdsForTable('coupons');
            const pendingDeletes = getPendingDeletesForTable('coupons');
            if (couponsRes.items.length > 0 || isCloudBootstrapped) {
              setJSON(
                KEYS.COUPONS,
                mergeCloudDocs(this.getCoupons(), couponsRes.items, pendingIds, pendingDeletes)
              );
            } else if (allowInitialSeed) {
              const seedCoupons = INITIAL_COUPONS;
              setJSON(KEYS.COUPONS, seedCoupons);
              const rows = seedCoupons.map((c) => ({
                id: c.id,
                active: c.active ?? true,
                data: sanitizeForCloud(c),
                updated_at: new Date().toISOString(),
              }));
              if (rows.length > 0) {
                await checkSupabaseResult(supabase.from('coupons').upsert(rows), 'Seed coupons');
              }
            }
          }
        } catch (e) {
          console.warn('Coupons cloud sync notice:', e);
        }
      }

      // 3A. Public Offers
      try {
        const offersRes = await cloudFetchDataList<Offer>('offers', 50);
        if (offersRes.ok) {
          const pendingIds = getPendingIdsForTable('offers');
          const pendingDeletes = getPendingDeletesForTable('offers');
          if (offersRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.OFFERS,
              mergeCloudDocs(this.getOffers(), offersRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getOffers().map((o) => ({
              id: o.id,
              active: o.active ?? true,
              data: sanitizeForCloud(o),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('offers').upsert(rows), 'Seed offers');
            }
          }
        }
      } catch (e) {
        console.warn('Offers cloud sync notice:', e);
      }

      // 3B. Public Polls & Magazine Articles
      try {
        const pollsRes = await cloudFetchDataList<Poll>('polls', 30);
        if (pollsRes.ok) {
          const pendingIds = getPendingIdsForTable('polls');
          const pendingDeletes = getPendingDeletesForTable('polls');
          if (pollsRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.POLLS,
              mergeCloudDocs(this.getPolls(), pollsRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getPolls().map((p) => ({
              id: p.id,
              active: p.active ?? true,
              data: sanitizeForCloud(p),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('polls').upsert(rows), 'Seed polls');
            }
          }
        }
      } catch (e) {
        console.warn('Polls cloud sync notice:', e);
      }

      try {
        const articlesRes = await cloudFetchDataList<MagazineArticle>('articles', 50);
        if (articlesRes.ok) {
          const pendingIds = getPendingIdsForTable('articles');
          const pendingDeletes = getPendingDeletesForTable('articles');
          if (articlesRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.ARTICLES,
              mergeCloudDocs(this.getArticles(), articlesRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getArticles().map((a) => ({
              id: a.id,
              active: a.active ?? true,
              data: sanitizeForCloud(a),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('articles').upsert(rows), 'Seed articles');
            }
          }
        }
      } catch (e) {
        console.warn('Articles cloud sync notice:', e);
      }

      // 4. Public Product Reviews
      try {
        const reviewsRes = await cloudFetchDataList<ProductReview>('reviews', 250);
        if (reviewsRes.ok) {
          const sanitizedCloud = reviewsRes.items.map((r) => ({ ...r, customerPhone: undefined }));
          setJSON(
            KEYS.REVIEWS,
            mergeCloudDocs(this.getAllReviews(), sanitizedCloud, getPendingIdsForTable('reviews'))
          );
        }
      } catch (e) {
        console.warn('Reviews cloud sync notice:', e);
      }

      // 5. Orders & Deliveries (Owner, Admin, Cashier, Delivery)
      if (canReadOrders) {
        const ordersRes = await cloudFetchDataList<Order>('orders', 200);
        if (ordersRes.ok) {
          setJSON(
            KEYS.ORDERS,
            mergeCloudDocs(
              this.getOrders(),
              ordersRes.items,
              getPendingIdsForTable('orders'),
              getPendingDeletesForTable('orders')
            )
          );
        }

        const deliveriesRes = await cloudFetchDataList<DeliveryRecord>('deliveries', 200);
        if (deliveriesRes.ok) {
          setJSON(
            KEYS.DELIVERIES,
            mergeCloudDocs(
              this.getDeliveries(),
              deliveriesRes.items,
              getPendingIdsForTable('deliveries'),
              getPendingDeletesForTable('deliveries')
            )
          );
        }
      }

      // 6. POS Invoices, Customers & Shifts (Owner, Admin, Cashier)
      if (canReadPosData) {
        const invsRes = await cloudFetchDataList<Invoice>('invoices', 200);
        if (invsRes.ok) {
          setJSON(
            KEYS.INVOICES,
            mergeCloudDocs(this.getInvoices(), invsRes.items, getPendingIdsForTable('invoices'))
          );
        }

        const custsRes = await cloudFetchDataList<Customer>('customers', 250);
        if (custsRes.ok) {
          const pendingIds = getPendingIdsForTable('customers');
          const pendingDeletes = getPendingDeletesForTable('customers');
          if (custsRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.CUSTOMERS,
              mergeCloudDocs(this.getCustomers(), custsRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            setJSON(KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
            const rows = INITIAL_CUSTOMERS.map((c) => ({
              id: c.id,
              phone: c.phone || '',
              data: sanitizeForCloud(c),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('customers').upsert(rows), 'Seed customers');
            }
          }
        }

        const shiftsRes = await cloudFetchDataList<CashierShift>('shifts', 100);
        if (shiftsRes.ok) {
          setJSON(
            KEYS.SHIFTS,
            mergeCloudDocs(this.getShifts(), shiftsRes.items, getPendingIdsForTable('shifts'))
          );
        }
      }

      // 7. Inventory Movements, Branches, Stock Counts & Transfers
      if (canReadInventory) {
        const movsRes = await cloudFetchDataList<InventoryMovement>('inventory_movements', 250);
        if (movsRes.ok) {
          setJSON(
            KEYS.INVENTORY_MOVEMENTS,
            mergeCloudDocs(this.getInventoryMovements(), movsRes.items, getPendingIdsForTable('inventory_movements'))
          );
        }

        const countsRes = await cloudFetchDataList<StockCountSession>('stock_counts', 100);
        if (countsRes.ok) {
          setJSON(
            KEYS.STOCK_COUNTS,
            mergeCloudDocs(this.getStockCounts(), countsRes.items, getPendingIdsForTable('stock_counts'))
          );
        }

        const branchesRes = await cloudFetchDataList<Branch>('branches', 50);
        if (branchesRes.ok) {
          if (branchesRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.BRANCHES,
              mergeCloudDocs(this.getBranches(), branchesRes.items, getPendingIdsForTable('branches'))
            );
          } else if (allowInitialSeed) {
            const rows = this.getBranches().map((b) => ({
              id: b.id,
              data: sanitizeForCloud(b),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('branches').upsert(rows), 'Seed branches');
            }
          }
        }

        const transfersRes = await cloudFetchDataList<StockTransfer>('stock_transfers', 150);
        if (transfersRes.ok) {
          setJSON(
            KEYS.STOCK_TRANSFERS,
            mergeCloudDocs(this.getStockTransfers(), transfersRes.items, getPendingIdsForTable('stock_transfers'))
          );
        }
      }

      // 8. Admin ERP Tables (Suppliers, Purchase Orders, Returns, Expenses, Audit Logs)
      if (canReadAdminOps) {
        const supsRes = await cloudFetchDataList<Supplier>('suppliers', 150);
        if (supsRes.ok) {
          const pendingIds = getPendingIdsForTable('suppliers');
          const pendingDeletes = getPendingDeletesForTable('suppliers');
          if (supsRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.SUPPLIERS,
              mergeCloudDocs(this.getSuppliers(), supsRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getSuppliers().map((s) => ({
              id: s.id,
              data: sanitizeForCloud(s),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('suppliers').upsert(rows), 'Seed suppliers');
            }
          }
        }

        const posRes = await cloudFetchDataList<PurchaseOrder>('purchase_orders', 150);
        if (posRes.ok) {
          const pendingIds = getPendingIdsForTable('purchase_orders');
          const pendingDeletes = getPendingDeletesForTable('purchase_orders');
          if (posRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.PURCHASE_ORDERS,
              mergeCloudDocs(this.getPurchaseOrders(), posRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getPurchaseOrders().map((po) => ({
              id: po.id,
              store_id: po.storeId || '',
              status: po.status || 'draft',
              data: sanitizeForCloud(po),
              updated_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('purchase_orders').upsert(rows), 'Seed purchase orders');
            }
          }
        }

        const retsRes = await cloudFetchDataList<ReturnRecord>('returns', 150);
        if (retsRes.ok) {
          setJSON(
            KEYS.RETURNS,
            mergeCloudDocs(this.getReturns(), retsRes.items, getPendingIdsForTable('returns'))
          );
        }

        const expsRes = await cloudFetchDataList<Expense>('expenses', 200);
        if (expsRes.ok) {
          const pendingIds = getPendingIdsForTable('expenses');
          const pendingDeletes = getPendingDeletesForTable('expenses');
          if (expsRes.items.length > 0 || isCloudBootstrapped) {
            setJSON(
              KEYS.EXPENSES,
              mergeCloudDocs(this.getExpenses(), expsRes.items, pendingIds, pendingDeletes)
            );
          } else if (allowInitialSeed) {
            const rows = this.getExpenses().map((e) => ({
              id: e.id,
              store_id: e.storeId || '',
              data: sanitizeForCloud(e),
              created_at: new Date().toISOString(),
            }));
            if (rows.length > 0) {
              await checkSupabaseResult(supabase.from('expenses').upsert(rows), 'Seed expenses');
            }
          }
        }

        const logsRes = await cloudFetchDataList<AuditLog>('audit_logs', 200);
        if (logsRes.ok) {
          setJSON(
            KEYS.AUDIT_LOGS,
            mergeCloudDocs(this.getAuditLogs(), logsRes.items, getPendingIdsForTable('audit_logs'))
          );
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
      const fetchLimit = table === 'products' ? 2000 : 250;
      const res = await cloudFetchDataList<any>(table, fetchLimit);
      if (res.ok) {
        const currentLocal = getJSON<any[]>(key, []);
        setJSON(
          key,
          mergeCloudDocs(currentLocal, res.items, getPendingIdsForTable(table), getPendingDeletesForTable(table))
        );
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
    if (!localStorage.getItem(KEYS.CUSTOMERS)) {
      setJSON(KEYS.CUSTOMERS, isSupabaseConfigured ? [] : INITIAL_CUSTOMERS);
    }
    if (!localStorage.getItem(KEYS.SUPPLIERS)) {
      setJSON(KEYS.SUPPLIERS, isSupabaseConfigured ? [] : INITIAL_SUPPLIERS);
    }
    if (!localStorage.getItem(KEYS.PURCHASE_ORDERS)) {
      setJSON(KEYS.PURCHASE_ORDERS, isSupabaseConfigured ? [] : INITIAL_PURCHASE_ORDERS);
    }
    if (!localStorage.getItem(KEYS.COUPONS)) {
      setJSON(KEYS.COUPONS, isSupabaseConfigured ? [] : INITIAL_COUPONS);
    }
    if (!localStorage.getItem(KEYS.OFFERS)) setJSON(KEYS.OFFERS, INITIAL_OFFERS);
    if (!localStorage.getItem(KEYS.POLLS)) setJSON(KEYS.POLLS, INITIAL_POLLS);
    if (!localStorage.getItem(KEYS.POLL_VOTES)) setJSON(KEYS.POLL_VOTES, {});
    if (!localStorage.getItem(KEYS.VOTER_TOKEN)) setJSON(KEYS.VOTER_TOKEN, generateUniqueId('vtr'));
    if (!localStorage.getItem(KEYS.ARTICLES)) setJSON(KEYS.ARTICLES, INITIAL_ARTICLES);
    if (!localStorage.getItem(KEYS.EXPENSES)) {
      setJSON(KEYS.EXPENSES, isSupabaseConfigured ? [] : INITIAL_EXPENSES);
    }
    if (!localStorage.getItem(KEYS.USERS)) {
      setJSON(KEYS.USERS, isSupabaseConfigured ? [] : INITIAL_USERS);
    }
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
    if (!localStorage.getItem(KEYS.PENDING_SYNC_QUEUE)) setJSON(KEYS.PENDING_SYNC_QUEUE, []);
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
    const logId = generateUniqueId('log');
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
      await checkSupabaseResult(
        client.from('audit_logs').insert({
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
        }),
        'Insert audit log'
      );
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

    const isOldSaudi = saved.address?.includes('الرياض');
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
      shippingZones: (() => {
        const defaults = DEFAULT_SETTINGS.shippingZones || [];
        const savedZones = saved.shippingZones && saved.shippingZones.length > 0 ? saved.shippingZones : null;
        if (!savedZones) return defaults;
        const existingIds = new Set(savedZones.map((z) => z.id));
        const normalizedSaved = savedZones.map((z) => {
          if (z.zoneGroup) return z;
          const match = defaults.find((d) => d.id === z.id);
          return match?.zoneGroup
            ? { ...z, zoneGroup: match.zoneGroup, farzaName: z.farzaName || match.farzaName }
            : z;
        });
        const missingGovernorates = defaults.filter(
          (d) => d.zoneGroup === 'governorate' && !existingIds.has(d.id)
        );
        return [...normalizedSaved, ...missingGovernorates].sort(
          (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
        );
      })(),
      heroSlides: (
        saved.heroSlides && saved.heroSlides.length > 0 && !hasLegacyThreeSlides
          ? saved.heroSlides
          : DEFAULT_SETTINGS.heroSlides || []
      ).map((slide) => ({
        ...slide,
        image: upgradeHeroSlideUrl(slide.id, slide.image),
      })),
      newsTickerItems:
        saved.newsTickerItems && saved.newsTickerItems.length > 0
          ? saved.newsTickerItems
          : DEFAULT_SETTINGS.newsTickerItems,
      popupConfig: { ...DEFAULT_SETTINGS.popupConfig, ...(saved.popupConfig || {}) } as any,
      exchangeRates: { ...DEFAULT_SETTINGS.exchangeRates, ...(saved.exchangeRates || {}) } as any,
      socialLinks: { ...DEFAULT_SETTINGS.socialLinks, ...(saved.socialLinks || {}) },
      loyaltyConfig: normalizeLoyaltyConfig(
        saved.loyaltyConfig,
        saved.loyaltyPointsRatio,
        saved.loyaltyRedeemRatio
      ),
    };
  }

  static saveSettings(settings: AppSettings): void {
    const stamped: AppSettings = { ...settings, updatedAt: new Date().toISOString() };
    setJSON(KEYS.SETTINGS, stamped);
    const rowPayload = {
      id: 'global',
      data: sanitizeForCloud(stamped),
      updated_at: stamped.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('app_settings').upsert(rowPayload), 'Save settings');
      },
      { table: 'app_settings', op: 'upsert', rowId: 'global', payload: rowPayload }
    );
  }

  // Stores & Categories & Brands
  static getStores(): Store[] {
    return getJSON<Store[]>(KEYS.STORES, INITIAL_STORES).map((s) => ({
      ...s,
      coverImage: upgradeBannerUrl(s.coverImage),
    }));
  }

  static saveStores(stores: Store[]): void {
    setJSON(KEYS.STORES, stores);
    const rows = stores.map((s) => ({
      id: s.id,
      data: sanitizeForCloud(s),
      updated_at: new Date().toISOString(),
    }));
    if (rows.length > 0) {
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('stores').upsert(rows), 'Save stores');
        },
        { table: 'stores', op: 'upsert', rowId: 'bulk-stores', payload: rows }
      );
    }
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
      id: generateUniqueId('alert'),
      productId,
      productName,
      phone: phone.trim(),
      createdAt: new Date().toISOString(),
    };
    alerts.unshift(alert);
    setJSON(KEYS.RESTOCK_ALERTS, alerts);
    return alert;
  }

  // Product Reviews (Customer ratings + Cloud RPC without storing phone PII)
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
    const cleanPhone = (data.customerPhone || '').replace(/\D/g, '');
    const verifiedPurchase = cleanPhone.length >= 6
      ? orders.some(
          (o) =>
            o.customerPhone.replace(/\D/g, '').endsWith(cleanPhone.slice(-7)) &&
            o.items.some((i) => i.productId === data.productId)
        )
      : false;

    const review: ProductReview = {
      id: generateUniqueId('rev'),
      productId: data.productId,
      customerName: data.customerName.trim(),
      rating,
      comment: data.comment.trim(),
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };
    reviews.unshift(review);
    setJSON(KEYS.REVIEWS, reviews);

    if (supabase && isSupabaseConfigured) {
      supabase
        .rpc('submit_product_review_public', {
          p_product_id: data.productId,
          p_customer_name: data.customerName.trim(),
          p_rating: rating,
          p_comment: data.comment.trim(),
          p_customer_phone: data.customerPhone?.trim() || null,
        })
        .then(({ error }) => {
          if (error) console.warn('Review RPC warning:', error.message);
        });
    }

    return review;
  }

  static async addProductReviewAsync(data: {
    productId: string;
    customerName: string;
    customerPhone?: string;
    rating: number;
    comment: string;
  }): Promise<ProductReview> {
    const rating = Math.min(5, Math.max(1, Math.round(data.rating)));
    if (supabase && isSupabaseConfigured) {
      const { data: rpcReview, error } = await supabase.rpc('submit_product_review_public', {
        p_product_id: data.productId,
        p_customer_name: data.customerName.trim(),
        p_rating: rating,
        p_comment: data.comment.trim(),
        p_customer_phone: data.customerPhone?.trim() || null,
      });
      if (error) {
        throw new Error(`تعذر نشر التقييم: ${error.message}`);
      }
      const review = (rpcReview || {
        id: generateUniqueId('rev'),
        productId: data.productId,
        customerName: data.customerName.trim(),
        rating,
        comment: data.comment.trim(),
        verifiedPurchase: false,
        createdAt: new Date().toISOString(),
      }) as ProductReview;
      const reviews = this.getAllReviews();
      reviews.unshift({ ...review, customerPhone: undefined });
      setJSON(KEYS.REVIEWS, reviews);
      return review;
    }
    return this.addProductReview(data);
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
    const rowPayload = {
      id: branch.id,
      data: sanitizeForCloud(branch),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('branches').upsert(rowPayload), 'Save branch');
      },
      { table: 'branches', op: 'upsert', rowId: branch.id, payload: rowPayload }
    );
    return branch;
  }

  static deleteBranch(branchId: string): void {
    const branches = this.getBranches();
    const target = branches.find((b) => b.id === branchId);
    if (!target) return;
    if (target.isDefault || branches.length <= 1) {
      throw new Error('لا يمكن حذف الفرع الرئيسي أو الوحيد');
    }
    const next = branches.filter((b) => b.id !== branchId);
    setJSON(KEYS.BRANCHES, next);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('branches').delete().eq('id', branchId), 'Delete branch');
      },
      { table: 'branches', op: 'delete', rowId: branchId }
    );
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
      id: generateUniqueId('trf'),
      transferNumber: generateDocNumber('TRF'),
      status: 'in_transit',
      createdAt: new Date().toISOString(),
    };
    transfers.unshift(transfer);
    setJSON(KEYS.STOCK_TRANSFERS, transfers);

    const rowPayload = {
      id: transfer.id,
      data: sanitizeForCloud(transfer),
      updated_at: transfer.createdAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('stock_transfers').upsert(rowPayload), 'Create stock transfer');
      },
      { table: 'stock_transfers', op: 'upsert', rowId: transfer.id, payload: rowPayload }
    );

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
        if (fromQty < item.quantity) {
          throw new Error(
            `الرصيد غير كافٍ في فرع ${transfer.fromBranchName} للصنف "${prod.nameAr}" (المتاح: ${fromQty}، المطلوب: ${item.quantity})`
          );
        }
        const toQty = branchStock[transfer.toBranchId] ?? 0;
        branchStock[transfer.fromBranchId] = fromQty - item.quantity;
        branchStock[transfer.toBranchId] = toQty + item.quantity;
        prod.branchStock = branchStock;
        prod.updatedAt = new Date().toISOString();
        products[pIdx] = prod;

        const prodPayload = {
          id: prod.id,
          store_id: prod.storeId,
          status: prod.status || 'active',
          stock: prod.stock ?? 0,
          data: sanitizeForCloud(prod),
          updated_at: prod.updatedAt,
        };
        withAuthenticatedCloud(
          async (client) => {
            await checkSupabaseResult(client.from('products').upsert(prodPayload), 'Update product branchStock');
          },
          { table: 'products', op: 'upsert', rowId: prod.id, payload: prodPayload }
        );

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

    const trfPayload = {
      id: transfer.id,
      data: sanitizeForCloud(transfer),
      updated_at: transfer.receivedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('stock_transfers').upsert(trfPayload), 'Receive stock transfer');
      },
      { table: 'stock_transfers', op: 'upsert', rowId: transfer.id, payload: trfPayload }
    );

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
    const prodPayload = {
      id: stampedProduct.id,
      store_id: stampedProduct.storeId,
      status: stampedProduct.status || 'active',
      stock: stampedProduct.stock ?? 0,
      data: sanitizeForCloud(stampedProduct),
      updated_at: stampedProduct.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('products').upsert(prodPayload), 'Save product');
      },
      { table: 'products', op: 'upsert', rowId: stampedProduct.id, payload: prodPayload }
    );
    return stampedProduct;
  }

  static bulkSaveProducts(
    items: Product[],
    actorName = 'المدير'
  ): { added: number; updated: number } {
    if (items.length === 0) return { added: 0, updated: 0 };

    const products = this.getProducts();
    const indexById = new Map<string, number>();
    products.forEach((p, idx) => indexById.set(p.id, idx));

    const nowIso = new Date().toISOString();
    const cloudRows: Array<{
      id: string;
      store_id: string;
      status: string;
      stock: number;
      data: Product;
      updated_at: string;
    }> = [];

    let added = 0;
    let updated = 0;
    const newlyAdded: Product[] = [];

    for (const item of items) {
      const stamped: Product = { ...item, updatedAt: nowIso };
      const existingIdx = indexById.get(stamped.id);
      if (existingIdx !== undefined) {
        products[existingIdx] = stamped;
        updated += 1;
      } else {
        newlyAdded.push(stamped);
        added += 1;
      }
      cloudRows.push({
        id: stamped.id,
        store_id: stamped.storeId,
        status: stamped.status || 'active',
        stock: stamped.stock ?? 0,
        data: sanitizeForCloud(stamped),
        updated_at: nowIso,
      });
    }

    const mergedProducts = [...newlyAdded.reverse(), ...products];
    setJSON(KEYS.PRODUCTS, mergedProducts);
    this.logAudit(
      actorName,
      'Admin',
      'استيراد منتجات جماعي (Excel)',
      `تم استيراد ${items.length} منتج`,
      `جديد: ${added}`,
      `محدّث: ${updated}`
    );

    // Sync in chunks of 50 rows to Supabase
    for (let i = 0; i < cloudRows.length; i += 50) {
      const chunk = cloudRows.slice(i, i + 50);
      const batchId = `bulk-products-${Date.now()}-${i}`;
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('products').upsert(chunk), 'Bulk upsert products');
        },
        { table: 'products', op: 'upsert', rowId: batchId, payload: chunk }
      );
    }

    return { added, updated };
  }

  /**
   * One-click publisher for the pre-cleaned 374 real products catalog:
   * removes the 20 legacy demo items (shisha/vape/perfume/boutique) while keeping
   * Pets and custom items intact, and upserts all 374 products straight to Supabase.
   */
  static async publishPreparedCatalogToCloud(
    actorName = 'المالك',
    onProgress?: (done: number, total: number) => void
  ): Promise<{ ok: boolean; count: number; removedDemo: number; error?: string }> {
    const total = REAL_PRODUCTS_CATALOG.length;
    const nowIso = new Date().toISOString();
    const demoSet = new Set(LEGACY_DEMO_PRODUCT_IDS);

    const isRealUploadedPhoto = (url?: string): boolean => {
      if (!url || typeof url !== 'string') return false;
      const trimmed = url.trim();
      return trimmed.length > 0 && !trimmed.startsWith('/assets/images/store_');
    };

    const existingPhotosById = new Map<string, { mainImage: string; gallery: string[] }>();
    for (const p of this.getProducts()) {
      const realGallery = Array.isArray(p.gallery) ? p.gallery.filter((u) => isRealUploadedPhoto(u)) : [];
      if (isRealUploadedPhoto(p.mainImage) || realGallery.length > 0) {
        existingPhotosById.set(p.id, {
          mainImage: isRealUploadedPhoto(p.mainImage) ? p.mainImage : realGallery[0],
          gallery: realGallery.length > 0 ? realGallery : [p.mainImage],
        });
      }
    }

    let preparedDocs: Product[] = [];

    if (supabase && isSupabaseConfigured) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.user) {
          return {
            ok: false,
            count: 0,
            removedDemo: 0,
            error: 'يرجى تسجيل الدخول بحساب المالك أو المدير أولاً لحفظ المنتجات في قاعدة البيانات.',
          };
        }

        // Preserve any real uploaded product photos already stored in Supabase; never overwrite blindly
        const existingCloudRes = await cloudFetchDataList<Product>('products', 2000);
        if (!existingCloudRes.ok) {
          return {
            ok: false,
            count: 0,
            removedDemo: 0,
            error: 'تعذر قراءة المنتجات الحالية لحماية صورك المرفوعة. أعد المحاولة بعد التحقق من الاتصال.',
          };
        }
        for (const cp of existingCloudRes.items) {
          const realGallery = Array.isArray(cp.gallery) ? cp.gallery.filter((u) => isRealUploadedPhoto(u)) : [];
          if (isRealUploadedPhoto(cp.mainImage) || realGallery.length > 0) {
            existingPhotosById.set(cp.id, {
              mainImage: isRealUploadedPhoto(cp.mainImage) ? cp.mainImage : realGallery[0],
              gallery: realGallery.length > 0 ? realGallery : [cp.mainImage],
            });
          }
        }

        preparedDocs = REAL_PRODUCTS_CATALOG.map((p) => {
          const savedPhotos = existingPhotosById.get(p.id);
          return {
            ...p,
            mainImage: savedPhotos ? savedPhotos.mainImage : p.mainImage,
            gallery: savedPhotos ? savedPhotos.gallery : p.gallery,
            updatedAt: nowIso,
          };
        });

        const cloudRows = preparedDocs.map((p) => ({
          id: p.id,
          store_id: p.storeId,
          status: p.status || 'active',
          stock: p.stock ?? 0,
          data: sanitizeForCloud(p),
          updated_at: nowIso,
        }));

        // 1. Delete legacy 20 demo items cleanly
        const delRes = await supabase
          .from('products')
          .delete()
          .in('id', LEGACY_DEMO_PRODUCT_IDS);
        if (delRes.error) {
          return {
            ok: false,
            count: 0,
            removedDemo: 0,
            error: `تعذر حذف المنتجات التجريبية القديمة: ${delRes.error.message}`,
          };
        }

        // 2. Upsert all 374 real products in chunks of 50 with progress reporting
        const chunkSize = 50;
        for (let i = 0; i < cloudRows.length; i += chunkSize) {
          const chunk = cloudRows.slice(i, i + chunkSize);
          const upRes = await supabase.from('products').upsert(chunk);
          if (upRes.error) {
            return {
              ok: false,
              count: i,
              removedDemo: LEGACY_DEMO_PRODUCT_IDS.length,
              error: `حدث خطأ أثناء رفع الدفعة ${Math.floor(i / chunkSize) + 1}: ${upRes.error.message}`,
            };
          }
          if (onProgress) {
            onProgress(Math.min(i + chunk.length, total), total);
          }
        }
      } catch (err) {
        return {
          ok: false,
          count: 0,
          removedDemo: 0,
          error: err instanceof Error ? err.message : 'تعذر الاتصال بقاعدة البيانات حالياً.',
        };
      }
    } else {
      preparedDocs = REAL_PRODUCTS_CATALOG.map((p) => {
        const savedPhotos = existingPhotosById.get(p.id);
        return {
          ...p,
          mainImage: savedPhotos ? savedPhotos.mainImage : p.mainImage,
          gallery: savedPhotos ? savedPhotos.gallery : p.gallery,
          updatedAt: nowIso,
        };
      });
      if (onProgress) {
        onProgress(total, total);
      }
    }

    // 3. Update local cache cleanly (remove 20 old demo items, keep Pets & custom items, upsert 374)
    const current = this.getProducts();
    const removedDemo = current.filter((p) => demoSet.has(p.id)).length;
    const preparedIdSet = new Set(preparedDocs.map((p) => p.id));
    const preserved = current.filter((p) => !demoSet.has(p.id) && !preparedIdSet.has(p.id));
    setJSON(KEYS.PRODUCTS, [...preparedDocs, ...preserved]);

    this.logAudit(
      actorName,
      'Admin',
      'نشر الكتالوج الحقيقي المجهّز',
      `تم رفع ${total} منتج حقيقي وحذف ${removedDemo} منتج تجريبي`,
      '',
      `${total} منتج`
    );

    return { ok: true, count: total, removedDemo };
  }

  /**
   * Safely applies validated external image URLs (https/http) to products matched
   * by id or sku. By default, skips products that already have real uploaded photos
   * so existing Supabase Storage photos can never be accidentally overwritten.
   */
  static async bulkUpdateProductImages(
    updates: Array<{ id?: string; sku?: string; imageUrl: string }>,
    actorName = 'المالك',
    overwriteExisting = false
  ): Promise<{
    ok: boolean;
    updated: number;
    skippedHasPhoto: number;
    notFound: number;
    error?: string;
  }> {
    const isRealPhoto = (url?: string): boolean => {
      if (!url || typeof url !== 'string') return false;
      const trimmed = url.trim();
      return trimmed.length > 0 && !trimmed.startsWith('/assets/images/store_');
    };

    const isSafeHttpUrl = (url?: string): boolean => {
      if (!url || typeof url !== 'string') return false;
      try {
        const parsed = new URL(url.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    };

    const products = this.getProducts();
    const byId = new Map<string, number>();
    const bySku = new Map<string, number>();
    products.forEach((p, idx) => {
      byId.set(p.id.trim().toLowerCase(), idx);
      if (p.sku) bySku.set(p.sku.trim().toLowerCase(), idx);
    });

    const nowIso = new Date().toISOString();
    const changedProducts: Product[] = [];
    const seenIdx = new Set<number>();
    let skippedHasPhoto = 0;
    let notFound = 0;

    for (const item of updates) {
      const cleanUrl = (item.imageUrl || '').trim();
      if (!isSafeHttpUrl(cleanUrl)) continue;

      let idx: number | undefined;
      if (item.id) idx = byId.get(item.id.trim().toLowerCase());
      if (idx === undefined && item.sku) idx = bySku.get(item.sku.trim().toLowerCase());
      if (idx === undefined) {
        notFound += 1;
        continue;
      }
      if (seenIdx.has(idx)) continue;
      seenIdx.add(idx);

      const current = products[idx];
      if (!overwriteExisting && isRealPhoto(current.mainImage)) {
        skippedHasPhoto += 1;
        continue;
      }

      const existingRealGallery = Array.isArray(current.gallery)
        ? current.gallery.filter((u) => isRealPhoto(u))
        : [];
      const nextGallery = overwriteExisting
        ? [cleanUrl]
        : Array.from(new Set([cleanUrl, ...existingRealGallery]));

      const nextProduct: Product = {
        ...current,
        mainImage: cleanUrl,
        gallery: nextGallery,
        updatedAt: nowIso,
      };
      products[idx] = nextProduct;
      changedProducts.push(nextProduct);
    }

    if (changedProducts.length === 0) {
      return { ok: true, updated: 0, skippedHasPhoto, notFound };
    }

    if (supabase && isSupabaseConfigured) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.user) {
          return {
            ok: false,
            updated: 0,
            skippedHasPhoto,
            notFound,
            error: 'يرجى تسجيل الدخول بحساب المالك أو المدير أولاً لحفظ الصور في قاعدة البيانات.',
          };
        }

        const cloudRows = changedProducts.map((p) => ({
          id: p.id,
          store_id: p.storeId,
          status: p.status || 'active',
          stock: p.stock ?? 0,
          data: sanitizeForCloud(p),
          updated_at: nowIso,
        }));

        const chunkSize = 50;
        for (let i = 0; i < cloudRows.length; i += chunkSize) {
          const chunk = cloudRows.slice(i, i + chunkSize);
          const upRes = await supabase.from('products').upsert(chunk);
          if (upRes.error) {
            return {
              ok: false,
              updated: i,
              skippedHasPhoto,
              notFound,
              error: `تعذر حفظ الدفعة في Supabase: ${upRes.error.message}`,
            };
          }
        }
      } catch (err) {
        return {
          ok: false,
          updated: 0,
          skippedHasPhoto,
          notFound,
          error: err instanceof Error ? err.message : 'تعذر الاتصال بقاعدة البيانات حالياً.',
        };
      }
    }

    setJSON(KEYS.PRODUCTS, products);
    this.logAudit(
      actorName,
      'Admin',
      'إضافة روابط صور جماعية للمنتجات',
      `تم تحديث صور ${changedProducts.length} منتجاً`,
      `متخطى (لها صور): ${skippedHasPhoto}`,
      `محدّث: ${changedProducts.length}`
    );

    return { ok: true, updated: changedProducts.length, skippedHasPhoto, notFound };
  }

  static duplicateProduct(productId: string, actorName = 'المدير'): Product | null {
    const original = this.getProductById(productId);
    if (!original) return null;
    const newId = generateUniqueId('prod');
    const uniqueNum = String(Date.now()).slice(-7) + String(Math.floor(Math.random() * 90 + 10));
    const copy: Product = {
      ...original,
      id: newId,
      nameAr: `${original.nameAr} (نسخة)`,
      sku: `${original.sku}-CPY-${uniqueNum.slice(-4)}`,
      barcode: `628${uniqueNum}`,
      status: 'draft',
      variants: original.variants?.map((v, i) => ({
        ...v,
        id: generateUniqueId('var'),
        productId: newId,
        sku: `${v.sku}-CPY-${uniqueNum.slice(-3)}`,
        barcode: `629${uniqueNum.slice(0, -1)}${i}`,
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
    const prodPayload = {
      id: updatedProd.id,
      store_id: updatedProd.storeId,
      status,
      stock: updatedProd.stock ?? 0,
      data: sanitizeForCloud(updatedProd),
      updated_at: updatedProd.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('products').upsert(prodPayload), 'Set product status');
      },
      { table: 'products', op: 'upsert', rowId: updatedProd.id, payload: prodPayload }
    );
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
    const newAttr: CustomAttributeDefinition = { ...attr, id: generateUniqueId('attr-dyn') };
    saved.push(newAttr);
    setJSON(KEYS.CUSTOM_ATTRIBUTES, saved);
    return newAttr;
  }

  // Inventory Movements (Staff-only Synced to Supabase)
  static getInventoryMovements(productId?: string): InventoryMovement[] {
    const list = getJSON<InventoryMovement[]>(KEYS.INVENTORY_MOVEMENTS, []);
    if (productId) return list.filter((m) => m.productId === productId);
    return list;
  }

  static recordInventoryMovement(data: Omit<InventoryMovement, 'id' | 'date'>, syncToCloud = true): InventoryMovement {
    const movements = getJSON<InventoryMovement[]>(KEYS.INVENTORY_MOVEMENTS, []);
    const movement: InventoryMovement = {
      ...data,
      id: generateUniqueId('mov'),
      date: new Date().toISOString(),
    };
    movements.unshift(movement);
    setJSON(KEYS.INVENTORY_MOVEMENTS, movements);

    if (syncToCloud) {
      const movPayload = {
        id: movement.id,
        product_id: movement.productId,
        data: sanitizeForCloud(movement),
        created_at: movement.date,
      };
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('inventory_movements').upsert(movPayload), 'Record inventory movement');
        },
        { table: 'inventory_movements', op: 'upsert', rowId: movement.id, payload: movPayload }
      );
    }
    return movement;
  }

  static adjustProductStock(
    productId: string,
    delta: number,
    type: InventoryMovementType,
    reason: string,
    userName: string,
    referenceId?: string,
    syncToCloud = true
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

    if (syncToCloud) {
      const rpcPayload = {
        p_product_id: prod.id,
        p_delta: Math.trunc(delta),
      };
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(
            client.rpc('adjust_product_stock_atomic', rpcPayload),
            'Atomic stock adjustment'
          );
        },
        { table: 'products', op: 'rpc', rpcName: 'adjust_product_stock_atomic', payload: rpcPayload }
      );
    }

    this.recordInventoryMovement(
      {
        productId: prod.id,
        productName: prod.nameAr,
        type,
        quantity: delta,
        beforeStock,
        afterStock,
        reason,
        userName,
        referenceId,
      },
      syncToCloud
    );

    return prod;
  }

  // Customers CRM (Staff Synced to Supabase)
  static getCustomers(search?: string): Customer[] {
    let list = getJSON<Customer[]>(KEYS.CUSTOMERS, isSupabaseConfigured ? [] : INITIAL_CUSTOMERS);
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

  static saveCustomer(cust: Customer, syncToCloud = true): Customer {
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

    if (syncToCloud) {
      const rowPayload = {
        id: cust.id,
        phone: cust.phone || '',
        data: sanitizeForCloud(cust),
        updated_at: new Date().toISOString(),
      };
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('customers').upsert(rowPayload), 'Save customer');
        },
        { table: 'customers', op: 'upsert', rowId: cust.id, payload: rowPayload }
      );
    }
    return cust;
  }

  static updateCustomerStats(
    customerId: string | undefined,
    spentAmount: number,
    preferredStore?: StoreId,
    redeemedPoints = 0,
    syncToCloud = true,
    options?: { subtotal?: number; shippingFee?: number; storeIds?: StoreId[] }
  ): void {
    if (!customerId) return;
    const customers = this.getCustomers();
    const idx = customers.findIndex((c) => c.id === customerId);
    if (idx === -1) return;

    const c = customers[idx];
    const wasFirstOrder = c.ordersCount === 0;
    const previousTier = c.tier;
    c.ordersCount += 1;
    c.totalSpent += spentAmount;
    c.averageOrderValue = Math.round(c.totalSpent / c.ordersCount);
    c.lastOrderDate = new Date().toISOString().split('T')[0];
    if (preferredStore) c.preferredStoreId = preferredStore;

    const settings = this.getSettings();
    const loyaltyConfig = getEffectiveLoyaltyConfig(settings);
    const earnResult = calculateEarnedPoints({
      subtotal: options?.subtotal ?? spentAmount,
      total: spentAmount,
      shippingFee: options?.shippingFee ?? 0,
      customerTier: previousTier,
      isFirstOrder: wasFirstOrder,
      storeIds: options?.storeIds ?? (preferredStore ? [preferredStore] : undefined),
      config: loyaltyConfig,
    });

    c.loyaltyPoints = Math.max(0, c.loyaltyPoints - redeemedPoints + earnResult.totalEarned);
    c.tier = resolveTierRule(c.totalSpent, loyaltyConfig).id;

    customers[idx] = c;
    setJSON(KEYS.CUSTOMERS, customers);

    if (syncToCloud) {
      const rowPayload = {
        id: c.id,
        phone: c.phone || '',
        data: sanitizeForCloud(c),
        updated_at: new Date().toISOString(),
      };
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('customers').upsert(rowPayload), 'Update customer stats');
        },
        { table: 'customers', op: 'upsert', rowId: c.id, payload: rowPayload }
      );
    }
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

  static getTrackedOrders(): Order[] {
    return getJSON<Order[]>(KEYS.TRACKED_ORDERS, []);
  }

  static saveTrackedOrderSnapshot(order: Order): void {
    const list = this.getTrackedOrders();
    const upperNum = (order.orderNumber || '').trim().toUpperCase();
    const idx = list.findIndex((o) => (o.orderNumber || '').trim().toUpperCase() === upperNum || o.id === order.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...order };
    } else {
      list.unshift(order);
    }
    setJSON(KEYS.TRACKED_ORDERS, list.slice(0, 60));
  }

  static getSavedCustomerPhone(): string {
    try {
      return localStorage.getItem('albasha_customer_phone_v1') || '';
    } catch {
      return '';
    }
  }

  static saveCustomerPhone(phone: string): void {
    const clean = phone.trim();
    if (clean.replace(/\D/g, '').length < 4) return;
    try {
      localStorage.setItem('albasha_customer_phone_v1', clean);
    } catch {
      // ignore storage quota errors
    }
  }

  /**
   * Returns deduplicated customer-visible orders for this device (newest first):
   * combines orders placed on / added to this device (TRACKED_ORDERS) and local
   * ORDERS matching the saved customer phone (or all local guest orders when no
   * phone filter is saved).
   */
  static getCustomerTrackableOrders(filterPhone?: string): Order[] {
    const tracked = this.getTrackedOrders();
    const localOrders = this.getOrders();
    const cleanFilter = (filterPhone ?? '').replace(/\D/g, '');

    const matchPhone = (order: Order): boolean => {
      if (cleanFilter.length < 4) return true;
      const ordDigits = (order.customerPhone || '').replace(/\D/g, '');
      if (ordDigits.length < 4) return false;
      const tailLen = Math.min(7, cleanFilter.length, ordDigits.length);
      return ordDigits.endsWith(cleanFilter.slice(-tailLen));
    };

    const byNumber = new Map<string, Order>();

    // Tracked orders explicitly placed or added on this device
    for (const o of tracked) {
      const key = (o.orderNumber || o.id).toUpperCase();
      if (cleanFilter.length >= 4 && !matchPhone(o)) continue;
      byNumber.set(key, o);
    }

    // Merge matching local orders (gives full item details if present locally)
    for (const o of localOrders) {
      if (!matchPhone(o)) continue;
      const key = (o.orderNumber || o.id).toUpperCase();
      const existing = byNumber.get(key);
      if (!existing || new Date(o.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
        byNumber.set(key, existing ? { ...existing, ...o } : o);
      }
    }

    return Array.from(byNumber.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  static async refreshTrackedOrders(orders: Order[]): Promise<Order[]> {
    if (!supabase || !isSupabaseConfigured || orders.length === 0) return orders;
    const targets = orders.slice(0, 12);
    const updatedMap = new Map<string, Order>();

    await Promise.all(
      targets.map(async (ord) => {
        try {
          const fresh = await this.trackOrder(ord.orderNumber, ord.customerPhone);
          if (fresh) {
            const merged: Order = {
              ...ord,
              status: fresh.status,
              paymentStatus: fresh.paymentStatus,
              paymentVerificationStatus: fresh.paymentVerificationStatus,
              timeline: fresh.timeline && fresh.timeline.length > 0 ? fresh.timeline : ord.timeline,
              updatedAt: fresh.updatedAt || ord.updatedAt,
            };
            updatedMap.set((ord.orderNumber || ord.id).toUpperCase(), merged);
            this.saveTrackedOrderSnapshot(merged);
          }
        } catch {
          // Keep cached copy if single order lookup fails
        }
      })
    );

    if (updatedMap.size === 0) return orders;
    return orders.map((ord) => updatedMap.get((ord.orderNumber || ord.id).toUpperCase()) || ord);
  }

  static async trackOrder(orderNumber: string, phone: string): Promise<Order | null> {
    const cleanNum = orderNumber.trim().toUpperCase();
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanNum || cleanPhone.length < 4) return null;
    const phoneLast4 = cleanPhone.slice(-4);

    // 1. Check local cache first (in-session / offline orders)
    const localMatch = this.getOrders().find(
      (o) =>
        o.orderNumber.toUpperCase() === cleanNum &&
        o.customerPhone.replace(/\D/g, '').slice(-4) === phoneLast4
    );

    // 2. Fetch live non-PII cloud tracking row via strict exact-match RPC
    try {
      if (supabase && isSupabaseConfigured) {
        const { data: rowData, error } = await supabase.rpc('track_order_public', {
          p_order_number: cleanNum,
          p_phone_last4: phoneLast4,
        });

        if (!error && rowData) {
          const data = rowData as {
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
          if (data.phoneLast4 === phoneLast4) {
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
    const rowPayload = {
      order_number: order.orderNumber,
      phone_last4: phoneLast4,
      data: trackPayload,
      updated_at: order.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(
          client.from('order_tracking').upsert(rowPayload, { onConflict: 'order_number' }),
          'Sync order tracking'
        );
      },
      { table: 'order_tracking', op: 'upsert', rowId: order.orderNumber, payload: rowPayload }
    );
  }

  static async submitOrderAsync(
    data: Omit<Order, 'id' | 'orderNumber' | 'timeline' | 'createdAt' | 'updatedAt' | 'status'> & {
      status?: OrderStatus;
    },
    idempotencyKey?: string
  ): Promise<Order> {
    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      if (processed[idempotencyKey]) {
        const found = this.getOrderById(processed[idempotencyKey]);
        if (found) return found;
      }
    }

    // Validate stock locally before network round-trip
    for (const item of data.items) {
      const prod = this.getProductById(item.productId);
      if (prod && !prod.allowBackorder && prod.stock < item.quantity) {
        throw new Error(`الكمية المطلوبة من "${prod.nameAr}" غير متوفرة حالياً (المتوفر: ${prod.stock})`);
      }
      if (prod && item.variantId && Array.isArray(prod.variants)) {
        const variant = prod.variants.find((v) => v.id === item.variantId);
        if (variant && !prod.allowBackorder && variant.stock < item.quantity) {
          throw new Error(`الكمية المطلوبة من "${prod.nameAr} (${variant.title})" غير متوفرة حالياً (المتوفر: ${variant.stock})`);
        }
      }
    }

    if (supabase && isSupabaseConfigured) {
      const { data: rpcRes, error } = await supabase.rpc('submit_online_order_atomic', {
        p_order: sanitizeForCloud(data),
        p_idempotency_key: idempotencyKey || null,
      });

      if (error) {
        throw new Error(error.message || 'تعذر إرسال الطلب إلى الخادم، يرجى المحاولة مرة أخرى');
      }

      const order = (rpcRes as { order?: Order } | null)?.order;
      if (!order || !order.id) {
        throw new Error('لم يتم استلام تأكيد الطلب من الخادم');
      }

      const orders = this.getOrders();
      const existingIdx = orders.findIndex((o) => o.id === order.id);
      if (existingIdx >= 0) {
        orders[existingIdx] = order;
      } else {
        orders.unshift(order);
      }
      setJSON(KEYS.ORDERS, orders);
      this.saveTrackedOrderSnapshot(order);
      if (order.customerPhone) this.saveCustomerPhone(order.customerPhone);

      // Update local product stock snapshot to match server-side deduction immediately
      const products = this.getProducts();
      let productsChanged = false;
      for (const item of order.items) {
        const pIdx = products.findIndex((p) => p.id === item.productId);
        if (pIdx >= 0) {
          const prod = { ...products[pIdx] };
          prod.stock = Math.max(0, prod.stock - item.quantity);
          if (item.variantId && Array.isArray(prod.variants)) {
            prod.variants = prod.variants.map((v) =>
              v.id === item.variantId ? { ...v, stock: Math.max(0, v.stock - item.quantity) } : v
            );
          }
          products[pIdx] = prod;
          productsChanged = true;
        }
      }
      if (productsChanged) {
        setJSON(KEYS.PRODUCTS, products);
      }

      if (idempotencyKey) {
        const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
        processed[idempotencyKey] = order.id;
        setJSON(KEYS.PROCESSED_OPS, processed);
      }

      // Sync local customer cache only (server RPC already updated customers table)
      if (order.customerId) {
        this.updateCustomerStats(
          order.customerId,
          order.total,
          order.items[0]?.storeId,
          order.loyaltyPointsUsed || 0,
          false,
          {
            subtotal: order.subtotal,
            shippingFee: order.shippingFee,
            storeIds: order.items.map((i) => i.storeId),
          }
        );
      }

      return order;
    }

    // Local/demo fallback ONLY when Supabase is not configured
    return this.createOrder(data, idempotencyKey);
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
    const orderNumber = generateDocNumber('ORD');
    const id = generateUniqueId('order');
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

    // Increment coupon usage locally
    if (data.couponCode) {
      const coupons = this.getCoupons();
      const cIdx = coupons.findIndex((c) => c.code.toUpperCase() === data.couponCode!.toUpperCase());
      if (cIdx >= 0) {
        coupons[cIdx].timesUsed += 1;
        setJSON(KEYS.COUPONS, coupons);
      }
    }

    // Associate or create customer locally when offline/unconfigured
    let custId = data.customerId;
    if (!custId && data.customerPhone) {
      const existing = this.getCustomers().find((c) => c.phone === data.customerPhone);
      if (existing) {
        custId = existing.id;
      } else {
        const newCust: Customer = {
          id: generateUniqueId('cust'),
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
        this.saveCustomer(newCust, !isSupabaseConfigured);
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
    this.saveTrackedOrderSnapshot(order);
    if (order.customerPhone) this.saveCustomerPhone(order.customerPhone);

    const orderRow = {
      id: order.id,
      order_number: order.orderNumber,
      status: order.status,
      customer_phone: order.customerPhone || '',
      data: sanitizeForCloud(order),
      created_at: order.createdAt,
      updated_at: order.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('orders').insert(orderRow), 'Create order');
      },
      { table: 'orders', op: 'upsert', rowId: order.id, payload: orderRow }
    );
    this.syncOrderTrackingDoc(order);

    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      processed[idempotencyKey] = id;
      setJSON(KEYS.PROCESSED_OPS, processed);
    }

    this.updateCustomerStats(
      custId,
      order.total,
      data.items[0]?.storeId,
      data.loyaltyPointsUsed || 0,
      false,
      {
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        storeIds: order.items.map((i) => i.storeId),
      }
    );

    this.createDelivery(
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        driverName: 'في انتظار التعيين',
        driverPhone: '',
        status: 'waiting',
        address: `${order.customerCity} - ${order.customerArea || ''} ${order.customerAddress}`.trim(),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryFee: order.shippingFee,
      },
      false
    );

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

    const rowPayload = {
      id: order.id,
      order_number: order.orderNumber,
      status: order.status,
      customer_phone: order.customerPhone || '',
      data: sanitizeForCloud(order),
      created_at: order.createdAt,
      updated_at: order.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('orders').upsert(rowPayload), 'Verify order payment');
      },
      { table: 'orders', op: 'upsert', rowId: order.id, payload: rowPayload }
    );
    this.syncOrderTrackingDoc(order);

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

    const rowPayload = {
      id: order.id,
      order_number: order.orderNumber,
      status: order.status,
      customer_phone: order.customerPhone || '',
      data: sanitizeForCloud(order),
      created_at: order.createdAt,
      updated_at: order.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('orders').upsert(rowPayload), 'Update order status');
      },
      { table: 'orders', op: 'upsert', rowId: order.id, payload: rowPayload }
    );
    this.syncOrderTrackingDoc(order);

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
      id: generateUniqueId('off-inv'),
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
        await this.createInvoiceAsync(item.payload);
        syncedCount++;
      } catch (err) {
        console.warn('POS offline invoice sync failed, keeping in queue:', item.id, err);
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

  static async createInvoiceAsync(
    data: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>
  ): Promise<Invoice> {
    const now = new Date();
    const invoiceNumber = generateDocNumber('INV');
    const id = generateUniqueId('inv');

    for (const item of data.items) {
      const prod = this.getProductById(item.productId);
      if (prod && !prod.allowBackorder && prod.stock < item.quantity) {
        throw new Error(`الكمية المطلوبة من "${prod.nameAr}" غير متوفرة حالياً (المتوفر: ${prod.stock})`);
      }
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

    if (supabase && isSupabaseConfigured) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session?.user) {
        throw new Error('يجب تسجيل الدخول كموظف مخوّل لمزامنة الفاتورة');
      }

      const appliedAdjustments: Array<{ productId: string; quantity: number }> = [];
      try {
        for (const item of data.items) {
          await checkSupabaseResult(
            supabase.rpc('adjust_product_stock_atomic', {
              p_product_id: item.productId,
              p_delta: -item.quantity,
            }),
            `Adjust POS stock (${item.productId})`
          );
          appliedAdjustments.push({ productId: item.productId, quantity: item.quantity });
        }

        await checkSupabaseResult(
          supabase.from('invoices').upsert({
            id: invoice.id,
            store_id: invoice.storeId || '',
            status: invoice.status || 'completed',
            data: sanitizeForCloud(invoice),
            created_at: invoice.createdAt,
          }),
          'Create POS invoice'
        );
      } catch (err) {
        // Compensate previously deducted cloud stock if invoice persistence failed mid-flight
        for (const adj of appliedAdjustments) {
          try {
            await supabase.rpc('adjust_product_stock_atomic', {
              p_product_id: adj.productId,
              p_delta: adj.quantity,
            });
          } catch {
            // ignore rollback error
          }
        }
        throw err instanceof Error ? err : new Error('فشل حفظ الفاتورة في السحابة');
      }
    }

    // Update local stock & movement history (cloud stock RPC already applied when configured)
    for (const item of data.items) {
      this.adjustProductStock(
        item.productId,
        -item.quantity,
        'sale',
        `فاتورة بيع نقطة بيع ${invoiceNumber}`,
        data.cashierName,
        id,
        !isSupabaseConfigured
      );
    }

    const invoices = this.getInvoices();
    invoices.unshift(invoice);
    setJSON(KEYS.INVOICES, invoices);

    this.recordShiftSale(data.shiftId, data.total, data.paymentMethod, {
      cashAmount: data.cashAmount,
      cardAmount: data.cardAmount,
      walletAmount: data.walletAmount,
    });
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

  static createInvoice(
    data: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>
  ): Invoice {
    const invoices = this.getInvoices();
    const now = new Date();
    const invoiceNumber = generateDocNumber('INV');
    const id = generateUniqueId('inv');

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

    const rowPayload = {
      id: invoice.id,
      store_id: invoice.storeId || '',
      status: invoice.status || 'completed',
      data: sanitizeForCloud(invoice),
      created_at: invoice.createdAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('invoices').upsert(rowPayload), 'Create invoice');
      },
      { table: 'invoices', op: 'upsert', rowId: invoice.id, payload: rowPayload }
    );

    this.recordShiftSale(data.shiftId, data.total, data.paymentMethod, {
      cashAmount: data.cashAmount,
      cardAmount: data.cardAmount,
      walletAmount: data.walletAmount,
    });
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
    const rowPayload = {
      id: inv.id,
      store_id: inv.storeId || '',
      status: 'voided',
      data: sanitizeForCloud(inv),
      created_at: inv.createdAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('invoices').upsert(rowPayload), 'Void invoice');
      },
      { table: 'invoices', op: 'upsert', rowId: inv.id, payload: rowPayload }
    );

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
      id: generateUniqueId('shift'),
      storeId,
      cashierId,
      cashierName,
      startTime: new Date().toISOString(),
      openingCash,
      expectedCash: openingCash,
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      walletSales: 0,
      expensesTotal: 0,
      returnsTotal: 0,
      status: 'open',
    };

    shifts.unshift(newShift);
    setJSON(KEYS.SHIFTS, shifts);
    setJSON(KEYS.ACTIVE_SHIFT_ID, newShift.id);

    const rowPayload = {
      id: newShift.id,
      store_id: newShift.storeId || '',
      status: newShift.status,
      data: sanitizeForCloud(newShift),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('shifts').upsert(rowPayload), 'Open shift');
      },
      { table: 'shifts', op: 'upsert', rowId: newShift.id, payload: rowPayload }
    );

    this.logAudit(cashierName, 'Cashier', `فتح وردية كاشير لمتجر ${storeId}`, newShift.id, '', `عهدة البداية: ${openingCash}`);
    return newShift;
  }

  static recordShiftSale(
    shiftId: string,
    amount: number,
    paymentMethod: string,
    breakdown?: { cashAmount?: number; cardAmount?: number; walletAmount?: number }
  ): void {
    const shifts = this.getShifts();
    const idx = shifts.findIndex((s) => s.id === shiftId);
    if (idx === -1) return;

    const shift = shifts[idx];
    shift.totalSales += amount;
    if (paymentMethod === 'cash') {
      shift.cashSales += amount;
      shift.expectedCash += amount;
    } else if (paymentMethod === 'split' && breakdown) {
      const cashPart = Math.max(0, Number(breakdown.cashAmount) || 0);
      const walletPart = Math.max(0, Number(breakdown.walletAmount) || 0);
      const cardPart = Math.max(0, Number(breakdown.cardAmount) || Math.max(0, amount - cashPart - walletPart));
      shift.cashSales += cashPart;
      shift.expectedCash += cashPart;
      shift.cardSales += cardPart;
      shift.walletSales = (shift.walletSales || 0) + walletPart;
    } else if (paymentMethod === 'wallet' || paymentMethod === 'bank_transfer') {
      shift.walletSales = (shift.walletSales || 0) + amount;
      shift.cardSales += amount;
    } else {
      shift.cardSales += amount;
    }
    shifts[idx] = shift;
    setJSON(KEYS.SHIFTS, shifts);

    const rowPayload = {
      id: shift.id,
      store_id: shift.storeId || '',
      status: shift.status,
      data: sanitizeForCloud(shift),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('shifts').upsert(rowPayload), 'Record shift sale');
      },
      { table: 'shifts', op: 'upsert', rowId: shift.id, payload: rowPayload }
    );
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

    const rowPayload = {
      id: shift.id,
      store_id: shift.storeId || '',
      status: shift.status,
      data: sanitizeForCloud(shift),
      updated_at: shift.endTime,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('shifts').upsert(rowPayload), 'Close shift');
      },
      { table: 'shifts', op: 'upsert', rowId: shift.id, payload: rowPayload }
    );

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
      id: generateUniqueId('count'),
      sessionNumber: generateDocNumber('STK'),
      storeId,
      startedAt: new Date().toISOString(),
      status: 'in_progress',
      items,
      conductedBy,
    };

    const counts = this.getStockCounts();
    counts.unshift(session);
    setJSON(KEYS.STOCK_COUNTS, counts);

    const rowPayload = {
      id: session.id,
      store_id: session.storeId || '',
      status: session.status,
      data: sanitizeForCloud(session),
      updated_at: session.startedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('stock_counts').upsert(rowPayload), 'Start stock count');
      },
      { table: 'stock_counts', op: 'upsert', rowId: session.id, payload: rowPayload }
    );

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

    const rowPayload = {
      id: session.id,
      store_id: session.storeId || '',
      status: session.status,
      data: sanitizeForCloud(session),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('stock_counts').upsert(rowPayload), 'Update stock count');
      },
      { table: 'stock_counts', op: 'upsert', rowId: session.id, payload: rowPayload }
    );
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

    const rowPayload = {
      id: session.id,
      store_id: session.storeId || '',
      status: session.status,
      data: sanitizeForCloud(session),
      updated_at: session.completedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('stock_counts').upsert(rowPayload), 'Reconcile stock count');
      },
      { table: 'stock_counts', op: 'upsert', rowId: session.id, payload: rowPayload }
    );

    this.logAudit(approvedBy, 'Owner', `اعتماد وتسوية جلسة الجرد ${session.sessionNumber}`, session.id);
    return session;
  }

  // Suppliers & Purchase Orders (Synced to Supabase)
  static getSuppliers(): Supplier[] {
    return getJSON<Supplier[]>(KEYS.SUPPLIERS, isSupabaseConfigured ? [] : INITIAL_SUPPLIERS);
  }

  static saveSupplier(sup: Supplier): Supplier {
    const list = this.getSuppliers();
    const idx = list.findIndex((s) => s.id === sup.id);
    if (idx >= 0) list[idx] = sup;
    else list.unshift(sup);
    setJSON(KEYS.SUPPLIERS, list);

    const rowPayload = {
      id: sup.id,
      data: sanitizeForCloud(sup),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('suppliers').upsert(rowPayload), 'Save supplier');
      },
      { table: 'suppliers', op: 'upsert', rowId: sup.id, payload: rowPayload }
    );
    return sup;
  }

  static getPurchaseOrders(storeId?: StoreId): PurchaseOrder[] {
    const list = getJSON<PurchaseOrder[]>(
      KEYS.PURCHASE_ORDERS,
      isSupabaseConfigured ? [] : INITIAL_PURCHASE_ORDERS
    );
    if (storeId) return list.filter((p) => p.storeId === storeId);
    return list;
  }

  static createPurchaseOrder(data: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt'>): PurchaseOrder {
    const list = this.getPurchaseOrders();
    const poNumber = generateDocNumber('PO');
    const newPO: PurchaseOrder = {
      ...data,
      id: generateUniqueId('po'),
      poNumber,
      createdAt: new Date().toISOString(),
    };
    list.unshift(newPO);
    setJSON(KEYS.PURCHASE_ORDERS, list);

    const rowPayload = {
      id: newPO.id,
      store_id: newPO.storeId || '',
      status: newPO.status || 'draft',
      data: sanitizeForCloud(newPO),
      updated_at: newPO.createdAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('purchase_orders').upsert(rowPayload), 'Create purchase order');
      },
      { table: 'purchase_orders', op: 'upsert', rowId: newPO.id, payload: rowPayload }
    );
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

    const rowPayload = {
      id: po.id,
      store_id: po.storeId || '',
      status: po.status,
      data: sanitizeForCloud(po),
      updated_at: po.receivedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('purchase_orders').upsert(rowPayload), 'Receive purchase order');
      },
      { table: 'purchase_orders', op: 'upsert', rowId: po.id, payload: rowPayload }
    );

    this.logAudit(actorName, 'Inventory Manager', `استلام وتخزين أمر شراء ${po.poNumber}`, po.id, 'ordered', 'received');
    return po;
  }

  // Returns (Synced to Supabase)
  static getReturns(): ReturnRecord[] {
    return getJSON<ReturnRecord[]>(KEYS.RETURNS, []);
  }

  static processReturn(data: Omit<ReturnRecord, 'id' | 'returnNumber' | 'createdAt'>, actorName: string): ReturnRecord {
    const list = this.getReturns();
    const returnNumber = generateDocNumber('RET');
    const ret: ReturnRecord = {
      ...data,
      id: generateUniqueId('ret'),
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

    const rowPayload = {
      id: ret.id,
      data: sanitizeForCloud(ret),
      created_at: ret.createdAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('returns').upsert(rowPayload), 'Process return');
      },
      { table: 'returns', op: 'upsert', rowId: ret.id, payload: rowPayload }
    );

    this.logAudit(actorName, 'Cashier', `تسجيل مرتجع ${returnNumber}`, ret.id, '', `${data.refundAmount}`);
    return ret;
  }

  // Deliveries (Synced to Supabase + Proof-of-Delivery OTP verification)
  static getDeliveries(): DeliveryRecord[] {
    return getJSON<DeliveryRecord[]>(KEYS.DELIVERIES, []);
  }

  static createDelivery(data: Omit<DeliveryRecord, 'id' | 'updatedAt'>, syncToCloud = true): DeliveryRecord {
    const list = this.getDeliveries();
    const delivery: DeliveryRecord = {
      ...data,
      id: generateUniqueId('del'),
      updatedAt: new Date().toISOString(),
    };
    list.unshift(delivery);
    setJSON(KEYS.DELIVERIES, list);

    if (syncToCloud) {
      const rowPayload = {
        id: delivery.id,
        order_id: delivery.orderId || '',
        status: delivery.status || 'waiting',
        data: sanitizeForCloud(delivery),
        updated_at: delivery.updatedAt,
      };
      withAuthenticatedCloud(
        async (client) => {
          await checkSupabaseResult(client.from('deliveries').upsert(rowPayload), 'Create delivery');
        },
        { table: 'deliveries', op: 'upsert', rowId: delivery.id, payload: rowPayload }
      );
    }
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

    const rowPayload = {
      id: d.id,
      order_id: d.orderId || '',
      status: d.status,
      data: sanitizeForCloud(d),
      updated_at: d.updatedAt,
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('deliveries').upsert(rowPayload), 'Update delivery status');
      },
      { table: 'deliveries', op: 'upsert', rowId: d.id, payload: rowPayload }
    );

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
    return getJSON<Coupon[]>(KEYS.COUPONS, isSupabaseConfigured ? [] : INITIAL_COUPONS);
  }

  static async validateCouponAsync(
    code: string,
    subtotal: number,
    storeId?: StoreId
  ): Promise<{ valid: boolean; discount: number; message: string; coupon?: Coupon }> {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { valid: false, discount: 0, message: 'يرجى إدخال كود الكوبون' };
    }

    if (supabase && isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.rpc('validate_coupon_public', {
          p_code: cleanCode,
          p_subtotal: subtotal,
          p_store_id: storeId || null,
        });
        if (error) {
          return { valid: false, discount: 0, message: 'تعذر التحقق من الكوبون عبر الخادم' };
        }
        const res = data as {
          valid?: boolean;
          discount?: number;
          message?: string;
          coupon?: Coupon;
        } | null;
        return {
          valid: !!res?.valid,
          discount: Number(res?.discount || 0),
          message: res?.message || 'كوبون الخصم غير صحيح',
          coupon: res?.coupon,
        };
      } catch {
        return { valid: false, discount: 0, message: 'تعذر الاتصال بالخادم للتحقق من الكوبون' };
      }
    }

    return this.validateCoupon(cleanCode, subtotal, storeId);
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
    const rowPayload = {
      id: coupon.id,
      active: coupon.active ?? true,
      data: sanitizeForCloud(coupon),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('coupons').upsert(rowPayload), 'Save coupon');
      },
      { table: 'coupons', op: 'upsert', rowId: coupon.id, payload: rowPayload }
    );
    return coupon;
  }

  // Offers (Synced to Supabase)
  static getOffers(): Offer[] {
    const stored = getJSON<Offer[]>(KEYS.OFFERS, INITIAL_OFFERS);
    const list = Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_OFFERS;
    return list.map((o) => ({
      ...o,
      bannerImage: o.bannerImage ? upgradeBannerUrl(o.bannerImage) : o.bannerImage,
    }));
  }

  static saveOffer(offer: Offer): Offer {
    const list = this.getOffers();
    const idx = list.findIndex((o) => o.id === offer.id);
    if (idx >= 0) list[idx] = offer;
    else list.unshift(offer);
    setJSON(KEYS.OFFERS, list);
    const rowPayload = {
      id: offer.id,
      active: offer.active ?? true,
      data: sanitizeForCloud(offer),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('offers').upsert(rowPayload), 'Save offer');
      },
      { table: 'offers', op: 'upsert', rowId: offer.id, payload: rowPayload }
    );
    return offer;
  }

  static deleteOffer(id: string): void {
    const list = this.getOffers().filter((o) => o.id !== id);
    setJSON(KEYS.OFFERS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('offers').delete().eq('id', id), 'Delete offer');
      },
      { table: 'offers', op: 'delete', rowId: id }
    );
  }

  // Interactive Polls (Synced to Supabase)
  static getPolls(): Poll[] {
    const stored = getJSON<Poll[]>(KEYS.POLLS, INITIAL_POLLS);
    return Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_POLLS;
  }

  static savePoll(poll: Poll): Poll {
    const list = this.getPolls();
    const idx = list.findIndex((p) => p.id === poll.id);
    if (idx >= 0) list[idx] = poll;
    else list.unshift(poll);
    setJSON(KEYS.POLLS, list);
    const rowPayload = {
      id: poll.id,
      active: poll.active ?? true,
      data: sanitizeForCloud(poll),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('polls').upsert(rowPayload), 'Save poll');
      },
      { table: 'polls', op: 'upsert', rowId: poll.id, payload: rowPayload }
    );
    return poll;
  }

  static deletePoll(id: string): void {
    const list = this.getPolls().filter((p) => p.id !== id);
    setJSON(KEYS.POLLS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('polls').delete().eq('id', id), 'Delete poll');
      },
      { table: 'polls', op: 'delete', rowId: id }
    );
  }

  static getUserPollVotes(): Record<string, string> {
    return getJSON<Record<string, string>>(KEYS.POLL_VOTES, {});
  }

  static getVoterToken(): string {
    const existing = getJSON<string | null>(KEYS.VOTER_TOKEN, null);
    if (existing && typeof existing === 'string' && existing.length >= 8) {
      return existing;
    }
    const created = generateUniqueId('vtr');
    setJSON(KEYS.VOTER_TOKEN, created);
    return created;
  }

  static async voteInPollAsync(pollId: string, optionId: string): Promise<Poll | null> {
    const votesMap = this.getUserPollVotes();
    if (votesMap[pollId]) return null;

    if (supabase && isSupabaseConfigured) {
      const { data: rpcData, error } = await supabase.rpc('vote_in_poll', {
        p_poll_id: pollId,
        p_option_id: optionId,
        p_voter_token: this.getVoterToken(),
      });
      if (error) {
        throw new Error(error.message || 'تعذر تسجيل التصويت حالياً');
      }
      if (!rpcData) {
        // Server rejected duplicate vote for this voter token
        votesMap[pollId] = optionId;
        setJSON(KEYS.POLL_VOTES, votesMap);
        return null;
      }
      const updatedPoll = rpcData as Poll;
      const polls = this.getPolls();
      const idx = polls.findIndex((p) => p.id === pollId);
      if (idx >= 0) {
        polls[idx] = updatedPoll;
      } else {
        polls.unshift(updatedPoll);
      }
      setJSON(KEYS.POLLS, polls);
      votesMap[pollId] = optionId;
      setJSON(KEYS.POLL_VOTES, votesMap);
      return updatedPoll;
    }

    return this.voteInPoll(pollId, optionId);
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

    if (supabase && isSupabaseConfigured) {
      supabase
        .rpc('vote_in_poll', {
          p_poll_id: pollId,
          p_option_id: optionId,
          p_voter_token: this.getVoterToken(),
        })
        .then(({ error }) => {
          if (error) {
            console.warn('Poll vote cloud notice:', error.message);
          }
        });
    }

    return updatedPoll;
  }

  // Albasha Magazine / Blog Articles (Synced to Supabase)
  static getArticles(storeId?: StoreId): MagazineArticle[] {
    const seedById = new Map(INITIAL_ARTICLES.map((a) => [a.id, a]));
    const raw = getJSON<MagazineArticle[]>(KEYS.ARTICLES, INITIAL_ARTICLES);
    const source = Array.isArray(raw) && raw.length > 0 ? raw : INITIAL_ARTICLES;
    const list = source.map((a) => {
      const seed = seedById.get(a.id);
      return {
        ...a,
        slug: a.slug || seed?.slug || a.id,
        seoTitle: a.seoTitle || seed?.seoTitle,
        seoDescription: a.seoDescription || seed?.seoDescription,
        keywords: a.keywords?.length ? a.keywords : seed?.keywords,
        coverImage: upgradeBannerUrl(a.coverImage) || seed?.coverImage || '/assets/images/magazine_editorial_cover_1797243674812.jpg',
      };
    });
    if (storeId) return list.filter((a) => a.storeId === storeId);
    return list;
  }

  static saveArticle(article: MagazineArticle): MagazineArticle {
    const list = this.getArticles();
    const idx = list.findIndex((a) => a.id === article.id);
    if (idx >= 0) list[idx] = article;
    else list.unshift(article);
    setJSON(KEYS.ARTICLES, list);
    const rowPayload = {
      id: article.id,
      active: article.active ?? true,
      data: sanitizeForCloud(article),
      updated_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('articles').upsert(rowPayload), 'Save article');
      },
      { table: 'articles', op: 'upsert', rowId: article.id, payload: rowPayload }
    );
    return article;
  }

  static deleteArticle(id: string): void {
    const list = this.getArticles().filter((a) => a.id !== id);
    setJSON(KEYS.ARTICLES, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('articles').delete().eq('id', id), 'Delete article');
      },
      { table: 'articles', op: 'delete', rowId: id }
    );
  }

  // Expenses (Synced to Supabase)
  static getExpenses(storeId?: StoreId): Expense[] {
    const list = getJSON<Expense[]>(KEYS.EXPENSES, isSupabaseConfigured ? [] : INITIAL_EXPENSES);
    if (storeId) return list.filter((e) => e.storeId === storeId);
    return list;
  }

  static addExpense(expense: Omit<Expense, 'id'>): Expense {
    const list = this.getExpenses();
    const newExp: Expense = { ...expense, id: generateUniqueId('exp') };
    list.unshift(newExp);
    setJSON(KEYS.EXPENSES, list);

    const rowPayload = {
      id: newExp.id,
      store_id: newExp.storeId || '',
      data: sanitizeForCloud(newExp),
      created_at: new Date().toISOString(),
    };
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('expenses').upsert(rowPayload), 'Add expense');
      },
      { table: 'expenses', op: 'upsert', rowId: newExp.id, payload: rowPayload }
    );

    const shift = this.getActiveShift(expense.storeId);
    if (shift) {
      shift.expensesTotal += expense.amount;
      shift.expectedCash -= expense.amount;
      const shifts = this.getShifts();
      const sIdx = shifts.findIndex((s) => s.id === shift.id);
      if (sIdx >= 0) {
        shifts[sIdx] = shift;
        setJSON(KEYS.SHIFTS, shifts);
        const shiftPayload = {
          id: shift.id,
          store_id: shift.storeId || '',
          status: shift.status,
          data: sanitizeForCloud(shift),
          updated_at: new Date().toISOString(),
        };
        withAuthenticatedCloud(
          async (client) => {
            await checkSupabaseResult(client.from('shifts').upsert(shiftPayload), 'Update shift expense');
          },
          { table: 'shifts', op: 'upsert', rowId: shift.id, payload: shiftPayload }
        );
      }
    }

    this.logAudit(expense.createdBy, 'Cashier', `تسجيل مصروف ${expense.title}`, newExp.id, '', `${expense.amount}`);
    return newExp;
  }

  static deleteExpense(id: string): void {
    const list = this.getExpenses().filter((e) => e.id !== id);
    setJSON(KEYS.EXPENSES, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('expenses').delete().eq('id', id), 'Delete expense');
      },
      { table: 'expenses', op: 'delete', rowId: id }
    );
  }

  static deleteCoupon(id: string): void {
    const list = this.getCoupons().filter((c) => c.id !== id);
    setJSON(KEYS.COUPONS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('coupons').delete().eq('id', id), 'Delete coupon');
      },
      { table: 'coupons', op: 'delete', rowId: id }
    );
  }

  static deleteSupplier(id: string): void {
    const list = this.getSuppliers().filter((s) => s.id !== id);
    setJSON(KEYS.SUPPLIERS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('suppliers').delete().eq('id', id), 'Delete supplier');
      },
      { table: 'suppliers', op: 'delete', rowId: id }
    );
  }

  static deleteCustomer(id: string): void {
    const list = this.getCustomers().filter((c) => c.id !== id);
    setJSON(KEYS.CUSTOMERS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('customers').delete().eq('id', id), 'Delete customer');
      },
      { table: 'customers', op: 'delete', rowId: id }
    );
  }

  static deletePurchaseOrder(id: string): void {
    const list = this.getPurchaseOrders().filter((p) => p.id !== id);
    setJSON(KEYS.PURCHASE_ORDERS, list);
    withAuthenticatedCloud(
      async (client) => {
        await checkSupabaseResult(client.from('purchase_orders').delete().eq('id', id), 'Delete purchase order');
      },
      { table: 'purchase_orders', op: 'delete', rowId: id }
    );
  }
}
