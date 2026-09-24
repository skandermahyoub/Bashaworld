/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Command Center & Unified Operations Platform
 */

import React, { useState, useMemo } from 'react';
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
  Bot,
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
} from 'lucide-react';
import { ProductFormModal } from './ProductFormModal';
import { useApp, AdminTab } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { AlbashaAIService, AISuggestion } from '../../services/ai';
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
  } = useApp();

  const [selectedAdminStore, setSelectedAdminStore] = useState<StoreId | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('today');

  // Load live data from StorageService
  const products = useMemo(() => StorageService.getProducts({ storeId: selectedAdminStore === 'all' ? undefined : selectedAdminStore }), [selectedAdminStore, refreshCounter]);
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

  // Command Center Analytics Calculations
  const totalPosSales = invoices.filter(i => i.status === 'completed').reduce((sum, i) => sum + i.total, 0);
  const totalOnlineSales = orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const grandSales = totalPosSales + totalOnlineSales;
  const lowStockProducts = products.filter(p => p.stock <= p.minStockThreshold);

  // AI Suggestions state
  const [aiSuggestion, setAiSuggestion] = useState<AISuggestion | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Product Filter & Search states
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | 'active' | 'draft' | 'archived'>('all');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'low' | 'out'>('all');

  // Product Modal state
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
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

  // Navigation Tabs Definition
  const tabs = [
    { id: 'command_center', label: 'مركز القيادة', icon: LayoutDashboard },
    { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingCart, badge: orders.filter(o => o.status === 'pending').length },
    { id: 'products', label: 'المنتجات والأسعار', icon: Package },
    { id: 'inventory', label: 'المخزون والحركات', icon: Boxes, badge: lowStockProducts.length },
    { id: 'stock_count', label: 'الجرد والتسوية', icon: ClipboardCheck },
    { id: 'customers', label: 'العملاء CRM', icon: Users },
    { id: 'suppliers', label: 'الموردين', icon: Building2 },
    { id: 'purchasing', label: 'أوامر التوريد PO', icon: Receipt },
    { id: 'returns', label: 'المرتجعات', icon: RotateCcw },
    { id: 'delivery', label: 'شحنات التوصيل', icon: Truck },
    { id: 'coupons', label: 'الكوبونات والعروض', icon: Tag },
    { id: 'expenses', label: 'المصروفات', icon: DollarSign },
    { id: 'reports', label: 'التقارير المالية', icon: FileBarChart },
    { id: 'team', label: 'الصلاحيات والتدقيق', icon: ShieldAlert },
    { id: 'settings', label: 'الإعدادات العامة', icon: Settings },
    { id: 'ai', label: 'مستشار الباشا AI', icon: Bot, isSpecial: true },
  ];

  // Helper handlers
  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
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
    StorageService.receivePurchaseOrder(poId, currentUser.name);
    refreshData();
    showToast({ type: 'success', title: 'تم استلام وتخزين أمر الشراء بنجاح' });
  };

  const handleManualStockAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProductId) return;
    StorageService.adjustProductStock(
      adjustProductId,
      adjustQty,
      'adjustment',
      adjustReason,
      currentUser.name
    );
    setAdjustProductId('');
    refreshData();
    showToast({ type: 'success', title: 'تم تعديل كمية المخزون وتسجيل الحركة' });
  };

  const handleStartStockCount = () => {
    const sId = selectedAdminStore === 'all' ? 'shisha' : selectedAdminStore;
    const session = StorageService.startStockCount(sId, currentUser.name);
    refreshData();
    showToast({ type: 'success', title: `تم فتح جلسة جرد برقم: ${session.sessionNumber}` });
  };

  const handleReconcileStockCount = (sessionId: string) => {
    StorageService.reconcileStockCount(sessionId, currentUser.name);
    refreshData();
    showToast({ type: 'success', title: 'تم اعتماد الجرد وتسوية الفروقات المخزنية' });
  };

  const handleResetDemoData = () => {
    if (window.confirm('هل أنت متأكد من رغبتك في إعادة تعيين كافة البيانات إلى الحالة الافتراضية؟')) {
      StorageService.resetToDefaults();
      refreshData();
      showToast({ type: 'info', title: 'تمت استعادة البيانات الافتراضية بنجاح' });
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex text-right font-sans">
      {/* Sidebar Navigation */}
      <aside className="w-64 border-l border-zinc-800 bg-zinc-900/90 flex flex-col justify-between shrink-0 hidden md:flex">
        <div className="p-3 space-y-1 overflow-y-auto">
          {/* Active Store Filter */}
          <div className="mb-3 px-2">
            <label className="text-[11px] font-bold text-zinc-400 block mb-1">القسم المستهدف:</label>
            <select
              value={selectedAdminStore}
              onChange={(e) => setSelectedAdminStore(e.target.value as StoreId | 'all')}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
            >
              <option value="all">جميع المتاجر الخمسة (موحد)</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.nameAr}</option>
              ))}
            </select>
          </div>

          <div className="space-y-0.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = adminTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setAdminTab(tab.id as AdminTab)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? tab.isSpecial
                        ? 'bg-purple-600/20 text-purple-300 border border-purple-500/40'
                        : 'bg-amber-500 text-black font-extrabold shadow'
                      : tab.isSpecial
                      ? 'text-purple-400 hover:bg-purple-500/10'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </div>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-black text-white' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* User Badge in Sidebar */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-white">{currentUser.name}</p>
              <p className="text-[10px] text-amber-400">{currentUser.role}</p>
            </div>
            <button
              onClick={handleResetDemoData}
              className="text-[10px] text-zinc-500 hover:text-rose-400"
              title="إعادة ضبط البيانات للتجربة"
            >
              استعادة Demo
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-zinc-950">
        {/* Mobile Horizontal Sub-Tab Bar */}
        <div className="md:hidden flex items-center gap-1 overflow-x-auto p-2 bg-zinc-900 border-b border-zinc-800 scrollbar-none">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setAdminTab(t.id as AdminTab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition ${
                adminTab === t.id ? 'bg-amber-500 text-black font-extrabold' : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1">
          {/* 1. COMMAND CENTER DASHBOARD */}
          {adminTab === 'command_center' && (
            <div className="space-y-6">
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
                          dateFilter === d ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {d === 'today' && 'اليوم'}
                        {d === 'week' && 'الأسبوع'}
                        {d === 'month' && 'الشهر'}
                        {d === 'all' && 'الكل'}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setIsAiLoading(true);
                      AlbashaAIService.generateSalesSummary().then((res) => {
                        setAiSuggestion(res);
                        setIsAiLoading(false);
                      });
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 text-purple-300 border border-purple-500/40 text-xs font-bold hover:bg-purple-600/30 transition"
                  >
                    <Bot className="w-4 h-4" />
                    <span>تحليل AI الذكي</span>
                  </button>
                </div>
              </div>

              {/* AI Quick Insight Box if loaded */}
              {aiSuggestion && (
                <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-500/40 space-y-2 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      <span>{aiSuggestion.title}</span>
                    </h3>
                    <button onClick={() => setAiSuggestion(null)} className="text-zinc-400 hover:text-white text-xs">إخفاء</button>
                  </div>
                  <p className="text-xs text-zinc-200">{aiSuggestion.summary}</p>
                  <ul className="text-[11px] text-zinc-400 space-y-1 pt-1 list-disc list-inside">
                    {aiSuggestion.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* KPI Cards Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Revenue */}
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="text-xs font-semibold">إجمالي المبيعات الموحدة</span>
                    <DollarSign className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black text-white tabular-nums">
                      {grandSales.toLocaleString('ar-SA')} <span className="text-xs font-bold text-amber-400">ر.س</span>
                    </span>
                    <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                      <TrendingUp className="w-3 h-3" />
                      <span>POS ({totalPosSales}) + أونلاين ({totalOnlineSales})</span>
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
                      {orders.length + invoices.length}
                    </span>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {orders.length} طلبات متجر · {invoices.length} فواتير كاشير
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

              {/* 5 Stores Performance Distribution */}
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <h3 className="text-sm font-bold text-white">توزيع الأداء ومبيعات الأقسام الخمسة</h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {stores.map((s) => {
                    const storeInvoices = invoices.filter(i => i.storeId === s.id);
                    const storeSales = storeInvoices.reduce((sum, i) => sum + i.total, 0);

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
                        <p className="text-lg font-black text-amber-400 tabular-nums">
                          {storeSales.toLocaleString('ar-SA')} ر.س
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          {storeInvoices.length} عمليات بيع مباشرة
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
                      className="text-xs text-amber-400 hover:underline"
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
                          <span className="font-black text-amber-400">{o.total} ر.س</span>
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
                          بواسطة: <strong className="text-amber-400">{log.userName}</strong> ({log.userRole})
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
                            <span className="text-base font-mono font-black text-amber-400">{order.orderNumber}</span>
                            <span className="text-xs font-bold text-white">{order.customerName}</span>
                            <span className="text-xs text-zinc-400 font-mono">({order.customerPhone})</span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">
                            العنوان: {order.customerCity} - {order.customerAddress}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white tabular-nums">{order.total} ر.س</span>
                          {/* Status Stepper Dropdown */}
                          <select
                            value={order.status}
                            onChange={(e) => {
                              StorageService.updateOrderStatus(order.id, e.target.value as OrderStatus, currentUser.name);
                              refreshData();
                              showToast({ type: 'success', title: `تم تحديث حالة الطلب إلى: ${e.target.value}` });
                            }}
                            className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none font-bold"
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

                      {/* Items */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {item.image && <img src={item.image} alt={item.nameAr} className="w-8 h-8 rounded object-cover" />}
                              <span>{item.nameAr}</span>
                            </div>
                            <span className="font-mono text-zinc-400">{item.quantity} × {item.unitPrice} ر.س</span>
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
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">إدارة المنتجات والتسعير الموحد</h1>
                  <p className="text-xs text-zinc-400">
                    إدارة شاملة لكتالوج الأقسام الخمسة · رفع صور حقيقية · إدارة الخيارات (Variants) والمخزون والباركود
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingProduct(null);
                      setIsNewProductModalOpen(true);
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs shadow-lg shadow-amber-500/10 transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة منتج تجاري جديد</span>
                  </button>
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
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 transition"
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
                    <span className="text-amber-400 font-semibold">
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
                      className="text-amber-400 hover:underline"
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
                      {products
                        .filter((p) => {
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
                        })
                        .map((p) => (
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

                            <td className="p-3.5 font-black text-amber-400 font-mono text-sm whitespace-nowrap">
                              {p.sellingPrice} ر.س
                              {p.comparePrice && p.comparePrice > p.sellingPrice && (
                                <span className="block text-[10px] text-zinc-500 line-through">
                                  {p.comparePrice} ر.س
                                </span>
                              )}
                            </td>

                            <td className="p-3.5 font-mono text-zinc-400 whitespace-nowrap">
                              {p.costPrice} ر.س
                            </td>

                            <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-mono font-bold ${
                                  p.stock <= 0
                                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                    : p.stock <= p.minStockThreshold
                                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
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
                                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                    : 'bg-zinc-800 text-zinc-400'
                                }`}
                              >
                                {p.status === 'active' ? 'نشط' : p.status === 'draft' ? 'مسودة' : 'مؤرشف'}
                              </span>
                            </td>

                            <td className="p-3.5 text-left whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Edit */}
                                <button
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setIsNewProductModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-400 hover:text-white transition"
                                  title="تعديل تفاصيل المنتج"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>

                                {/* Duplicate */}
                                <button
                                  onClick={() => {
                                    const copy = StorageService.duplicateProduct(p.id, currentUser.name);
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

                                {/* Archive / Restore Toggle */}
                                <button
                                  onClick={() => {
                                    const nextStatus = p.status === 'archived' ? 'active' : 'archived';
                                    StorageService.setProductStatus(p.id, nextStatus, currentUser.name);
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
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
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
              <form onSubmit={handleManualStockAdjust} className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <h3 className="text-xs font-bold text-amber-400">تسوية سريعة لكمية صنف في المخزن:</h3>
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
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  تسجيل حركة المخزون
                </button>
              </form>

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
                      {movements.slice(0, 25).map((m) => (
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
              </div>
            </div>
          )}

          {/* 5. STOCK COUNT (الجرد) */}
          {adminTab === 'stock_count' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">جلسات الجرد الدوري والتسوية</h1>
                  <p className="text-xs text-zinc-400">مطابقة الفعلي بالنظام واعتماد فروقات الجرد</p>
                </div>
                <button
                  onClick={handleStartStockCount}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  بدء جلسة جرد جديدة
                </button>
              </div>

              {stockCounts.length === 0 ? (
                <div className="py-16 text-center text-zinc-500">
                  <ClipboardCheck className="w-12 h-12 mx-auto text-zinc-700 mb-2" />
                  <p className="text-sm font-bold">لا توجد جلسات جرد سابقة</p>
                  <p className="text-xs">اضغط على زر "بدء جلسة جرد جديدة" لتوليد قائمة الجرد الميداني</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {stockCounts.map((s) => (
                    <div key={s.id} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                        <div>
                          <span className="font-mono font-black text-amber-400">{s.sessionNumber}</span>
                          <span className="text-xs text-zinc-400 mr-2">متجر: {s.storeId} · بواسطة: {s.conductedBy}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2.5 py-0.5 rounded-full ${
                            s.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {s.status === 'approved' ? 'معتمد ومُسوّى' : 'قيد المراجعة'}
                          </span>
                          {s.status === 'in_progress' && (
                            <button
                              onClick={() => handleReconcileStockCount(s.id)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                            >
                              اعتماد وتسوية الفروقات
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-right text-xs">
                          <thead className="text-zinc-500 border-b border-zinc-800">
                            <tr>
                              <th className="py-2">الصنف</th>
                              <th className="py-2">الرصيد بالنظام</th>
                              <th className="py-2">العدد الفعلي</th>
                              <th className="py-2">الفارق</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/40 font-mono">
                            {s.items.map((it, idx) => (
                              <tr key={idx}>
                                <td className="py-2 font-sans font-bold text-white">{it.productName}</td>
                                <td className="py-2">{it.systemStock}</td>
                                <td className="py-2">
                                  {s.status === 'in_progress' ? (
                                    <input
                                      type="number"
                                      value={it.countedStock}
                                      onChange={(e) => {
                                        StorageService.updateStockCountItem(s.id, it.productId, parseInt(e.target.value) || 0);
                                        refreshData();
                                      }}
                                      className="w-20 bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5 text-white"
                                    />
                                  ) : (
                                    it.countedStock
                                  )}
                                </td>
                                <td className={`py-2 font-bold ${it.difference !== 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                                  {it.difference}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. CUSTOMERS CRM */}
          {adminTab === 'customers' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">إدارة علاقات العملاء (CRM)</h1>
                  <p className="text-xs text-zinc-400">قاعدة بيانات العملاء، فئات الولاء، وسجل الإنفاق</p>
                </div>
              </div>

              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400">
                      <tr>
                        <th className="p-3.5">العميل</th>
                        <th className="p-3.5">رقم الهاتف</th>
                        <th className="p-3.5">المدينة</th>
                        <th className="p-3.5">الطلبات</th>
                        <th className="p-3.5">إجمالي المشتريات</th>
                        <th className="p-3.5">نقاط الولاء</th>
                        <th className="p-3.5">الفئة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {customers.map((c) => (
                        <tr key={c.id} className="hover:bg-zinc-800/30">
                          <td className="p-3.5 font-bold text-white">{c.name}</td>
                          <td className="p-3.5 font-mono text-zinc-300">{c.phone}</td>
                          <td className="p-3.5 text-zinc-400">{c.city || 'الرياض'}</td>
                          <td className="p-3.5 font-mono font-bold text-zinc-200">{c.ordersCount}</td>
                          <td className="p-3.5 font-mono font-bold text-amber-400">{c.totalSpent} ر.س</td>
                          <td className="p-3.5 font-mono text-purple-400 font-bold">{c.loyaltyPoints} نقطة</td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.tier === 'vip' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-zinc-800 text-zinc-400'
                            }`}>
                              {c.tier.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 7. SUPPLIERS & PURCHASING */}
          {(adminTab === 'suppliers' || adminTab === 'purchasing') && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">الموردين وأوامر الشراء والتوريد</h1>
                  <p className="text-xs text-zinc-400">إصدار أوامر التوريد واستلامها وإضافتها تلقائيًا للمخزون</p>
                </div>
                <button
                  onClick={() => setIsNewPoModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  إصدار أمر شراء (PO)
                </button>
              </div>

              <div className="space-y-4">
                {purchaseOrders.map((po) => (
                  <div key={po.id} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                      <div>
                        <span className="font-mono font-black text-amber-400">{po.poNumber}</span>
                        <span className="text-xs text-zinc-300 mr-2 font-bold">{po.supplierName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2.5 py-0.5 rounded-full ${
                          po.status === 'received' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-cyan-500/20 text-cyan-400'
                        }`}>
                          {po.status === 'received' ? 'تم الاستلام والتخزين' : 'طلب قيد الشحن'}
                        </span>
                        {po.status !== 'received' && (
                          <button
                            onClick={() => handleReceivePO(po.id)}
                            className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                          >
                            تأكيد الاستلام بالمستودع
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-xs space-y-1">
                      {po.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between py-1 border-b border-zinc-800/40">
                          <span>{it.productName}</span>
                          <span className="font-mono font-bold text-white">{it.quantity} قطعة × {it.cost} ر.س</span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 font-black text-amber-400">
                        <span>إجمالي التكلفة:</span>
                        <span className="font-mono">{po.totalCost} ر.س</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. RETURNS */}
          {adminTab === 'returns' && (
            <div className="space-y-6">
              <h1 className="text-xl sm:text-2xl font-black text-white">سجل المرتجعات والاستبدال</h1>
              {returns.length === 0 ? (
                <div className="py-16 text-center text-zinc-500">
                  <RotateCcw className="w-12 h-12 mx-auto text-zinc-700 mb-2" />
                  <p className="text-sm font-bold">لا توجد طلبات مرتجعات حالية</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {returns.map(r => (
                    <div key={r.id} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-bold text-rose-400">{r.returnNumber}</span>
                        <p className="font-bold text-white mt-0.5">{r.productName} ({r.quantity} قطعة)</p>
                        <p className="text-zinc-500">{r.reason}</p>
                      </div>
                      <div className="text-left font-mono">
                        <span className="font-black text-amber-400">{r.refundAmount} ر.س</span>
                        <span className="block text-[10px] text-zinc-400">{r.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9. DELIVERY DISPATCH */}
          {adminTab === 'delivery' && (
            <div className="space-y-6">
              <h1 className="text-xl sm:text-2xl font-black text-white">إدارة شحنات التوصيل والمناديب</h1>
              <div className="space-y-3">
                {deliveries.map(d => (
                  <div key={d.id} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-cyan-400">{d.orderNumber}</span>
                      <p className="text-white font-semibold mt-0.5">{d.customerName} - {d.address}</p>
                      <p className="text-zinc-400">المندوب: {d.driverName}</p>
                    </div>
                    <select
                      value={d.status}
                      onChange={(e) => {
                        StorageService.updateDeliveryStatus(d.id, e.target.value as DeliveryRecord['status']);
                        refreshData();
                        showToast({ type: 'success', title: 'تم تحديث حالة التوصيل' });
                      }}
                      className="bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200"
                    >
                      <option value="waiting">في الانتظار</option>
                      <option value="assigned">تم التعيين</option>
                      <option value="picked_up">تم الاستلام</option>
                      <option value="on_the_way">في الطريق للعميل</option>
                      <option value="delivered">تم التسليم بنجاح</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. COUPONS & OFFERS */}
          {(adminTab === 'coupons' || adminTab === 'offers') && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl sm:text-2xl font-black text-white">أكواد الخصم والعروض الترويجية</h1>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {coupons.map(c => (
                  <div key={c.id} className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-black text-base text-amber-400 bg-amber-500/10 px-2 py-1 rounded">
                        {c.code}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-bold">نشط</span>
                    </div>
                    <p className="text-zinc-300">
                      قيمة الخصم: {c.discountType === 'percentage' ? `${c.discountValue}%` : `${c.discountValue} ر.س`}
                    </p>
                    <p className="text-zinc-500">الحد الأدنى للطلب: {c.minOrder} ر.س</p>
                    <p className="text-[10px] text-zinc-500">مرات الاستخدام: {c.timesUsed} مرة</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. EXPENSES */}
          {adminTab === 'expenses' && (
            <div className="space-y-6">
              <h1 className="text-xl sm:text-2xl font-black text-white">سجل المصروفات التشغيلية</h1>
              <div className="space-y-2">
                {expenses.map(e => (
                  <div key={e.id} className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-white">{e.title}</p>
                      <p className="text-zinc-500">{e.category} · {e.date}</p>
                    </div>
                    <span className="font-mono font-black text-rose-400 text-sm">-{e.amount} ر.س</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. REPORTS */}
          {adminTab === 'reports' && (
            <div className="space-y-6">
              <h1 className="text-xl sm:text-2xl font-black text-white">التقارير التحليلية والمالية</h1>
              <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
                <h3 className="text-sm font-bold text-white">ملخص الضرائب والمبيعات</h3>
                <div className="grid grid-cols-3 gap-4 text-xs">
                  <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800">
                    <span className="text-zinc-400">إجمالي المبيعات شامل الضريبة:</span>
                    <p className="text-lg font-black text-amber-400 mt-1">{grandSales} ر.س</p>
                  </div>
                  <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800">
                    <span className="text-zinc-400">ضريبة القيمة المضافة المحصلة (15%):</span>
                    <p className="text-lg font-black text-emerald-400 mt-1">{Math.round(grandSales * 0.15)} ر.س</p>
                  </div>
                  <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800">
                    <span className="text-zinc-400">صافي المبيعات بدون ضريبة:</span>
                    <p className="text-lg font-black text-cyan-400 mt-1">{Math.round(grandSales * 0.85)} ر.س</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 13. TEAM & RBAC */}
          {adminTab === 'team' && (
            <div className="space-y-6">
              <h1 className="text-xl sm:text-2xl font-black text-white">فريق العمل ومصفوفة الصلاحيات (RBAC)</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {users.map(u => (
                  <div key={u.id} className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-lg">
                        {u.avatar || '👤'}
                      </div>
                      <div>
                        <p className="font-bold text-white">{u.name}</p>
                        <p className="text-zinc-400">{u.email}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-amber-400 font-bold border border-zinc-700">
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 14. SETTINGS */}
          {adminTab === 'settings' && (
            <div className="space-y-6 max-w-2xl">
              <h1 className="text-xl sm:text-2xl font-black text-white">إعدادات المنصة الموحدة</h1>
              <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">اسم العلامة التجارية:</label>
                  <input
                    type="text"
                    value={settings.storeNameAr}
                    onChange={(e) => updateSettings({ ...settings, storeNameAr: e.target.value })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">رقم خدمة العملاء واتساب:</label>
                  <input
                    type="text"
                    value={settings.whatsapp}
                    onChange={(e) => updateSettings({ ...settings, whatsapp: e.target.value })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 mb-1">العملة الرسمية:</label>
                    <input
                      type="text"
                      value={settings.currency}
                      onChange={(e) => updateSettings({ ...settings, currency: e.target.value })}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">حد الشحن المجاني (ر.س):</label>
                    <input
                      type="number"
                      value={settings.freeShippingThreshold}
                      onChange={(e) => updateSettings({ ...settings, freeShippingThreshold: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
                  <span className="text-zinc-300">إعادة ضبط البيانات وحذف العمليات التجريبية:</span>
                  <button
                    onClick={handleResetDemoData}
                    className="px-3.5 py-2 rounded-xl bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 border border-rose-500/40 font-bold"
                  >
                    استعادة الحالة الافتراضية
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 15. ALBASHA AI ASSISTANT */}
          {adminTab === 'ai' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-purple-600 text-white shadow-lg shadow-purple-600/20">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-white">مستشار الباشا الذكي (Albasha AI)</h1>
                  <p className="text-xs text-zinc-400">
                    تحليلات تنبؤية وتوصيات تسويقية وإعادة تعبئة المخزون (تتطلب اعتمادًا بشريًا)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  onClick={() => {
                    setIsAiLoading(true);
                    AlbashaAIService.generateSalesSummary().then(res => {
                      setAiSuggestion(res);
                      setIsAiLoading(false);
                    });
                  }}
                  className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 text-right space-y-2 transition group"
                >
                  <Sparkles className="w-5 h-5 text-purple-400 group-hover:scale-110 transition" />
                  <h4 className="text-sm font-bold text-white">ملخص تنفيذي للمبيعات</h4>
                  <p className="text-xs text-zinc-400">تلخيص مبيعات اليوم والمنتج الأعلى أداءً وهوامش الربح</p>
                </button>

                <button
                  onClick={() => {
                    setIsAiLoading(true);
                    AlbashaAIService.generateLowStockAdvice().then(res => {
                      setAiSuggestion(res);
                      setIsAiLoading(false);
                    });
                  }}
                  className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 text-right space-y-2 transition group"
                >
                  <Boxes className="w-5 h-5 text-amber-400 group-hover:scale-110 transition" />
                  <h4 className="text-sm font-bold text-white">خطة توريد المخزون الحرج</h4>
                  <p className="text-xs text-zinc-400">اقتراح كميات الشراء للنواقص بناءً على معدل الاستهلاك</p>
                </button>

                <button
                  onClick={() => {
                    setIsAiLoading(true);
                    AlbashaAIService.generateCampaignSuggestion().then(res => {
                      setAiSuggestion(res);
                      setIsAiLoading(false);
                    });
                  }}
                  className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 text-right space-y-2 transition group"
                >
                  <Tag className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition" />
                  <h4 className="text-sm font-bold text-white">اقتراح حملة تسويقية متكاملة</h4>
                  <p className="text-xs text-zinc-400">صياغة كود خصم ورسائل موجهة لعملاء الـ VIP</p>
                </button>
              </div>

              {isAiLoading && (
                <div className="py-12 text-center text-purple-400 space-y-2 animate-pulse">
                  <Bot className="w-8 h-8 mx-auto" />
                  <p className="text-xs font-bold">جارٍ تحليل البيانات وصياغة التوصيات الذكية...</p>
                </div>
              )}

              {aiSuggestion && !isAiLoading && (
                <div className="p-6 rounded-2xl bg-purple-950/30 border border-purple-500/40 space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
                    <h3 className="text-sm font-black text-purple-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      <span>{aiSuggestion.title}</span>
                    </h3>
                    <span className="text-[10px] text-zinc-400 font-mono">{aiSuggestion.generatedAt}</span>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed font-semibold">
                    {aiSuggestion.summary}
                  </p>

                  <div className="space-y-1.5 pt-2">
                    <span className="text-xs font-bold text-purple-300">النقاط التفصيلية والتوصيات:</span>
                    <ul className="text-xs text-zinc-300 space-y-1 list-disc list-inside">
                      {aiSuggestion.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>

                  {aiSuggestion.actionableDraft?.couponCode && (
                    <div className="p-3 bg-zinc-900 rounded-xl border border-purple-500/30 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-zinc-400">الكود المقترح:</span>
                        <strong className="text-amber-400 font-mono ml-2">{aiSuggestion.actionableDraft.couponCode}</strong>
                      </div>
                      <button
                        onClick={() => {
                          StorageService.saveCoupon({
                            id: `coup-${Date.now()}`,
                            code: aiSuggestion.actionableDraft!.couponCode!,
                            discountType: 'percentage',
                            discountValue: aiSuggestion.actionableDraft!.discountPercent || 15,
                            minOrder: 250,
                            startDate: new Date().toISOString().split('T')[0],
                            endDate: '2026-11-30',
                            usageLimit: 200,
                            timesUsed: 0,
                            active: true,
                          });
                          refreshData();
                          showToast({ type: 'success', title: 'تم اعتماد وتفعيل الكوبون بنجاح!' });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold"
                      >
                        اعتماد وتفعيل الكوبون
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Add / Edit Commercial Product Modal */}
      {isNewProductModalOpen && (
        <ProductFormModal
          isOpen={isNewProductModalOpen}
          onClose={() => {
            setIsNewProductModalOpen(false);
            setEditingProduct(null);
          }}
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
                <label className="block text-zinc-400 mb-1">سعر تكلفة الوحدة (ر.س):</label>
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
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold"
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
    </div>
  );
};
