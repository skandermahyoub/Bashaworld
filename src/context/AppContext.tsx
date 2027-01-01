/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Unified Application State Context with URL Deep-Linking & Wishlist
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Store,
  StoreId,
  Product,
  ProductVariant,
  CartItem,
  Coupon,
  User,
  CashierShift,
  AppSettings,
  CurrencyCode,
} from '../types';
import { StorageService } from '../services/storage';
import { testSupabaseConnection } from '../services/supabase';
import { useAuth } from './AuthContext';
import { ConfirmDialog, ConfirmDialogState } from '../components/common/ConfirmDialog';

export type MainView = 'storefront' | 'track' | 'account' | 'wishlist' | 'compare' | 'pos' | 'admin';
export type AdminTab =
  | 'command_center'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'branches'
  | 'stock_count'
  | 'customers'
  | 'suppliers'
  | 'purchasing'
  | 'returns'
  | 'delivery'
  | 'shipping'
  | 'wallets'
  | 'hero_slides'
  | 'store_sections'
  | 'coupons'
  | 'loyalty'
  | 'offers'
  | 'polls'
  | 'magazine'
  | 'expenses'
  | 'reports'
  | 'team'
  | 'settings'
  | 'guide';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface AppContextType {
  mainView: MainView;
  setMainView: (view: MainView) => void;
  adminTab: AdminTab;
  setAdminTab: (tab: AdminTab) => void;
  selectedStore: StoreId | 'all';
  setSelectedStore: (store: StoreId | 'all') => void;
  selectedCategory: string;
  setSelectedCategory: (categoryId: string) => void;

  selectedProductForModal: Product | null;
  setSelectedProductForModal: (product: Product | null) => void;

  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;

  stores: Store[];
  updateStore: (store: Store) => void;
  updateStores: (stores: Store[]) => void;
  settings: AppSettings;
  updateSettings: (newSettings: AppSettings) => void;

  themeMode: 'dark' | 'light';
  toggleThemeMode: () => void;
  activeCurrency: CurrencyCode;
  setActiveCurrency: (currency: CurrencyCode) => void;
  formatPrice: (amountInYER: number, forcedCurrency?: CurrencyCode) => string;

  currentUser: User;
  switchUser: (userId: string) => void;
  users: User[];

  activeShift: CashierShift | undefined;
  refreshActiveShift: () => void;
  openShift: (storeId: StoreId, openingCash: number) => void;
  closeShift: (actualCash: number, notes?: string) => void;

  cart: CartItem[];
  addToCart: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  updateCartQuantity: (productId: string, variantId: string | undefined, quantity: number) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  clearCart: () => void;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
  appliedCoupon: Coupon | null;
  applyCouponCode: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
  cartSubtotal: number;
  cartDiscount: number;
  cartShippingFee: number;
  cartTotal: number;

  refreshData: () => void;
  refreshCounter: number;

  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;

  isGlobalSearchOpen: boolean;
  setIsGlobalSearchOpen: (open: boolean) => void;

  isCloudConnected: boolean;

  confirmAction: (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'warning' | 'default';
    onConfirm: () => void;
  }) => void;
}

const VALID_STORES: StoreId[] = ['shisha', 'vape', 'perfume', 'boutique', 'pets'];

function parseInitialRoute(): {
  view: MainView;
  store: StoreId | 'all';
  productId: string | null;
  tab: AdminTab;
} {
  try {
    const path = window.location.pathname || '/';
    const parts = path.split('/').filter(Boolean);
    if (parts[0] === 'track') return { view: 'track', store: 'all', productId: null, tab: 'command_center' };
    if (parts[0] === 'account') return { view: 'account', store: 'all', productId: null, tab: 'command_center' };
    if (parts[0] === 'wishlist') return { view: 'wishlist', store: 'all', productId: null, tab: 'command_center' };
    if (parts[0] === 'compare') return { view: 'compare', store: 'all', productId: null, tab: 'command_center' };
    if (parts[0] === 'pos') return { view: 'pos', store: 'all', productId: null, tab: 'command_center' };
    if (parts[0] === 'admin') {
      return {
        view: 'admin',
        store: 'all',
        productId: null,
        tab: (parts[1] as AdminTab) || 'command_center',
      };
    }
    if (parts[0] === 'store' && VALID_STORES.includes(parts[1] as StoreId)) {
      return { view: 'storefront', store: parts[1] as StoreId, productId: null, tab: 'command_center' };
    }
    if (parts[0] === 'product' && parts[1]) {
      return { view: 'storefront', store: 'all', productId: decodeURIComponent(parts[1]), tab: 'command_center' };
    }
  } catch {
    // ignore malformed URL
  }
  return { view: 'storefront', store: 'all', productId: null, tab: 'command_center' };
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const { authUser, userProfile, realRole, isLoading: isAuthLoading, isActive } = useAuth();

  const initialRoute = React.useMemo(() => parseInitialRoute(), []);

  useEffect(() => {
    StorageService.init();
    if (initialRoute.productId) {
      const found = StorageService.getProductById(initialRoute.productId);
      if (found) setSelectedProductForModalState(found);
    }
  }, [initialRoute.productId]);

  const [mainView, setMainViewState] = useState<MainView>(initialRoute.view);
  const [adminTab, setAdminTabState] = useState<AdminTab>(initialRoute.tab);
  const [selectedStore, setSelectedStoreState] = useState<StoreId | 'all'>(initialRoute.store);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProductForModal, setSelectedProductForModalState] = useState<Product | null>(null);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState<boolean>(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => StorageService.getWishlistIds());
  const [compareIds, setCompareIds] = useState<string[]>(() => StorageService.getCompareIds());

  const [refreshCounter, setRefreshCounter] = useState(0);
  const refreshData = useCallback(() => {
    setRefreshCounter((prev) => prev + 1);
  }, []);

  // Re-open deep-linked product after Supabase catalog finishes syncing
  useEffect(() => {
    if (initialRoute.productId && !selectedProductForModal) {
      const found = StorageService.getProductById(initialRoute.productId);
      if (found) setSelectedProductForModalState(found);
    }
  }, [refreshCounter, initialRoute.productId, selectedProductForModal]);

  // Sync URL cleanly without breaking relative paths
  const pushRouteUrl = useCallback(
    (view: MainView, store: StoreId | 'all', tab: AdminTab, prod: Product | null) => {
      try {
        let nextPath = '/';
        if (prod) nextPath = `/product/${encodeURIComponent(prod.id)}`;
        else if (view === 'track') nextPath = '/track';
        else if (view === 'account') nextPath = '/account';
        else if (view === 'wishlist') nextPath = '/wishlist';
        else if (view === 'compare') nextPath = '/compare';
        else if (view === 'pos') nextPath = '/pos';
        else if (view === 'admin') nextPath = tab === 'command_center' ? '/admin' : `/admin/${tab}`;
        else if (view === 'storefront' && store !== 'all') nextPath = `/store/${store}`;

        if (window.location.pathname !== nextPath) {
          window.history.pushState({}, '', nextPath);
        }
      } catch {
        // ignore sandboxed iframe history constraints
      }
    },
    []
  );

  const setMainView = useCallback(
    (view: MainView) => {
      setMainViewState(view);
      pushRouteUrl(view, selectedStore, adminTab, null);
    },
    [selectedStore, adminTab, pushRouteUrl]
  );

  const setAdminTab = useCallback(
    (tab: AdminTab) => {
      setAdminTabState(tab);
      if (mainView === 'admin') {
        pushRouteUrl('admin', selectedStore, tab, null);
      }
    },
    [mainView, selectedStore, pushRouteUrl]
  );

  const setSelectedStore = useCallback(
    (store: StoreId | 'all') => {
      setSelectedStoreState(store);
      setSelectedCategory('all');
      if (mainView === 'storefront') {
        pushRouteUrl('storefront', store, adminTab, null);
      }
    },
    [mainView, adminTab, pushRouteUrl]
  );

  const setSelectedProductForModal = useCallback(
    (product: Product | null) => {
      setSelectedProductForModalState(product);
      pushRouteUrl(mainView, selectedStore, adminTab, product);
    },
    [mainView, selectedStore, adminTab, pushRouteUrl]
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseInitialRoute();
      setMainViewState(parsed.view);
      setSelectedStoreState(parsed.store);
      setAdminTabState(parsed.tab);
      if (parsed.productId) {
        setSelectedProductForModalState(StorageService.getProductById(parsed.productId) || null);
      } else {
        setSelectedProductForModalState(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Cloud sync & listeners
  useEffect(() => {
    if (isAuthLoading) return;
    const effectiveSyncRole = isActive ? realRole : null;
    if (!effectiveSyncRole) {
      setRefreshCounter((c) => c + 1);
    }

    testSupabaseConnection().then((connected) => {
      setIsCloudConnected(connected);
      if (connected) {
        StorageService.syncWithCloud(effectiveSyncRole).then(() => {
          setRefreshCounter((c) => c + 1);
        });
      }
    });

    const unsubscribe = StorageService.subscribeToRealtimeUpdates(
      effectiveSyncRole,
      () => setRefreshCounter((c) => c + 1),
      () => setRefreshCounter((c) => c + 1)
    );

    return () => unsubscribe();
  }, [isAuthLoading, isActive, realRole, authUser?.uid]);

  const [settings, setSettings] = useState<AppSettings>(() => StorageService.getSettings());
  const [stores, setStores] = useState<Store[]>(() => StorageService.getStores());
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>({
    id: 'guest',
    name: 'زائر المتجر',
    email: '',
    phone: '',
    role: 'Sales',
    active: false,
  });

  useEffect(() => {
    if (userProfile) {
      const roleLabels: Record<string, User['role']> = {
        owner: 'Owner',
        admin: 'Admin',
        cashier: 'Cashier',
        inventory_manager: 'Inventory Manager',
        delivery: 'Delivery',
      };
      setCurrentUser({
        id: userProfile.uid,
        name: userProfile.displayName,
        email: userProfile.email,
        phone: userProfile.phone || '',
        role: roleLabels[userProfile.role] || 'Sales',
        storeId: userProfile.storeId === 'all' ? undefined : userProfile.storeId,
        active: userProfile.active,
        avatar: userProfile.avatar,
      });
    } else if (authUser) {
      setCurrentUser({
        id: authUser.uid,
        name: authUser.displayName || 'مستخدم مسجل',
        email: authUser.email || '',
        phone: authUser.phoneNumber || '',
        role: 'Sales',
        active: false,
      });
    } else {
      setCurrentUser({
        id: 'guest',
        name: 'زائر المتجر',
        email: '',
        phone: '',
        role: 'Sales',
        active: false,
      });
    }
  }, [userProfile, authUser]);

  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('albasha_theme_mode');
      if (saved === 'light' || saved === 'dark') return saved;
      return settings.themeMode || 'dark';
    } catch {
      return 'dark';
    }
  });

  const toggleThemeMode = useCallback(() => {
    setThemeMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('albasha_theme_mode', next);
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    if (themeMode === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
  }, [themeMode]);

  const [activeCurrency, setActiveCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem('albasha_active_currency');
      if (saved === 'YER' || saved === 'YER_OLD' || saved === 'SAR' || saved === 'USD') return saved;
      return settings.activeCurrency || 'YER';
    } catch {
      return 'YER';
    }
  });

  const setActiveCurrency = useCallback((currency: CurrencyCode) => {
    setActiveCurrencyState(currency);
    try {
      localStorage.setItem('albasha_active_currency', currency);
    } catch {}
  }, []);

  const formatPrice = useCallback(
    (amountInYER: number, forcedCurrency?: CurrencyCode) => {
      const curr = forcedCurrency || activeCurrency;
      const rates = settings.exchangeRates || { YER: 1, YER_OLD: 3.07, SAR: 430, USD: 1630 };
      if (curr === 'YER_OLD') {
        const oldRate = rates.YER_OLD && rates.YER_OLD > 0 ? rates.YER_OLD : 3.07;
        const val = amountInYER / oldRate;
        return `${Math.round(val).toLocaleString('ar-YE')} ر.ي قديم`;
      }
      if (curr === 'SAR') {
        const val = amountInYER / (rates.SAR || 430);
        const rounded = Math.round(val * 100) / 100;
        const formatted = Number.isInteger(rounded)
          ? rounded.toLocaleString('ar-SA')
          : rounded.toLocaleString('ar-SA', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        return `${formatted} ر.س`;
      }
      if (curr === 'USD') {
        const val = amountInYER / (rates.USD || 1630);
        const rounded = Math.round(val * 100) / 100;
        return `$${rounded.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
      }
      return `${Math.round(amountInYER).toLocaleString('ar-YE')} ر.ي`;
    },
    [activeCurrency, settings.exchangeRates]
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem('albasha_active_currency');
      if (!saved && settings.activeCurrency) {
        setActiveCurrencyState(settings.activeCurrency);
      }
    } catch {}
  }, [settings.activeCurrency]);

  const [activeShift, setActiveShift] = useState<CashierShift | undefined>(() => StorageService.getActiveShift());

  const refreshActiveShift = useCallback(() => {
    setActiveShift(StorageService.getActiveShift());
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('albasha_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('albasha_cart_v1', JSON.stringify(cart));
    } catch (err) {
      console.error('Failed to sync cart:', err);
    }
  }, [cart]);

  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    return StorageService.subscribeSyncWarnings((msg) => {
      showToast({
        type: 'warning',
        title: 'تنبيه المزامنة السحابية',
        message: msg,
      });
    });
  }, [showToast]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const res = StorageService.toggleWishlistItem(productId);
      setWishlistIds(res.ids);
      showToast({
        type: 'info',
        title: res.saved ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة',
      });
    },
    [showToast]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      const res = StorageService.toggleCompareItem(productId);
      if (res.limitReached) {
        showToast({
          type: 'warning',
          title: 'الحد الأقصى للمقارنة 4 منتجات',
          message: 'احذف منتجاً من شاشة المقارنة لإضافة منتج جديد',
        });
        return;
      }
      setCompareIds(res.ids);
      showToast({
        type: res.added ? 'success' : 'info',
        title: res.added ? 'تمت الإضافة إلى المقارنة' : 'تمت الإزالة من المقارنة',
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    StorageService.clearCompareIds();
    setCompareIds([]);
    showToast({ type: 'info', title: 'تم إفراغ قائمة المقارنة' });
  }, [showToast]);

  useEffect(() => {
    setSettings(StorageService.getSettings());
    setStores(StorageService.getStores());
    setUsers(StorageService.getUsers());
    setActiveShift(StorageService.getActiveShift());
  }, [refreshCounter]);

  const updateSettings = useCallback(
    (newSettings: AppSettings) => {
      StorageService.saveSettings(newSettings);
      setSettings(newSettings);
      refreshData();
      showToast({ type: 'success', title: 'تم حفظ الإعدادات ومزامنتها سحابياً بنجاح' });
    },
    [refreshData, showToast]
  );

  const updateStore = useCallback(
    (store: Store) => {
      StorageService.saveStore(store);
      setStores(StorageService.getStores());
      refreshData();
      showToast({ type: 'success', title: `تم تحديث بيانات قسم "${store.nameAr}"` });
    },
    [refreshData, showToast]
  );

  const updateStores = useCallback(
    (newStores: Store[]) => {
      StorageService.saveStores(newStores);
      setStores(newStores);
      refreshData();
      showToast({ type: 'success', title: 'تم تحديث كافة الأقسام بنجاح' });
    },
    [refreshData, showToast]
  );

  const switchUser = useCallback(
    (_userId: string) => {
      showToast({
        type: 'warning',
        title: 'تبديل المستخدم المحلي معطل أمنياً',
        message: 'يتم تحديد الهوية والصلاحيات عبر تسجيل الدخول الحقيقي في Supabase Auth فقط.',
      });
    },
    [showToast]
  );

  const openShift = useCallback(
    (storeId: StoreId, openingCash: number) => {
      const s = StorageService.openShift(storeId, currentUser.id, currentUser.name, openingCash);
      setActiveShift(s);
      refreshData();
      showToast({
        type: 'success',
        title: 'تم فتح وردية الكاشير بنجاح',
        message: `العهدة: ${formatPrice(openingCash)}`,
      });
    },
    [currentUser, refreshData, showToast, formatPrice]
  );

  const closeShift = useCallback(
    (actualCash: number, notes?: string) => {
      if (!activeShift) return;
      const closed = StorageService.closeShift(activeShift.id, actualCash, notes);
      setActiveShift(undefined);
      refreshData();
      showToast({
        type: 'warning',
        title: 'تم إغلاق وردية الكاشير',
        message: `الفارق المالي: ${formatPrice(closed.difference ?? 0)}`,
      });
    },
    [activeShift, refreshData, showToast, formatPrice]
  );

  const addToCart = useCallback(
    (product: Product, variant?: ProductVariant, quantity = 1) => {
      const unitPrice = variant ? variant.price : product.sellingPrice;
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        showToast({
          type: 'info',
          title: 'السعر عند الاستفسار عبر واتساب',
          message: `تواصل معنا عبر واتساب لمعرفة السعر الحالي لـ "${product.nameAr}"`,
        });
        return;
      }
      const currentStock = variant ? variant.stock : product.stock;
      if (currentStock <= 0 && !product.allowBackorder) {
        showToast({ type: 'error', title: 'المنتج نافد من المخزون حاليًا' });
        return;
      }

      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (item) =>
            item.product.id === product.id &&
            ((!variant && !item.variant) || (variant && item.variant?.id === variant.id))
        );

        if (existingIdx > -1) {
          const updated = [...prev];
          const newQty = updated[existingIdx].quantity + quantity;
          if (!product.allowBackorder && newQty > currentStock) {
            showToast({ type: 'warning', title: `الكمية المطلوبة تتجاوز المخزون المتوفر (${currentStock})` });
            updated[existingIdx].quantity = currentStock;
          } else {
            updated[existingIdx].quantity = newQty;
            showToast({ type: 'success', title: `تمت زيادة الكمية في السلة (${updated[existingIdx].quantity})` });
          }
          return updated;
        } else {
          const itemQty = product.allowBackorder ? quantity : Math.min(quantity, currentStock);
          showToast({ type: 'success', title: `تمت إضافة "${product.nameAr}" إلى السلة` });
          return [...prev, { product, variant, quantity: itemQty }];
        }
      });
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((productId: string, variantId: string | undefined, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter(
          (item) => !(item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId)))
        );
      }
      return prev.map((item) => {
        if (item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId))) {
          const maxStock = item.variant ? item.variant.stock : item.product.stock;
          return {
            ...item,
            quantity: item.product.allowBackorder ? quantity : Math.min(quantity, maxStock),
          };
        }
        return item;
      });
    });
  }, []);

  const removeFromCart = useCallback(
    (productId: string, variantId?: string) => {
      setCart((prev) =>
        prev.filter(
          (item) => !(item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId)))
        )
      );
      showToast({ type: 'info', title: 'تم حذف المنتج من السلة' });
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const cartSubtotal = cart.reduce((acc, item) => {
    const price = item.variant ? item.variant.price : item.product.sellingPrice;
    return acc + price * item.quantity;
  }, 0);

  let cartDiscount = 0;
  if (appliedCoupon && cartSubtotal >= appliedCoupon.minOrder) {
    if (appliedCoupon.discountType === 'percentage') {
      cartDiscount = (cartSubtotal * appliedCoupon.discountValue) / 100;
      if (appliedCoupon.maxDiscount && cartDiscount > appliedCoupon.maxDiscount) {
        cartDiscount = appliedCoupon.maxDiscount;
      }
    } else if (appliedCoupon.discountType === 'fixed') {
      cartDiscount = appliedCoupon.discountValue;
    }
  }

  const isFreeShippingByCoupon =
    appliedCoupon?.discountType === 'free_shipping' && cartSubtotal >= (appliedCoupon?.minOrder || 0);
  const isFreeShippingByThreshold = cartSubtotal >= settings.freeShippingThreshold && cartSubtotal > 0;
  const cartShippingFee =
    isFreeShippingByCoupon || isFreeShippingByThreshold || cartSubtotal === 0 ? 0 : settings.defaultShippingFee;

  const cartTotal = Math.max(0, cartSubtotal - cartDiscount + cartShippingFee);

  const applyCouponCode = useCallback(
    async (code: string) => {
      const res = await StorageService.validateCouponAsync(code, cartSubtotal);
      if (res.valid && res.coupon) {
        setAppliedCoupon(res.coupon);
        showToast({ type: 'success', title: 'تم تطبيق الكوبون بنجاح!', message: res.message });
        return { success: true, message: res.message };
      } else {
        showToast({ type: 'error', title: 'تعذر تطبيق الكوبون', message: res.message });
        return { success: false, message: res.message };
      }
    },
    [cartSubtotal, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    showToast({ type: 'info', title: 'تم إزالة كوبون الخصم' });
  }, [showToast]);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    message: '',
  });

  const confirmAction = useCallback(
    (opts: {
      title: string;
      message: string;
      confirmLabel?: string;
      cancelLabel?: string;
      variant?: 'danger' | 'warning' | 'default';
      onConfirm: () => void;
    }) => {
      setConfirmState({
        open: true,
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel,
        cancelLabel: opts.cancelLabel,
        variant: opts.variant || 'danger',
        onConfirm: opts.onConfirm,
      });
    },
    []
  );

  const handleConfirmCancel = useCallback(() => {
    setConfirmState((prev) => ({ ...prev, open: false, onConfirm: undefined }));
  }, []);

  const handleConfirmAccept = useCallback(() => {
    const fn = confirmState.onConfirm;
    setConfirmState((prev) => ({ ...prev, open: false, onConfirm: undefined }));
    if (fn) fn();
  }, [confirmState]);

  return (
    <AppContext.Provider
      value={{
        mainView,
        setMainView,
        adminTab,
        setAdminTab,
        selectedStore,
        setSelectedStore,
        selectedCategory,
        setSelectedCategory,
        selectedProductForModal,
        setSelectedProductForModal,
        wishlistIds,
        toggleWishlist,
        compareIds,
        toggleCompare,
        clearCompare,
        stores,
        updateStore,
        updateStores,
        settings,
        updateSettings,
        themeMode,
        toggleThemeMode,
        activeCurrency,
        setActiveCurrency,
        formatPrice,
        currentUser,
        switchUser,
        users,
        activeShift,
        refreshActiveShift,
        openShift,
        closeShift,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        isCartDrawerOpen,
        setIsCartDrawerOpen,
        appliedCoupon,
        applyCouponCode,
        removeCoupon,
        cartSubtotal,
        cartDiscount,
        cartShippingFee,
        cartTotal,
        refreshData,
        refreshCounter,
        toasts,
        showToast,
        removeToast,
        isGlobalSearchOpen,
        setIsGlobalSearchOpen,
        isCloudConnected,
        confirmAction,
      }}
    >
      {children}
      <ConfirmDialog
        state={confirmState}
        onCancel={handleConfirmCancel}
        onAccept={handleConfirmAccept}
      />
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
