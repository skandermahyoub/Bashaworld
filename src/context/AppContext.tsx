/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Unified Application State Context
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
  Order,
  Invoice,
} from '../types';
import { StorageService } from '../services/storage';
import { testFirestoreConnection } from '../services/firebase';

export type MainView = 'storefront' | 'pos' | 'admin';
export type AdminTab = 
  | 'command_center' 
  | 'orders' 
  | 'products' 
  | 'inventory' 
  | 'stock_count' 
  | 'customers' 
  | 'suppliers' 
  | 'purchasing' 
  | 'returns' 
  | 'delivery' 
  | 'coupons' 
  | 'offers' 
  | 'expenses' 
  | 'reports' 
  | 'team' 
  | 'settings' 
  | 'ai';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface AppContextType {
  // Navigation
  mainView: MainView;
  setMainView: (view: MainView) => void;
  adminTab: AdminTab;
  setAdminTab: (tab: AdminTab) => void;
  selectedStore: StoreId | 'all';
  setSelectedStore: (store: StoreId | 'all') => void;

  // Selected Product Detail Modal
  selectedProductForModal: Product | null;
  setSelectedProductForModal: (product: Product | null) => void;

  // Stores & Settings
  stores: Store[];
  settings: AppSettings;
  updateSettings: (newSettings: AppSettings) => void;

  // Active User & RBAC
  currentUser: User;
  switchUser: (userId: string) => void;
  users: User[];

  // Cashier Shifts
  activeShift: CashierShift | undefined;
  refreshActiveShift: () => void;
  openShift: (storeId: StoreId, openingCash: number) => void;
  closeShift: (actualCash: number, notes?: string) => void;

  // Unified Cart & Checkout
  cart: CartItem[];
  addToCart: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  updateCartQuantity: (productId: string, variantId: string | undefined, quantity: number) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  clearCart: () => void;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
  appliedCoupon: Coupon | null;
  applyCouponCode: (code: string) => { success: boolean; message: string };
  removeCoupon: () => void;
  cartSubtotal: number;
  cartDiscount: number;
  cartShippingFee: number;
  cartTotal: number;

  // Global Refresh & Idempotency
  refreshData: () => void;
  refreshCounter: number;

  // Toast Notifications
  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;

  // Global Search Modal
  isGlobalSearchOpen: boolean;
  setIsGlobalSearchOpen: (open: boolean) => void;

  // Cloud Sync
  isCloudConnected: boolean;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);

  // Initialize storage on load & sync with Firestore
  useEffect(() => {
    StorageService.init();

    // Check cloud connection and run background sync
    testFirestoreConnection().then((connected) => {
      setIsCloudConnected(connected);
      if (connected) {
        StorageService.syncWithFirestore().then(() => {
          setRefreshCounter(c => c + 1);
        });
      }
    });

    // Realtime listener
    const unsubscribe = StorageService.subscribeToRealtimeUpdates(
      () => setRefreshCounter(c => c + 1),
      () => setRefreshCounter(c => c + 1)
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const [mainView, setMainView] = useState<MainView>('storefront');
  const [adminTab, setAdminTab] = useState<AdminTab>('command_center');
  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>('all');
  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState<boolean>(false);

  const [refreshCounter, setRefreshCounter] = useState(0);
  const refreshData = useCallback(() => {
    setRefreshCounter(prev => prev + 1);
  }, []);

  // Settings & Stores
  const [settings, setSettings] = useState<AppSettings>(() => StorageService.getSettings());
  const [stores, setStores] = useState<Store[]>(() => StorageService.getStores());
  const [users, setUsers] = useState<User[]>(() => StorageService.getUsers());
  const [currentUser, setCurrentUser] = useState<User>(() => StorageService.getCurrentUser());

  // Active Cashier Shift
  const [activeShift, setActiveShift] = useState<CashierShift | undefined>(() => StorageService.getActiveShift());

  const refreshActiveShift = useCallback(() => {
    setActiveShift(StorageService.getActiveShift());
  }, []);

  // Cart
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('albasha_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  // Sync cart to storage
  useEffect(() => {
    try {
      localStorage.setItem('albasha_cart_v1', JSON.stringify(cart));
    } catch (err) {
      console.error('Failed to sync cart:', err);
    }
  }, [cart]);

  // Toast System
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Sync state on refreshCounter change
  useEffect(() => {
    setSettings(StorageService.getSettings());
    setStores(StorageService.getStores());
    setUsers(StorageService.getUsers());
    setCurrentUser(StorageService.getCurrentUser());
    setActiveShift(StorageService.getActiveShift());
  }, [refreshCounter]);

  const updateSettings = useCallback((newSettings: AppSettings) => {
    StorageService.saveSettings(newSettings);
    setSettings(newSettings);
    refreshData();
    showToast({ type: 'success', title: 'تم حفظ الإعدادات بنجاح' });
  }, [refreshData, showToast]);

  const switchUser = useCallback((userId: string) => {
    StorageService.setCurrentUserId(userId);
    const u = StorageService.getCurrentUser();
    setCurrentUser(u);
    refreshData();
    showToast({ type: 'info', title: `تم التبديل إلى المستخدم: ${u.name}`, message: `الدور: ${u.role}` });
  }, [refreshData, showToast]);

  const openShift = useCallback((storeId: StoreId, openingCash: number) => {
    const s = StorageService.openShift(storeId, currentUser.id, currentUser.name, openingCash);
    setActiveShift(s);
    refreshData();
    showToast({ type: 'success', title: 'تم فتح وردية الكاشير بنجاح', message: `العهدة: ${openingCash} ر.س` });
  }, [currentUser, refreshData, showToast]);

  const closeShift = useCallback((actualCash: number, notes?: string) => {
    if (!activeShift) return;
    const closed = StorageService.closeShift(activeShift.id, actualCash, notes);
    setActiveShift(undefined);
    refreshData();
    showToast({
      type: 'warning',
      title: 'تم إغلاق وردية الكاشير',
      message: `الفارق المالي: ${closed.difference ?? 0} ر.س`,
    });
  }, [activeShift, refreshData, showToast]);

  // Cart operations
  const addToCart = useCallback((product: Product, variant?: ProductVariant, quantity = 1) => {
    // Check available stock
    const currentStock = variant ? variant.stock : product.stock;
    if (currentStock <= 0) {
      showToast({ type: 'error', title: 'المنتج نافد من المخزون حاليًا' });
      return;
    }

    setCart(prev => {
      const existingIdx = prev.findIndex(item => 
        item.product.id === product.id && 
        ((!variant && !item.variant) || (variant && item.variant?.id === variant.id))
      );

      if (existingIdx > -1) {
        const updated = [...prev];
        const newQty = updated[existingIdx].quantity + quantity;
        if (newQty > currentStock) {
          showToast({ type: 'warning', title: `الكمية المطلوبة تتجاوز المخزون المتوفر (${currentStock})` });
          updated[existingIdx].quantity = currentStock;
        } else {
          updated[existingIdx].quantity = newQty;
          showToast({ type: 'success', title: `تمت زيادة الكمية في السلة (${updated[existingIdx].quantity})` });
        }
        return updated;
      } else {
        const itemQty = Math.min(quantity, currentStock);
        showToast({ type: 'success', title: `تمت إضافة "${product.nameAr}" إلى السلة` });
        return [...prev, { product, variant, quantity: itemQty }];
      }
    });
  }, [showToast]);

  const updateCartQuantity = useCallback((productId: string, variantId: string | undefined, quantity: number) => {
    setCart(prev => {
      if (quantity <= 0) {
        return prev.filter(item => 
          !(item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId)))
        );
      }
      return prev.map(item => {
        if (item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId))) {
          const maxStock = item.variant ? item.variant.stock : item.product.stock;
          return { ...item, quantity: Math.min(quantity, maxStock) };
        }
        return item;
      });
    });
  }, []);

  const removeFromCart = useCallback((productId: string, variantId?: string) => {
    setCart(prev => prev.filter(item => 
      !(item.product.id === productId && ((!variantId && !item.variant) || (item.variant?.id === variantId)))
    ));
    showToast({ type: 'info', title: 'تم حذف المنتج من السلة' });
  }, [showToast]);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  // Cart financial calculations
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

  const isFreeShippingByCoupon = appliedCoupon?.discountType === 'free_shipping' && cartSubtotal >= (appliedCoupon?.minOrder || 0);
  const isFreeShippingByThreshold = cartSubtotal >= settings.freeShippingThreshold && cartSubtotal > 0;
  const cartShippingFee = (isFreeShippingByCoupon || isFreeShippingByThreshold || cartSubtotal === 0) ? 0 : settings.defaultShippingFee;

  const cartTotal = Math.max(0, cartSubtotal - cartDiscount + cartShippingFee);

  const applyCouponCode = useCallback((code: string) => {
    const res = StorageService.validateCoupon(code, cartSubtotal);
    if (res.valid && res.coupon) {
      setAppliedCoupon(res.coupon);
      showToast({ type: 'success', title: 'تم تطبيق الكوبون بنجاح!', message: res.message });
      return { success: true, message: res.message };
    } else {
      showToast({ type: 'error', title: 'تعذر تطبيق الكوبون', message: res.message });
      return { success: false, message: res.message };
    }
  }, [cartSubtotal, showToast]);

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    showToast({ type: 'info', title: 'تم إزالة كوبون الخصم' });
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        mainView,
        setMainView,
        adminTab,
        setAdminTab,
        selectedStore,
        setSelectedStore,
        selectedProductForModal,
        setSelectedProductForModal,
        stores,
        settings,
        updateSettings,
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
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
