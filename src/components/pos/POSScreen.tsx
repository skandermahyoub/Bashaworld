/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Full-Featured Multi-Store POS & Cashier System
 * Features:
 * - Real live camera barcode/QR scanner (html5-qrcode) + USB/Bluetooth scanner listener
 * - Product variant selection modal + per-item discount + custom invoice % discount
 * - Complete Cash / Card / Wallet / Split payment accounting linked to shift Z-report
 * - Real scannable Code128 barcode & QR code on 80mm thermal receipts (dynamic VAT & store info)
 * - Shift history / Recent invoices reprint + Offline queue + Held carts + Printable Z-Report
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Camera,
  Barcode,
  Search,
  Plus,
  Minus,
  Trash2,
  User,
  CreditCard,
  Banknote,
  Percent,
  Printer,
  X,
  Clock,
  DollarSign,
  AlertTriangle,
  Package,
  Receipt,
  PauseCircle,
  PlayCircle,
  Wifi,
  WifiOff,
  UploadCloud,
  Wallet,
  History,
  Layers,
  HelpCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StorageService, generateUniqueId } from '../../services/storage';
import {
  Product,
  ProductVariant,
  StoreId,
  Customer,
  Invoice,
  InvoiceItem,
  HeldPOSCart,
} from '../../types';
import { CameraBarcodeModal } from './CameraBarcodeModal';
import { ReceiptBarcodeSvg, ReceiptQrImage } from './ReceiptCodes';
import { AdminGuideTab } from '../admin/tabs/AdminGuideTab';
import { getPaymentMethodLabel } from '../../utils/orderStatus';

interface POSItem {
  key: string; // productId or productId::variantId
  product: Product;
  variant?: ProductVariant;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export const POSScreen: React.FC = () => {
  const {
    stores,
    currentUser,
    activeShift,
    openShift,
    closeShift,
    settings,
    showToast,
    refreshData,
    refreshCounter,
    formatPrice,
  } = useApp();
  const { can, role, isAuthenticated, userProfile } = useAuth();

  const currencyLabel = settings.currency || 'ر.ي';
  const isYER = currencyLabel === 'ر.ي' || currencyLabel === 'YER';
  const quickDenominations = useMemo(
    () => (isYER ? [1000, 2000, 5000, 10000, 20000, 50000] : [50, 100, 200, 500]),
    [isYER]
  );
  const activeWallets = useMemo(
    () =>
      (settings.paymentWallets || []).filter(
        (w) => w.isActive && w.id !== 'cod' && w.id !== 'branch_pickup'
      ),
    [settings.paymentWallets]
  );

  // Mobile sub-tab toggle (Products vs Invoice Cart)
  const [mobileTab, setMobileTab] = useState<'products' | 'cart'>('products');

  // POS State
  const [selectedPosStore, setSelectedPosStore] = useState<StoreId>('perfume');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Cart / Current Invoice Items
  const [posItems, setPosItems] = useState<POSItem[]>([]);
  const [invoiceDiscountPercent, setInvoiceDiscountPercent] = useState<number>(0);

  // Variant Picker Modal
  const [variantModalProduct, setVariantModalProduct] = useState<Product | null>(null);

  // Modals
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isOpenShiftModalOpen, setIsOpenShiftModalOpen] = useState(false);
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isHeldCartsModalOpen, setIsHeldCartsModalOpen] = useState(false);
  const [isRecentInvoicesOpen, setIsRecentInvoicesOpen] = useState(false);
  const [isCashierGuideOpen, setIsCashierGuideOpen] = useState(false);

  const [lastInvoice, setLastInvoice] = useState<Invoice | null>(null);
  const [heldCarts, setHeldCarts] = useState<HeldPOSCart[]>(() => StorageService.getHeldCarts());
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(
    () => StorageService.getOfflinePOSQueue().length
  );
  const [isSubmittingSale, setIsSubmittingSale] = useState<boolean>(false);

  // Payment form state
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'wallet' | 'split'>('cash');
  const [receivedCash, setReceivedCash] = useState<string>('');
  const [splitCashAmount, setSplitCashAmount] = useState<string>('');
  const [splitCardAmount, setSplitCardAmount] = useState<string>('');
  const [selectedPosWalletId, setSelectedPosWalletId] = useState<string>(
    activeWallets[0]?.id || ''
  );
  const [paymentNote, setPaymentNote] = useState<string>('');

  // Shift form state
  const [openingFloat, setOpeningFloat] = useState<number>(isYER ? 20000 : 500);
  const [actualCashAtClose, setActualCashAtClose] = useState<string>('');
  const [shiftCloseNotes, setShiftCloseNotes] = useState<string>('');

  // New customer form state
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  // Barcode scanner buffer listener
  const barcodeBufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);

  // Keep default wallet synced
  useEffect(() => {
    if (!selectedPosWalletId && activeWallets.length > 0) {
      setSelectedPosWalletId(activeWallets[0].id);
    }
  }, [activeWallets, selectedPosWalletId]);

  // Fetch store products, categories, customers & recent invoices
  const products = useMemo(() => {
    return StorageService.getProducts({
      storeId: selectedPosStore,
      categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
      search: searchQuery,
    });
  }, [selectedPosStore, selectedCategory, searchQuery, refreshCounter]);

  const categories = useMemo(() => {
    return StorageService.getCategories(selectedPosStore);
  }, [selectedPosStore, refreshCounter]);

  const customers = useMemo(() => {
    return StorageService.getCustomers();
  }, [refreshCounter]);

  const recentInvoices = useMemo(() => {
    const all = StorageService.getInvoices();
    return activeShift ? all.filter((inv) => inv.shiftId === activeShift.id) : all.slice(0, 15);
  }, [activeShift, refreshCounter]);

  // Financial Calculations
  const subtotal = posItems.reduce(
    (sum, item) => sum + Math.max(0, item.unitPrice * item.quantity - item.discount),
    0
  );
  const invoiceDiscount = Math.round((subtotal * Math.max(0, Math.min(100, invoiceDiscountPercent))) / 100);
  const grandTotal = Math.max(0, subtotal - invoiceDiscount);
  const tax = settings.enableVat
    ? Math.round(((grandTotal * (settings.vatRate / 100)) / (1 + settings.vatRate / 100)) * 100) /
      100
    : 0;

  // Cash change calculation
  const numericReceivedCash = parseFloat(receivedCash) || 0;
  const effectiveCashReceived = receivedCash.trim() === '' ? grandTotal : numericReceivedCash;
  const cashChange = Math.max(0, effectiveCashReceived - grandTotal);

  // Split payment calculation
  const numSplitCash = Math.max(0, parseFloat(splitCashAmount) || 0);
  const numSplitCard = Math.max(0, parseFloat(splitCardAmount) || 0);
  const splitSum = numSplitCash + numSplitCard;
  const splitRemaining = Math.max(0, grandTotal - splitSum);
  const splitChange = Math.max(0, splitSum - grandTotal);

  // Hardware barcode scanner listener (rapid keystrokes followed by Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        if (posItems.length > 0 && activeShift) setIsPaymentModalOpen(true);
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        setIsCameraScannerOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        setIsCameraScannerOpen(false);
        setIsPaymentModalOpen(false);
        setIsReceiptModalOpen(false);
        setVariantModalProduct(null);
        setIsRecentInvoicesOpen(false);
        return;
      }

      const now = Date.now();
      if (now - lastKeyTimeRef.current > 100) {
        barcodeBufferRef.current = '';
      }
      lastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        if (barcodeBufferRef.current.length >= 3) {
          handleBarcodeScanned(barcodeBufferRef.current);
          barcodeBufferRef.current = '';
        }
      } else if (e.key.length === 1) {
        barcodeBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [posItems, activeShift]);

  // Network & Offline POS Sync listener
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const count = StorageService.getOfflinePOSQueue().length;
      if (count > 0) {
        const synced = await StorageService.syncOfflinePOSQueue();
        setOfflineQueueCount(StorageService.getOfflinePOSQueue().length);
        if (synced > 0) {
          refreshData();
          showToast({ type: 'success', title: `تمت مزامنة ${synced} فواتير أوفلاين سحابياً` });
        }
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshData, showToast]);

  // Add Item (with optional Variant) to POS Bill
  const addItemToPOS = (product: Product, variant?: ProductVariant) => {
    const availableStock = variant ? variant.stock : product.stock;
    if (availableStock <= 0 && !product.allowBackorder) {
      showToast({ type: 'error', title: 'هذا المنتج/الخيار نافد من المخزون تمامًا' });
      return;
    }

    const itemKey = variant ? `${product.id}::${variant.id}` : product.id;
    const unitPrice = variant ? variant.price : product.sellingPrice;

    setPosItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.key === itemKey);
      if (existingIdx > -1) {
        const updated = [...prev];
        const newQty = updated[existingIdx].quantity + 1;
        if (!product.allowBackorder && newQty > availableStock) {
          showToast({ type: 'warning', title: `الكمية بالمخزن (${availableStock}) فقط` });
          return prev;
        }
        updated[existingIdx] = { ...updated[existingIdx], quantity: newQty };
        return updated;
      }
      return [
        ...prev,
        {
          key: itemKey,
          product,
          variant,
          quantity: 1,
          unitPrice,
          discount: 0,
        },
      ];
    });
  };

  const handleProductCardClick = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      setVariantModalProduct(product);
      return;
    }
    addItemToPOS(product);
  };

  // Barcode Scanned Handler (supports both product and variant barcodes/SKUs)
  const handleBarcodeScanned = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;

    const allProducts = StorageService.getProducts();
    for (const p of allProducts) {
      if (p.variants && p.variants.length > 0) {
        const matchedVar = p.variants.find(
          (v) =>
            v.barcode?.toLowerCase() === code.toLowerCase() ||
            v.sku?.toLowerCase() === code.toLowerCase()
        );
        if (matchedVar) {
          addItemToPOS(p, matchedVar);
          showToast({
            type: 'success',
            title: `تم مسح الباركود: ${p.nameAr} (${matchedVar.title})`,
          });
          return;
        }
      }
    }

    const found = StorageService.getProductByBarcode(code);
    if (found) {
      handleProductCardClick(found);
      showToast({ type: 'success', title: `تم مسح الباركود: ${found.nameAr}` });
    } else {
      showToast({ type: 'warning', title: `لم يتم العثور على منتج بالباركود: ${code}` });
    }
  };

  const updatePOSItemQty = (itemKey: string, delta: number) => {
    setPosItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== itemKey) return item;
          const maxStock = item.variant ? item.variant.stock : item.product.stock;
          const newQty = item.quantity + delta;
          if (!item.product.allowBackorder && newQty > maxStock) {
            showToast({ type: 'warning', title: `الكمية المتوفرة: ${maxStock}` });
            return item;
          }
          return { ...item, quantity: newQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const updatePOSItemDiscount = (itemKey: string, discountValue: number) => {
    setPosItems((prev) =>
      prev.map((item) => {
        if (item.key !== itemKey) return item;
        const maxAllowed = item.unitPrice * item.quantity;
        const clamped = Math.max(0, Math.min(maxAllowed, Number(discountValue) || 0));
        return { ...item, discount: clamped };
      })
    );
  };

  const removePOSItem = (itemKey: string) => {
    setPosItems((prev) => prev.filter((i) => i.key !== itemKey));
  };

  const clearPOS = () => {
    setPosItems([]);
    setInvoiceDiscountPercent(0);
    setSelectedCustomer(null);
    setReceivedCash('');
    setSplitCashAmount('');
    setSplitCardAmount('');
    setPaymentNote('');
  };

  const openPaymentModal = () => {
    if (posItems.length === 0) return;
    if (!activeShift) {
      setIsOpenShiftModalOpen(true);
      return;
    }
    setReceivedCash('');
    setSplitCashAmount(String(Math.round(grandTotal / 2)));
    setSplitCardAmount(String(grandTotal - Math.round(grandTotal / 2)));
    setIsPaymentModalOpen(true);
  };

  const handleHoldCart = () => {
    if (posItems.length === 0) return;
    const held: HeldPOSCart = {
      id: generateUniqueId('hold'),
      label: selectedCustomer?.name || `فاتورة معلقة #${heldCarts.length + 1}`,
      storeId: selectedPosStore,
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name,
      discountPercent: invoiceDiscountPercent,
      items: posItems.map((i) => ({
        productId: i.product.id,
        nameAr: i.variant ? `${i.product.nameAr} (${i.variant.title})` : i.product.nameAr,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discount: i.discount,
      })),
      heldAt: new Date().toISOString(),
    };
    setHeldCarts(StorageService.saveHeldCart(held));
    clearPOS();
    showToast({ type: 'info', title: 'تم تعليق الفاتورة بنجاح', message: held.label });
  };

  const handleResumeHeldCart = (held: HeldPOSCart) => {
    const allProds = StorageService.getProducts();
    const restored: POSItem[] = [];
    for (const hi of held.items) {
      const prod = allProds.find((p) => p.id === hi.productId);
      if (prod && (prod.stock > 0 || prod.allowBackorder)) {
        restored.push({
          key: prod.id,
          product: prod,
          quantity: prod.allowBackorder ? hi.quantity : Math.min(hi.quantity, prod.stock),
          unitPrice: hi.unitPrice,
          discount: hi.discount,
        });
      }
    }
    setSelectedPosStore(held.storeId);
    setPosItems(restored);
    setInvoiceDiscountPercent(held.discountPercent);
    if (held.customerId) {
      const cust = customers.find((c) => c.id === held.customerId) || null;
      setSelectedCustomer(cust);
    }
    setHeldCarts(StorageService.removeHeldCart(held.id));
    setIsHeldCartsModalOpen(false);
    showToast({ type: 'success', title: `تم استرجاع الفاتورة: ${held.label}` });
  };

  const handleSyncOfflineQueue = async () => {
    const synced = await StorageService.syncOfflinePOSQueue();
    setOfflineQueueCount(StorageService.getOfflinePOSQueue().length);
    if (synced > 0) {
      refreshData();
      showToast({ type: 'success', title: `تمت مزامنة ${synced} فواتير بنجاح` });
    } else {
      showToast({ type: 'warning', title: 'لا تزال المزامنة متوقفة، تأكد من الاتصال بالإنترنت' });
    }
  };

  // Complete Invoice and print (with exact split/wallet accounting & offline fallback queue)
  const handleCompleteSale = async () => {
    if (isSubmittingSale) return;
    if (!can('orders.create')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإصدار الفواتير' });
      return;
    }
    if (!activeShift) {
      showToast({ type: 'error', title: 'يجب فتح وردية كاشير أولاً لإتمام البيع' });
      return;
    }
    if (posItems.length === 0) {
      showToast({ type: 'warning', title: 'سلة البيع فارغة' });
      return;
    }

    if (paymentMethod === 'cash' && receivedCash.trim() !== '' && numericReceivedCash < grandTotal) {
      showToast({
        type: 'warning',
        title: 'المبلغ المستلم أقل من المطلوب',
        message: `المتبقي المطلوب: ${grandTotal - numericReceivedCash} ${currencyLabel}`,
      });
      return;
    }

    if (paymentMethod === 'split' && splitSum < grandTotal) {
      showToast({
        type: 'warning',
        title: 'توزيع الدفع المقسم غير مكتمل',
        message: `لا يزال هناك مبلغ متبقٍ قدره ${splitRemaining} ${currencyLabel}`,
      });
      return;
    }

    const invoiceItems: InvoiceItem[] = posItems.map((item) => ({
      productId: item.product.id,
      variantId: item.variant?.id,
      nameAr: item.variant ? `${item.product.nameAr} (${item.variant.title})` : item.product.nameAr,
      storeId: item.product.storeId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      totalPrice: Math.max(0, item.unitPrice * item.quantity - item.discount),
    }));

    const selectedWallet = activeWallets.find((w) => w.id === selectedPosWalletId);
    const cashAmount =
      paymentMethod === 'cash'
        ? grandTotal
        : paymentMethod === 'split'
        ? Math.min(numSplitCash, grandTotal)
        : 0;
    const cardAmount =
      paymentMethod === 'card'
        ? grandTotal
        : paymentMethod === 'split'
        ? Math.max(0, grandTotal - cashAmount)
        : 0;
    const walletAmount = paymentMethod === 'wallet' ? grandTotal : 0;

    const paidAmount =
      paymentMethod === 'cash'
        ? effectiveCashReceived
        : paymentMethod === 'split'
        ? splitSum
        : grandTotal;
    const changeAmount =
      paymentMethod === 'cash'
        ? cashChange
        : paymentMethod === 'split'
        ? splitChange
        : 0;

    const payload: Omit<
      Invoice,
      'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'
    > = {
      storeId: selectedPosStore,
      shiftId: activeShift.id,
      cashierName: userProfile?.displayName || currentUser.name,
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer ? selectedCustomer.name : 'عميل نقدي سريع',
      customerPhone: selectedCustomer?.phone,
      items: invoiceItems,
      subtotal,
      discount: invoiceDiscount,
      tax,
      total: grandTotal,
      paymentMethod,
      cashAmount,
      cardAmount,
      walletAmount,
      walletName: paymentMethod === 'wallet' ? selectedWallet?.name : undefined,
      paidAmount,
      changeAmount,
      notes: paymentNote.trim() || undefined,
      status: 'completed',
    };

    if (!navigator.onLine) {
      StorageService.queueOfflinePOSInvoice(payload);
      setOfflineQueueCount(StorageService.getOfflinePOSQueue().length);
      clearPOS();
      setIsPaymentModalOpen(false);
      showToast({
        type: 'info',
        title: 'وضع عدم الاتصال (Offline POS)',
        message: 'تم حفظ الفاتورة محلياً في الطابور وستتم مزامنتها تلقائياً عند عودة الشبكة',
      });
      return;
    }

    setIsSubmittingSale(true);
    try {
      const invoice = await StorageService.createInvoiceAsync(payload);
      setLastInvoice(invoice);
      clearPOS();
      setIsPaymentModalOpen(false);
      setIsReceiptModalOpen(true);
      refreshData();
      showToast({ type: 'success', title: `تم إصدار الفاتورة: ${invoice.invoiceNumber}` });
    } catch (err: unknown) {
      const error = err as Error;
      showToast({ type: 'error', title: 'تعذر إتمام الفاتورة', message: error.message });
    } finally {
      setIsSubmittingSale(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!can('customers.manage')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإضافة العملاء' });
      return;
    }
    if (!newCustName.trim() || !newCustPhone.trim()) return;

    try {
      const newC = StorageService.saveCustomer({
        id: generateUniqueId('cust'),
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        ordersCount: 0,
        totalSpent: 0,
        averageOrderValue: 0,
        loyaltyPoints: 0,
        tier: 'bronze',
        walletBalance: 0,
        tags: ['كاشير'],
        createdAt: new Date().toISOString().split('T')[0],
      });
      setSelectedCustomer(newC);
      setIsNewCustomerModalOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      refreshData();
      showToast({ type: 'success', title: `تم تسجيل العميل: ${newC.name}` });
    } catch (err: unknown) {
      const error = err as Error;
      showToast({ type: 'error', title: error.message });
    }
  };

  if (!can('pos.access')) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-950 text-white min-h-[60vh]">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4 shadow-xl">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black mb-2">غير مصرح لك بالوصول إلى نقطة البيع (POS)</h2>
        <p className="text-sm text-zinc-400 max-w-md mb-6 leading-relaxed">
          {isAuthenticated
            ? `دورك الحالي (${role || 'غير محدد'}) لا يملك صلاحية استخدام نظام الكاشير وإصدار الفواتير. يتطلب هذا القسم دور Cashier أو Admin أو Owner.`
            : 'يجب تسجيل الدخول بحساب موظف معتمد (كاشير أو مدير) لاستخدام نقطة البيع.'}
        </p>
      </div>
    );
  }

  const countedCashNum =
    actualCashAtClose.trim() === ''
      ? activeShift?.expectedCash || 0
      : parseFloat(actualCashAtClose) || 0;
  const shiftVariance = activeShift ? countedCashNum - activeShift.expectedCash : 0;

  return (
    <div className="h-[calc(100vh-8.5rem)] md:h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden text-right">
      {/* Shift Banner & Controls */}
      <div className="bg-zinc-900 border-b border-zinc-800 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {activeShift ? (
            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] sm:text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="truncate max-w-[120px] sm:max-w-none">{activeShift.cashierName}</span>
              <span className="text-zinc-400 font-mono hidden sm:inline">
                ({activeShift.totalSales.toLocaleString()} {currencyLabel})
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-pink-500/15 border border-pink-500/30 text-pink-400 text-[11px] sm:text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>الوردية مغلقة</span>
            </div>
          )}

          {/* Store Selector */}
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs overflow-x-auto max-w-[210px] sm:max-w-none scrollbar-none">
            {stores.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedPosStore(s.id)}
                className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-bold transition whitespace-nowrap text-[11px] sm:text-xs ${
                  selectedPosStore === s.id
                    ? 'bg-pink-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>{s.nameAr}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <span
            className={`px-2 py-1 rounded-xl text-[10px] font-bold border flex items-center gap-1 ${
              isOnline
                ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800/50'
                : 'bg-rose-950/60 text-rose-400 border-rose-700 animate-pulse'
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span className="hidden sm:inline">{isOnline ? 'متصل' : 'أوفلاين'}</span>
          </span>

          {offlineQueueCount > 0 && (
            <button
              onClick={handleSyncOfflineQueue}
              className="px-2.5 py-1 rounded-xl bg-pink-500/20 text-pink-300 border border-pink-500/40 text-[11px] font-bold flex items-center gap-1"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>مزامنة ({offlineQueueCount})</span>
            </button>
          )}

          <button
            onClick={() => setIsRecentInvoicesOpen(true)}
            className="px-2.5 py-1 sm:py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-[11px] sm:text-xs font-bold flex items-center gap-1"
            title="فواتير الوردية وإعادة الطباعة"
          >
            <History className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">الفواتير</span>
          </button>

          <button
            onClick={() => setIsHeldCartsModalOpen(true)}
            className="px-2.5 py-1 sm:py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-[11px] sm:text-xs font-bold flex items-center gap-1"
            title="عرض الفواتير المعلقة"
          >
            <PauseCircle className="w-3.5 h-3.5 text-pink-400" />
            <span>المعلقة ({heldCarts.length})</span>
          </button>

          {can('pos.shift_manage') &&
            (activeShift ? (
              <button
                onClick={() => {
                  setActualCashAtClose('');
                  setShiftCloseNotes('');
                  setIsCloseShiftModalOpen(true);
                }}
                className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40 text-[11px] sm:text-xs font-bold transition whitespace-nowrap"
              >
                إغلاق الوردية
              </button>
            ) : (
              <button
                onClick={() => setIsOpenShiftModalOpen(true)}
                className="px-3 py-1 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-black shadow transition whitespace-nowrap"
              >
                فتح وردية
              </button>
            ))}

          <button
            onClick={() => setIsCameraScannerOpen(true)}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 border border-zinc-700 text-xs font-bold transition"
            title="فتح ماسح الباركود بالكاميرا (F2)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">كاميرا</span>
          </button>

          <button
            onClick={() => setIsCashierGuideOpen(true)}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-zinc-700 text-xs font-bold transition"
            title="دليل استخدام نقطة البيع للكاشير"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">دليل الكاشير</span>
          </button>
        </div>
      </div>

      {/* Mobile Sub-Tab Switcher */}
      <div className="lg:hidden flex items-center p-1.5 bg-zinc-900 border-b border-zinc-800 gap-1.5 shrink-0">
        <button
          onClick={() => setMobileTab('products')}
          className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition ${
            mobileTab === 'products'
              ? 'bg-pink-600 text-white shadow font-extrabold'
              : 'bg-zinc-800/80 text-zinc-300 hover:text-white'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>المنتجات ({products.length})</span>
        </button>
        <button
          onClick={() => setMobileTab('cart')}
          className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition ${
            mobileTab === 'cart'
              ? 'bg-pink-600 text-white shadow font-extrabold'
              : 'bg-zinc-800/80 text-zinc-300 hover:text-white'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>الفاتورة ({posItems.length})</span>
          {posItems.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-pink-300 text-[10px] font-mono">
              {grandTotal.toLocaleString()} {currencyLabel}
            </span>
          )}
        </button>
      </div>

      {/* Main POS Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Products Grid Column */}
        <div
          className={`lg:col-span-7 border-l border-zinc-800 bg-zinc-950 overflow-hidden ${
            mobileTab === 'products' ? 'flex flex-col flex-1' : 'hidden lg:flex lg:flex-col'
          }`}
        >
          <div className="p-3 border-b border-zinc-800 bg-zinc-900/60 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم، الباركود، أو الـ SKU..."
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition border ${
                  selectedCategory === 'all'
                    ? 'bg-pink-600 text-white border-pink-500 shadow'
                    : 'bg-zinc-800/80 text-zinc-400 border-zinc-700 hover:text-white'
                }`}
              >
                الكل ({products.length})
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition border ${
                    selectedCategory === c.id
                      ? 'bg-pink-600 text-white border-pink-500 shadow'
                      : 'bg-zinc-800/80 text-zinc-400 border-zinc-700 hover:text-white'
                  }`}
                >
                  {c.nameAr}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {products.map((p) => {
              const hasVariants = Boolean(p.variants && p.variants.length > 0);
              const totalStock = hasVariants
                ? p.variants!.reduce((s, v) => s + v.stock, 0)
                : p.stock;
              const inStock = totalStock > 0 || Boolean(p.allowBackorder);

              return (
                <div
                  key={p.id}
                  onClick={() => inStock && handleProductCardClick(p)}
                  className={`p-2.5 rounded-xl border flex flex-col justify-between cursor-pointer transition select-none ${
                    inStock
                      ? 'bg-zinc-900 border-zinc-800 hover:border-pink-500/60 active:scale-95'
                      : 'bg-zinc-900/40 border-zinc-800/40 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-zinc-950 mb-2">
                    <img
                      src={p.mainImage}
                      alt={p.nameAr}
                      className="w-full h-full object-cover"
                    />
                    {hasVariants && (
                      <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-pink-600/90 text-white text-[9px] font-bold flex items-center gap-0.5">
                        <Layers className="w-2.5 h-2.5" />
                        {p.variants!.length}
                      </span>
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[9px] text-zinc-300">
                      {totalStock} {p.unit}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-white line-clamp-2 leading-tight">
                      {p.nameAr}
                    </h4>
                    <p className="text-[10px] text-zinc-500 font-mono mt-0.5">{p.barcode}</p>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-1 border-t border-zinc-800">
                    <span className="text-xs font-black text-pink-400 tabular-nums">
                      {p.sellingPrice.toLocaleString()} {currencyLabel}
                    </span>
                    <button
                      type="button"
                      className="p-1 rounded-md bg-pink-500/10 text-pink-400 hover:bg-pink-600 hover:text-white transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {posItems.length > 0 && (
            <div className="lg:hidden p-2.5 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between gap-3 shadow-2xl shrink-0">
              <div>
                <div className="text-[11px] text-zinc-400">
                  الإجمالي ({posItems.reduce((s, i) => s + i.quantity, 0)} قطعة):
                </div>
                <div className="text-sm font-black text-pink-400 font-mono">
                  {grandTotal.toLocaleString()} {currencyLabel}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMobileTab('cart')}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-bold border border-zinc-700 hover:bg-zinc-700"
                >
                  عرض الفاتورة
                </button>
                <button
                  onClick={openPaymentModal}
                  className="px-4 py-1.5 rounded-xl bg-pink-600 text-white font-extrabold text-xs shadow-lg shadow-pink-500/20"
                >
                  دفع وطباعة
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Invoice Tape Column */}
        <div
          className={`lg:col-span-5 bg-zinc-900 overflow-hidden ${
            mobileTab === 'cart' ? 'flex flex-col flex-1' : 'hidden lg:flex lg:flex-col'
          }`}
        >
          {/* Customer Selection */}
          <div className="p-3 border-b border-zinc-800 bg-zinc-900/90 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <User className="w-4 h-4 text-pink-400 shrink-0" />
              {selectedCustomer ? (
                <div className="truncate">
                  <span className="text-xs font-bold text-white">{selectedCustomer.name}</span>
                  <span className="text-[10px] text-zinc-400 mr-1.5 font-mono">
                    (نقاط: {selectedCustomer.loyaltyPoints})
                  </span>
                </div>
              ) : (
                <span className="text-xs text-zinc-400">عميل نقدي سريع</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {selectedCustomer && (
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="text-xs text-zinc-500 hover:text-rose-400"
                >
                  إلغاء
                </button>
              )}
              <select
                onChange={(e) => {
                  const c = customers.find((cust) => cust.id === e.target.value);
                  setSelectedCustomer(c || null);
                }}
                value={selectedCustomer?.id || ''}
                className="bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200 focus:outline-none max-w-[155px]"
              >
                <option value="">اختيار عميل مسجل...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
              {can('customers.manage') && (
                <button
                  onClick={() => setIsNewCustomerModalOpen(true)}
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-pink-400 border border-zinc-700"
                  title="تسجيل عميل جديد"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {posItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500 space-y-2">
                <Barcode className="w-12 h-12 text-zinc-700" />
                <p className="text-xs font-bold text-zinc-400">الفاتورة فارغة</p>
                <p className="text-[11px] text-zinc-500">
                  امسح الباركود أو اضغط على المنتجات لإضافتها
                </p>
              </div>
            ) : (
              posItems.map((item) => {
                const lineTotal = Math.max(0, item.unitPrice * item.quantity - item.discount);
                return (
                  <div
                    key={item.key}
                    className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h5 className="font-bold text-white truncate">
                          {item.product.nameAr}
                          {item.variant && (
                            <span className="text-pink-400 mr-1 font-semibold">
                              ({item.variant.title})
                            </span>
                          )}
                        </h5>
                        <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mt-0.5 font-mono">
                          <span>
                            {item.unitPrice.toLocaleString()} × {item.quantity}
                          </span>
                          {item.discount > 0 && (
                            <span className="text-emerald-400">
                              -{item.discount.toLocaleString()}
                            </span>
                          )}
                          <span>=</span>
                          <span className="font-black text-white">
                            {lineTotal.toLocaleString()} {currencyLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center rounded-lg bg-zinc-800 border border-zinc-700 overflow-hidden">
                          <button
                            onClick={() => updatePOSItemQty(item.key, -1)}
                            className="px-2 py-1 text-zinc-400 hover:text-white"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 font-bold text-white tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updatePOSItemQty(item.key, 1)}
                            className="px-2 py-1 text-zinc-400 hover:text-white"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          onClick={() => removePOSItem(item.key)}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Per-item discount input */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800/60 text-[10px] text-zinc-500">
                      <span>خصم الصنف ({currencyLabel}):</span>
                      <input
                        type="number"
                        min={0}
                        max={item.unitPrice * item.quantity}
                        value={item.discount === 0 ? '' : item.discount}
                        onChange={(e) =>
                          updatePOSItemDiscount(item.key, parseFloat(e.target.value) || 0)
                        }
                        placeholder="0"
                        className="w-24 bg-zinc-900 border border-zinc-700 rounded-md px-2 py-0.5 text-emerald-400 font-mono text-left focus:outline-none focus:border-pink-500"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bill Footer & Totals */}
          <div className="p-3.5 border-t border-zinc-800 bg-zinc-950/90 space-y-3">
            {/* Discount selector + custom input */}
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="flex items-center gap-1 shrink-0">
                <Percent className="w-3.5 h-3.5 text-pink-400" />
                <span>خصم الفاتورة:</span>
              </span>
              <div className="flex items-center gap-1">
                {[0, 5, 10, 15].map((d) => (
                  <button
                    key={d}
                    onClick={() => setInvoiceDiscountPercent(d)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition border ${
                      invoiceDiscountPercent === d
                        ? 'bg-pink-600 text-white border-pink-500'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    }`}
                  >
                    {d === 0 ? 'بدون' : `${d}%`}
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={invoiceDiscountPercent || ''}
                  onChange={(e) =>
                    setInvoiceDiscountPercent(
                      Math.max(0, Math.min(100, parseFloat(e.target.value) || 0))
                    )
                  }
                  placeholder="%"
                  className="w-11 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-white font-mono text-center focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs text-zinc-400">
              <div className="flex justify-between">
                <span>المجموع الفرعي:</span>
                <span className="font-mono text-white">
                  {subtotal.toLocaleString()} {currencyLabel}
                </span>
              </div>
              {invoiceDiscount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>الخصم ({invoiceDiscountPercent}%):</span>
                  <span className="font-mono">
                    -{invoiceDiscount.toLocaleString()} {currencyLabel}
                  </span>
                </div>
              )}
              {settings.enableVat && (
                <div className="flex justify-between text-zinc-400">
                  <span>ضريبة القيمة المضافة ({settings.vatRate}% مشمولة):</span>
                  <span className="font-mono">
                    {tax.toLocaleString()} {currencyLabel}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-black text-white pt-2 border-t border-zinc-800">
                <span>المبلغ المطلوب:</span>
                <span className="text-xl font-black text-pink-400 tabular-nums">
                  {grandTotal.toLocaleString()} {currencyLabel}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 pt-1">
              <button
                onClick={clearPOS}
                disabled={posItems.length === 0}
                className="col-span-1 py-3 px-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-rose-400 font-bold text-xs border border-zinc-700 transition disabled:opacity-40"
              >
                إلغاء
              </button>
              <button
                onClick={handleHoldCart}
                disabled={posItems.length === 0}
                className="col-span-1 py-3 px-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-300 font-bold text-xs border border-zinc-700 transition disabled:opacity-40 flex items-center justify-center gap-1"
                title="تعليق الفاتورة الحالية مؤقتاً"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>تعليق</span>
              </button>
              <button
                onClick={openPaymentModal}
                disabled={posItems.length === 0 || !activeShift}
                className="col-span-3 py-3 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-sm shadow-lg shadow-pink-500/20 transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                <span>دفع وطباعة (F1)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Product Variant Quick Picker Modal */}
      {variantModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-3xl p-5 shadow-2xl text-right space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">{variantModalProduct.nameAr}</h3>
                <p className="text-[11px] text-zinc-400">اختر الخيار / اللون / الحجم المطلوب:</p>
              </div>
              <button
                onClick={() => setVariantModalProduct(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(variantModalProduct.variants || []).map((v) => {
                const disabled = v.stock <= 0 && !variantModalProduct.allowBackorder;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      addItemToPOS(variantModalProduct, v);
                      setVariantModalProduct(null);
                    }}
                    className="w-full p-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-pink-500/50 flex items-center justify-between text-xs transition disabled:opacity-40"
                  >
                    <div className="text-right">
                      <span className="font-bold text-white block">{v.title}</span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        المخزون: {v.stock} · {v.sku}
                      </span>
                    </div>
                    <span className="font-black text-pink-400 font-mono">
                      {v.price.toLocaleString()} {currencyLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Real Camera Barcode Scanner Modal */}
      <CameraBarcodeModal
        open={isCameraScannerOpen}
        products={products}
        onClose={() => setIsCameraScannerOpen(false)}
        onDetected={handleBarcodeScanned}
      />

      {/* Payment Modal (Cash / Card / Wallet / Split) */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-5 sm:p-6 shadow-2xl text-right space-y-4 text-zinc-100 my-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-pink-400" />
                <h3 className="text-lg font-black text-white">إتمام الدفع والمحاسبة</h3>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-zinc-400">المبلغ الإجمالي المستحق:</span>
                <h4 className="text-2xl font-black text-pink-400 tabular-nums">
                  {grandTotal.toLocaleString()} {currencyLabel}
                </h4>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 font-bold">
                {posItems.length} أصناف
              </span>
            </div>

            {/* 4 Payment Method Tabs */}
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'cash', label: 'كاش', icon: Banknote },
                  { id: 'card', label: 'شبكة', icon: CreditCard },
                  { id: 'wallet', label: 'محفظة', icon: Wallet },
                  { id: 'split', label: 'مقسم', icon: DollarSign },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`py-2.5 rounded-xl border flex flex-col items-center gap-1 font-bold text-xs transition ${
                    paymentMethod === id
                      ? 'bg-pink-500/15 text-pink-400 border-pink-500'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Cash UI */}
            {paymentMethod === 'cash' && (
              <div className="space-y-3 bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    المبلغ المستلم من العميل ({currencyLabel}):
                  </label>
                  <input
                    type="number"
                    value={receivedCash}
                    onChange={(e) => setReceivedCash(e.target.value)}
                    placeholder={grandTotal.toString()}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-lg focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReceivedCash(grandTotal.toString())}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-bold text-emerald-300"
                  >
                    المبلغ بالضبط
                  </button>
                  {quickDenominations.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => setReceivedCash(amount.toString())}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-mono font-bold text-zinc-200"
                    >
                      {amount.toLocaleString()}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">المتبقي للعميل (الفكة):</span>
                  <span className="text-base font-black text-emerald-400 tabular-nums">
                    {cashChange.toLocaleString()} {currencyLabel}
                  </span>
                </div>
              </div>
            )}

            {/* Wallet UI */}
            {paymentMethod === 'wallet' && (
              <div className="space-y-3 bg-zinc-950 p-4 rounded-2xl border border-zinc-800 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">اختر المحفظة / الحساب البنكي:</label>
                  <select
                    value={selectedPosWalletId}
                    onChange={(e) => setSelectedPosWalletId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-pink-500"
                  >
                    {activeWallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.accountNumber})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">رقم الحوالة / المرجع (اختياري):</label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="مثال: REF-99482"
                    dir="ltr"
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>
            )}

            {/* Split Payment UI */}
            {paymentMethod === 'split' && (
              <div className="space-y-3 bg-zinc-950 p-4 rounded-2xl border border-zinc-800 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1">الجزء النقدي (كاش):</label>
                    <input
                      type="number"
                      min={0}
                      value={splitCashAmount}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSplitCashAmount(val);
                        const num = Math.max(0, parseFloat(val) || 0);
                        setSplitCardAmount(String(Math.max(0, grandTotal - num)));
                      }}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-emerald-400 font-mono text-base focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">الجزء الإلكتروني (شبكة):</label>
                    <input
                      type="number"
                      min={0}
                      value={splitCardAmount}
                      onChange={(e) => setSplitCardAmount(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-cyan-400 font-mono text-base focus:outline-none focus:border-pink-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                  <span className="text-zinc-400">
                    {splitRemaining > 0 ? 'متبقي غير مغطى:' : 'الزيادة للعميل:'}
                  </span>
                  <span
                    className={`font-black font-mono text-sm ${
                      splitRemaining > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {(splitRemaining > 0 ? splitRemaining : splitChange).toLocaleString()}{' '}
                    {currencyLabel}
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={handleCompleteSale}
              disabled={isSubmittingSale}
              className="w-full py-3.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-sm shadow-xl shadow-pink-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>
                {isSubmittingSale ? 'جارٍ إصدار الفاتورة...' : 'إصدار وطباعة الفاتورة'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Printable Thermal Receipt (80mm) Modal with REAL Barcode & QR */}
      {isReceiptModalOpen && lastInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-sm bg-white text-black p-6 rounded-2xl shadow-2xl space-y-4 my-auto">
            <div id="printable-receipt" className="text-center font-sans space-y-3">
              <div className="border-b border-dashed border-gray-400 pb-3 space-y-1">
                <h2 className="text-base font-black tracking-wide">
                  {settings.storeNameAr || 'عالم الباشا'}
                </h2>
                <p className="text-[10px] font-bold text-gray-700">
                  {settings.storeNameEn || 'ALBASHA WORLD'} -{' '}
                  {stores.find((s) => s.id === lastInvoice.storeId)?.nameAr ||
                    lastInvoice.storeId}
                </p>
                {settings.phone && (
                  <p dir="ltr" className="text-[10px] text-gray-600 font-mono">{settings.phone}</p>
                )}
                {settings.address && (
                  <p className="text-[9px] text-gray-500">{settings.address}</p>
                )}
                <p className="text-[10px] text-gray-700 font-mono pt-1">
                  فاتورة: {lastInvoice.invoiceNumber}
                </p>
                <p className="text-[10px] text-gray-600 font-mono">
                  {lastInvoice.date} · {lastInvoice.time}
                </p>
                <p className="text-[10px] text-gray-600">الكاشير: {lastInvoice.cashierName}</p>
                <p className="text-[10px] text-gray-600">العميل: {lastInvoice.customerName}</p>
              </div>

              <table className="w-full text-[11px] text-right">
                <thead>
                  <tr className="border-b border-gray-300 font-bold">
                    <th className="py-1">الصنف</th>
                    <th className="py-1 text-center">الكمية</th>
                    <th className="py-1 text-left">المبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {lastInvoice.items.map((it, idx) => (
                    <tr key={idx} className="border-b border-gray-100">
                      <td className="py-1 text-[10px]">{it.nameAr}</td>
                      <td className="py-1 text-center font-mono">{it.quantity}</td>
                      <td className="py-1 text-left font-mono">
                        {it.totalPrice.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-dashed border-gray-400 pt-2 space-y-1 text-[11px] text-right font-medium">
                <div className="flex justify-between">
                  <span>المجموع الفرعي:</span>
                  <span className="font-mono">
                    {lastInvoice.subtotal.toLocaleString()} {currencyLabel}
                  </span>
                </div>
                {lastInvoice.discount > 0 && (
                  <div className="flex justify-between">
                    <span>الخصم:</span>
                    <span className="font-mono">
                      -{lastInvoice.discount.toLocaleString()} {currencyLabel}
                    </span>
                  </div>
                )}
                {lastInvoice.tax > 0 && (
                  <div className="flex justify-between">
                    <span>ضريبة القيمة المضافة ({settings.vatRate}%):</span>
                    <span className="font-mono">
                      {lastInvoice.tax.toLocaleString()} {currencyLabel}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm pt-1 border-t border-gray-300">
                  <span>المجموع النهائي:</span>
                  <span className="font-mono">
                    {lastInvoice.total.toLocaleString()} {currencyLabel}
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-gray-700">
                  <span>طريقة الدفع:</span>
                  <span>
                    {getPaymentMethodLabel(lastInvoice.paymentMethod)}
                    {lastInvoice.walletName ? ` (${lastInvoice.walletName})` : ''}
                  </span>
                </div>
                {lastInvoice.paymentMethod === 'split' && (
                  <div className="flex justify-between text-[10px] text-gray-600 font-mono">
                    <span>كاش: {(lastInvoice.cashAmount || 0).toLocaleString()}</span>
                    <span>شبكة: {(lastInvoice.cardAmount || 0).toLocaleString()}</span>
                  </div>
                )}
                {lastInvoice.changeAmount !== undefined && lastInvoice.changeAmount > 0 && (
                  <div className="flex justify-between text-[10px] text-gray-600">
                    <span>المتبقي للعميل:</span>
                    <span className="font-mono">
                      {lastInvoice.changeAmount.toLocaleString()} {currencyLabel}
                    </span>
                  </div>
                )}
                {lastInvoice.notes && (
                  <div className="text-[10px] text-gray-600 pt-1">
                    مرجع / ملاحظة: {lastInvoice.notes}
                  </div>
                )}
              </div>

              {/* REAL Scannable Code128 Barcode & QR Code */}
              <div className="pt-2 flex flex-col items-center space-y-2">
                <ReceiptBarcodeSvg value={lastInvoice.invoiceNumber} />
                <ReceiptQrImage value={lastInvoice.qrData || lastInvoice.invoiceNumber} />
                <p className="text-[9px] text-gray-500">
                  فاتورة مبيعات · {formatPrice(lastInvoice.total)}
                </p>
                <p className="text-[9px] text-gray-600 font-semibold">
                  {settings.receiptFooterMessage}
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-200 print:hidden">
              <button
                onClick={handlePrintReceipt}
                className="flex-1 py-2 rounded-xl bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة حرارية 80mm</span>
              </button>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="py-2 px-4 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-semibold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent Shift Invoices / Reprint Modal */}
      {isRecentInvoicesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-zinc-100">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <History className="w-5 h-5 text-cyan-400" />
                <span>فواتير الوردية ({recentInvoices.length})</span>
              </h3>
              <button
                onClick={() => setIsRecentInvoicesOpen(false)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recentInvoices.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                لا توجد فواتير مصدرة في هذه الوردية بعد
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {recentInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-pink-400">{inv.invoiceNumber}</p>
                      <p className="text-[11px] text-zinc-400">
                        {inv.customerName} · {getPaymentMethodLabel(inv.paymentMethod)} · {inv.time}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-white">
                        {inv.total.toLocaleString()} {currencyLabel}
                      </span>
                      <button
                        onClick={() => {
                          setLastInvoice(inv);
                          setIsRecentInvoicesOpen(false);
                          setIsReceiptModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-pink-600 text-zinc-200 hover:text-white transition"
                        title="إعادة طباعة الإيصال"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Held Carts Modal */}
      {isHeldCartsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-zinc-100">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <PauseCircle className="w-5 h-5 text-pink-400" />
                <span>الفواتير المعلقة ({heldCarts.length})</span>
              </h3>
              <button
                onClick={() => setIsHeldCartsModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {heldCarts.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-500">لا توجد فواتير معلقة حالياً</p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {heldCarts.map((hc) => (
                  <div
                    key={hc.id}
                    className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{hc.label}</p>
                      <p className="text-[11px] text-zinc-400">
                        {hc.items.length} أصناف ·{' '}
                        {new Date(hc.heldAt).toLocaleTimeString('ar-YE')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleResumeHeldCart(hc)}
                        className="px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>استرجاع</span>
                      </button>
                      <button
                        onClick={() => setHeldCarts(StorageService.removeHeldCart(hc.id))}
                        className="p-1.5 rounded-xl bg-zinc-800 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Open Shift Modal */}
      {isOpenShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-zinc-100">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-pink-400" />
              <span>فتح وردية كاشير جديدة</span>
            </h3>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                العهدة النقدية الافتتاحية ({currencyLabel}):
              </label>
              <input
                type="number"
                value={openingFloat}
                onChange={(e) => setOpeningFloat(parseFloat(e.target.value) || 0)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-pink-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  openShift(selectedPosStore, openingFloat);
                  setIsOpenShiftModalOpen(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs transition"
              >
                تأكيد فتح الوردية
              </button>
              <button
                onClick={() => setIsOpenShiftModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Shift (Z-Report) Modal */}
      {isCloseShiftModalOpen && activeShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-zinc-100">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-rose-400" />
              <span>إغلاق الوردية والتقرير Z</span>
            </h3>

            <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">العهدة الافتتاحية:</span>
                <span className="font-mono text-white">
                  {activeShift.openingCash.toLocaleString()} {currencyLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">مبيعات الكاش النقدية:</span>
                <span className="font-mono text-emerald-400">
                  +{activeShift.cashSales.toLocaleString()} {currencyLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">مبيعات الشبكة والمحافظ:</span>
                <span className="font-mono text-cyan-400">
                  {activeShift.cardSales.toLocaleString()} {currencyLabel}
                </span>
              </div>
              {(activeShift.walletSales || 0) > 0 && (
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-500">منها محافظ وتحويلات:</span>
                  <span className="font-mono text-pink-300">
                    {(activeShift.walletSales || 0).toLocaleString()} {currencyLabel}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-400">إجمالي مبيعات الوردية:</span>
                <span className="font-mono font-bold text-white">
                  {activeShift.totalSales.toLocaleString()} {currencyLabel}
                </span>
              </div>
              <div className="flex justify-between font-bold border-t border-zinc-800 pt-2 text-sm text-white">
                <span>المبلغ الكاش المتوقع بالدرج:</span>
                <span className="font-mono text-pink-400">
                  {activeShift.expectedCash.toLocaleString()} {currencyLabel}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                المبلغ الفعلي المعدود بالدرج:
              </label>
              <input
                type="number"
                value={actualCashAtClose}
                onChange={(e) => setActualCashAtClose(e.target.value)}
                placeholder={activeShift.expectedCash.toString()}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-pink-500"
              />
              {actualCashAtClose.trim() !== '' && (
                <p
                  className={`text-[11px] font-bold mt-1 font-mono ${
                    shiftVariance === 0
                      ? 'text-emerald-400'
                      : shiftVariance > 0
                      ? 'text-cyan-400'
                      : 'text-rose-400'
                  }`}
                >
                  الفارق: {shiftVariance > 0 ? `+${shiftVariance.toLocaleString()}` : shiftVariance.toLocaleString()}{' '}
                  {currencyLabel} ({shiftVariance === 0 ? 'مطابق تماماً' : shiftVariance > 0 ? 'زيادة بالدرج' : 'عجز بالدرج'})
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">ملاحظات الإغلاق:</label>
              <textarea
                rows={2}
                value={shiftCloseNotes}
                onChange={(e) => setShiftCloseNotes(e.target.value)}
                placeholder="أسباب أي فروقات مالية أو ملاحظات الاستلام..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  closeShift(countedCashNum, shiftCloseNotes);
                  setIsCloseShiftModalOpen(false);
                }}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition"
              >
                اعتماد إغلاق الوردية
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1"
                title="طباعة التقرير"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Customer Modal */}
      {isNewCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleQuickAddCustomer}
            className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-zinc-100"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <User className="w-5 h-5 text-pink-400" />
              <span>تسجيل عميل جديد</span>
            </h3>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">اسم العميل *</label>
              <input
                type="text"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">رقم الجوال *</label>
              <input
                type="tel"
                required
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white font-mono text-left focus:outline-none focus:border-pink-500"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs transition"
              >
                حفظ واختيار
              </button>
              <button
                type="button"
                onClick={() => setIsNewCustomerModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Dedicated Cashier Role User Guide Modal */}
      {isCashierGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setIsCashierGuideOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900 shrink-0">
              <span className="text-sm font-black text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-emerald-400" />
                <span>دليل استخدام نقطة البيع (الكاشير)</span>
              </span>
              <button
                type="button"
                onClick={() => setIsCashierGuideOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <AdminGuideTab
                forcedRole="cashier"
                onNavigateDone={() => setIsCashierGuideOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
