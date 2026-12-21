/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Live Customer Order Tracking Portal (/track)
 */

import React, { useState } from 'react';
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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { Order, OrderStatus } from '../../types';
import { getOrderStatusLabel, getOrderStatusBadgeClass } from '../../utils/orderStatus';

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

export const OrderTrackingPage: React.FC = () => {
  const { setMainView, formatPrice, settings, showToast } = useApp();
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || phone.replace(/\D/g, '').length < 4) {
      showToast({
        type: 'warning',
        title: 'بيانات ناقصة',
        message: 'يرجى إدخال رقم الطلب وآخر 4 أرقام على الأقل من رقم الهاتف',
      });
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    try {
      const result = await StorageService.trackOrder(orderNumber, phone);
      setTrackedOrder(result);
      if (!result) {
        showToast({
          type: 'error',
          title: 'لم يتم العثور على الطلب',
          message: 'تأكد من تطابق رقم الطلب مع رقم الهاتف المسجل',
        });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const activeStepIdx = trackedOrder ? getStepIndex(trackedOrder.status) : 0;
  const isCancelled =
    trackedOrder?.status === 'cancelled' ||
    trackedOrder?.status === 'returned' ||
    trackedOrder?.status === 'refunded';

  return (
    <div className="flex-1 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 py-8 px-4 sm:px-6 pb-28">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Truck className="w-6 h-6 text-pink-600 dark:text-pink-400" />
              <span>تتبع حالة الطلب المباشر</span>
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              تابع حالة شحنتك ومراجعة الدفع لحظة بلحظة في عدن
            </p>
          </div>
          <button
            onClick={() => setMainView('storefront')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للمتجر</span>
          </button>
        </div>

        {/* Search Card */}
        <form
          onSubmit={handleTrack}
          className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1.5">رقم الطلب *</label>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="مثال: ORD-123456"
                required
                className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono uppercase focus:outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1.5">رقم الهاتف المسجل *</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="مثال: 777XXXXXX"
                required
                className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSearching}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>بحث وتتبع الطلب</span>
          </button>
        </form>

        {/* Result */}
        {trackedOrder ? (
          <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-lg font-black text-pink-600 dark:text-pink-400">
                    {trackedOrder.orderNumber}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getOrderStatusBadgeClass(trackedOrder.status)}`}>
                    {getOrderStatusLabel(trackedOrder.status)}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400" />
                  <span>{trackedOrder.customerArea || trackedOrder.customerCity}</span>
                </p>
              </div>

              <div className="text-left">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 block">إجمالي الطلب</span>
                <span className="text-lg font-black text-zinc-900 dark:text-white tabular-nums">
                  {formatPrice(trackedOrder.total)}
                </span>
              </div>
            </div>

            {/* Payment Verification Badge */}
            {trackedOrder.paymentVerificationStatus &&
              trackedOrder.paymentVerificationStatus !== 'not_required' && (
                <div
                  className={`p-3 rounded-2xl border text-xs flex items-center gap-2.5 ${
                    trackedOrder.paymentVerificationStatus === 'verified'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : trackedOrder.paymentVerificationStatus === 'rejected'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                      : 'bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-300'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {trackedOrder.paymentVerificationStatus === 'verified'
                      ? 'تم التحقق من الحوالة البنكية واعتماد الدفع.'
                      : trackedOrder.paymentVerificationStatus === 'rejected'
                      ? 'لم يتم تأكيد الحوالة المرفقة — يرجى التواصل عبر واتساب المتجر.'
                      : 'إيصال / مرجع الحوالة قيد المراجعة والتأكيد من قسم المحاسبة.'}
                  </span>
                </div>
              )}

            {/* Stepper Timeline */}
            {isCancelled ? (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>هذا الطلب في حالة: <strong>{getOrderStatusLabel(trackedOrder.status)}</strong></span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2 text-center">
                {STATUS_STEPS.map((st, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <div key={st.key} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center border text-xs font-black transition ${
                          done
                            ? 'bg-pink-600 text-white border-pink-500 shadow-lg shadow-pink-600/25'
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
                <span>تفاصيل المنتجات ({trackedOrder.items.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {trackedOrder.items.map((item, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between"
                  >
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">{item.nameAr}</span>
                    <div className="text-left shrink-0 mr-2">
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
            {trackedOrder.timeline && trackedOrder.timeline.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>سجل التحديثات</span>
                </h3>
                <div className="space-y-1.5 text-[11px]">
                  {trackedOrder.timeline.map((ev, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-2"
                    >
                      <span className="text-zinc-800 dark:text-zinc-200">{ev.note || getOrderStatusLabel(ev.status)}</span>
                      <span className="font-mono text-zinc-500 shrink-0">
                        {new Date(ev.timestamp).toLocaleString('ar-YE')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* WhatsApp Help */}
            <a
              href={`https://wa.me/${(settings.whatsapp || '967777313313').replace(/\D/g, '')}?text=${encodeURIComponent(
                `مرحباً، أود الاستفسار عن طلبي رقم ${trackedOrder.orderNumber}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل مع خدمة العملاء عبر واتساب بخصوص هذا الطلب</span>
            </a>
          </div>
        ) : (
          hasSearched &&
          !isSearching && (
            <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-2 text-zinc-500 dark:text-zinc-400">
              <AlertCircle className="w-10 h-10 mx-auto text-zinc-400 dark:text-zinc-600" />
              <p className="text-sm font-bold text-zinc-900 dark:text-white">لم نتمكن من مطابقة الطلب</p>
              <p className="text-xs">تأكد من كتابة رقم الطلب مثل ORD-XXXXXX ورقم الهاتف الصحيح.</p>
            </div>
          )
        )}
      </div>
    </div>
  );
};
