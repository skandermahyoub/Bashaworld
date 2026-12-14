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
import { db, auth } from './firebase';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  limit,
  where,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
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
 * Deeply sanitizes any object for Firestore (strips undefined values)
 */
export function sanitizeForFirestore(val: any): any {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.filter((item) => item !== undefined).map((item) => sanitizeForFirestore(item));
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(val)) {
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean;
}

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

export class StorageService {
  private static isSyncingWithCloud = false;

  // ==========================================================
  // Cloud Sync Engine (All Operational Collections)
  // ==========================================================
  static async syncWithFirestore(realRole?: UserRole | null): Promise<void> {
    if (this.isSyncingWithCloud) return;
    this.isSyncingWithCloud = true;
    try {
      const canManageCatalog = realRole === 'owner' || realRole === 'admin';
      const canReadOrders =
        realRole === 'owner' || realRole === 'admin' || realRole === 'cashier' || realRole === 'delivery';
      const canReadPosData = realRole === 'owner' || realRole === 'admin' || realRole === 'cashier';
      const canReadInventory =
        realRole === 'owner' || realRole === 'admin' || realRole === 'inventory_manager' || realRole === 'cashier';
      const canReadAdminOps = realRole === 'owner' || realRole === 'admin';

      // 1. Global Settings (settings/global) - public get
      try {
        const settingsSnap = await getDoc(doc(db, 'settings', 'global'));
        if (settingsSnap.exists()) {
          const cloudSettings = settingsSnap.data() as AppSettings;
          setJSON(KEYS.SETTINGS, { ...this.getSettings(), ...cloudSettings });
        } else if (canManageCatalog) {
          await setDoc(doc(db, 'settings', 'global'), sanitizeForFirestore({ ...this.getSettings(), updatedAt: new Date().toISOString() }));
        }
      } catch (e) {
        console.warn('Settings cloud sync notice:', e);
      }

      // 2. Public Products Catalog
      const prodSnap = await getDocs(
        query(collection(db, 'products'), where('status', 'in', ['active', 'draft', 'archived']), limit(250))
      );
      if (prodSnap.empty && canManageCatalog) {
        const localProds = this.getProducts();
        for (const p of localProds) {
          try {
            await setDoc(doc(db, 'products', p.id), sanitizeForFirestore(p));
          } catch (e) {
            console.warn('Initial product seed note:', e);
          }
        }
      } else if (!prodSnap.empty) {
        const cloudProds: Product[] = [];
        prodSnap.forEach((docSnap) => cloudProds.push(docSnap.data() as Product));
        if (cloudProds.length > 0) setJSON(KEYS.PRODUCTS, cloudProds);
      }

      // 3. Public Coupons & Offers
      try {
        const couponSnap = await getDocs(
          query(collection(db, 'coupons'), where('active', 'in', [true, false]), limit(100))
        );
        if (!couponSnap.empty) {
          const cloudCoupons: Coupon[] = [];
          couponSnap.forEach((d) => cloudCoupons.push(d.data() as Coupon));
          setJSON(KEYS.COUPONS, cloudCoupons);
        } else if (canManageCatalog) {
          for (const c of this.getCoupons()) {
            await setDoc(doc(db, 'coupons', c.id), sanitizeForFirestore(c)).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Coupons cloud sync notice:', e);
      }

      try {
        const offerSnap = await getDocs(
          query(collection(db, 'offers'), where('active', 'in', [true, false]), limit(50))
        );
        if (!offerSnap.empty) {
          const cloudOffers: Offer[] = [];
          offerSnap.forEach((d) => cloudOffers.push(d.data() as Offer));
          setJSON(KEYS.OFFERS, cloudOffers);
        } else if (canManageCatalog) {
          for (const o of this.getOffers()) {
            await setDoc(doc(db, 'offers', o.id), sanitizeForFirestore(o)).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Offers cloud sync notice:', e);
      }

      // 3B. Public Polls & Magazine Articles
      try {
        const pollSnap = await getDocs(
          query(collection(db, 'polls'), where('active', 'in', [true, false]), limit(30))
        );
        if (!pollSnap.empty) {
          const cloudPolls: Poll[] = [];
          pollSnap.forEach((d) => cloudPolls.push(d.data() as Poll));
          setJSON(KEYS.POLLS, cloudPolls);
        } else if (canManageCatalog) {
          for (const p of this.getPolls()) {
            await setDoc(doc(db, 'polls', p.id), sanitizeForFirestore(p)).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Polls cloud sync notice:', e);
      }

      try {
        const articleSnap = await getDocs(
          query(collection(db, 'articles'), where('active', 'in', [true, false]), limit(50))
        );
        if (!articleSnap.empty) {
          const cloudArticles: MagazineArticle[] = [];
          articleSnap.forEach((d) => cloudArticles.push(d.data() as MagazineArticle));
          setJSON(KEYS.ARTICLES, cloudArticles);
        } else if (canManageCatalog) {
          for (const a of this.getArticles()) {
            await setDoc(doc(db, 'articles', a.id), sanitizeForFirestore(a)).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Articles cloud sync notice:', e);
      }

      // 4. Public Product Reviews
      try {
        const reviewSnap = await getDocs(
          query(collection(db, 'reviews'), where('rating', '>=', 1), limit(250))
        );
        if (!reviewSnap.empty) {
          const cloudReviews: ProductReview[] = [];
          reviewSnap.forEach((d) => cloudReviews.push(d.data() as ProductReview));
          setJSON(KEYS.REVIEWS, mergeCloudDocs(this.getAllReviews(), cloudReviews));
        }
      } catch (e) {
        console.warn('Reviews cloud sync notice:', e);
      }

      // 5. Orders & Deliveries (Owner, Admin, Cashier, Delivery)
      if (canReadOrders) {
        const orderSnap = await getDocs(query(collection(db, 'orders'), limit(200)));
        if (!orderSnap.empty) {
          const cloudOrders: Order[] = [];
          orderSnap.forEach((d) => cloudOrders.push(d.data() as Order));
          setJSON(KEYS.ORDERS, mergeCloudDocs(this.getOrders(), cloudOrders));
        }

        const delSnap = await getDocs(query(collection(db, 'deliveries'), limit(200)));
        if (!delSnap.empty) {
          const cloudDeliveries: DeliveryRecord[] = [];
          delSnap.forEach((d) => cloudDeliveries.push(d.data() as DeliveryRecord));
          setJSON(KEYS.DELIVERIES, mergeCloudDocs(this.getDeliveries(), cloudDeliveries));
        }
      }

      // 6. POS Invoices, Customers & Shifts (Owner, Admin, Cashier)
      if (canReadPosData) {
        const invSnap = await getDocs(query(collection(db, 'invoices'), limit(200)));
        if (!invSnap.empty) {
          const cloudInvs: Invoice[] = [];
          invSnap.forEach((d) => cloudInvs.push(d.data() as Invoice));
          setJSON(KEYS.INVOICES, mergeCloudDocs(this.getInvoices(), cloudInvs));
        }

        const custSnap = await getDocs(query(collection(db, 'customers'), limit(250)));
        if (!custSnap.empty) {
          const cloudCusts: Customer[] = [];
          custSnap.forEach((d) => cloudCusts.push(d.data() as Customer));
          setJSON(KEYS.CUSTOMERS, mergeCloudDocs(this.getCustomers(), cloudCusts));
        } else if (canManageCatalog) {
          for (const c of this.getCustomers()) {
            await setDoc(doc(db, 'customers', c.id), sanitizeForFirestore(c)).catch(() => {});
          }
        }

        const shiftSnap = await getDocs(query(collection(db, 'shifts'), limit(100)));
        if (!shiftSnap.empty) {
          const cloudShifts: CashierShift[] = [];
          shiftSnap.forEach((d) => cloudShifts.push(d.data() as CashierShift));
          setJSON(KEYS.SHIFTS, mergeCloudDocs(this.getShifts(), cloudShifts));
        }
      }

      // 7. Inventory Movements, Branches, Stock Counts & Transfers
      if (canReadInventory) {
        const movSnap = await getDocs(query(collection(db, 'inventory_movements'), limit(250)));
        if (!movSnap.empty) {
          const cloudMovs: InventoryMovement[] = [];
          movSnap.forEach((d) => cloudMovs.push(d.data() as InventoryMovement));
          setJSON(KEYS.INVENTORY_MOVEMENTS, mergeCloudDocs(this.getInventoryMovements(), cloudMovs));
        }

        const countSnap = await getDocs(query(collection(db, 'stock_counts'), limit(100)));
        if (!countSnap.empty) {
          const cloudCounts: StockCountSession[] = [];
          countSnap.forEach((d) => cloudCounts.push(d.data() as StockCountSession));
          setJSON(KEYS.STOCK_COUNTS, mergeCloudDocs(this.getStockCounts(), cloudCounts));
        }

        const branchSnap = await getDocs(query(collection(db, 'branches'), limit(50)));
        if (!branchSnap.empty) {
          const cloudBranches: Branch[] = [];
          branchSnap.forEach((d) => cloudBranches.push(d.data() as Branch));
          setJSON(KEYS.BRANCHES, cloudBranches);
        } else if (canManageCatalog) {
          for (const b of this.getBranches()) {
            await setDoc(doc(db, 'branches', b.id), sanitizeForFirestore(b)).catch(() => {});
          }
        }

        const transferSnap = await getDocs(query(collection(db, 'stock_transfers'), limit(150)));
        if (!transferSnap.empty) {
          const cloudTransfers: StockTransfer[] = [];
          transferSnap.forEach((d) => cloudTransfers.push(d.data() as StockTransfer));
          setJSON(KEYS.STOCK_TRANSFERS, mergeCloudDocs(this.getStockTransfers(), cloudTransfers));
        }
      }

      // 8. Admin ERP Collections (Suppliers, Purchase Orders, Returns, Expenses, Audit Logs)
      if (canReadAdminOps) {
        const supSnap = await getDocs(query(collection(db, 'suppliers'), limit(150)));
        if (!supSnap.empty) {
          const cloudSups: Supplier[] = [];
          supSnap.forEach((d) => cloudSups.push(d.data() as Supplier));
          setJSON(KEYS.SUPPLIERS, cloudSups);
        } else {
          for (const s of this.getSuppliers()) {
            await setDoc(doc(db, 'suppliers', s.id), sanitizeForFirestore(s)).catch(() => {});
          }
        }

        const poSnap = await getDocs(query(collection(db, 'purchase_orders'), limit(150)));
        if (!poSnap.empty) {
          const cloudPos: PurchaseOrder[] = [];
          poSnap.forEach((d) => cloudPos.push(d.data() as PurchaseOrder));
          setJSON(KEYS.PURCHASE_ORDERS, mergeCloudDocs(this.getPurchaseOrders(), cloudPos));
        } else {
          for (const po of this.getPurchaseOrders()) {
            await setDoc(doc(db, 'purchase_orders', po.id), sanitizeForFirestore(po)).catch(() => {});
          }
        }

        const retSnap = await getDocs(query(collection(db, 'returns'), limit(150)));
        if (!retSnap.empty) {
          const cloudRets: ReturnRecord[] = [];
          retSnap.forEach((d) => cloudRets.push(d.data() as ReturnRecord));
          setJSON(KEYS.RETURNS, mergeCloudDocs(this.getReturns(), cloudRets));
        }

        const expSnap = await getDocs(query(collection(db, 'expenses'), limit(200)));
        if (!expSnap.empty) {
          const cloudExps: Expense[] = [];
          expSnap.forEach((d) => cloudExps.push(d.data() as Expense));
          setJSON(KEYS.EXPENSES, mergeCloudDocs(this.getExpenses(), cloudExps));
        } else {
          for (const e of this.getExpenses()) {
            await setDoc(doc(db, 'expenses', e.id), sanitizeForFirestore(e)).catch(() => {});
          }
        }

        const auditSnap = await getDocs(query(collection(db, 'audit_logs'), limit(200)));
        if (!auditSnap.empty) {
          const cloudLogs: AuditLog[] = [];
          auditSnap.forEach((d) => cloudLogs.push(d.data() as AuditLog));
          setJSON(KEYS.AUDIT_LOGS, mergeCloudDocs(this.getAuditLogs(), cloudLogs));
        }
      }
    } catch (err) {
      console.warn('Firestore initial sync notice:', err);
    } finally {
      this.isSyncingWithCloud = false;
    }
  }

  static subscribeToRealtimeUpdates(
    realRole?: UserRole | null,
    onProductChange?: () => void,
    onOrderChange?: () => void
  ): () => void {
    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('status', 'in', ['active', 'draft', 'archived']), limit(250)),
      (snapshot) => {
        if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
          const prods: Product[] = [];
          snapshot.forEach((d) => prods.push(d.data() as Product));
          setJSON(KEYS.PRODUCTS, prods);
          if (onProductChange) onProductChange();
        }
      },
      (error) => console.warn('Realtime products listener error:', error)
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists() && !snap.metadata.hasPendingWrites) {
          setJSON(KEYS.SETTINGS, { ...this.getSettings(), ...(snap.data() as AppSettings) });
          if (onProductChange) onProductChange();
        }
      },
      (error) => console.warn('Realtime settings listener error:', error)
    );

    const canReadOrders =
      realRole === 'owner' || realRole === 'admin' || realRole === 'cashier' || realRole === 'delivery';
    const canReadInvoices = realRole === 'owner' || realRole === 'admin' || realRole === 'cashier';

    let unsubOrders = () => {};
    let unsubDeliveries = () => {};
    if (canReadOrders) {
      unsubOrders = onSnapshot(
        query(collection(db, 'orders'), limit(200)),
        (snapshot) => {
          if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
            const orders: Order[] = [];
            snapshot.forEach((d) => orders.push(d.data() as Order));
            setJSON(KEYS.ORDERS, orders);
            if (onOrderChange) onOrderChange();
          }
        },
        (error) => console.warn('Realtime orders listener error:', error)
      );

      unsubDeliveries = onSnapshot(
        query(collection(db, 'deliveries'), limit(200)),
        (snapshot) => {
          if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
            const deliveries: DeliveryRecord[] = [];
            snapshot.forEach((d) => deliveries.push(d.data() as DeliveryRecord));
            setJSON(KEYS.DELIVERIES, deliveries);
            if (onOrderChange) onOrderChange();
          }
        },
        (error) => console.warn('Realtime deliveries listener error:', error)
      );
    }

    let unsubInvoices = () => {};
    if (canReadInvoices) {
      unsubInvoices = onSnapshot(
        query(collection(db, 'invoices'), limit(200)),
        (snapshot) => {
          if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
            const invoices: Invoice[] = [];
            snapshot.forEach((d) => invoices.push(d.data() as Invoice));
            setJSON(KEYS.INVOICES, invoices);
            if (onOrderChange) onOrderChange();
          }
        },
        (error) => console.warn('Realtime invoices listener error:', error)
      );
    }

    const unsubOffers = onSnapshot(
      query(collection(db, 'offers'), where('active', 'in', [true, false]), limit(50)),
      (snapshot) => {
        if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
          const offers: Offer[] = [];
          snapshot.forEach((d) => offers.push(d.data() as Offer));
          setJSON(KEYS.OFFERS, offers);
          if (onProductChange) onProductChange();
        }
      },
      (error) => console.warn('Realtime offers listener error:', error)
    );

    const unsubPolls = onSnapshot(
      query(collection(db, 'polls'), where('active', 'in', [true, false]), limit(30)),
      (snapshot) => {
        if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
          const polls: Poll[] = [];
          snapshot.forEach((d) => polls.push(d.data() as Poll));
          setJSON(KEYS.POLLS, polls);
          if (onProductChange) onProductChange();
        }
      },
      (error) => console.warn('Realtime polls listener error:', error)
    );

    const unsubArticles = onSnapshot(
      query(collection(db, 'articles'), where('active', 'in', [true, false]), limit(50)),
      (snapshot) => {
        if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
          const articles: MagazineArticle[] = [];
          snapshot.forEach((d) => articles.push(d.data() as MagazineArticle));
          setJSON(KEYS.ARTICLES, articles);
          if (onProductChange) onProductChange();
        }
      },
      (error) => console.warn('Realtime articles listener error:', error)
    );

    return () => {
      unsubProducts();
      unsubSettings();
      unsubOrders();
      unsubDeliveries();
      unsubInvoices();
      unsubOffers();
      unsubPolls();
      unsubArticles();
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

    const currentAuthUser = auth.currentUser;
    if (currentAuthUser) {
      setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        actorUid: currentAuthUser.uid,
        userName: userName.slice(0, 120),
        userRole: userRole.slice(0, 40),
        action: action.slice(0, 200),
        entity: entity.slice(0, 160),
        oldValue: (oldValue || '').slice(0, 200),
        newValue: (newValue || '').slice(0, 200),
        date: newLog.date,
        time: newLog.time,
        createdAt: serverTimestamp(),
      }).catch((e) => console.warn('Audit cloud sync note:', e));
    }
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
    if (auth.currentUser) {
      setDoc(doc(db, 'settings', 'global'), sanitizeForFirestore(stamped)).catch((e) =>
        console.warn('Settings cloud sync note:', e)
      );
    }
  }

  // Stores & Categories & Brands
  static getStores(): Store[] {
    return getJSON<Store[]>(KEYS.STORES, INITIAL_STORES);
  }

  static saveStores(stores: Store[]): void {
    setJSON(KEYS.STORES, stores);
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

    setDoc(doc(db, 'reviews', review.id), sanitizeForFirestore(review)).catch((e) =>
      console.warn('Review cloud sync note:', e)
    );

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
    if (auth.currentUser) {
      setDoc(doc(db, 'branches', branch.id), sanitizeForFirestore(branch)).catch((e) =>
        console.warn('Branch cloud sync note:', e)
      );
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'stock_transfers', transfer.id), sanitizeForFirestore(transfer)).catch((e) =>
        console.warn('Transfer cloud sync note:', e)
      );
    }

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

        if (auth.currentUser) {
          updateDoc(doc(db, 'products', prod.id), {
            branchStock,
            updatedAt: prod.updatedAt,
          }).catch(() => {});
        }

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

    if (auth.currentUser) {
      updateDoc(doc(db, 'stock_transfers', transfer.id), sanitizeForFirestore({
        status: transfer.status,
        receivedBy: transfer.receivedBy,
        receivedAt: transfer.receivedAt,
      })).catch(() => {});
    }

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
    try {
      setDoc(doc(db, 'products', stampedProduct.id), sanitizeForFirestore(stampedProduct)).catch((e) =>
        console.warn('Product cloud sync notice:', e)
      );
    } catch (err) {
      console.warn('Product cloud sync safely caught:', err);
    }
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
    if (auth.currentUser) {
      updateDoc(doc(db, 'products', productId), {
        status,
        updatedAt: products[idx].updatedAt,
      }).catch((e) => console.warn('Product status cloud sync note:', e));
    }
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

  // Inventory Movements (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'inventory_movements', movement.id), sanitizeForFirestore(movement)).catch((e) =>
        console.warn('Movement cloud sync note:', e)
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

    // Atomic Firestore transaction for stock adjustment when authenticated staff executes it
    if (auth.currentUser) {
      runTransaction(db, async (tx) => {
        const prodRef = doc(db, 'products', prod.id);
        const snap = await tx.get(prodRef);
        if (snap.exists()) {
          const currentCloudStock = Number(snap.data().stock ?? beforeStock);
          const nextCloudStock = Math.max(0, currentCloudStock + delta);
          tx.update(prodRef, {
            stock: nextCloudStock,
            updatedAt: new Date().toISOString(),
          });
        }
      }).catch((e) => console.warn('Atomic stock transaction note:', e));
    }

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

  // Customers CRM (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'customers', cust.id), sanitizeForFirestore(cust)).catch((e) =>
        console.warn('Customer cloud sync note:', e)
      );
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'customers', c.id), sanitizeForFirestore(c)).catch(() => {});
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

    // 2. Fetch live non-PII cloud tracking document
    try {
      const trackSnap = await getDoc(doc(db, 'order_tracking', cleanNum));
      if (trackSnap.exists()) {
        const data = trackSnap.data() as {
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
    } catch (e) {
      console.warn('Order tracking lookup notice:', e);
    }

    return localMatch || null;
  }

  private static syncOrderTrackingDoc(order: Order): void {
    const cleanPhone = order.customerPhone.replace(/\D/g, '');
    const phoneLast4 = cleanPhone.slice(-4) || '0000';
    const trackPayload = sanitizeForFirestore({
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
    setDoc(doc(db, 'order_tracking', order.orderNumber), trackPayload).catch((e) =>
      console.warn('Order tracking sync notice:', e)
    );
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

    try {
      setDoc(doc(db, 'orders', order.id), sanitizeForFirestore(order)).catch((e) =>
        console.warn('Order cloud sync note:', e)
      );
      this.syncOrderTrackingDoc(order);
    } catch (err) {
      console.warn('Order cloud sync safely caught:', err);
    }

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

    if (auth.currentUser) {
      updateDoc(
        doc(db, 'orders', order.id),
        sanitizeForFirestore({
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentVerificationStatus: order.paymentVerificationStatus,
          timeline: order.timeline,
          updatedAt: order.updatedAt,
        })
      ).catch(() => {});
      this.syncOrderTrackingDoc(order);
    }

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
    try {
      updateDoc(
        doc(db, 'orders', order.id),
        sanitizeForFirestore({
          status: order.status,
          paymentStatus: order.paymentStatus,
          timeline: order.timeline,
          updatedAt: order.updatedAt,
        })
      ).catch((e) => console.warn('Order status sync note:', e));
      this.syncOrderTrackingDoc(order);
    } catch (err) {
      console.warn('Order status sync safely caught:', err);
    }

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
    if (queueList.length === 0 || !navigator.onLine || !auth.currentUser) return 0;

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

    if (auth.currentUser) {
      try {
        setDoc(doc(db, 'invoices', invoice.id), sanitizeForFirestore(invoice)).catch((e) =>
          console.warn('Invoice cloud sync note:', e)
        );
      } catch (err) {
        console.warn('Invoice cloud sync safely caught:', err);
      }
    }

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
    if (auth.currentUser) {
      updateDoc(doc(db, 'invoices', inv.id), { status: 'voided' }).catch(() => {});
    }

    this.logAudit(actorName, 'Admin', `إلغاء فاتورة ${inv.invoiceNumber}`, inv.id, 'completed', 'voided');
    return inv;
  }

  // Cashier Shifts (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'shifts', newShift.id), sanitizeForFirestore(newShift)).catch(() => {});
    }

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

    if (auth.currentUser) {
      setDoc(doc(db, 'shifts', shift.id), sanitizeForFirestore(shift)).catch(() => {});
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'shifts', shift.id), sanitizeForFirestore(shift)).catch(() => {});
    }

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

  // Stock Counts (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'stock_counts', session.id), sanitizeForFirestore(session)).catch(() => {});
    }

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

    if (auth.currentUser) {
      setDoc(doc(db, 'stock_counts', session.id), sanitizeForFirestore(session)).catch(() => {});
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'stock_counts', session.id), sanitizeForFirestore(session)).catch(() => {});
    }

    this.logAudit(approvedBy, 'Owner', `اعتماد وتسوية جلسة الجرد ${session.sessionNumber}`, session.id);
    return session;
  }

  // Suppliers & Purchase Orders (Synced to Firestore)
  static getSuppliers(): Supplier[] {
    return getJSON<Supplier[]>(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
  }

  static saveSupplier(sup: Supplier): Supplier {
    const list = this.getSuppliers();
    const idx = list.findIndex((s) => s.id === sup.id);
    if (idx >= 0) list[idx] = sup;
    else list.unshift(sup);
    setJSON(KEYS.SUPPLIERS, list);

    if (auth.currentUser) {
      setDoc(doc(db, 'suppliers', sup.id), sanitizeForFirestore(sup)).catch(() => {});
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'purchase_orders', newPO.id), sanitizeForFirestore(newPO)).catch(() => {});
    }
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

    if (auth.currentUser) {
      setDoc(doc(db, 'purchase_orders', po.id), sanitizeForFirestore(po)).catch(() => {});
    }

    this.logAudit(actorName, 'Inventory Manager', `استلام وتخزين أمر شراء ${po.poNumber}`, po.id, 'ordered', 'received');
    return po;
  }

  // Returns (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'returns', ret.id), sanitizeForFirestore(ret)).catch(() => {});
    }

    this.logAudit(actorName, 'Cashier', `تسجيل مرتجع ${returnNumber}`, ret.id, '', `${data.refundAmount}`);
    return ret;
  }

  // Deliveries (Synced to Firestore + Proof-of-Delivery OTP verification)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'deliveries', delivery.id), sanitizeForFirestore(delivery)).catch(() => {});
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

    if (auth.currentUser) {
      setDoc(doc(db, 'deliveries', d.id), sanitizeForFirestore(d)).catch(() => {});
    }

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

  // Coupons (Synced to Firestore)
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
    if (auth.currentUser) {
      setDoc(doc(db, 'coupons', coupon.id), sanitizeForFirestore(coupon)).catch((e) =>
        console.warn('Coupon cloud sync note:', e)
      );
    }
    return coupon;
  }

  // Offers (Synced to Firestore)
  static getOffers(): Offer[] {
    return getJSON<Offer[]>(KEYS.OFFERS, INITIAL_OFFERS);
  }

  static saveOffer(offer: Offer): Offer {
    const list = this.getOffers();
    const idx = list.findIndex((o) => o.id === offer.id);
    if (idx >= 0) list[idx] = offer;
    else list.unshift(offer);
    setJSON(KEYS.OFFERS, list);
    if (auth.currentUser) {
      setDoc(doc(db, 'offers', offer.id), sanitizeForFirestore(offer)).catch(() => {});
    }
    return offer;
  }

  static deleteOffer(id: string): void {
    const list = this.getOffers().filter((o) => o.id !== id);
    setJSON(KEYS.OFFERS, list);
    if (auth.currentUser) {
      deleteDoc(doc(db, 'offers', id)).catch(() => {});
    }
  }

  // Interactive Polls (Synced to Firestore)
  static getPolls(): Poll[] {
    return getJSON<Poll[]>(KEYS.POLLS, INITIAL_POLLS);
  }

  static savePoll(poll: Poll): Poll {
    const list = this.getPolls();
    const idx = list.findIndex((p) => p.id === poll.id);
    if (idx >= 0) list[idx] = poll;
    else list.unshift(poll);
    setJSON(KEYS.POLLS, list);
    if (auth.currentUser) {
      setDoc(doc(db, 'polls', poll.id), sanitizeForFirestore(poll)).catch(() => {});
    }
    return poll;
  }

  static deletePoll(id: string): void {
    const list = this.getPolls().filter((p) => p.id !== id);
    setJSON(KEYS.POLLS, list);
    if (auth.currentUser) {
      deleteDoc(doc(db, 'polls', id)).catch(() => {});
    }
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

    updateDoc(doc(db, 'polls', pollId), {
      options: sanitizeForFirestore(updatedPoll.options),
    }).catch(() => {});

    return updatedPoll;
  }

  // Albasha Magazine / Blog Articles (Synced to Firestore)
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
    if (auth.currentUser) {
      setDoc(doc(db, 'articles', article.id), sanitizeForFirestore(article)).catch(() => {});
    }
    return article;
  }

  static deleteArticle(id: string): void {
    const list = this.getArticles().filter((a) => a.id !== id);
    setJSON(KEYS.ARTICLES, list);
    if (auth.currentUser) {
      deleteDoc(doc(db, 'articles', id)).catch(() => {});
    }
  }

  // Expenses (Synced to Firestore)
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

    if (auth.currentUser) {
      setDoc(doc(db, 'expenses', newExp.id), sanitizeForFirestore(newExp)).catch(() => {});
    }

    const shift = this.getActiveShift(expense.storeId);
    if (shift) {
      shift.expensesTotal += expense.amount;
      shift.expectedCash -= expense.amount;
      const shifts = this.getShifts();
      const sIdx = shifts.findIndex((s) => s.id === shift.id);
      if (sIdx >= 0) {
        shifts[sIdx] = shift;
        setJSON(KEYS.SHIFTS, shifts);
        if (auth.currentUser) {
          setDoc(doc(db, 'shifts', shift.id), sanitizeForFirestore(shift)).catch(() => {});
        }
      }
    }

    this.logAudit(expense.createdBy, 'Cashier', `تسجيل مصروف ${expense.title}`, newExp.id, '', `${expense.amount}`);
    return newExp;
  }

  static deleteExpense(id: string): void {
    const list = this.getExpenses().filter((e) => e.id !== id);
    setJSON(KEYS.EXPENSES, list);
    if (auth.currentUser) deleteDoc(doc(db, 'expenses', id)).catch(() => {});
  }

  static deleteCoupon(id: string): void {
    const list = this.getCoupons().filter((c) => c.id !== id);
    setJSON(KEYS.COUPONS, list);
    if (auth.currentUser) deleteDoc(doc(db, 'coupons', id)).catch(() => {});
  }

  static deleteSupplier(id: string): void {
    const list = this.getSuppliers().filter((s) => s.id !== id);
    setJSON(KEYS.SUPPLIERS, list);
    if (auth.currentUser) deleteDoc(doc(db, 'suppliers', id)).catch(() => {});
  }

  static deleteCustomer(id: string): void {
    const list = this.getCustomers().filter((c) => c.id !== id);
    setJSON(KEYS.CUSTOMERS, list);
    if (auth.currentUser) deleteDoc(doc(db, 'customers', id)).catch(() => {});
  }

  static deletePurchaseOrder(id: string): void {
    const list = this.getPurchaseOrders().filter((p) => p.id !== id);
    setJSON(KEYS.PURCHASE_ORDERS, list);
    if (auth.currentUser) deleteDoc(doc(db, 'purchase_orders', id)).catch(() => {});
  }
}
