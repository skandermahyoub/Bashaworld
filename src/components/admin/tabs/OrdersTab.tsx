/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Dedicated Orders Lifecycle Workspace
 * Clearly separates Active/Current Orders (requiring staff action) from
 * Past/Completed/Cancelled Orders (locked archive) to prevent employee mix-ups.
 */

import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Download,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Archive,
  Navigation,
  KeyRound,
  ShieldCheck,
  ArrowLeft,
  Lock,
  Unlock,
  ChevronDown,
  ChevronUp,
  Phone,
  Layers,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Order, OrderStatus, StoreId } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';
import {
  getOrderStatusBadgeClass,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  isCurrentOrderStatus,
  isPastOrderStatus,
} from '../../../utils/orderStatus';

interface OrdersTabProps {
  selectedAdminStore: StoreId | 'all';
  onOpenReceipt: (rawRef: string) => void;
  isLoadingReceipt: boolean;
}

type OrdersViewMode = 'current' | 'past' | 'split';
type CurrentStageFilter = 'all' | 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivery' | 'payment_review';
type PastOutcomeFilter = 'all' | 'delivered' | 'cancelled' | 'returned';

const NEXT_STEP_MAP: Partial<Record<OrderStatus, { nextStatus: OrderStatus; label: string }>> = {
  pending: { nextStatus: 'confirmed', label: 'تأكيد الطلب' },
  confirmed: { nextStatus: 'preparing', label: 'بدء التجهيز' },
  preparing: { nextStatus: 'ready', label: 'جاهز للتسليم' },
  ready: { nextStatus: 'out_for_delivery', label: 'تسليم للمندوب' },
  assigned: { nextStatus: 'out_for_delivery', label: 'انطلاق للتوصيل' },
  out_for_delivery: { nextStatus: 'delivered', label: 'تأكيد التسليم النهائي' },
};

function formatDateTimeAr(iso?: string): { date: string; time: string; relativeTag?: string } {
  if (!iso) return { date: '—', time: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '—', time: '' };

  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();

  return {
    date: d.toLocaleDateString('ar-YE', { year: 'numeric', month: 'short', day: 'numeric' }),
    time: d.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' }),
    relativeTag: isSameDay ? 'اليوم' : isYesterday ? 'أمس' : undefined,
  };
}

export const OrdersTab: React.FC<OrdersTabProps> = ({
  selectedAdminStore,
  onOpenReceipt,
  isLoadingReceipt,
}) => {
  const { formatPrice, refreshData, refreshCounter, showToast, currentUser, confirmAction } = useApp();
  const { can, userProfile } = useAuth();

  const [viewMode, setViewMode] = useState<OrdersViewMode>('current');
  const [currentFilter, setCurrentFilter] = useState<CurrentStageFilter>('all');
  const [pastFilter, setPastFilter] = useState<PastOutcomeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [unlockedPastOrderIds, setUnlockedPastOrderIds] = useState<Record<string, boolean>>({});
  const [expandedPastIds, setExpandedPastIds] = useState<Record<string, boolean>>({});

  const actorName = userProfile?.displayName || currentUser.name;
  const canUpdateStatus = can('orders.manage') || can('orders.delivery_status');

  const allOrders = useMemo(() => {
    const raw = StorageService.getOrders();
    const byStore =
      selectedAdminStore === 'all'
        ? raw
        : raw.filter((o) => o.items.some((i) => i.storeId === selectedAdminStore));

    return [...byStore].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [selectedAdminStore, refreshCounter]);

  const searchedOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allOrders;
    return allOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.customerCity || '').toLowerCase().includes(q) ||
        (o.customerArea || '').toLowerCase().includes(q) ||
        o.items.some((i) => i.nameAr.toLowerCase().includes(q))
    );
  }, [allOrders, searchQuery]);

  const currentOrdersAll = useMemo(
    () => searchedOrders.filter((o) => isCurrentOrderStatus(o.status)),
    [searchedOrders]
  );
  const pastOrdersAll = useMemo(
    () => searchedOrders.filter((o) => isPastOrderStatus(o.status)),
    [searchedOrders]
  );

  // Counts for top workspace cards (before sub-stage filter, after store/search)
  const stats = useMemo(() => {
    const pendingCount = currentOrdersAll.filter((o) => o.status === 'pending').length;
    const inProgressCount = currentOrdersAll.length - pendingCount;
    const paymentReviewCount = currentOrdersAll.filter(
      (o) => o.paymentVerificationStatus === 'pending_review'
    ).length;
    const currentTotalYER = currentOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0);

    const deliveredCount = pastOrdersAll.filter((o) => o.status === 'delivered').length;
    const cancelledCount = pastOrdersAll.filter((o) => o.status === 'cancelled').length;
    const returnedCount = pastOrdersAll.filter((o) =>
      ['returned', 'partially_returned', 'refunded'].includes(o.status)
    ).length;
    const deliveredTotalYER = pastOrdersAll
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    return {
      pendingCount,
      inProgressCount,
      paymentReviewCount,
      currentTotalYER,
      deliveredCount,
      cancelledCount,
      returnedCount,
      deliveredTotalYER,
    };
  }, [currentOrdersAll, pastOrdersAll]);

  const filteredCurrentOrders = useMemo(() => {
    if (currentFilter === 'all') return currentOrdersAll;
    if (currentFilter === 'delivery') {
      return currentOrdersAll.filter((o) => o.status === 'out_for_delivery' || o.status === 'assigned');
    }
    if (currentFilter === 'payment_review') {
      return currentOrdersAll.filter((o) => o.paymentVerificationStatus === 'pending_review');
    }
    return currentOrdersAll.filter((o) => o.status === currentFilter);
  }, [currentOrdersAll, currentFilter]);

  const filteredPastOrders = useMemo(() => {
    if (pastFilter === 'all') return pastOrdersAll;
    if (pastFilter === 'returned') {
      return pastOrdersAll.filter((o) =>
        ['returned', 'partially_returned', 'refunded'].includes(o.status)
      );
    }
    return pastOrdersAll.filter((o) => o.status === pastFilter);
  }, [pastOrdersAll, pastFilter]);

  const applyStatusChange = (order: Order, nextStatus: OrderStatus) => {
    if (!canUpdateStatus) return;

    const performUpdate = () => {
      StorageService.updateOrderStatus(order.id, nextStatus, actorName);
      refreshData();
      const movedToArchive = isCurrentOrderStatus(order.status) && isPastOrderStatus(nextStatus);
      const movedToActive = isPastOrderStatus(order.status) && isCurrentOrderStatus(nextStatus);

      showToast({
        type: 'success',
        title: `تم تحديث حالة الطلب ${order.orderNumber} إلى: ${getOrderStatusLabel(nextStatus)}`,
        message: movedToArchive
          ? 'تم نقل الطلب تلقائياً إلى قسم «الطلبات السابقة (المنتهية)».'
          : movedToActive
          ? 'تمت إعادة الطلب إلى قسم «الطلبات الحالية (النشطة)».'
          : undefined,
      });

      if (unlockedPastOrderIds[order.id]) {
        setUnlockedPastOrderIds((prev) => ({ ...prev, [order.id]: false }));
      }
    };

    if (nextStatus === 'cancelled') {
      confirmAction({
        title: `تأكيد إلغاء الطلب ${order.orderNumber}`,
        message: `سيتم إلغاء طلب العميل "${order.customerName}" بقيمة ${formatPrice(order.total)} ونقله فوراً إلى أرشيف الطلبات السابقة. هل أنت متأكد؟`,
        confirmLabel: 'نعم، إلغاء الطلب',
        variant: 'danger',
        onConfirm: performUpdate,
      });
      return;
    }

    if (nextStatus === 'delivered') {
      confirmAction({
        title: `تأكيد التسليم النهائي للطلب ${order.orderNumber}`,
        message: `هل تم تسليم طلب "${order.customerName}" بنجاح؟ سيتم إغلاق الطلب ونقله تلقائياً إلى «الطلبات السابقة (المكتملة)».`,
        confirmLabel: 'تأكيد التسليم والإغلاق',
        variant: 'default',
        onConfirm: performUpdate,
      });
      return;
    }

    performUpdate();
  };

  const handleRequestUnlockPastOrder = (order: Order) => {
    confirmAction({
      title: `إعادة فتح حالة الطلب المؤرشف ${order.orderNumber}`,
      message: `هذا الطلب منتهٍ بحالة «${getOrderStatusLabel(order.status)}». هل تريد فتح تعديل حالته مؤقتاً؟`,
      confirmLabel: 'فتح تعديل الحالة',
      variant: 'warning',
      onConfirm: () => {
        setUnlockedPastOrderIds((prev) => ({ ...prev, [order.id]: true }));
        setExpandedPastIds((prev) => ({ ...prev, [order.id]: true }));
      },
    });
  };

  const handleExportOrders = () => {
    const today = new Date().toISOString().split('T')[0];
    const mapRow = (o: Order) => {
      const dt = formatDateTimeAr(o.createdAt);
      return {
        'رقم الطلب': o.orderNumber,
        'التصنيف': isCurrentOrderStatus(o.status) ? 'طلب حالي (نشط)' : 'طلب سابق (منتهي)',
        'العميل': o.customerName,
        'الهاتف': o.customerPhone,
        'المدينة': o.customerCity,
        'المنطقة': o.customerArea || '',
        'الحالة': getOrderStatusLabel(o.status),
        'طريقة الدفع': getPaymentMethodLabel(o.paymentMethod),
        'الشحن (ر.ي)': o.shippingFee || 0,
        'الخصم (ر.ي)': o.discount || 0,
        'الإجمالي (ر.ي)': o.total || 0,
        'التاريخ': dt.date,
        'الوقت': dt.time,
      };
    };

    exportWorkbookToXlsx(`albasha-orders-${today}.xlsx`, [
      {
        name: 'الطلبات الحالية (النشطة)',
        rows: currentOrdersAll.length > 0 ? currentOrdersAll.map(mapRow) : [{ 'ملاحظة': 'لا توجد طلبات حالية' }],
      },
      {
        name: 'الطلبات السابقة (المنتهية)',
        rows: pastOrdersAll.length > 0 ? pastOrdersAll.map(mapRow) : [{ 'ملاحظة': 'لا توجد طلبات سابقة' }],
      },
    ]);
    showToast({
      type: 'success',
      title: 'تم تصدير ملف Excel مقسماً إلى ورقتين',
      message: 'ورقة للطلبات الحالية النشطة، وورقة منفصلة لأرشيف الطلبات السابقة.',
    });
  };

  const renderOrderCard = (order: Order, isPast: boolean) => {
    const created = formatDateTimeAr(order.createdAt);
    const lastEvent = order.timeline && order.timeline.length > 0 ? order.timeline[order.timeline.length - 1] : null;
    const closedAt = isPast && lastEvent ? formatDateTimeAr(lastEvent.timestamp) : null;
    const nextStep = !isPast ? NEXT_STEP_MAP[order.status] : undefined;
    const isUnlocked = Boolean(unlockedPastOrderIds[order.id]);
    const isExpanded = !isPast || Boolean(expandedPastIds[order.id]);
    const needsUrgentAttention = !isPast && (order.status === 'pending' || order.paymentVerificationStatus === 'pending_review');
    const cleanPhone = (order.customerPhone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('967') ? cleanPhone : `967${cleanPhone.replace(/^0+/, '')}`;

    return (
      <div
        key={order.id}
        className={`rounded-2xl border transition ${
          isPast
            ? 'bg-zinc-900/55 border-zinc-800/80'
            : needsUrgentAttention
            ? 'bg-zinc-900 border-amber-500/40'
            : 'bg-zinc-900 border-zinc-700/80'
        }`}
      >
        {/* Top Row: Identity, Classification Tag, Price & Action Controls */}
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                  isPast
                    ? 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    : 'bg-pink-500/15 text-pink-300 border-pink-500/35'
                }`}
              >
                {isPast ? 'طلب سابق · مؤرشف' : 'طلب حالي · نشط'}
              </span>

              <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${getOrderStatusBadgeClass(order.status)}`}>
                {getOrderStatusLabel(order.status)}
              </span>

              {order.paymentVerificationStatus === 'pending_review' && !isPast && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                  بانتظار اعتماد الحوالة
                </span>
              )}

              <span className={`text-sm sm:text-base font-mono font-black ${isPast ? 'text-zinc-300' : 'text-pink-400'}`}>
                {order.orderNumber}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-bold text-white">{order.customerName}</span>
              <a
                href={`https://wa.me/${waPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-zinc-400 hover:text-emerald-400 transition flex items-center gap-1"
                title="تواصل عبر واتساب"
              >
                <Phone className="w-3 h-3" />
                <span>{order.customerPhone}</span>
              </a>
              <span className="text-zinc-500 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>
                  {created.relativeTag ? `${created.relativeTag} · ` : `${created.date} · `}
                  {created.time}
                </span>
              </span>
              {isPast && closedAt && (
                <span className="text-zinc-500">
                  · أُغلق: {closedAt.date} ({closedAt.time})
                </span>
              )}
            </div>

            <p className="text-xs text-zinc-400">
              العنوان: {order.customerCity}
              {order.customerArea ? ` - ${order.customerArea}` : ''} · {order.customerAddress}
            </p>
          </div>

          {/* Right Controls Column */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="text-left ml-1">
              <span className={`block text-base font-black font-mono tabular-nums ${isPast ? 'text-zinc-200' : 'text-white'}`}>
                {formatPrice(order.total)}
              </span>
              <span className="text-[10px] text-zinc-500 block">
                {order.items.length} أصناف · {getPaymentMethodLabel(order.paymentMethod)}
              </span>
            </div>

            {/* ACTIVE ORDER CONTROLS */}
            {!isPast && canUpdateStatus && (
              <>
                {nextStep && (
                  <button
                    type="button"
                    onClick={() => applyStatusChange(order, nextStep.nextStatus)}
                    className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold flex items-center gap-1.5 transition"
                  >
                    <span>{nextStep.label}</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}

                <select
                  value={order.status}
                  onChange={(e) => applyStatusChange(order, e.target.value as OrderStatus)}
                  aria-label="تغيير حالة الطلب"
                  className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-pink-500 font-bold"
                >
                  <option value="pending">قيد المراجعة</option>
                  <option value="confirmed">تم التأكيد</option>
                  <option value="preparing">جاري التجهيز</option>
                  <option value="ready">جاهز للتسليم</option>
                  <option value="assigned">مع المندوب</option>
                  <option value="out_for_delivery">في الطريق للعميل</option>
                  <option value="delivered">تم التسليم (نقل للسابق)</option>
                  <option value="cancelled">إلغاء الطلب (نقل للسابق)</option>
                </select>
              </>
            )}

            {/* PAST ORDER CONTROLS (LOCKED BY DEFAULT!) */}
            {isPast && (
              <div className="flex items-center gap-2">
                {!isUnlocked ? (
                  <>
                    <span className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 text-[11px] font-bold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-zinc-500" />
                      <span>منتهي ومغلق</span>
                    </span>
                    {can('orders.manage') && (
                      <button
                        type="button"
                        onClick={() => handleRequestUnlockPastOrder(order)}
                        className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-[11px] font-bold flex items-center gap-1 transition"
                        title="فتح تعديل الحالة للضرورة الإدارية"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>إعادة فتح</span>
                      </button>
                    )}
                  </>
                ) : (
                  <select
                    value={order.status}
                    onChange={(e) => applyStatusChange(order, e.target.value as OrderStatus)}
                    className="bg-zinc-800 border border-amber-500/50 rounded-xl px-3 py-1.5 text-xs text-amber-200 focus:outline-none font-bold"
                  >
                    <option value="pending">إعادة إلى: قيد المراجعة</option>
                    <option value="confirmed">إعادة إلى: تم التأكيد</option>
                    <option value="preparing">إعادة إلى: جاري التجهيز</option>
                    <option value="ready">إعادة إلى: جاهز للتسليم</option>
                    <option value="out_for_delivery">إعادة إلى: في الطريق</option>
                    <option value="delivered">تم التسليم</option>
                    <option value="cancelled">ملغي</option>
                    <option value="returned">مرتجع بالكامل</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedPastIds((prev) => ({ ...prev, [order.id]: !prev[order.id] }))
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-[11px] font-bold flex items-center gap-1 transition"
                >
                  <span>{isExpanded ? 'إخفاء التفاصيل' : 'التفاصيل'}</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Expandable Body (Always open for Current Active orders; collapsible for Past Archived orders) */}
        {isExpanded && (
          <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-zinc-800/80 space-y-3.5">
            {/* Payment Proof Verification + GPS + Delivery OTP Bar */}
            {(order.walletName || order.transferReference || order.transferReceiptUrl || order.customerLocation?.mapsUrl || order.deliveryOtp) && (
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  {order.walletName && (
                    <span className="text-zinc-300">
                      الدفع: <strong className="text-pink-400">{order.walletName}</strong>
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
                      onClick={() => onOpenReceipt(order.transferReceiptUrl!)}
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
                      type="button"
                      onClick={() => {
                        StorageService.verifyOrderPayment(order.id, 'verified', actorName);
                        refreshData();
                        showToast({ type: 'success', title: `تم اعتماد الدفع للطلب ${order.orderNumber}` });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>اعتماد الحوالة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        StorageService.verifyOrderPayment(order.id, 'rejected', actorName);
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

            {/* Order Items */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.image && (
                      <img src={item.image} alt={item.nameAr} className="w-8 h-8 rounded object-cover shrink-0" />
                    )}
                    <span className="text-zinc-200 truncate">{item.nameAr}</span>
                  </div>
                  <span className="font-mono text-zinc-400 shrink-0 tabular-nums">
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </span>
                </div>
              ))}
            </div>

            {order.customerNotes && (
              <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300">
                <span className="text-zinc-500 font-bold ml-1">ملاحظة العميل:</span>
                {order.customerNotes}
              </div>
            )}

            {/* Arabic Timeline */}
            {order.timeline && order.timeline.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/70">
                <span className="text-[11px] font-bold text-zinc-500 block mb-1.5">الخط الزمني للطلب:</span>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {order.timeline.map((ev, i) => {
                    const evDt = formatDateTimeAr(ev.timestamp);
                    return (
                      <div
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-zinc-950 text-zinc-400 border border-zinc-800"
                      >
                        <strong className="text-zinc-200">{getOrderStatusLabel(ev.status)}</strong> ·{' '}
                        <span className="font-mono">{evDt.date} {evDt.time}</span> ({ev.userName})
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Title & Export Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">إدارة دورة حياة الطلبات</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            فصل كامل بين الطلبات الحالية النشطة التي تحتاج تنفيذاً، وأرشيف الطلبات السابقة المنتهية والمغلقة
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'split' ? 'current' : 'split')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border font-bold text-xs transition ${
              viewMode === 'split'
                ? 'bg-pink-600/20 border-pink-500/40 text-pink-300'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{viewMode === 'split' ? 'العودة لعرض التبويبات' : 'عرض القسمين معاً'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportOrders}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 font-bold text-xs transition"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير Excel</span>
          </button>
        </div>
      </div>

      {/* UNMISTAKABLE 2-WORKSPACE SELECTOR: CURRENT ACTIVE VS PAST ARCHIVE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => setViewMode('current')}
          className={`text-right p-5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
            viewMode === 'current'
              ? 'bg-pink-600/15 border-pink-500 ring-1 ring-pink-500/40'
              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  viewMode === 'current'
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-800 text-pink-400'
                }`}
              >
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-white">الطلبات الحالية (قيد التنفيذ)</h2>
                <p className="text-[11px] text-zinc-400">
                  طلبات نشطة تنتظر التأكيد أو التجهيز أو التوصيل للعميل
                </p>
              </div>
            </div>

            <span
              className={`px-3 py-1 rounded-xl text-lg font-black font-mono tabular-nums ${
                currentOrdersAll.length > 0
                  ? 'bg-pink-600 text-white'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {currentOrdersAll.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-[11px] w-full">
            <div className="flex flex-wrap items-center gap-3 text-zinc-300">
              <span>
                جديدة بانتظار التأكيد:{' '}
                <strong className={stats.pendingCount > 0 ? 'text-amber-300 font-mono' : 'text-zinc-400 font-mono'}>
                  {stats.pendingCount}
                </strong>
              </span>
              <span>
                قيد التجهيز والتوصيل: <strong className="text-sky-300 font-mono">{stats.inProgressCount}</strong>
              </span>
            </div>
            <span className="font-mono font-bold text-pink-300 tabular-nums">
              {formatPrice(stats.currentTotalYER)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('past')}
          className={`text-right p-5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
            viewMode === 'past'
              ? 'bg-zinc-800/80 border-emerald-500/60 ring-1 ring-emerald-500/30'
              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  viewMode === 'past'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-800 text-emerald-400'
                }`}
              >
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-white">الطلبات السابقة (المكتملة والمنتهية)</h2>
                <p className="text-[11px] text-zinc-400">
                  أرشيف مغلق للطلبات المسلمة والملغاة والمرتجعة — منفصل تماماً عن العمل الجاري
                </p>
              </div>
            </div>

            <span className="px-3 py-1 rounded-xl text-lg font-black font-mono tabular-nums bg-zinc-800 text-zinc-200 border border-zinc-700">
              {pastOrdersAll.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-[11px] w-full">
            <div className="flex flex-wrap items-center gap-3 text-zinc-300">
              <span>
                تم تسليمها: <strong className="text-emerald-400 font-mono">{stats.deliveredCount}</strong>
              </span>
              <span>
                ملغاة: <strong className="text-rose-400 font-mono">{stats.cancelledCount}</strong>
              </span>
              {stats.returnedCount > 0 && (
                <span>
                  مرتجعة: <strong className="text-orange-400 font-mono">{stats.returnedCount}</strong>
                </span>
              )}
            </div>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              المسلّمة: {formatPrice(stats.deliveredTotalYER)}
            </span>
          </div>
        </button>
      </div>

      {/* Search & Stage Sub-Filters Bar */}
      <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب، اسم العميل، الهاتف، المنطقة أو المنتج..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        {/* Sub-filters for CURRENT workspace */}
        {(viewMode === 'current' || viewMode === 'split') && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                { id: 'all', label: 'الكل النشط', count: currentOrdersAll.length },
                { id: 'pending', label: 'بانتظار التأكيد', count: stats.pendingCount },
                {
                  id: 'confirmed',
                  label: 'مؤكد',
                  count: currentOrdersAll.filter((o) => o.status === 'confirmed').length,
                },
                {
                  id: 'preparing',
                  label: 'جاري التجهيز',
                  count: currentOrdersAll.filter((o) => o.status === 'preparing').length,
                },
                {
                  id: 'ready',
                  label: 'جاهز للشحن',
                  count: currentOrdersAll.filter((o) => o.status === 'ready').length,
                },
                {
                  id: 'delivery',
                  label: 'مع المندوب / بالتوصيل',
                  count: currentOrdersAll.filter(
                    (o) => o.status === 'out_for_delivery' || o.status === 'assigned'
                  ).length,
                },
                ...(stats.paymentReviewCount > 0
                  ? [{ id: 'payment_review' as const, label: 'حوالات للمراجعة', count: stats.paymentReviewCount }]
                  : []),
              ] as Array<{ id: CurrentStageFilter; label: string; count: number }>
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCurrentFilter(chip.id)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition flex items-center gap-1.5 ${
                  currentFilter === chip.id
                    ? 'bg-pink-600 text-white border-pink-500'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[10px] opacity-85">({chip.count})</span>
              </button>
            ))}
          </div>
        )}

        {/* Sub-filters for PAST workspace */}
        {viewMode === 'past' && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                { id: 'all', label: 'كل السابق', count: pastOrdersAll.length },
                { id: 'delivered', label: 'تم التسليم ✓', count: stats.deliveredCount },
                { id: 'cancelled', label: 'ملغاة ✗', count: stats.cancelledCount },
                { id: 'returned', label: 'مرتجعة / مستردة', count: stats.returnedCount },
              ] as Array<{ id: PastOutcomeFilter; label: string; count: number }>
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setPastFilter(chip.id)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition flex items-center gap-1.5 ${
                  pastFilter === chip.id
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <span>{chip.label}</span>
                <span className="font-mono text-[10px] opacity-85">({chip.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SECTION A: CURRENT ACTIVE ORDERS */}
      {(viewMode === 'current' || viewMode === 'split') && (
        <section className="space-y-3">
          {viewMode === 'split' && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-pink-500/10 border border-pink-500/30">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-pink-400" />
                <h3 className="text-sm font-black text-white">
                  القسم الأول: الطلبات الحالية النشطة ({filteredCurrentOrders.length})
                </h3>
              </div>
              <span className="text-[11px] text-pink-300 font-bold">تحتاج متابعة وتنفيذ</span>
            </div>
          )}

          {filteredCurrentOrders.length === 0 ? (
            <div className="py-14 px-6 rounded-2xl bg-zinc-900 border border-zinc-800 text-center space-y-2.5">
              <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-400" />
              <p className="text-sm font-black text-white">
                {searchQuery.trim()
                  ? 'لا توجد طلبات حالية مطابقة لبحثك'
                  : 'ممتاز! لا توجد طلبات حالية بانتظار التنفيذ في هذه المرحلة'}
              </p>
              <p className="text-xs text-zinc-400">
                {pastOrdersAll.length > 0
                  ? `لديك ${pastOrdersAll.length} طلباً منتهياً محفوظاً بشكل منفصل في قسم «الطلبات السابقة».`
                  : 'أي طلب جديد يجريه العميل سيظهر هنا مباشرة في مقدمة قائمة العمل.'}
              </p>
              {pastOrdersAll.length > 0 && viewMode === 'current' && (
                <button
                  type="button"
                  onClick={() => setViewMode('past')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold text-zinc-200 transition"
                >
                  <Archive className="w-3.5 h-3.5 text-emerald-400" />
                  <span>عرض أرشيف الطلبات السابقة ({pastOrdersAll.length})</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCurrentOrders.map((order) => renderOrderCard(order, false))}
            </div>
          )}
        </section>
      )}

      {/* SECTION B: PAST COMPLETED / CANCELLED ORDERS (ARCHIVE) */}
      {(viewMode === 'past' || viewMode === 'split') && (
        <section className="space-y-3">
          {viewMode === 'split' ? (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 mt-6">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-black text-white">
                  القسم الثاني: أرشيف الطلبات السابقة والمنتهية ({filteredPastOrders.length})
                </h3>
              </div>
              <span className="text-[11px] text-zinc-400 font-bold">مغلقة ومؤرشفة — للقراءة والمراجعة</span>
            </div>
          ) : (
            <div className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2 text-xs text-zinc-400">
              <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                جميع الطلبات هنا <strong className="text-zinc-200">منتهية ومؤرشفة</strong> ومقفلة عن التعديل العرضي حتى لا تختلط مع الطلبات الحالية.
              </span>
            </div>
          )}

          {filteredPastOrders.length === 0 ? (
            <div className="py-14 px-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-center space-y-2">
              <ShoppingCart className="w-10 h-10 mx-auto text-zinc-700" />
              <p className="text-sm font-bold text-zinc-300">لا توجد طلبات سابقة مطابقة للفلتر الحالي</p>
              <p className="text-xs text-zinc-500">
                بمجرد تسليم أي طلب أو إلغائه من قسم «الطلبات الحالية»، ينتقل تلقائياً إلى هذا الأرشيف.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPastOrders.map((order) => renderOrderCard(order, true))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
