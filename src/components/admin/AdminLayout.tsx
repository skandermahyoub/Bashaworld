/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Command Center & Unified Operations Platform
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  ClipboardCheck,
  Users,
  Truck,
  RotateCcw,
  Tag,
  Sparkles,
  Receipt,
  FileBarChart,
  ShieldAlert,
  Settings,
  BarChart3,
  BookOpen,
  Plus,
  Search,
  Filter,
  ArrowUpRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Edit,
  Trash2,
  Download,
  Share2,
  DollarSign,
  ChevronDown,
  Building2,
  Calendar,
  Upload,
  Image as ImageIcon,
  Sliders,
  Check,
  X,
  Copy,
  Archive,
  ArchiveRestore,
  Wallet,
  MapPin,
  Navigation,
  KeyRound,
  ShieldCheck,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Menu,
  HelpCircle,
} from 'lucide-react';
import { ProductFormModal } from './ProductFormModal';
import { ProductImportModal } from './ProductImportModal';
import { BulkImageZipModal } from './BulkImageZipModal';
import { MissingPhotosUrlModal } from './MissingPhotosUrlModal';
import { HeroSlidesTab } from './tabs/HeroSlidesTab';
import { WalletsTab } from './tabs/WalletsTab';
import { ShippingTab } from './tabs/ShippingTab';
import { CustomizerSettingsTab } from './tabs/CustomizerSettingsTab';
import { CustomersTab } from './tabs/CustomersTab';
import { SuppliersTab } from './tabs/SuppliersTab';
import { PurchasingTab } from './tabs/PurchasingTab';
import { ReturnsTab } from './tabs/ReturnsTab';
import { CouponsTab } from './tabs/CouponsTab';
import { ExpensesTab } from './tabs/ExpensesTab';
import { ReportsTab } from './tabs/ReportsTab';
import { TeamTab } from './tabs/TeamTab';
import { StockCountTab } from './tabs/StockCountTab';
import { DeliveryTab } from './tabs/DeliveryTab';
import { BranchesTab } from './tabs/BranchesTab';
import { OffersTab } from './tabs/OffersTab';
import { PollsTab } from './tabs/PollsTab';
import { MagazineTab } from './tabs/MagazineTab';
import { AdminGuideTab } from './tabs/AdminGuideTab';
import { useApp, AdminTab } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Permission, ROLE_DEFINITIONS } from '../../types/auth';
import { StorageService, LEGACY_DEMO_PRODUCT_IDS } from '../../services/storage';
import { REAL_PRODUCTS_CATALOG } from '../../data/realProductsCatalog';
import { resolveReceiptViewUrl } from '../../services/mediaService';
import { exportWorkbookToXlsx } from '../../utils/excelExport';
import { getOrderStatusLabel, getPaymentMethodLabel } from '../../utils/orderStatus';
import {
  StoreId,
  Order,
  OrderStatus,
  Product,
  Customer,
  Supplier,
  PurchaseOrder,
  StockCountSession,
  ReturnRecord,
  DeliveryRecord,
  Coupon,
  Offer,
  Expense,
  User,
  AppSettings,
} from '../../types';

export const AdminLayout: React.FC = () => {
  const {
    adminTab,
    setAdminTab,
    currentUser,
    stores,
    settings,
    updateSettings,
    showToast,
    refreshData,
    refreshCounter,
    setSelectedProductForModal,
    formatPrice,
    confirmAction,
  } = useApp();

  const { can, role, realRole, isAuthenticated, userProfile } = useAuth();

  const [selectedAdminStore, setSelectedAdminStore] = useState<StoreId | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('all');
  const [productsPage, setProductsPage] = useState<number>(1);
  const [movementsLimit, setMovementsLimit] = useState<number>(25);
  const [isAdminMenuOpen, setIsAdminMenuOpen] = useState<boolean>(false);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);
  const [isLoadingReceipt, setIsLoadingReceipt] = useState<boolean>(false);

  const handleOpenReceipt = async (rawRef: string) => {
    setIsLoadingReceipt(true);
    try {
      const signedOrSafeUrl = await resolveReceiptViewUrl(rawRef);
      if (!signedOrSafeUrl) {
        showToast({ type: 'error', title: 'تعذر فتح صورة الإيصال', message: 'الرابط غير صالح أو ليست لديك صلاحية الوصول' });
        return;
      }
      setReceiptModalUrl(signedOrSafeUrl);
    } catch {
      showToast({ type: 'error', title: 'تعذر تحميل صورة الإيصال' });
    } finally {
      setIsLoadingReceipt(false);
    }
  };

  const [isPublishingPreparedCatalog, setIsPublishingPreparedCatalog] = useState<boolean>(false);
  const [catalogPublishProgress, setCatalogPublishProgress] = useState<{ done: number; total: number } | null>(null);

  // Load live data from StorageService
  const allProductsUnfiltered = useMemo(() => StorageService.getProducts(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts({ storeId: selectedAdminStore === 'all' ? undefined : selectedAdminStore }), [selectedAdminStore, refreshCounter]);

  const preparedCatalogStatus = useMemo(() => {
    const existingIds = new Set(allProductsUnfiltered.map((p) => p.id));
    const missingPrepared = REAL_PRODUCTS_CATALOG.filter((p) => !existingIds.has(p.id)).length;
    const remainingDemo = LEGACY_DEMO_PRODUCT_IDS.filter((id) => existingIds.has(id)).length;
    return {
      totalPrepared: REAL_PRODUCTS_CATALOG.length,
      missingPrepared,
      remainingDemo,
      needsSync: missingPrepared > 0 || remainingDemo > 0,
    };
  }, [allProductsUnfiltered]);

  const handlePublishPreparedCatalog = async () => {
    if (isPublishingPreparedCatalog) return;
    setIsPublishingPreparedCatalog(true);
    setCatalogPublishProgress({ done: 0, total: REAL_PRODUCTS_CATALOG.length });
    try {
      const actorName = userProfile?.displayName || currentUser.name || 'المالك';
      const res = await StorageService.publishPreparedCatalogToCloud(actorName, (done, total) => {
        setCatalogPublishProgress({ done, total });
      });
      if (res.ok) {
        refreshData();
        showToast({
          type: 'success',
          title: `تم نشر جميع الـ ${res.count} منتجاً في موقعك بنجاح!`,
          message: 'تم حذف المنتجات التجريبية القديمة وتفعيل جميع المنتجات الحقيقية الآن.',
        });
      } else {
        showToast({
          type: 'error',
          title: 'تعذر إتمام رفع المنتجات',
          message: res.error || 'تأكد من اتصالك بالإنترنت وتسجيل الدخول بحساب المالك ثم أعد المحاولة.',
        });
      }
    } finally {
      setIsPublishingPreparedCatalog(false);
      setCatalogPublishProgress(null);
    }
  };

  const productsNeedingPhotosCount = useMemo(
    () =>
      allProductsUnfiltered.filter(
        (p) => p.status === 'active' && (!p.mainImage || p.mainImage.startsWith('/assets/images/store_'))
      ).length,
    [allProductsUnfiltered]
  );

  const renderPreparedCatalogBanner = () => {
    if (!can('products.create')) return null;

    if (preparedCatalogStatus.needsSync) {
      const pct = catalogPublishProgress
        ? Math.round((catalogPublishProgress.done / Math.max(1, catalogPublishProgress.total)) * 100)
        : 0;
      return (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-emerald-950/80 via-zinc-900 to-zinc-900 border border-emerald-500/40 shadow-lg space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-white">
                  الكتالوج الحقيقي جاهز للنشر ({preparedCatalogStatus.totalPrepared} منتجاً منظفاً ومصنفاً)
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  اضغط الزر التالي مرة واحدة فقط لحذف المنتجات التجريبية القديمة ({preparedCatalogStatus.remainingDemo}) ورفع جميع الـ {preparedCatalogStatus.totalPrepared} منتجاً حقيقياً مباشرة إلى قاعدة بيانات موقعك دون أي خطوات تقنية.
                </p>
              </div>
            </div>

            <button
              onClick={handlePublishPreparedCatalog}
              disabled={isPublishingPreparedCatalog}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>
                {isPublishingPreparedCatalog
                  ? `جاري الرفع (${catalogPublishProgress?.done || 0} / ${preparedCatalogStatus.totalPrepared})...`
                  : `رفع الـ ${preparedCatalogStatus.totalPrepared} منتجاً للموقع الآن`}
              </span>
            </button>
          </div>

          {isPublishingPreparedCatalog && catalogPublishProgress && (
            <div className="space-y-1.5">
              <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] font-bold text-emerald-400">
                جاري حفظ المنتجات في قاعدة بيانات المتجر... ({pct}%) — يرجى عدم إغلاق الصفحة لثوانٍ.
              </p>
            </div>
          )}
        </div>
      );
    }

    if (productsNeedingPhotosCount > 0) {
      return (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-indigo-950/70 via-zinc-900 to-zinc-900 border border-indigo-500/40 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-black text-white">
                لديك {productsNeedingPhotosCount} منتجاً بانتظار صوره الحقيقية
              </h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                يمكنك رفع ملفات ZIP للصور، أو نسخ قائمة المنتجات بلا صور ولصق روابط صورها مباشرةً دون المساس بأي صورة مرفوعة.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setIsMissingPhotosModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20 transition"
            >
              <Copy className="w-4 h-4" />
              <span>قائمة بلا صور / روابط ({productsNeedingPhotosCount})</span>
            </button>
            <button
              onClick={() => setIsBulkImageZipModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition"
            >
              <ImageIcon className="w-4 h-4" />
              <span>رفع صور (ZIP)</span>
            </button>
          </div>
        </div>
      );
    }

    return null;
  };
  const orders = useMemo(() => StorageService.getOrders(), [refreshCounter]);
  const invoices = useMemo(() => StorageService.getInvoices({ storeId: selectedAdminStore === 'all' ? undefined : selectedAdminStore }), [selectedAdminStore, refreshCounter]);
  const customers = useMemo(() => StorageService.getCustomers(), [refreshCounter]);
  const suppliers = useMemo(() => StorageService.getSuppliers(), [refreshCounter]);
  const purchaseOrders = useMemo(() => StorageService.getPurchaseOrders(selectedAdminStore === 'all' ? undefined : selectedAdminStore), [selectedAdminStore, refreshCounter]);
  const stockCounts = useMemo(() => StorageService.getStockCounts(selectedAdminStore === 'all' ? undefined : selectedAdminStore), [selectedAdminStore, refreshCounter]);
  const returns = useMemo(() => StorageService.getReturns(), [refreshCounter]);
  const deliveries = useMemo(() => StorageService.getDeliveries(), [refreshCounter]);
  const coupons = useMemo(() => StorageService.getCoupons(), [refreshCounter]);
  const offers = useMemo(() => StorageService.getOffers(), [refreshCounter]);
  const expenses = useMemo(() => StorageService.getExpenses(selectedAdminStore === 'all' ? undefined : selectedAdminStore), [selectedAdminStore, refreshCounter]);
  const auditLogs = useMemo(() => StorageService.getAuditLogs(), [refreshCounter]);
  const users = useMemo(() => StorageService.getUsers(), [refreshCounter]);
  const categories = useMemo(() => StorageService.getCategories(), [refreshCounter]);
  const movements = useMemo(() => StorageService.getInventoryMovements(), [refreshCounter]);

  // Date-filtered Command Center Analytics Calculations
  const matchesDateFilter = (iso: string) => {
    if (dateFilter === 'all') return true;
    const todayStr = new Date().toISOString().split('T')[0];
    if (dateFilter === 'today') return iso.startsWith(todayStr);
    const ts = new Date(iso).getTime();
    if (Number.isNaN(ts)) return false;
    const diffDays = (Date.now() - ts) / 86400000;
    if (dateFilter === 'week') return diffDays <= 7;
    if (dateFilter === 'month') return diffDays <= 30;
    return true;
  };

  const filteredDashboardInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'completed' && matchesDateFilter(i.createdAt)),
    [invoices, dateFilter]
  );
  const filteredDashboardOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'cancelled' &&
          matchesDateFilter(o.createdAt) &&
          (selectedAdminStore === 'all' || o.items.some((it) => it.storeId === selectedAdminStore))
      ),
    [orders, dateFilter, selectedAdminStore]
  );

  const totalPosSales = filteredDashboardInvoices.reduce((sum, i) => sum + i.total, 0);
  const totalOnlineSales = filteredDashboardOrders.reduce((sum, o) => sum + o.total, 0);
  const grandSales = totalPosSales + totalOnlineSales;
  const lowStockProducts = products.filter(p => p.stock <= p.minStockThreshold);

  // Product Filter & Search states
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | 'active' | 'draft' | 'archived'>('all');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'low' | 'out'>('all');

  useEffect(() => {
    setProductsPage(1);
  }, [productSearchQuery, productStatusFilter, productStockFilter, selectedAdminStore]);

  // Product Modal state
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  const [isImportProductsModalOpen, setIsImportProductsModalOpen] = useState(false);
  const [isBulkImageZipModalOpen, setIsBulkImageZipModalOpen] = useState(false);
  const [isMissingPhotosModalOpen, setIsMissingPhotosModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // New Purchase Order Modal state
  const [isNewPoModalOpen, setIsNewPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState<string>('');
  const [poProductId, setPoProductId] = useState<string>('');
  const [poQty, setPoQty] = useState<number>(20);
  const [poCost, setPoCost] = useState<number>(50);

  // Manual Stock Adjustment state
  const [adjustProductId, setAdjustProductId] = useState<string>('');
  const [adjustQty, setAdjustQty] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState<string>('تسوية مخزون يدوية');

  // Grouped Main Menu Definition (Organized by Operational Domain)
  const menuGroups: {
    id: string;
    title: string;
    items: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[];
  }[] = [
    {
      id: 'sales',
      title: 'الرئيسية والمبيعات',
      items: [
        { id: 'command_center', label: 'مركز القيادة', icon: LayoutDashboard },
        { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingCart, badge: orders.filter(o => o.status === 'pending').length },
        { id: 'delivery', label: 'شحنات التوصيل', icon: Truck },
        { id: 'returns', label: 'المرتجعات', icon: RotateCcw },
        { id: 'customers', label: 'العملاء CRM', icon: Users },
      ],
    },
    {
      id: 'catalog',
      title: 'الكتالوج والمخزون',
      items: [
        { id: 'products', label: 'المنتجات والأسعار', icon: Package },
        { id: 'inventory', label: 'المخزون والحركات', icon: Boxes, badge: lowStockProducts.length },
        { id: 'stock_count', label: 'الجرد والتسوية', icon: ClipboardCheck },
        { id: 'branches', label: 'الفروع والتحويلات', icon: Building2 },
        { id: 'suppliers', label: 'الموردين', icon: Building2 },
        { id: 'purchasing', label: 'أوامر التوريد PO', icon: Receipt },
      ],
    },
    {
      id: 'marketing',
      title: 'التسويق والمحتوى',
      items: [
        { id: 'hero_slides', label: 'السلايدر والبنرات', icon: ImageIcon },
        { id: 'offers', label: 'العروض الإعلانية', icon: Sparkles },
        { id: 'coupons', label: 'كوبونات الخصم', icon: Tag },
        { id: 'polls', label: 'استطلاعات الرأي', icon: BarChart3 },
        { id: 'magazine', label: 'مجلة عالم الباشا', icon: BookOpen },
      ],
    },
    {
      id: 'finance',
      title: 'المالية والتوصيل',
      items: [
        { id: 'reports', label: 'التقارير المالية', icon: FileBarChart },
        { id: 'expenses', label: 'المصروفات', icon: DollarSign },
        { id: 'wallets', label: 'المحافظ الرقمية والدفع', icon: Wallet },
        { id: 'shipping', label: 'مناطق التوصيل (عدن)', icon: MapPin },
      ],
    },
    {
      id: 'system',
      title: 'الإعدادات والدليل',
      items: [
        { id: 'settings', label: 'الهوية وتخصيص المتجر', icon: Settings },
        { id: 'team', label: 'الصلاحيات والتدقيق', icon: ShieldAlert },
        { id: 'guide', label: 'دليل الاستخدام والصور', icon: HelpCircle },
      ],
    },
  ];

  // Map each tab to its required granular permission
  const tabPermissions: Record<string, Permission> = useMemo(() => ({
    command_center: 'reports.financial',
    orders: 'orders.view',
    products: 'products.view',
    inventory: 'inventory.view',
    branches: 'inventory.view',
    stock_count: 'inventory.stock_count',
    customers: 'customers.view',
    suppliers: 'admin.access',
    purchasing: 'admin.access',
    returns: 'orders.manage',
    delivery: 'delivery.view',
    shipping: 'settings.manage',
    wallets: 'reports.financial',
    hero_slides: 'settings.manage',
    coupons: 'coupons.manage',
    offers: 'coupons.manage',
    polls: 'coupons.manage',
    magazine: 'settings.manage',
    expenses: 'reports.financial',
    reports: 'reports.financial',
    team: 'team.view',
    settings: 'settings.manage',
    guide: 'admin.access',
  }), []);

  const canAccessAdminSection = (tabId: AdminTab) => {
    if (tabId === 'guide') {
      return can('admin.access') || can('inventory.view') || can('delivery.view');
    }
    return can(tabPermissions[tabId] || 'admin.access');
  };

  const visibleMenuGroups = useMemo(() => {
    return menuGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessAdminSection(item.id)),
      }))
      .filter((group) => group.items.length > 0);
  }, [orders, lowStockProducts.length, can]);

  const visibleTabs = useMemo(() => {
    return visibleMenuGroups.flatMap((g) => g.items);
  }, [visibleMenuGroups]);

  const activeGroupAndTab = useMemo(() => {
    for (const g of visibleMenuGroups) {
      const found = g.items.find((i) => i.id === adminTab);
      if (found) return { groupTitle: g.title, tabLabel: found.label };
    }
    return { groupTitle: 'لوحة التحكم', tabLabel: 'القسم الحالي' };
  }, [visibleMenuGroups, adminTab]);

  // Keep active adminTab strictly within role's visibleTabs (also handles Owner UI preview switch)
  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.id === adminTab)) {
      setAdminTab(visibleTabs[0].id as AdminTab);
    }
  }, [visibleTabs, adminTab, setAdminTab]);

  // Helper handlers
  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!can('admin.access')) {
      showToast({ type: 'error', title: 'غير مصرح لك بإصدار أوامر الشراء' });
      return;
    }
    const sup = suppliers.find(s => s.id === poSupplierId) || suppliers[0];
    const prod = products.find(p => p.id === poProductId) || products[0];
    if (!sup || !prod) return;

    StorageService.createPurchaseOrder({
      supplierId: sup.id,
      supplierName: sup.name,
      storeId: prod.storeId,
      items: [{
        productId: prod.id,
        productName: prod.nameAr,
        quantity: poQty,
        cost: poCost,
        receivedQty: 0,
      }],
      totalCost: poQty * poCost,
      status: 'ordered',
      paidAmount: 0,
      remainingAmount: poQty * poCost,
      notes: 'طلب توريد من مركز القيادة',
    });

    setIsNewPoModalOpen(false);
    refreshData();
    showToast({ type: 'success', title: 'تم إصدار أمر الشراء بنجاح' });
  };

  const handleReceivePO = (poId: string) => {
    if (!can('admin.access')) {
      showToast({ type: 'error', title: 'غير مصرح لك باستلام أوامر الشراء' });
      return;
    }
    StorageService.receivePurchaseOrder(poId, currentUser.name);
    refreshData();
    showToast({ type: 'success', title: 'تم استلام وتخزين أمر الشراء بنجاح' });
  };

  const handleManualStockAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!can('inventory.adjust')) {
      showToast({ type: 'error', title: 'غير مصرح لك بتعديل المخزون' });
      return;
    }
    if (!adjustProductId) return;
    StorageService.adjustProductStock(
      adjustProductId,
      adjustQty,
      'adjustment',
      adjustReason,
      userProfile?.displayName || currentUser.name
    );
    setAdjustProductId('');
    refreshData();
    showToast({ type: 'success', title: 'تم تعديل كمية المخزون وتسجيل الحركة' });
  };

  const handleStartStockCount = () => {
    if (!can('inventory.stock_count')) return;
    const sId = selectedAdminStore === 'all' ? 'shisha' : selectedAdminStore;
    const session = StorageService.startStockCount(sId, userProfile?.displayName || currentUser.name);
    refreshData();
    showToast({ type: 'success', title: `تم فتح جلسة جرد برقم: ${session.sessionNumber}` });
  };

  const handleReconcileStockCount = (sessionId: string) => {
    if (!can('inventory.stock_count')) return;
    StorageService.reconcileStockCount(sessionId, userProfile?.displayName || currentUser.name);
    refreshData();
    showToast({ type: 'success', title: 'تم اعتماد الجرد وتسوية الفروقات المخزنية' });
  };

  const handleResetDemoData = () => {
    if (realRole !== 'owner') {
      showToast({ type: 'error', title: 'فقط مالك النظام يمكنه استعادة البيانات الافتراضية' });
      return;
    }
    confirmAction({
      title: 'استعادة البيانات الافتراضية',
      message: 'هل أنت متأكد من رغبتك في إعادة تعيين كافة البيانات إلى الحالة الافتراضية؟',
      confirmLabel: 'استعادة الآن',
      variant: 'danger',
      onConfirm: () => {
        StorageService.resetToDefaults();
        refreshData();
        showToast({ type: 'info', title: 'تمت استعادة البيانات الافتراضية بنجاح' });
      },
    });
  };

  // Top-level RBAC Access Guard
  if (!can('admin.access') && !can('inventory.view') && !can('delivery.view')) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-950 text-white min-h-[60vh]">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4 shadow-xl">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black mb-2">غير مصرح لك بالوصول إلى لوحة الإدارة</h2>
        <p className="text-sm text-zinc-400 max-w-md mb-6 leading-relaxed">
          {isAuthenticated
            ? `دورك الحالي (${role || 'غير محدد'}) لا يملك صلاحيات الوصول الإدارية. يرجى مراجعة إدارة النظام لتعيين دور مناسب.`
            : 'يجب تسجيل الدخول بحساب مصرح له (مالك، مدير، مسؤول مستودع، مندوب) للوصول إلى لوحة التحكم.'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-8.5rem)] md:min-h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex text-right font-sans pb-20 md:pb-0">
      {/* Grouped Sidebar Navigation (Desktop) */}
      <aside className="w-68 border-l border-zinc-800 bg-zinc-900/95 flex flex-col justify-between shrink-0 hidden md:flex">
        <div className="p-3 space-y-4 overflow-y-auto">
          {/* Active Store Filter */}
          <div className="px-1">
            <label className="text-[11px] font-bold text-zinc-400 block mb-1.5">المتجر المستهدف:</label>
            <select
              value={selectedAdminStore}
              onChange={(e) => setSelectedAdminStore(e.target.value as StoreId | 'all')}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-2.5 py-2 text-xs text-white font-bold focus:outline-none focus:border-pink-500"
            >
              <option value="all">جميع المتاجر الخمسة (موحد)</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.nameAr}</option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {visibleMenuGroups.map((group) => (
              <div key={group.id} className="space-y-1">
                <p className="px-2.5 text-[11px] font-black text-pink-400/90 border-b border-zinc-800/80 pb-1">
                  {group.title}
                </p>
                <div className="space-y-0.5 pt-0.5">
                  {group.items.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = adminTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setAdminTab(tab.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                          isActive
                            ? 'bg-pink-600 text-white font-extrabold shadow-md shadow-pink-600/20'
                            : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{tab.label}</span>
                        </div>
                        {tab.badge !== undefined && tab.badge > 0 && (
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                            isActive ? 'bg-black/40 text-white' : 'bg-pink-500/20 text-pink-400'
                          }`}>
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* User Badge in Sidebar */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-white">{userProfile?.displayName || currentUser.name}</p>
              <p className="text-[10px] text-pink-400">{role ? ROLE_DEFINITIONS[role]?.labelAr : 'غير مصرح'}</p>
            </div>
            {realRole === 'owner' && (
              <button
                onClick={handleResetDemoData}
                className="text-[10px] text-zinc-500 hover:text-rose-400"
                title="إعادة ضبط البيانات للتجربة"
              >
                استعادة Demo
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Admin Main Menu Drawer */}
      {isAdminMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-start">
          <div
            onClick={() => setIsAdminMenuOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-[84vw] max-w-xs h-full bg-zinc-900 border-l border-zinc-800 flex flex-col justify-between overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/70">
              <div>
                <h2 className="text-sm font-black text-white">القائمة الرئيسية للإدارة</h2>
                <p className="text-[10px] text-pink-400 font-semibold">اختر القسم المطلوب</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminMenuOpen(false)}
                className="p-2 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {visibleMenuGroups.map((group) => (
                <div key={group.id} className="space-y-1">
                  <p className="px-2.5 text-[11px] font-black text-pink-400 border-b border-zinc-800 pb-1">
                    {group.title}
                  </p>
                  <div className="space-y-1 pt-0.5">
                    {group.items.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = adminTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => {
                            setAdminTab(tab.id);
                            setIsAdminMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                            isActive
                              ? 'bg-pink-600 text-white font-extrabold'
                              : 'text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{tab.label}</span>
                          </div>
                          {tab.badge !== undefined && tab.badge > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                              isActive ? 'bg-black/40 text-white' : 'bg-pink-500/20 text-pink-400'
                            }`}>
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-zinc-950">
        {/* Clean Top Control Bar with Main Menu Button (Mobile), Breadcrumb, Guide Shortcut & Store Selector */}
        <div className="p-3 sm:px-6 bg-zinc-900/95 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0 backdrop-blur">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsAdminMenuOpen(true)}
              className="md:hidden px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition"
            >
              <Menu className="w-4 h-4" />
              <span>القائمة الرئيسية</span>
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-zinc-400 hidden sm:inline truncate">{activeGroupAndTab.groupTitle}</span>
              <span className="text-zinc-600 hidden sm:inline">/</span>
              <span className="font-black text-white truncate">{activeGroupAndTab.tabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {adminTab !== 'guide' && (
              <button
                type="button"
                onClick={() => setAdminTab('guide')}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-pink-400 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>دليل الاستخدام</span>
              </button>
            )}

            <select
              value={selectedAdminStore}
              onChange={(e) => setSelectedAdminStore(e.target.value as StoreId | 'all')}
              className="bg-zinc-800 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-500 font-bold"
            >
              <option value="all">جميع المتاجر (5)</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.nameAr}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1">
          {!canAccessAdminSection(adminTab) && (
            <div className="p-10 rounded-3xl bg-zinc-900 border border-rose-500/30 text-center space-y-3">
              <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
              <h2 className="text-lg font-black text-white">غير مصرح لك بعرض هذا القسم</h2>
              <p className="text-xs text-zinc-400">
                دورك الحالي ({role ? ROLE_DEFINITIONS[role]?.labelAr : 'غير محدد'}) لا يملك صلاحية الوصول إلى هذه الشاشة.
              </p>
            </div>
          )}
          {canAccessAdminSection(adminTab) && (
          <>
          {/* 1. COMMAND CENTER DASHBOARD */}
          {adminTab === 'command_center' && (
            <div className="space-y-6">
              {renderPreparedCatalogBanner()}
              {/* Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">مركز القيادة والتشغيل الموحد</h1>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    متابعة حية وشاملة لمبيعات المتاجر الخمسة ونقاط البيع والمخزون
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 text-xs">
                    {(['today', 'week', 'month', 'all'] as const).map((d) => (
                      <button
                        key={d}
                        onClick={() => setDateFilter(d)}
                        className={`px-3 py-1 rounded-lg font-bold transition ${
                          dateFilter === d ? 'bg-pink-600 text-white shadow' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {d === 'today' && 'اليوم'}
                        {d === 'week' && 'الأسبوع'}
                        {d === 'month' && 'الشهر'}
                        {d === 'all' && 'الكل'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* KPI Cards Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Revenue */}
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-xs font-semibold">إجمالي المبيعات الموحدة</span>
                    <DollarSign className="w-4 h-4 text-pink-400" />
                  </div>
                  <div className="mt-3">
                    <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                      {formatPrice(grandSales)}
                    </span>
                    <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                      <TrendingUp className="w-3 h-3" />
                      <span>POS ({formatPrice(totalPosSales)}) + أونلاين ({formatPrice(totalOnlineSales)})</span>
                    </p>
                  </div>
                </div>

                {/* Orders Count */}
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-xs font-semibold">الطلبات والفواتير</span>
                    <ShoppingCart className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black text-white tabular-nums">
                      {filteredDashboardOrders.length + filteredDashboardInvoices.length}
                    </span>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {filteredDashboardOrders.length} طلبات متجر · {filteredDashboardInvoices.length} فواتير كاشير
                    </p>
                  </div>
                </div>

                {/* Low Stock Alerts */}
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-xs font-semibold">تنبيهات انخفاض المخزون</span>
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="mt-3">
                    <span className={`text-2xl font-black tabular-nums ${lowStockProducts.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {lowStockProducts.length} <span className="text-xs font-normal text-zinc-400">أصناف</span>
                    </span>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {lowStockProducts.length > 0 ? 'تحتاج توريد فوري من الموردين' : 'المخزون آمن بكافة الأقسام'}
                    </p>
                  </div>
                </div>

                {/* Customers Count */}
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-xs font-semibold">العملاء وقاعدة البيانات</span>
                    <Users className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black text-white tabular-nums">
                      {customers.length} <span className="text-xs font-normal text-zinc-400">عميل</span>
                    </span>
                    <p className="text-[10px] text-purple-400 mt-1 font-semibold">
                      {customers.filter(c => c.tier === 'vip').length} عملاء كبار الشخصيات (VIP)
                    </p>
                  </div>
                </div>
              </div>

              {/* 5 Stores Performance Distribution (POS + Online Combined) */}
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <h3 className="text-sm font-bold text-white">توزيع الأداء ومبيعات الأقسام الخمسة (كاشير + أونلاين)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {stores.map((s) => {
                    const storeInvoices = filteredDashboardInvoices.filter((i) => i.storeId === s.id);
                    const posSum = storeInvoices.reduce((sum, i) => sum + i.total, 0);
                    const onlineSum = filteredDashboardOrders.reduce((sum, o) => {
                      const itemsForStore = o.items.filter((it) => it.storeId === s.id);
                      return sum + itemsForStore.reduce((iSum, it) => iSum + it.totalPrice, 0);
                    }, 0);
                    const storeSales = posSum + onlineSum;

                    return (
                      <div
                        key={s.id}
                        className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{s.nameAr}</span>
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: s.accentColor }}
                          />
                        </div>
                        <p className="text-base font-black text-pink-400 tabular-nums">
                          {formatPrice(storeSales)}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          POS: {storeInvoices.length} · أونلاين: {formatPrice(onlineSum)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Orders & Live Shifts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Orders */}
                <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">أحدث طلبات المتجر الإلكتروني</h3>
                    <button
                      onClick={() => setAdminTab('orders')}
                      className="text-xs text-pink-400 hover:underline"
                    >
                      عرض الكل ({orders.length})
                    </button>
                  </div>

                  <div className="space-y-2">
                    {orders.slice(0, 4).map((o) => (
                      <div
                        key={o.id}
                        className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white">{o.orderNumber}</span>
                            <span className="text-zinc-400">· {o.customerName}</span>
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-0.5">{o.customerCity} - {o.items.length} أصناف</p>
                        </div>
                        <div className="text-left">
                          <span className="font-black text-pink-400">{formatPrice(o.total)}</span>
                          <span className="block text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 mt-1">
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Audit Activity Stream */}
                <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">سجل العمليات والرقابة (Audit Log)</h3>
                    <span className="text-xs text-zinc-500">مراقبة حية</span>
                  </div>

                  <div className="space-y-2">
                    {auditLogs.slice(0, 4).map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-zinc-200">{log.action}</span>
                          <span className="text-[10px] text-zinc-500 font-mono">{log.time}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          بواسطة: <strong className="text-pink-400">{log.userName}</strong> ({log.userRole})
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. ORDERS MANAGEMENT */}
          {adminTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">إدارة دورة حياة الطلبات</h1>
                  <p className="text-xs text-zinc-400">
                    متابعة وتأكيد وتجهيز وتسليم الطلبات مع خط زمني متكامل
                  </p>
                </div>
                <button
                  onClick={() => {
                    const today = new Date().toISOString().split('T')[0];
                    exportWorkbookToXlsx(`albasha-orders-${today}.xlsx`, [
                      {
                        name: 'الطلبات الإلكترونية',
                        rows: orders.map((o) => ({
                          'رقم الطلب': o.orderNumber,
                          'العميل': o.customerName,
                          'الهاتف': o.customerPhone,
                          'المدينة': o.customerCity,
                          'المنطقة': o.customerArea || '',
                          'الحالة': getOrderStatusLabel(o.status),
                          'طريقة الدفع': getPaymentMethodLabel(o.paymentMethod),
                          'الشحن': o.shippingFee || 0,
                          'الخصم': o.discount || 0,
                          'الإجمالي': o.total || 0,
                          'التاريخ': o.createdAt ? new Date(o.createdAt).toLocaleDateString('ar-YE') : '',
                        })),
                      },
                    ]);
                    showToast({ type: 'success', title: 'تم تصدير قائمة الطلبات إلى Excel' });
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 font-bold text-xs transition"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>تصدير Excel</span>
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="py-20 text-center text-zinc-500">
                  <ShoppingCart className="w-12 h-12 mx-auto text-zinc-700 mb-2" />
                  <p className="text-sm font-bold">لا توجد طلبات مسجلة بعد</p>
                  <p className="text-xs">سيظهر أي طلب يجريه العميل من المتجر هنا فورًا</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="text-base font-mono font-black text-pink-400">{order.orderNumber}</span>
                            <span className="text-xs font-bold text-white">{order.customerName}</span>
                            <span className="text-xs text-zinc-400 font-mono">({order.customerPhone})</span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">
                            العنوان: {order.customerCity} - {order.customerAddress}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white tabular-nums">{formatPrice(order.total)}</span>
                          {/* Status Stepper Dropdown */}
                          <select
                            value={order.status}
                            disabled={!can('orders.manage') && !can('orders.delivery_status')}
                            onChange={(e) => {
                              if (!can('orders.manage') && !can('orders.delivery_status')) return;
                              StorageService.updateOrderStatus(order.id, e.target.value as OrderStatus, userProfile?.displayName || currentUser.name);
                              refreshData();
                              showToast({ type: 'success', title: `تم تحديث حالة الطلب إلى: ${e.target.value}` });
                            }}
                            className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none font-bold disabled:opacity-50"
                          >
                            <option value="pending">قيد التأكيد (Pending)</option>
                            <option value="confirmed">مؤكد (Confirmed)</option>
                            <option value="preparing">قيد التجهيز (Preparing)</option>
                            <option value="ready">جاهز للشحن (Ready)</option>
                            <option value="out_for_delivery">خرج للتوصيل (Out)</option>
                            <option value="delivered">تم التسليم (Delivered)</option>
                            <option value="cancelled">إلغاء الطلب (Cancelled)</option>
                          </select>
                        </div>
                      </div>

                      {/* Payment Proof Verification + GPS + Delivery OTP Bar */}
                      {(order.transferReference || order.transferReceiptUrl || order.customerLocation?.mapsUrl || order.deliveryOtp) && (
                        <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex flex-wrap items-center gap-3">
                            {order.walletName && (
                              <span className="text-zinc-300">
                                المحفظة: <strong className="text-pink-400">{order.walletName}</strong>
                              </span>
                            )}
                            {order.transferReference && (
                              <span className="text-zinc-300 font-mono">
                                المرجع: <strong className="text-cyan-400">{order.transferReference}</strong>
                              </span>
                            )}
                            {order.transferReceiptUrl && (
                              <button
                                type="button"
                                disabled={isLoadingReceipt}
                                onClick={() => handleOpenReceipt(order.transferReceiptUrl!)}
                                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-pink-300 font-bold disabled:opacity-50"
                              >
                                {isLoadingReceipt ? 'جارٍ التحميل...' : 'عرض صورة الإيصال'}
                              </button>
                            )}
                            {order.customerLocation?.mapsUrl && (
                              <a
                                href={order.customerLocation.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold flex items-center gap-1"
                              >
                                <Navigation className="w-3 h-3" />
                                <span>موقع GPS</span>
                              </a>
                            )}
                            {order.deliveryOtp && (
                              <span className="px-2 py-0.5 rounded bg-zinc-800 text-emerald-300 font-mono font-bold flex items-center gap-1">
                                <KeyRound className="w-3 h-3" />
                                OTP: {order.deliveryOtp}
                              </span>
                            )}
                          </div>

                          {order.paymentVerificationStatus === 'pending_review' && can('orders.manage') && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  StorageService.verifyOrderPayment(order.id, 'verified', userProfile?.displayName || currentUser.name);
                                  refreshData();
                                  showToast({ type: 'success', title: `تم اعتماد الدفع للطلب ${order.orderNumber}` });
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>اعتماد الحوالة</span>
                              </button>
                              <button
                                onClick={() => {
                                  StorageService.verifyOrderPayment(order.id, 'rejected', userProfile?.displayName || currentUser.name);
                                  refreshData();
                                  showToast({ type: 'warning', title: `تم رفض إثبات الدفع للطلب ${order.orderNumber}` });
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 font-bold flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رفض</span>
                              </button>
                            </div>
                          )}

                          {order.paymentVerificationStatus === 'verified' && (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 font-bold">
                              تم اعتماد الدفع ✓
                            </span>
                          )}
                          {order.paymentVerificationStatus === 'rejected' && (
                            <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 font-bold">
                              الحوالة مرفوضة ✗
                            </span>
                          )}
                        </div>
                      )}

                      {/* Items */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {item.image && <img src={item.image} alt={item.nameAr} className="w-8 h-8 rounded object-cover" />}
                              <span>{item.nameAr}</span>
                            </div>
                            <span className="font-mono text-zinc-400">{item.quantity} × {formatPrice(item.unitPrice)}</span>
                          </div>
                        ))}
                      </div>

                      {/* Timeline Events */}
                      {order.timeline && order.timeline.length > 0 && (
                        <div className="pt-2 border-t border-zinc-800/80">
                          <span className="text-[11px] font-bold text-zinc-500 block mb-1">الخط الزمني للحالات:</span>
                          <div className="flex flex-wrap gap-2 text-[10px]">
                            {order.timeline.map((ev, i) => (
                              <div key={i} className="px-2.5 py-1 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">
                                <strong>{ev.status}</strong> · {new Date(ev.timestamp).toLocaleTimeString('ar-SA')} ({ev.userName})
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. PRODUCTS & PRICING */}
          {adminTab === 'products' && (
            <div className="space-y-6">
              {renderPreparedCatalogBanner()}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">إدارة المنتجات والتسعير الموحد</h1>
                  <p className="text-xs text-zinc-400">
                    إدارة شاملة لكتالوج الأقسام الخمسة · رفع صور حقيقية · إدارة الخيارات (Variants) والمخزون والباركود
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      const today = new Date().toISOString().split('T')[0];
                      exportWorkbookToXlsx(`albasha-products-${today}.xlsx`, [
                        {
                          name: 'المنتجات',
                          rows: products.map((p) => ({
                            'الاسم': p.nameAr,
                            'القسم': stores.find((s) => s.id === p.storeId)?.nameAr || p.storeId,
                            'SKU': p.sku || '',
                            'الباركود': p.barcode || '',
                            'الماركة': p.brand || '',
                            'سعر البيع': p.sellingPrice || 0,
                            'سعر التكلفة': p.costPrice || 0,
                            'المخزون': p.stock || 0,
                            'الوحدة': p.unit || '',
                            'الحالة': p.status === 'active' ? 'نشط' : 'مؤرشف',
                          })),
                        },
                      ]);
                      showToast({ type: 'success', title: 'تم تصدير كتالوج المنتجات إلى Excel' });
                    }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 font-bold text-xs transition"
                  >
                    <Download className="w-4 h-4 text-emerald-400" />
                    <span>تصدير Excel</span>
                  </button>
                  {can('products.create') && (
                    <button
                      onClick={() => setIsImportProductsModalOpen(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 font-bold text-xs transition"
                    >
                      <Upload className="w-4 h-4" />
                      <span>استيراد Excel / CSV</span>
                    </button>
                  )}
                  {can('products.create') && (
                    <button
                      onClick={() => setIsBulkImageZipModalOpen(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/40 text-indigo-300 font-bold text-xs transition"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>رفع صور (ZIP)</span>
                    </button>
                  )}
                  {can('products.create') && (
                    <button
                      onClick={() => setIsMissingPhotosModalOpen(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600/15 hover:bg-amber-600/25 border border-amber-500/40 text-amber-300 font-bold text-xs transition"
                    >
                      <Copy className="w-4 h-4" />
                      <span>بلا صور ({productsNeedingPhotosCount})</span>
                    </button>
                  )}
                  {can('products.create') && (
                    <button
                      onClick={() => {
                        setEditingProduct(null);
                        setIsNewProductModalOpen(true);
                      }}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow-lg shadow-pink-500/10 transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة منتج تجاري جديد</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                  {/* Search Input */}
                  <div className="md:col-span-2 relative">
                    <Search className="w-4 h-4 absolute right-3.5 top-3 text-zinc-500" />
                    <input
                      type="text"
                      value={productSearchQuery}
                      onChange={(e) => setProductSearchQuery(e.target.value)}
                      placeholder="بحث بالاسم، الباركود، الكود (SKU)، أو الماركة..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 transition"
                    />
                    {productSearchQuery && (
                      <button
                        onClick={() => setProductSearchQuery('')}
                        className="absolute left-3 top-2.5 text-zinc-500 hover:text-white text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Store Filter */}
                  <div>
                    <select
                      value={selectedAdminStore}
                      onChange={(e) => setSelectedAdminStore(e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="all">كل الأقسام والمتاجر (5)</option>
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>{s.nameAr}</option>
                      ))}
                    </select>
                  </div>

                  {/* Status Filter */}
                  <div>
                    <select
                      value={productStatusFilter}
                      onChange={(e) => setProductStatusFilter(e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="all">كل الحالات</option>
                      <option value="active">نشط بالمتجر (Active)</option>
                      <option value="draft">مسودة غير منشورة (Draft)</option>
                      <option value="archived">مؤرشف (Archived)</option>
                    </select>
                  </div>

                  {/* Stock Alert Filter */}
                  <div>
                    <select
                      value={productStockFilter}
                      onChange={(e) => setProductStockFilter(e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="all">كل حالات المخزون</option>
                      <option value="low">مخزون منخفض (تحت الحد)</option>
                      <option value="out">نفد من المخزون (0)</option>
                    </select>
                  </div>
                </div>

                {/* Quick stats summary */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-400">
                  <div className="flex items-center gap-4">
                    <span>
                      إجمالي المعروض:{' '}
                      <strong className="text-white">
                        {products.filter((p) => {
                          if (selectedAdminStore !== 'all' && p.storeId !== selectedAdminStore) return false;
                          if (productStatusFilter !== 'all' && p.status !== productStatusFilter) return false;
                          if (productStockFilter === 'low' && p.stock > p.minStockThreshold) return false;
                          if (productStockFilter === 'out' && p.stock > 0) return false;
                          if (productSearchQuery.trim()) {
                            const q = productSearchQuery.toLowerCase();
                            const matchBasic = p.nameAr.toLowerCase().includes(q) ||
                              (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
                              p.sku.toLowerCase().includes(q) ||
                              p.barcode.toLowerCase().includes(q) ||
                              p.brand.toLowerCase().includes(q);
                            const matchVariant = p.variants?.some(v => v.sku.toLowerCase().includes(q) || v.barcode.toLowerCase().includes(q) || v.title.toLowerCase().includes(q));
                            if (!matchBasic && !matchVariant) return false;
                          }
                          return true;
                        }).length}
                      </strong>{' '}
                      منتج
                    </span>
                    <span>·</span>
                    <span className="text-pink-400 font-semibold">
                      الأصناف منخفضة المخزون: {products.filter(p => p.stock <= p.minStockThreshold).length}
                    </span>
                  </div>

                  {(productSearchQuery || productStatusFilter !== 'all' || productStockFilter !== 'all') && (
                    <button
                      onClick={() => {
                        setProductSearchQuery('');
                        setProductStatusFilter('all');
                        setProductStockFilter('all');
                        setSelectedAdminStore('all');
                      }}
                      className="text-pink-400 hover:underline"
                    >
                      إعادة ضبط الفلاتر
                    </button>
                  )}
                </div>
              </div>

              {/* Products Table */}
              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden shadow-lg">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 font-bold">
                      <tr>
                        <th className="p-3.5">المنتج</th>
                        <th className="p-3.5">القسم</th>
                        <th className="p-3.5">SKU / الباركود</th>
                        <th className="p-3.5">سعر البيع</th>
                        <th className="p-3.5">التكلفة</th>
                        <th className="p-3.5">المخزون المتوفر</th>
                        <th className="p-3.5">الخيارات</th>
                        <th className="p-3.5">الحالة</th>
                        <th className="p-3.5 text-left">إجراءات التحكم</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {(() => {
                        const filteredProds = products.filter((p) => {
                          if (selectedAdminStore !== 'all' && p.storeId !== selectedAdminStore) return false;
                          if (productStatusFilter !== 'all' && p.status !== productStatusFilter) return false;
                          if (productStockFilter === 'low' && p.stock > p.minStockThreshold) return false;
                          if (productStockFilter === 'out' && p.stock > 0) return false;
                          if (productSearchQuery.trim()) {
                            const q = productSearchQuery.toLowerCase();
                            const matchBasic = p.nameAr.toLowerCase().includes(q) ||
                              (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
                              p.sku.toLowerCase().includes(q) ||
                              p.barcode.toLowerCase().includes(q) ||
                              p.brand.toLowerCase().includes(q);
                            const matchVariant = p.variants?.some(v => v.sku.toLowerCase().includes(q) || v.barcode.toLowerCase().includes(q) || v.title.toLowerCase().includes(q));
                            if (!matchBasic && !matchVariant) return false;
                          }
                          return true;
                        });
                        const pageSize = 20;
                        const paginatedProds = filteredProds.slice((productsPage - 1) * pageSize, productsPage * pageSize);
                        return paginatedProds.map((p) => (
                          <tr key={p.id} className="hover:bg-zinc-800/40 transition">
                            <td className="p-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
                                  <img src={p.mainImage} alt={p.nameAr} className="w-full h-full object-cover" />
                                </div>
                                <div className="space-y-0.5 max-w-[200px] sm:max-w-xs">
                                  <p className="font-extrabold text-white truncate" title={p.nameAr}>
                                    {p.nameAr}
                                  </p>
                                  <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                                    <span>{p.brand}</span>
                                    {p.gallery && p.gallery.length > 1 && (
                                      <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 font-mono text-[9px]">
                                        +{p.gallery.length - 1} صور
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="p-3.5 font-bold text-zinc-300 whitespace-nowrap">
                              {stores.find((s) => s.id === p.storeId)?.nameAr}
                            </td>

                            <td className="p-3.5 font-mono text-zinc-300">
                              <div className="font-bold text-white text-[11px]">{p.sku}</div>
                              <div className="text-[10px] text-zinc-500">{p.barcode}</div>
                            </td>

                            <td className="p-3.5 font-black text-pink-400 font-mono text-sm whitespace-nowrap">
                              {formatPrice(p.sellingPrice)}
                              {p.comparePrice && p.comparePrice > p.sellingPrice && (
                                <span className="block text-[10px] text-zinc-500 line-through">
                                  {formatPrice(p.comparePrice)}
                                </span>
                              )}
                            </td>

                            <td className="p-3.5 font-mono text-zinc-400 whitespace-nowrap">
                              {formatPrice(p.costPrice)}
                            </td>

                            <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-mono font-bold ${
                                  p.stock <= 0
                                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                    : p.stock <= p.minStockThreshold
                                    ? 'bg-pink-500/20 text-pink-400 border border-pink-500/30'
                                    : 'text-emerald-400'
                                }`}
                              >
                                {p.stock} {p.unit}
                              </span>
                            </td>

                            <td className="p-3.5 whitespace-nowrap">
                              {p.variants && p.variants.length > 0 ? (
                                <span className="px-2 py-1 rounded-lg bg-indigo-500/15 text-indigo-400 font-bold text-[10px] border border-indigo-500/30">
                                  {p.variants.length} خيارات
                                </span>
                              ) : (
                                <span className="text-zinc-600 text-[11px]">مفرد</span>
                              )}
                            </td>

                            <td className="p-3.5 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  p.status === 'active'
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : p.status === 'draft'
                                    ? 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {p.status === 'active' ? 'نشط' : p.status === 'draft' ? 'مسودة' : 'مؤرشف'}
                              </span>
                            </td>

                            <td className="p-3.5 text-left whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Edit (Full catalog edit) */}
                                {can('products.edit') && (
                                  <button
                                    onClick={() => {
                                      setEditingProduct(p);
                                      setIsNewProductModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-pink-400 hover:text-white transition"
                                    title="تعديل تفاصيل المنتج"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {/* Stock-only quick edit for Inventory Manager */}
                                {!can('products.edit') && can('products.stock') && (
                                  <button
                                    onClick={() => {
                                      setEditingProduct(p);
                                      setIsNewProductModalOpen(true);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold transition"
                                    title="تعديل كمية المخزون فقط"
                                  >
                                    تعديل المخزون
                                  </button>
                                )}

                                {/* Duplicate */}
                                {can('products.create') && (
                                  <button
                                    onClick={() => {
                                      const copy = StorageService.duplicateProduct(p.id, userProfile?.displayName || currentUser.name);
                                      if (copy) {
                                        refreshData();
                                        showToast({
                                          type: 'success',
                                          title: 'تم نسخ المنتج بنجاح',
                                          message: `تم إنشاء نسخة بـ SKU جديد: ${copy.sku}`,
                                        });
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition"
                                    title="تكرار / نسخ هذا المنتج"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {/* Archive / Restore Toggle */}
                                {can('products.edit') && (
                                  <button
                                    onClick={() => {
                                      const nextStatus = p.status === 'archived' ? 'active' : 'archived';
                                      StorageService.setProductStatus(p.id, nextStatus, userProfile?.displayName || currentUser.name);
                                      refreshData();
                                      showToast({
                                        type: 'info',
                                        title: nextStatus === 'archived' ? 'تمت أرشفة المنتج' : 'تمت استعادة تفعيل المنتج',
                                      });
                                    }}
                                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-rose-400 transition"
                                    title={p.status === 'archived' ? 'إلغاء الأرشفة والتفعيل' : 'أرشفة المنتج'}
                                  >
                                    {p.status === 'archived' ? (
                                      <ArchiveRestore className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Archive className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>

                {/* Products Pagination Bar */}
                {(() => {
                  const totalFiltered = products.filter((p) => {
                    if (selectedAdminStore !== 'all' && p.storeId !== selectedAdminStore) return false;
                    if (productStatusFilter !== 'all' && p.status !== productStatusFilter) return false;
                    if (productStockFilter === 'low' && p.stock > p.minStockThreshold) return false;
                    if (productStockFilter === 'out' && p.stock > 0) return false;
                    if (productSearchQuery.trim()) {
                      const q = productSearchQuery.toLowerCase();
                      const matchBasic = p.nameAr.toLowerCase().includes(q) ||
                        (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
                        p.sku.toLowerCase().includes(q) ||
                        p.barcode.toLowerCase().includes(q) ||
                        p.brand.toLowerCase().includes(q);
                      const matchVariant = p.variants?.some(v => v.sku.toLowerCase().includes(q) || v.barcode.toLowerCase().includes(q) || v.title.toLowerCase().includes(q));
                      if (!matchBasic && !matchVariant) return false;
                    }
                    return true;
                  }).length;
                  const totalPages = Math.max(1, Math.ceil(totalFiltered / 20));
                  if (totalPages <= 1) return null;
                  return (
                    <div className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between text-xs text-zinc-400">
                      <span>صفحة {productsPage} من {totalPages} ({totalFiltered} منتج)</span>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={productsPage <= 1}
                          onClick={() => setProductsPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 disabled:opacity-40 flex items-center gap-1"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                          <span>السابق</span>
                        </button>
                        <button
                          disabled={productsPage >= totalPages}
                          onClick={() => setProductsPage((p) => Math.min(totalPages, p + 1))}
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 disabled:opacity-40 flex items-center gap-1"
                        >
                          <span>التالي</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 4. INVENTORY & MOVEMENTS */}
          {adminTab === 'inventory' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">المخزون وحركات المستودعات</h1>
                  <p className="text-xs text-zinc-400">سجل حركات الأصناف غير القابل للتعديل والتعديل اليدوي</p>
                </div>
              </div>

              {/* Manual Adjust Card */}
              {can('inventory.adjust') && (
                <form onSubmit={handleManualStockAdjust} className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                  <h3 className="text-xs font-bold text-pink-400">تسوية سريعة لكمية صنف في المخزن:</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block text-zinc-400 mb-1">اختر المنتج:</label>
                      <select
                        value={adjustProductId}
                        onChange={(e) => setAdjustProductId(e.target.value)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                        required
                      >
                        <option value="">-- اختر صنفًا --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.nameAr} (الحالي: {p.stock})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">الكمية (+ للإضافة، - للخصم):</label>
                      <input
                        type="number"
                        value={adjustQty}
                        onChange={(e) => setAdjustQty(parseInt(e.target.value) || 0)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">السبب:</label>
                      <input
                        type="text"
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold"
                  >
                    تسجيل حركة المخزون
                  </button>
                </form>
              )}

              {/* Movements History */}
              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div className="p-4 border-b border-zinc-800 font-bold text-xs text-white">
                  سجل حركات المخزون الأخيرة ({movements.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400">
                      <tr>
                        <th className="p-3">المنتج</th>
                        <th className="p-3">نوع الحركة</th>
                        <th className="p-3">الكمية</th>
                        <th className="p-3">قبل / بعد</th>
                        <th className="p-3">السبب</th>
                        <th className="p-3">المستخدم</th>
                        <th className="p-3">التاريخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60 font-mono">
                      {movements.slice(0, movementsLimit).map((m) => (
                        <tr key={m.id} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-sans font-bold text-white">{m.productName}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] ${
                              m.quantity > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                            }`}>
                              {m.type}
                            </span>
                          </td>
                          <td className={`p-3 font-black ${m.quantity > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                          </td>
                          <td className="p-3 text-zinc-400">{m.beforeStock} ← {m.afterStock}</td>
                          <td className="p-3 font-sans text-zinc-300">{m.reason}</td>
                          <td className="p-3 font-sans text-zinc-400">{m.userName}</td>
                          <td className="p-3 text-zinc-500 text-[10px]">{new Date(m.date).toLocaleString('ar-SA')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {movements.length > movementsLimit && (
                  <div className="p-3 border-t border-zinc-800 text-center">
                    <button
                      onClick={() => setMovementsLimit((l) => l + 25)}
                      className="px-4 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 text-xs font-bold"
                    >
                      عرض المزيد ({movements.length - movementsLimit} حركة متبقية)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4B. BRANCHES & STOCK TRANSFERS */}
          {adminTab === 'branches' && <BranchesTab />}

          {/* 5. STOCK COUNT (الجرد) */}
          {adminTab === 'stock_count' && <StockCountTab />}

          {/* 6. CUSTOMERS CRM */}
          {adminTab === 'customers' && <CustomersTab />}

          {/* 7. SUPPLIERS */}
          {adminTab === 'suppliers' && <SuppliersTab />}

          {/* 8. PURCHASING PO */}
          {adminTab === 'purchasing' && <PurchasingTab />}

          {/* 9. RETURNS */}
          {adminTab === 'returns' && <ReturnsTab />}

          {/* 10. DELIVERY DISPATCH */}
          {adminTab === 'delivery' && <DeliveryTab />}

          {/* 11. COUPONS & OFFERS & POLLS & MAGAZINE */}
          {adminTab === 'coupons' && <CouponsTab />}
          {adminTab === 'offers' && <OffersTab />}
          {adminTab === 'polls' && <PollsTab />}
          {adminTab === 'magazine' && <MagazineTab />}

          {/* 12. EXPENSES */}
          {adminTab === 'expenses' && <ExpensesTab />}

          {/* 13. REPORTS */}
          {adminTab === 'reports' && <ReportsTab />}

          {/* 14. TEAM & RBAC */}
          {adminTab === 'team' && <TeamTab />}

          {/* SHIPPING ZONES (ADEN) */}
          {adminTab === 'shipping' && <ShippingTab />}

          {/* DIGITAL WALLETS & PAYMENT ACCOUNTS */}
          {adminTab === 'wallets' && <WalletsTab />}

          {/* HERO SLIDER & BANNERS */}
          {adminTab === 'hero_slides' && <HeroSlidesTab />}

          {/* 14. SETTINGS & CUSTOMIZATION */}
          {adminTab === 'settings' && <CustomizerSettingsTab />}

          {/* 15. ADMIN USER GUIDE & IMAGE SPECS */}
          {adminTab === 'guide' && <AdminGuideTab />}
          </>
          )}
        </div>
      </main>

      {/* Bulk Excel / CSV Product Import Modal */}
      <ProductImportModal
        isOpen={isImportProductsModalOpen}
        onClose={() => setIsImportProductsModalOpen(false)}
        stores={stores}
        categories={categories}
        existingProducts={products}
        actorName={userProfile?.displayName || currentUser.name}
        currencySymbol={settings.currency || 'ر.ي'}
        onImported={({ added, updated, skipped }) => {
          refreshData();
          showToast({
            type: 'success',
            title: 'تم استيراد المنتجات وحفظها بنجاح',
            message: `جديد: ${added} · محدّث: ${updated}${skipped > 0 ? ` · متخطى: ${skipped}` : ''}`,
          });
        }}
      />

      {/* Bulk ZIP Product Photos Upload Modal */}
      <BulkImageZipModal
        isOpen={isBulkImageZipModalOpen}
        onClose={() => setIsBulkImageZipModalOpen(false)}
        actorName={userProfile?.displayName || currentUser.name}
        onSuccess={({ updatedProducts, uploadedImages }) => {
          refreshData();
          showToast({
            type: 'success',
            title: `تم تحديث صور ${updatedProducts} منتجاً بنجاح!`,
            message: `تم ضغط ورفع ${uploadedImages} صورة وربطها بمنتجاتها تلقائياً.`,
          });
        }}
      />

      {/* Missing Photos Exporter & Bulk Image URL Importer */}
      <MissingPhotosUrlModal
        isOpen={isMissingPhotosModalOpen}
        onClose={() => setIsMissingPhotosModalOpen(false)}
        allProducts={allProductsUnfiltered}
        actorName={userProfile?.displayName || currentUser.name}
        onSuccess={({ updated, skippedHasPhoto }) => {
          refreshData();
          showToast({
            type: 'success',
            title: `تم حفظ صور ${updated} منتجاً بنجاح!`,
            message:
              skippedHasPhoto > 0
                ? `وتم تخطي ${skippedHasPhoto} منتجاً لأنها تملك صوراً حقيقية مسبقاً.`
                : 'تم ربط الروابط بالمنتجات ومزامنتها مع الموقع.',
          });
        }}
      />

      {/* Add / Edit Commercial Product Modal */}
      {isNewProductModalOpen && (
        <ProductFormModal
          isOpen={isNewProductModalOpen}
          onClose={() => {
            setIsNewProductModalOpen(false);
            setEditingProduct(null);
          }}
          productToEdit={editingProduct}
          editingProduct={editingProduct}
          initialStoreId={selectedAdminStore === 'all' ? 'perfume' : selectedAdminStore}
          onProductSaved={(savedProduct) => {
            setIsNewProductModalOpen(false);
            setEditingProduct(null);
            refreshData();
            showToast({
              type: 'success',
              title: editingProduct ? 'تم تحديث بيانات المنتج بنجاح' : 'تم إضافة المنتج التجاري بنجاح',
              message: `المنتج: ${savedProduct.nameAr} - متوفر الآن بالمتجر والكاشير`,
            });
          }}
        />
      )}

      {/* New Purchase Order Modal */}
      {isNewPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreatePO} className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-white">إصدار أمر توريد / شراء (PO)</h3>
            <div>
              <label className="block text-zinc-400 mb-1">اختر المورد:</label>
              <select
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                required
              >
                <option value="">-- اختر المورد --</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.company})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">اختر الصنف المطلوب توريده:</label>
              <select
                value={poProductId}
                onChange={(e) => setPoProductId(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                required
              >
                <option value="">-- اختر المنتج --</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.nameAr}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">الكمية:</label>
                <input
                  type="number"
                  value={poQty}
                  onChange={(e) => setPoQty(parseInt(e.target.value) || 0)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">سعر تكلفة الوحدة ({settings.currency || 'ر.ي'}):</label>
                <input
                  type="number"
                  value={poCost}
                  onChange={(e) => setPoCost(parseFloat(e.target.value) || 0)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  required
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold"
              >
                إصدار أمر الشراء
              </button>
              <button
                type="button"
                onClick={() => setIsNewPoModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Private Receipt Preview Modal */}
      {receiptModalUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setReceiptModalUrl(null)}
        >
          <div
            className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h3 className="text-sm font-black text-white">معاينة إيصال التحويل البنكي / المحفظة</h3>
              <button
                type="button"
                onClick={() => setReceiptModalUrl(null)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center p-2">
              <img
                src={receiptModalUrl}
                alt="إيصال التحويل"
                className="max-w-full max-h-[68vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
