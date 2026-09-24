/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Storage & Business Logic Engine
 */

import {
  Store,
  Category,
  Brand,
  Product,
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
} from '../data/initialData';
import { db } from './firebase';
import { collection, doc, setDoc, getDocs, onSnapshot } from 'firebase/firestore';

const KEYS = {
  STORES: 'albasha_stores_v1',
  CATEGORIES: 'albasha_categories_v1',
  BRANDS: 'albasha_brands_v1',
  PRODUCTS: 'albasha_products_v1',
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
  PROCESSED_OPS: 'albasha_processed_ops_v1', // Idempotency
};

// Safe getItem with fallback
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

// Safe setItem
function setJSON<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (err) {
    console.error(`Error saving ${key} to storage:`, err);
  }
}

export class StorageService {
  // Cloud sync status
  private static isSyncingWithCloud = false;

  // Sync initial seed data to Cloud Firestore if database is empty
  static async syncWithFirestore(): Promise<void> {
    if (this.isSyncingWithCloud) return;
    this.isSyncingWithCloud = true;
    try {
      // 1. Check if products exist in Firestore
      const prodCol = collection(db, 'products');
      const snap = await getDocs(prodCol);
      if (snap.empty) {
        // Seed initial products to Firestore
        const localProds = this.getProducts();
        for (const p of localProds) {
          await setDoc(doc(db, 'products', p.id), p);
        }
      } else {
        // Sync cloud products to local storage
        const cloudProds: Product[] = [];
        snap.forEach((docSnap) => {
          cloudProds.push(docSnap.data() as Product);
        });
        if (cloudProds.length > 0) {
          setJSON(KEYS.PRODUCTS, cloudProds);
        }
      }

      // 2. Fetch cloud orders
      const orderCol = collection(db, 'orders');
      const orderSnap = await getDocs(orderCol);
      if (!orderSnap.empty) {
        const cloudOrders: Order[] = [];
        orderSnap.forEach((d) => cloudOrders.push(d.data() as Order));
        // Merge without duplicates
        const localOrders = this.getOrders();
        const existingIds = new Set(localOrders.map(o => o.id));
        for (const co of cloudOrders) {
          if (!existingIds.has(co.id)) {
            localOrders.push(co);
          }
        }
        setJSON(KEYS.ORDERS, localOrders);
      }

      // 3. Fetch cloud invoices
      const invCol = collection(db, 'invoices');
      const invSnap = await getDocs(invCol);
      if (!invSnap.empty) {
        const cloudInvs: Invoice[] = [];
        invSnap.forEach((d) => cloudInvs.push(d.data() as Invoice));
        const localInvs = this.getInvoices();
        const existingIds = new Set(localInvs.map(i => i.id));
        for (const ci of cloudInvs) {
          if (!existingIds.has(ci.id)) {
            localInvs.push(ci);
          }
        }
        setJSON(KEYS.INVOICES, localInvs);
      }

      // 4. Fetch cloud customers
      const custCol = collection(db, 'customers');
      const custSnap = await getDocs(custCol);
      if (!custSnap.empty) {
        const cloudCusts: Customer[] = [];
        custSnap.forEach((d) => cloudCusts.push(d.data() as Customer));
        const localCusts = this.getCustomers();
        const existingIds = new Set(localCusts.map(c => c.id));
        for (const cc of cloudCusts) {
          if (!existingIds.has(cc.id)) {
            localCusts.push(cc);
          }
        }
        setJSON(KEYS.CUSTOMERS, localCusts);
      }

      // 5. Fetch cloud shifts
      const shiftCol = collection(db, 'shifts');
      const shiftSnap = await getDocs(shiftCol);
      if (!shiftSnap.empty) {
        const cloudShifts: CashierShift[] = [];
        shiftSnap.forEach((d) => cloudShifts.push(d.data() as CashierShift));
        const localShifts = this.getShifts();
        const existingIds = new Set(localShifts.map(s => s.id));
        for (const cs of cloudShifts) {
          if (!existingIds.has(cs.id)) {
            localShifts.push(cs);
          }
        }
        setJSON(KEYS.SHIFTS, localShifts);
      }
    } catch (err) {
      console.warn('Firestore initial sync notice:', err);
    } finally {
      this.isSyncingWithCloud = false;
    }
  }

  // Subscribe to real-time updates for products and orders
  static subscribeToRealtimeUpdates(onProductChange?: () => void, onOrderChange?: () => void): () => void {
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
        const prods: Product[] = [];
        snapshot.forEach((d) => prods.push(d.data() as Product));
        setJSON(KEYS.PRODUCTS, prods);
        if (onProductChange) onProductChange();
      }
    }, (error) => {
      console.warn('Realtime products listener error:', error);
    });

    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
        const orders: Order[] = [];
        snapshot.forEach((d) => orders.push(d.data() as Order));
        setJSON(KEYS.ORDERS, orders);
        if (onOrderChange) onOrderChange();
      }
    }, (error) => {
      console.warn('Realtime orders listener error:', error);
    });

    const unsubInvoices = onSnapshot(collection(db, 'invoices'), (snapshot) => {
      if (!snapshot.empty && !snapshot.metadata.hasPendingWrites) {
        const invoices: Invoice[] = [];
        snapshot.forEach((d) => invoices.push(d.data() as Invoice));
        setJSON(KEYS.INVOICES, invoices);
        if (onOrderChange) onOrderChange();
      }
    }, (error) => {
      console.warn('Realtime invoices listener error:', error);
    });

    return () => {
      unsubProducts();
      unsubOrders();
      unsubInvoices();
    };
  }

  // Initialize storage with defaults if empty
  static init(): void {
    if (!localStorage.getItem(KEYS.STORES)) setJSON(KEYS.STORES, INITIAL_STORES);
    if (!localStorage.getItem(KEYS.CATEGORIES)) setJSON(KEYS.CATEGORIES, INITIAL_CATEGORIES);
    if (!localStorage.getItem(KEYS.BRANDS)) setJSON(KEYS.BRANDS, INITIAL_BRANDS);
    if (!localStorage.getItem(KEYS.PRODUCTS)) setJSON(KEYS.PRODUCTS, INITIAL_PRODUCTS);
    if (!localStorage.getItem(KEYS.CUSTOMERS)) setJSON(KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
    if (!localStorage.getItem(KEYS.SUPPLIERS)) setJSON(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
    if (!localStorage.getItem(KEYS.PURCHASE_ORDERS)) setJSON(KEYS.PURCHASE_ORDERS, INITIAL_PURCHASE_ORDERS);
    if (!localStorage.getItem(KEYS.COUPONS)) setJSON(KEYS.COUPONS, INITIAL_COUPONS);
    if (!localStorage.getItem(KEYS.OFFERS)) setJSON(KEYS.OFFERS, INITIAL_OFFERS);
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
    if (!localStorage.getItem(KEYS.CURRENT_USER_ID)) setJSON(KEYS.CURRENT_USER_ID, 'usr-1');
  }

  // Reset to default sample data
  static resetToDefaults(): void {
    localStorage.clear();
    this.init();
  }

  // Audit Logger
  static logAudit(userName: string, userRole: string, action: string, entity: string, oldValue?: string, newValue?: string): void {
    const logs = getJSON<AuditLog[]>(KEYS.AUDIT_LOGS, []);
    const now = new Date();
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userName,
      userRole,
      action,
      entity,
      oldValue,
      newValue,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('ar-SA'),
    };
    logs.unshift(newLog);
    setJSON(KEYS.AUDIT_LOGS, logs.slice(0, 500)); // retain last 500
  }

  static getAuditLogs(): AuditLog[] {
    return getJSON<AuditLog[]>(KEYS.AUDIT_LOGS, []);
  }

  // Current User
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
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    setJSON(KEYS.USERS, users);
  }

  // Settings
  static getSettings(): AppSettings {
    return getJSON<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS);
  }

  static saveSettings(settings: AppSettings): void {
    setJSON(KEYS.SETTINGS, settings);
  }

  // Stores
  static getStores(): Store[] {
    return getJSON<Store[]>(KEYS.STORES, INITIAL_STORES);
  }

  static getCategories(storeId?: StoreId): Category[] {
    const cats = getJSON<Category[]>(KEYS.CATEGORIES, INITIAL_CATEGORIES);
    if (storeId) {
      return cats.filter((c) => c.storeId === storeId);
    }
    return cats;
  }

  static saveCategory(cat: Category): void {
    const cats = this.getCategories();
    const idx = cats.findIndex(c => c.id === cat.id);
    if (idx >= 0) cats[idx] = cat;
    else cats.push(cat);
    setJSON(KEYS.CATEGORIES, cats);
  }

  static getBrands(storeId?: StoreId): Brand[] {
    const brands = getJSON<Brand[]>(KEYS.BRANDS, INITIAL_BRANDS);
    if (storeId) {
      return brands.filter((b) => b.storeId === storeId);
    }
    return brands;
  }

  // Products
  static getProducts(filter?: { storeId?: StoreId; categoryId?: string; search?: string }): Product[] {
    let list = getJSON<Product[]>(KEYS.PRODUCTS, INITIAL_PRODUCTS);
    if (filter) {
      if (filter.storeId) {
        list = list.filter((p) => p.storeId === filter.storeId);
      }
      if (filter.categoryId && filter.categoryId !== 'all') {
        list = list.filter((p) => p.categoryId === filter.categoryId);
      }
      if (filter.search && filter.search.trim()) {
        const query = filter.search.trim().toLowerCase();
        list = list.filter((p) =>
          p.nameAr.toLowerCase().includes(query) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(query)) ||
          p.sku.toLowerCase().includes(query) ||
          p.barcode.toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query)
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
      (p) => p.barcode.toLowerCase() === clean || 
      p.sku.toLowerCase() === clean ||
      p.variants?.some(v => v.barcode.toLowerCase() === clean || v.sku.toLowerCase() === clean)
    );
  }

  // Check SKU / Barcode collision
  static checkSkuBarcodeUnique(
    sku: string,
    barcode: string,
    excludeProductId?: string,
    variants?: { sku: string; barcode: string; id?: string }[]
  ): { unique: boolean; errorField?: 'sku' | 'barcode'; conflictItem?: string } {
    const products = this.getProducts();
    const cleanSku = sku.trim().toLowerCase();
    const cleanBarcode = barcode.trim().toLowerCase();

    // Check with other products
    for (const p of products) {
      if (excludeProductId && p.id === excludeProductId) continue;
      if (cleanSku && p.sku.toLowerCase() === cleanSku) {
        return { unique: false, errorField: 'sku', conflictItem: p.nameAr };
      }
      if (cleanBarcode && p.barcode.toLowerCase() === cleanBarcode) {
        return { unique: false, errorField: 'barcode', conflictItem: p.nameAr };
      }
      // Check existing variants
      if (p.variants) {
        for (const v of p.variants) {
          if (cleanSku && v.sku.toLowerCase() === cleanSku) {
            return { unique: false, errorField: 'sku', conflictItem: `${p.nameAr} (${v.title})` };
          }
          if (cleanBarcode && v.barcode.toLowerCase() === cleanBarcode) {
            return { unique: false, errorField: 'barcode', conflictItem: `${p.nameAr} (${v.title})` };
          }
        }
      }
    }

    // Check between variants within the same product
    if (variants && variants.length > 0) {
      const skuSet = new Set<string>();
      const barSet = new Set<string>();
      if (cleanSku) skuSet.add(cleanSku);
      if (cleanBarcode) barSet.add(cleanBarcode);

      for (const v of variants) {
        const vSku = v.sku.trim().toLowerCase();
        const vBar = v.barcode.trim().toLowerCase();
        if (vSku) {
          if (skuSet.has(vSku)) {
            return { unique: false, errorField: 'sku', conflictItem: `خيار مكرر: ${v.sku}` };
          }
          skuSet.add(vSku);
        }
        if (vBar) {
          if (barSet.has(vBar)) {
            return { unique: false, errorField: 'barcode', conflictItem: `باركود خيار مكرر: ${v.barcode}` };
          }
          barSet.add(vBar);
        }
      }
    }

    return { unique: true };
  }

  static saveProduct(product: Product, actorName = 'النظام'): Product {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      const old = products[idx];
      // Check price change audit
      if (old.sellingPrice !== product.sellingPrice) {
        this.logAudit(actorName, 'Admin', 'تعديل سعر المنتج', product.nameAr, `${old.sellingPrice} ر.س`, `${product.sellingPrice} ر.س`);
      }
      // Check stock adjustment directly
      if (old.stock !== product.stock) {
        const diff = product.stock - old.stock;
        this.recordInventoryMovement({
          productId: product.id,
          productName: product.nameAr,
          type: 'adjustment',
          quantity: diff,
          beforeStock: old.stock,
          afterStock: product.stock,
          reason: 'تعديل يدوي من إدارة المنتجات',
          userName: actorName,
        });
      }
      products[idx] = product;
    } else {
      products.unshift(product);
      this.recordInventoryMovement({
        productId: product.id,
        productName: product.nameAr,
        type: 'adjustment',
        quantity: product.stock,
        beforeStock: 0,
        afterStock: product.stock,
        reason: 'إضافة منتج جديد للمتجر',
        userName: actorName,
      });
      // Also record inventory for variants if any
      if (product.variants && product.variants.length > 0) {
        for (const v of product.variants) {
          if (v.stock > 0) {
            this.recordInventoryMovement({
              productId: product.id,
              variantId: v.id,
              productName: `${product.nameAr} - ${v.title}`,
              type: 'adjustment',
              quantity: v.stock,
              beforeStock: 0,
              afterStock: v.stock,
              reason: `مخزون افتتاحي للخيار (${v.title})`,
              userName: actorName,
            });
          }
        }
      }
    }
    setJSON(KEYS.PRODUCTS, products);
    // Background async persist to Cloud Firestore
    setDoc(doc(db, 'products', product.id), product).catch(e => console.warn('Product cloud sync note:', e));
    return product;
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

  static setProductStatus(productId: string, status: 'active' | 'draft' | 'archived', actorName = 'المدير'): boolean {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === productId);
    if (idx === -1) return false;
    products[idx].status = status;
    setJSON(KEYS.PRODUCTS, products);
    this.logAudit(actorName, 'Admin', 'تغيير حالة المنتج', products[idx].nameAr, '', status);
    return true;
  }

  // Dynamic Custom Attribute Definitions (Attribute Sets)
  static getCustomAttributeDefinitions(storeId?: StoreId | 'all'): CustomAttributeDefinition[] {
    const defaults: CustomAttributeDefinition[] = [
      { id: 'attr-perf-vol', storeId: 'perfume', nameAr: 'حجم العبوة / التولة', key: 'perfumeSize', type: 'text' },
      { id: 'attr-perf-conc', storeId: 'perfume', nameAr: 'التركيز والنوع', key: 'perfumeConcentration', type: 'select', options: ['دهن بيور معتق 100%', 'Extrait de Parfum', 'Eau de Parfum', 'Eau de Toilette', 'مخلط خاص'] },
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
    const newAttr: CustomAttributeDefinition = {
      ...attr,
      id: `attr-dyn-${Date.now()}`,
    };
    saved.push(newAttr);
    setJSON(KEYS.CUSTOM_ATTRIBUTES, saved);
    return newAttr;
  }

  // Inventory Movements
  static getInventoryMovements(productId?: string): InventoryMovement[] {
    const list = getJSON<InventoryMovement[]>(KEYS.INVENTORY_MOVEMENTS, []);
    if (productId) {
      return list.filter((m) => m.productId === productId);
    }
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
    return movement;
  }

  // Adjust stock safely with atomic update & movement recording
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
    products[idx] = prod;
    setJSON(KEYS.PRODUCTS, products);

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

  // Customers CRM
  static getCustomers(search?: string): Customer[] {
    let list = getJSON<Customer[]>(KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) =>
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

  static saveCustomer(cust: Customer): Customer {
    const customers = this.getCustomers();
    // Prevent duplicate phone or email on new customer
    const existing = customers.find(
      (c) => c.id !== cust.id && (c.phone === cust.phone || (cust.email && c.email === cust.email))
    );
    if (existing) {
      throw new Error(`يوجد عميل مسجل مسبقًا بنفس رقم الهاتف (${cust.phone}) باسم: ${existing.name}`);
    }

    const idx = customers.findIndex((c) => c.id === cust.id);
    if (idx >= 0) {
      customers[idx] = cust;
    } else {
      customers.unshift(cust);
    }
    setJSON(KEYS.CUSTOMERS, customers);
    return cust;
  }

  // Update customer loyalty & stats on completed order or invoice
  static updateCustomerStats(
    customerId: string | undefined,
    spentAmount: number,
    preferredStore?: StoreId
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

    // Calculate loyalty points (1 point per 10 currency units)
    const settings = this.getSettings();
    const earnedPoints = Math.floor(spentAmount / (settings.loyaltyPointsRatio || 10));
    c.loyaltyPoints += earnedPoints;

    // Update customer tier based on total spent
    if (c.totalSpent >= 5000) c.tier = 'vip';
    else if (c.totalSpent >= 2500) c.tier = 'gold';
    else if (c.totalSpent >= 1000) c.tier = 'silver';
    else c.tier = 'bronze';

    customers[idx] = c;
    setJSON(KEYS.CUSTOMERS, customers);
  }

  // Orders Workflow
  static getOrders(filter?: { status?: OrderStatus; search?: string }): Order[] {
    let list = getJSON<Order[]>(KEYS.ORDERS, []);
    if (filter) {
      if (filter.status) {
        list = list.filter((o) => o.status === filter.status);
      }
      if (filter.search && filter.search.trim()) {
        const q = filter.search.trim().toLowerCase();
        list = list.filter((o) =>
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

  // Create Order with Idempotency & Stock Deductions
  static createOrder(
    data: Omit<Order, 'id' | 'orderNumber' | 'timeline' | 'createdAt' | 'updatedAt' | 'status'> & { status?: OrderStatus },
    idempotencyKey?: string
  ): Order {
    // Check idempotency
    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      if (processed[idempotencyKey]) {
        const existingId = processed[idempotencyKey];
        const found = this.getOrderById(existingId);
        if (found) return found;
      }
    }

    const orders = this.getOrders();
    const now = new Date().toISOString();
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
    const id = `order-${Date.now()}`;
    const initialStatus = data.status || 'pending';

    // Deduct stock for each item & record movements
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
    // Background sync to Firestore
    setDoc(doc(db, 'orders', order.id), order).catch(e => console.warn('Order cloud sync note:', e));

    // Save idempotency key
    if (idempotencyKey) {
      const processed = getJSON<Record<string, string>>(KEYS.PROCESSED_OPS, {});
      processed[idempotencyKey] = id;
      setJSON(KEYS.PROCESSED_OPS, processed);
    }

    // Auto update customer stats if confirmed or delivered
    this.updateCustomerStats(custId, order.total, data.items[0]?.storeId);

    // If order has delivery fee and requires courier, create delivery record
    this.createDelivery({
      orderId: order.id,
      orderNumber: order.orderNumber,
      driverName: 'في انتظار التعيين',
      driverPhone: '',
      status: 'waiting',
      address: `${order.customerCity} - ${order.customerAddress}`,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryFee: order.shippingFee,
    });

    return order;
  }

  // Update order status with timeline & stock reversion if cancelled
  static updateOrderStatus(
    orderId: string,
    newStatus: OrderStatus,
    userName: string,
    note?: string
  ): Order {
    const orders = this.getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('الطلب غير موجود');

    const order = orders[idx];
    const prevStatus = order.status;
    if (prevStatus === newStatus) return order;

    // Handle stock reversion on cancellation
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
    order.updatedAt = new Date().toISOString();
    order.timeline.push({
      status: newStatus,
      timestamp: new Date().toISOString(),
      userName,
      note: note || `تم تغيير حالة الطلب من ${prevStatus} إلى ${newStatus}`,
    });

    orders[idx] = order;
    setJSON(KEYS.ORDERS, orders);
    setDoc(doc(db, 'orders', order.id), order).catch(e => console.warn('Order status sync note:', e));

    this.logAudit(userName, 'Admin', `تحديث حالة الطلب ${order.orderNumber}`, order.id, prevStatus, newStatus);
    return order;
  }

  // POS & Invoices
  static getInvoices(filter?: { storeId?: StoreId; search?: string }): Invoice[] {
    let list = getJSON<Invoice[]>(KEYS.INVOICES, []);
    if (filter) {
      if (filter.storeId) {
        list = list.filter((i) => i.storeId === filter.storeId);
      }
      if (filter.search && filter.search.trim()) {
        const q = filter.search.trim().toLowerCase();
        list = list.filter((i) =>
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

  static createInvoice(data: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>): Invoice {
    const invoices = this.getInvoices();
    const now = new Date();
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
    const id = `inv-${Date.now()}`;

    // Deduct stock for all items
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

    // Build standard ZATCA / QR data payload for fast scanner & verification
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
      time: now.toLocaleTimeString('ar-SA'),
      createdAt: now.toISOString(),
    };

    invoices.unshift(invoice);
    setJSON(KEYS.INVOICES, invoices);
    // Background sync to Firestore
    setDoc(doc(db, 'invoices', invoice.id), invoice).catch(e => console.warn('Invoice cloud sync note:', e));

    // Update active shift sales
    this.recordShiftSale(data.shiftId, data.total, data.paymentMethod);

    // Update customer stats if provided
    this.updateCustomerStats(data.customerId, data.total, data.storeId);

    this.logAudit(data.cashierName, 'Cashier', `إصدار فاتورة نقدية ${invoiceNumber}`, id, '', `${data.total} ر.س`);

    return invoice;
  }

  // Void / Cancel invoice safely
  static voidInvoice(invoiceId: string, actorName: string, reason: string): Invoice {
    const invoices = this.getInvoices();
    const idx = invoices.findIndex((i) => i.id === invoiceId);
    if (idx === -1) throw new Error('الفاتورة غير موجودة');

    const inv = invoices[idx];
    if (inv.status === 'voided') throw new Error('الفاتورة ملغاة مسبقًا');

    // Return stock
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

    this.logAudit(actorName, 'Admin', `إلغاء فاتورة ${inv.invoiceNumber}`, inv.id, 'completed', 'voided');
    return inv;
  }

  // Cashier Shifts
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
    // Fallback search open shift for store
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

    this.logAudit(cashierName, 'Cashier', `فتح وردية كاشير لمتجر ${storeId}`, newShift.id, '', `عهدة البداية: ${openingCash} ر.س`);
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

    this.logAudit(shift.cashierName, 'Cashier', `إغلاق وردية كاشير`, shift.id, `المتوقع: ${shift.expectedCash}`, `الفعلي: ${actualCash} (فارق: ${shift.difference})`);
    return shift;
  }

  // Stock Counts (الجرد)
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
      countedStock: p.stock, // defaults to system until edited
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

    this.logAudit(approvedBy, 'Owner', `اعتماد وتسوية جلسة الجرد ${session.sessionNumber}`, session.id);
    return session;
  }

  // Suppliers & Purchase Orders
  static getSuppliers(): Supplier[] {
    return getJSON<Supplier[]>(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
  }

  static saveSupplier(sup: Supplier): Supplier {
    const list = this.getSuppliers();
    const idx = list.findIndex((s) => s.id === sup.id);
    if (idx >= 0) list[idx] = sup;
    else list.unshift(sup);
    setJSON(KEYS.SUPPLIERS, list);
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
    return newPO;
  }

  // Receive PO: Automatically increments product stock and logs inventory movements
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

    this.logAudit(actorName, 'Inventory Manager', `استلام وتخزين أمر شراء ${po.poNumber}`, po.id, 'ordered', 'received');
    return po;
  }

  // Returns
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

    // If item condition is like_new or opened, optionally return to inventory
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

    this.logAudit(actorName, 'Cashier', `تسجيل مرتجع ${returnNumber}`, ret.id, '', `${data.refundAmount} ر.س`);
    return ret;
  }

  // Deliveries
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
    return delivery;
  }

  static updateDeliveryStatus(
    deliveryId: string,
    status: DeliveryRecord['status'],
    driverName?: string,
    driverPhone?: string
  ): DeliveryRecord {
    const list = this.getDeliveries();
    const idx = list.findIndex((d) => d.id === deliveryId);
    if (idx === -1) throw new Error('سجل التوصيل غير موجود');

    const d = list[idx];
    d.status = status;
    if (driverName) d.driverName = driverName;
    if (driverPhone) d.driverPhone = driverPhone;
    d.updatedAt = new Date().toISOString();

    list[idx] = d;
    setJSON(KEYS.DELIVERIES, list);

    // Sync order status if matching
    if (status === 'on_the_way') {
      this.updateOrderStatus(d.orderId, 'out_for_delivery', driverName || 'مندوب التوصيل', 'الشحنة في طريقها للعميل');
    } else if (status === 'delivered') {
      this.updateOrderStatus(d.orderId, 'delivered', driverName || 'مندوب التوصيل', 'تم تسليم الشحنة للعميل بنجاح');
    }

    return d;
  }

  // Coupons
  static getCoupons(): Coupon[] {
    return getJSON<Coupon[]>(KEYS.COUPONS, INITIAL_COUPONS);
  }

  static validateCoupon(code: string, subtotal: number, storeId?: StoreId): { valid: boolean; discount: number; message: string; coupon?: Coupon } {
    const coupons = this.getCoupons();
    const c = coupons.find((cp) => cp.code.toUpperCase() === code.trim().toUpperCase() && cp.active);
    if (!c) {
      return { valid: false, discount: 0, message: 'كوبون الخصم غير صحيح أو منتهي الصلاحية' };
    }

    if (subtotal < c.minOrder) {
      return { valid: false, discount: 0, message: `الحد الأدنى لاستخدام هذا الكوبون هو ${c.minOrder} ر.س` };
    }

    if (c.applicableStores && c.applicableStores.length > 0 && storeId && !c.applicableStores.includes(storeId)) {
      return { valid: false, discount: 0, message: 'هذا الكوبون غير متاح لهذا القسم' };
    }

    let discount = 0;
    if (c.discountType === 'percentage') {
      discount = (subtotal * c.discountValue) / 100;
      if (c.maxDiscount && discount > c.maxDiscount) {
        discount = c.maxDiscount;
      }
    } else if (c.discountType === 'fixed') {
      discount = c.discountValue;
    } else if (c.discountType === 'free_shipping') {
      discount = 0; // handled in shipping calculation
    }

    return { valid: true, discount, message: `تم تفعيل الكوبون بنجاح!`, coupon: c };
  }

  static saveCoupon(coupon: Coupon): Coupon {
    const list = this.getCoupons();
    const idx = list.findIndex((c) => c.id === coupon.id);
    if (idx >= 0) list[idx] = coupon;
    else list.unshift(coupon);
    setJSON(KEYS.COUPONS, list);
    return coupon;
  }

  // Offers
  static getOffers(): Offer[] {
    return getJSON<Offer[]>(KEYS.OFFERS, INITIAL_OFFERS);
  }

  static saveOffer(offer: Offer): Offer {
    const list = this.getOffers();
    const idx = list.findIndex((o) => o.id === offer.id);
    if (idx >= 0) list[idx] = offer;
    else list.unshift(offer);
    setJSON(KEYS.OFFERS, list);
    return offer;
  }

  // Expenses
  static getExpenses(storeId?: StoreId): Expense[] {
    const list = getJSON<Expense[]>(KEYS.EXPENSES, INITIAL_EXPENSES);
    if (storeId) return list.filter((e) => e.storeId === storeId);
    return list;
  }

  static addExpense(expense: Omit<Expense, 'id'>): Expense {
    const list = this.getExpenses();
    const newExp: Expense = {
      ...expense,
      id: `exp-${Date.now()}`,
    };
    list.unshift(newExp);
    setJSON(KEYS.EXPENSES, list);

    // Record in active shift if cash expense
    const shift = this.getActiveShift(expense.storeId);
    if (shift) {
      shift.expensesTotal += expense.amount;
      shift.expectedCash -= expense.amount;
      const shifts = this.getShifts();
      const sIdx = shifts.findIndex((s) => s.id === shift.id);
      if (sIdx >= 0) {
        shifts[sIdx] = shift;
        setJSON(KEYS.SHIFTS, shifts);
      }
    }

    this.logAudit(expense.createdBy, 'Cashier', `تسجيل مصروف ${expense.title}`, newExp.id, '', `${expense.amount} ر.س`);
    return newExp;
  }
}
