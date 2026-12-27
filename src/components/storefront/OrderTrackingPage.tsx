/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Effortless Customer Order Tracking (/track)
 * Automatically splits the customer's orders into two clear sections:
 * "الطلبات الحالية" (Current Orders) and "الطلبات السابقة" (Previous Orders),
 * with live cloud status refresh and an optional fallback lookup for orders
 * placed on another device.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Package,
  CheckCircle2,
  Truck,
  Clock,
  ShieldCheck,
  MessageCircle,
  ArrowRight,
  AlertCircle,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  History,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Plus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StorageService } from '../../services/storage';
import { Order, OrderStatus } from '../../types';
import {
  getOrderStatusLabel,
  getOrderStatusBadgeClass,
  isCurrentOrderStatus,
  isPastOrderStatus,
} from '../../utils/orderStatus';

const STATUS_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'pending', label: 'استلام الطلب' },
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'preparing', label: 'جاري التجهيز' },
  { key: 'out_for_delivery', label: 'في الطريق إليك' },
  { key: 'delivered', label: 'تم التسليم' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'ready' || status === 'assigned') return 2;
  const idx = STATUS_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function formatArabicDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('ar-YE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const OrderTrackingPage: React.FC = () => {
  const {
    setMainView,
    formatPrice,
    settings,
    showToast,
    addToCart,
    setIsCartDrawerOpen,
    refreshCounter,
  } = useApp();
  const { can } = useAuth();

  const isStaffSession = can('admin.access') || can('pos.access') || can('delivery.view');
  const savedPhone = useMemo(() => StorageService.getSavedCustomerPhone(), [refreshCounter]);

  const [orders, setOrders] = useState<Order[]>(() => {
    if (isStaffSession && !StorageService.getSavedCustomerPhone()) {
      return StorageService.getTrackedOrders();
    }
    return StorageService.getCustomerTrackableOrders(StorageService.getSavedCustomerPhone());
  });

  const [sectionFilter, setSectionFilter] = useState<'all' | 'current' | 'past'>('all');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Optional collapsed fallback for customers checking an order from another device
  const [showOtherDeviceLookup, setShowOtherDeviceLookup] = useState(false);
  const [lookupOrderNumber, setLookupOrderNumber] = useState('');
  const [lookupPhone, setLookupPhone] = useState(savedPhone);
  const [isSearchingOther, setIsSearchingOther] = useState(false);

  const loadLocalOrders = useCallback(() => {
    const phone = StorageService.getSavedCustomerPhone();
    if (isStaffSession && !phone) {
      return StorageService.getTrackedOrders();
    }
    return StorageService.getCustomerTrackableOrders(phone);
  }, [isStaffSession]);

  const refreshLiveStatuses = useCallback(
    async (silent = false) => {
      const baseList = loadLocalOrders();
      setOrders(baseList);
      if (baseList.length === 0) return;
      setIsRefreshing(true);
      try {
        const refreshed = await StorageService.refreshTrackedOrders(baseList);
        setOrders(refreshed);
        if (!silent) {
          showToast({ type: 'success', title: 'تم تحديث حالة الطلبات' });
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [loadLocalOrders, showToast]
  );

  // Load and silently refresh live statuses whenever the page mounts or orders sync
  useEffect(() => {
    void refreshLiveStatuses(true);
  }, [refreshCounter, refreshLiveStatuses]);

  const currentOrders = useMemo(
    () => orders.filter((o) => isCurrentOrderStatus(o.status)),
    [orders]
  );
  const pastOrders = useMemo(
    () => orders.filter((o) => isPastOrderStatus(o.status)),
    [orders]
  );

  const toggleExpand = (key: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleReorder = (order: Order) => {
    let added = 0;
    for (const item of order.items) {
      if (!item.productId) continue;
      const prod = StorageService.getProductById(item.productId);
      if (!prod) continue;
      const matchedVariant = item.variantId
        ? prod.variants?.find((v) => v.id === item.variantId)
        : undefined;
      const availableStock = matchedVariant ? matchedVariant.stock : prod.stock;
      if (availableStock > 0 || prod.allowBackorder) {
        addToCart(prod, matchedVariant, item.quantity);
        added++;
      }
    }
    if (added > 0) {
      setIsCartDrawerOpen(true);
      showToast({ type: 'success', title: `تمت إضافة ${added} منتجات إلى السلة` });
    } else {
      showToast({
        type: 'warning',
        title: 'تعذر إعادة الطلب تلقائياً',
        message: 'بعض المنتجات غير متوفرة حالياً أو أُضيفت من جهاز آخر.',
      });
    }
  };

  const handleAddOrderFromOtherDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupOrderNumber.trim() || lookupPhone.replace(/\D/g, '').length < 4) {
      showToast({
        type: 'warning',
        title: 'بيانات ناقصة',
        message: 'يرجى إدخال رقم الطلب وآخر 4 أرقام على الأقل من رقم الهاتف',
      });
      return;
    }

    setIsSearchingOther(true);
    try {
      const found = await StorageService.trackOrder(lookupOrderNumber, lookupPhone);
      if (!found) {
        showToast({
          type: 'error',
          title: 'لم يتم العثور على الطلب',
          message: 'تأكد من تطابق رقم الطلب مع رقم الهاتف المسجل',
        });
        return;
      }

      StorageService.saveTrackedOrderSnapshot(found);
      if (lookupPhone.trim().replace(/\D/g, '').length >= 6) {
        StorageService.saveCustomerPhone(lookupPhone);
      }

      const updated = loadLocalOrders();
      setOrders(updated);
      const foundKey = (found.orderNumber || found.id).toUpperCase();
      setExpandedOrderIds((prev) => ({ ...prev, [foundKey]: true }));
      setSectionFilter(isCurrentOrderStatus(found.status) ? 'current' : 'past');
      setLookupOrderNumber('');
      setShowOtherDeviceLookup(false);
      showToast({
        type: 'success',
        title: 'تمت إضافة الطلب إلى قائمة طلباتك',
        message: `رقم الطلب: ${found.orderNumber}`,
      });
    } finally {
      setIsSearchingOther(false);
    }
  };

  const renderOrderCard = (order: Order, isCurrent: boolean) => {
    const key = (order.orderNumber || order.id).toUpperCase();
    // Current orders stay open by default so customers instantly see progress
    const isExpanded = expandedOrderIds[key] !== undefined ? expandedOrderIds[key] : isCurrent;
    const activeStepIdx = getStepIndex(order.status);
    const isCancelledOrReturned =
      order.status === 'cancelled' ||
      order.status === 'returned' ||
      order.status === 'partially_returned' ||
      order.status === 'refunded';
    const hasReorderableItems = order.items.some((i) => Boolean(i.productId));

    return (
      <div
        key={key}
        className={`rounded-3xl bg-white dark:bg-zinc-900 border transition shadow-sm overflow-hidden ${
          isCurrent
            ? 'border-pink-500/35 dark:border-pink-500/30 shadow-pink-600/5'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {/* Top Summary Row */}
        <button
          type="button"
          onClick={() => toggleExpand(key)}
          className="w-full p-4 sm:p-5 text-right flex flex-wrap items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm sm:text-base font-black text-pink-600 dark:text-pink-400">
                {order.orderNumber}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getOrderStatusBadgeClass(
                  order.status
                )}`}
              >
                {getOrderStatusLabel(order.status)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
              {order.createdAt && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatArabicDate(order.createdAt)}</span>
                </span>
              )}
              {(order.customerArea || order.customerCity) && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-pink-500" />
                  <span>{order.customerArea || order.customerCity}</span>
                </span>
              )}
              <span>{order.items.length} منتج</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-left">
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">الإجمالي</span>
              <span className="text-base sm:text-lg font-black text-zinc-900 dark:text-white tabular-nums">
                {formatPrice(order.total)}
              </span>
            </div>
            <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </button>

        {/* Compact Preview when collapsed */}
        {!isExpanded && (
          <div className="px-4 sm:px-5 pb-4 pt-0 flex flex-wrap items-center justify-between gap-2 text-xs border-t border-zinc-100 dark:border-zinc-800/70">
            <p className="text-zinc-500 dark:text-zinc-400 truncate max-w-md pt-3">
              {order.items.map((i) => `${i.nameAr} (${i.quantity})`).join(' · ')}
            </p>
            <div className="flex items-center gap-2 pt-2">
              {!isCurrent && hasReorderableItems && (
                <button
                  type="button"
                  onClick={() => handleReorder(order)}
                  className="px-3 py-1.5 rounded-xl bg-pink-500/12 hover:bg-pink-500/20 border border-pink-500/30 text-pink-600 dark:text-pink-300 font-bold text-[11px] flex items-center gap-1 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة الطلب</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleExpand(key)}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-[11px] hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
              >
                التفاصيل
              </button>
            </div>
          </div>
        )}

        {/* Expanded Tracking Details */}
        {isExpanded && (
          <div className="p-4 sm:p-5 pt-4 space-y-5 border-t border-zinc-200 dark:border-zinc-800/80">
            {/* Payment Verification Notice */}
            {order.paymentVerificationStatus &&
              order.paymentVerificationStatus !== 'not_required' && (
                <div
                  className={`p-3 rounded-2xl border text-xs flex items-center gap-2.5 ${
                    order.paymentVerificationStatus === 'verified'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : order.paymentVerificationStatus === 'rejected'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                      : 'bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-300'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {order.paymentVerificationStatus === 'verified'
                      ? 'تم التحقق من الحوالة البنكية واعتماد الدفع.'
                      : order.paymentVerificationStatus === 'rejected'
                      ? 'لم يتم تأكيد الحوالة المرفقة — يرجى التواصل عبر واتساب المتجر.'
                      : 'إيصال / مرجع الحوالة قيد المراجعة والتأكيد من قسم المحاسبة.'}
                  </span>
                </div>
              )}

            {/* Progress Stepper */}
            {isCancelledOrReturned ? (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  حالة الطلب: <strong>{getOrderStatusLabel(order.status)}</strong>
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2 text-center">
                {STATUS_STEPS.map((st, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <div key={st.key} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border text-xs font-black transition ${
                          done
                            ? isCurrent
                              ? 'bg-pink-600 text-white border-pink-500 shadow-lg shadow-pink-600/25'
                              : 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20'
                            : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-400 dark:text-zinc-500 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span
                        className={`text-[10px] sm:text-xs font-bold leading-tight ${
                          done ? 'text-zinc-900 dark:text-white' : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {st.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Items */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                <span>تفاصيل المنتجات ({order.items.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {order.items.map((item, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200 line-clamp-2">
                      {item.nameAr}
                    </span>
                    <div className="text-left shrink-0">
                      <span className="font-mono text-pink-600 dark:text-pink-400 font-bold block">
                        {formatPrice(item.totalPrice || item.unitPrice * item.quantity)}
                      </span>
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                        الكمية: {item.quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Timeline Log */}
            {order.timeline && order.timeline.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800/80">
                <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>سجل التحديثات</span>
                </h3>
                <div className="space-y-1.5 text-[11px]">
                  {order.timeline.map((ev, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-2"
                    >
                      <span className="text-zinc-800 dark:text-zinc-200">
                        {ev.note || getOrderStatusLabel(ev.status)}
                      </span>
                      <span className="font-mono text-zinc-500 shrink-0">
                        {new Date(ev.timestamp).toLocaleString('ar-YE')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {!isCurrent && hasReorderableItems && (
                <button
                  type="button"
                  onClick={() => handleReorder(order)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة طلب نفس المنتجات</span>
                </button>
              )}
              <a
                href={`https://wa.me/${(settings.whatsapp || '967777313313').replace(/\D/g, '')}?text=${encodeURIComponent(
                  `مرحباً، أود الاستفسار عن طلبي رقم ${order.orderNumber}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تواصل عبر واتساب بخصوص هذا الطلب</span>
              </a>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 py-8 px-4 sm:px-6 pb-28">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Truck className="w-6 h-6 text-pink-600 dark:text-pink-400" />
              <span>تتبع الطلبات</span>
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              تابع طلباتك الحالية وراجع طلباتك السابقة مباشرةً دون الحاجة لحفظ رقم الطلب
            </p>
          </div>
          <div className="flex items-center gap-2">
            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => void refreshLiveStatuses(false)}
                disabled={isRefreshing}
                className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500/50 text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition disabled:opacity-60"
                title="تحديث حالة الطلبات"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-pink-500 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">تحديث</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMainView('storefront')}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة للمتجر</span>
            </button>
          </div>
        </div>

        {/* Two Primary Section Cards: Current Orders vs Previous Orders */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSectionFilter((prev) => (prev === 'current' ? 'all' : 'current'))}
            className={`p-4 rounded-3xl border text-right transition flex items-center justify-between gap-2 ${
              sectionFilter === 'current'
                ? 'bg-pink-600/12 border-pink-500 shadow-md shadow-pink-600/10'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-pink-500/40'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-pink-600 dark:text-pink-400">
                <Truck className="w-4 h-4" />
                <span className="text-xs sm:text-sm font-black">الطلبات الحالية</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                قيد المراجعة أو التجهيز أو التوصيل
              </p>
            </div>
            <span className="w-9 h-9 rounded-2xl bg-pink-600 text-white font-mono text-sm font-black flex items-center justify-center shrink-0">
              {currentOrders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSectionFilter((prev) => (prev === 'past' ? 'all' : 'past'))}
            className={`p-4 rounded-3xl border text-right transition flex items-center justify-between gap-2 ${
              sectionFilter === 'past'
                ? 'bg-emerald-600/12 border-emerald-500 shadow-md shadow-emerald-600/10'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-emerald-500/40'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <History className="w-4 h-4" />
                <span className="text-xs sm:text-sm font-black">الطلبات السابقة</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                المُسلَّمة أو المكتملة أو الملغاة
              </p>
            </div>
            <span className="w-9 h-9 rounded-2xl bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-white font-mono text-sm font-black flex items-center justify-center shrink-0">
              {pastOrders.length}
            </span>
          </button>
        </div>

        {/* Active filter reset pill */}
        {sectionFilter !== 'all' && (
          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-zinc-500 dark:text-zinc-400 font-bold">
              عرض: {sectionFilter === 'current' ? 'الطلبات الحالية فقط' : 'الطلبات السابقة فقط'}
            </span>
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className="text-pink-600 dark:text-pink-400 font-extrabold hover:underline"
            >
              عرض القسمين معاً
            </button>
          </div>
        )}

        {/* Section 1: Current Orders */}
        {(sectionFilter === 'all' || sectionFilter === 'current') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-600" />
                <span>الطلبات الحالية ({currentOrders.length})</span>
              </h2>
            </div>

            {currentOrders.length === 0 ? (
              <div className="p-8 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-2.5">
                <Truck className="w-9 h-9 mx-auto text-zinc-300 dark:text-zinc-700" />
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                  لا توجد طلبات حالية قيد التنفيذ
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  عند إتمام أي طلب جديد سيظهر هنا مباشرةً لمتابعة حالته خطوة بخطوة.
                </p>
                <button
                  type="button"
                  onClick={() => setMainView('storefront')}
                  className="mt-1 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>تصفح المتجر</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {currentOrders.map((order) => renderOrderCard(order, true))}
              </div>
            )}
          </section>
        )}

        {/* Section 2: Previous Orders */}
        {(sectionFilter === 'all' || sectionFilter === 'past') && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>الطلبات السابقة ({pastOrders.length})</span>
              </h2>
            </div>

            {pastOrders.length === 0 ? (
              <div className="p-7 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-1.5">
                <History className="w-8 h-8 mx-auto text-zinc-300 dark:text-zinc-700" />
                <p className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-300">
                  لا توجد طلبات سابقة محفوظة على هذا الجهاز بعد
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  كل طلب يتم تسليمه أو إنهاؤه يُنقل تلقائياً إلى هنا لسهولة المراجعة وإعادة الطلب.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pastOrders.map((order) => renderOrderCard(order, false))}
              </div>
            )}
          </section>
        )}

        {/* Subtle Secondary Fallback: Add Order Placed on Another Device */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowOtherDeviceLookup((v) => !v)}
            className="w-full py-3 px-4 rounded-2xl bg-white/80 dark:bg-zinc-900/70 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-pink-500/60 text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 flex items-center justify-center gap-2 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>هل لديك طلب تم من جهاز آخر؟ أضفه إلى قائمتك</span>
            {showOtherDeviceLookup ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showOtherDeviceLookup && (
            <form
              onSubmit={handleAddOrderFromOtherDevice}
              className="mt-3 p-4 sm:p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg space-y-3.5 text-xs"
            >
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                أدخل رقم الطلب والهاتف مرة واحدة فقط، وسيُحفظ الطلب تلقائياً داخل قسم الطلبات الحالية أو السابقة لمتابعته لاحقاً بسهولة.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1.5">
                    رقم الطلب *
                  </label>
                  <input
                    type="text"
                    value={lookupOrderNumber}
                    onChange={(e) => setLookupOrderNumber(e.target.value)}
                    placeholder="مثال: ORD-123456"
                    required
                    className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono uppercase focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1.5">
                    رقم الهاتف المسجل *
                  </label>
                  <input
                    type="tel"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    placeholder="مثال: 777XXXXXX"
                    required
                    className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isSearchingOther}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                {isSearchingOther ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>إضافة ومتابعة الطلب</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
