/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Delivery Shipments, Drivers GPS Portal & OTP Proof-of-Delivery (Aden)
 */

import React, { useState, useMemo } from 'react';
import {
  Truck,
  Plus,
  Search,
  MapPin,
  MessageCircle,
  X,
  User,
  ShieldAlert,
  Navigation,
  PhoneCall,
  KeyRound,
  Banknote,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { DeliveryRecord, Order } from '../../../types';

export const DeliveryTab: React.FC = () => {
  const { refreshCounter, refreshData, showToast, formatPrice, currentUser } = useApp();
  const { can, userProfile } = useAuth();

  const deliveries = useMemo(() => StorageService.getDeliveries(), [refreshCounter]);
  const orders = useMemo(() => StorageService.getOrders(), [refreshCounter]);

  const canManageDispatch = can('orders.manage');
  const canUpdateDelivery = can('delivery.update');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Delivery Form State
  const [formOrderId, setFormOrderId] = useState('');
  const [formDriverName, setFormDriverName] = useState('كابتن محمد اليافعي');
  const [formDriverPhone, setFormDriverPhone] = useState('777123456');
  const [formFee, setFormFee] = useState<number>(1500);
  const [formNotes, setFormNotes] = useState('');

  // Proof of Delivery (OTP) Modal State
  const [podTarget, setPodTarget] = useState<{ delivery: DeliveryRecord; order?: Order } | null>(null);
  const [podOtp, setPodOtp] = useState('');
  const [podSignatureName, setPodSignatureName] = useState('');
  const [podNote, setPodNote] = useState('');

  const filteredDeliveries = useMemo(() => {
    return deliveries.filter((d) => {
      const matchSearch =
        d.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.driverName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.address.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'all' || d.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [deliveries, searchQuery, statusFilter]);

  if (!can('delivery.view')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بالوصول إلى قسم التوصيل والشحنات</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    if (!canManageDispatch) return;
    const pendingOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed');
    setFormOrderId(pendingOrders[0]?.id || orders[0]?.id || '');
    setFormDriverName('كابتن محمد اليافعي');
    setFormDriverPhone('777123456');
    setFormFee(1500);
    setFormNotes('');
    setIsModalOpen(true);
  };

  const handleCreateDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageDispatch) return;
    const order = orders.find((o) => o.id === formOrderId);
    if (!order) {
      showToast({ type: 'warning', title: 'يرجى اختيار الطلب المراد توصيله' });
      return;
    }

    StorageService.createDelivery({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      address: `${order.customerCity} - ${order.customerAddress}`,
      driverName: formDriverName.trim(),
      driverPhone: formDriverPhone.trim(),
      status: 'assigned',
      deliveryFee: Number(formFee) || 0,
      notes: formNotes.trim() || undefined,
    });

    refreshData();
    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: 'تم إسناد الشحنة وتعيين المندوب بنجاح',
      message: `الطلب: ${order.orderNumber} - المندوب: ${formDriverName}`,
    });
  };

  const handleStatusChange = (
    delivery: DeliveryRecord,
    newStatus: DeliveryRecord['status'],
    linkedOrder?: Order
  ) => {
    if (!canUpdateDelivery) return;

    if (newStatus === 'delivered') {
      setPodTarget({ delivery, order: linkedOrder });
      setPodOtp('');
      setPodSignatureName(delivery.customerName);
      setPodNote('');
      return;
    }

    StorageService.updateDeliveryStatus(
      delivery.id,
      newStatus,
      userProfile?.displayName || currentUser.name
    );
    refreshData();
    showToast({
      type: 'success',
      title: 'تم تحديث حالة الشحنة',
      message: `شحنة ${delivery.orderNumber} أصبحت: ${
        newStatus === 'on_the_way'
          ? 'في الطريق للعميل'
          : newStatus === 'picked_up'
          ? 'تم الاستلام من المحل'
          : 'معينة للمندوب'
      }`,
    });
  };

  const handleConfirmProofOfDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTarget) return;

    const expectedOtp = podTarget.order?.deliveryOtp;
    if (expectedOtp && podOtp.trim() !== expectedOtp) {
      showToast({
        type: 'error',
        title: 'رمز تأكيد التسليم (OTP) غير مطابق',
        message: 'اطلب الرمز المكون من 4 أرقام من العميل لإتمام التسليم',
      });
      return;
    }

    const proofSummary = `تم التسليم للمستلم (${podSignatureName.trim() || podTarget.delivery.customerName})${
      podOtp.trim() ? ` · OTP:${podOtp.trim()}` : ''
    }${podNote.trim() ? ` · ${podNote.trim()}` : ''}`;

    StorageService.updateDeliveryStatus(
      podTarget.delivery.id,
      'delivered',
      userProfile?.displayName || currentUser.name,
      undefined,
      proofSummary
    );

    setPodTarget(null);
    refreshData();
    showToast({
      type: 'success',
      title: `تم توثيق تسليم الشحنة ${podTarget.delivery.orderNumber} بنجاح`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-pink-400" />
            <span>بوابة المناديب والشحنات والتوصيل (عدن)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            خريطة GPS للعميل، تحصيل الدفع عند الاستلام، وتأكيد التسليم برمز التحقق (OTP)
          </p>
        </div>

        {canManageDispatch && (
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إسناد شحنة جديدة لمندوب</span>
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي الشحنات</span>
          <span className="text-xl font-black text-white font-mono">{deliveries.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">شحنات قيد التوصيل الآن</span>
          <span className="text-xl font-black text-pink-400 font-mono">
            {deliveries.filter((d) => d.status === 'on_the_way' || d.status === 'picked_up').length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">تم التسليم بنجاح</span>
          <span className="text-xl font-black text-emerald-400 font-mono">
            {deliveries.filter((d) => d.status === 'delivered').length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">نقطة الانطلاق</span>
          <span className="text-sm font-bold text-white block">عدن - خور مكسر</span>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900 p-3 rounded-2xl border border-zinc-800">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب، اسم العميل، اسم المندوب، أو العنوان..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="all">جميع الحالات</option>
          <option value="waiting">في الانتظار</option>
          <option value="assigned">تم التعيين للمندوب</option>
          <option value="picked_up">تم الاستلام من المحل</option>
          <option value="on_the_way">في الطريق للعميل</option>
          <option value="delivered">تم التسليم بنجاح</option>
        </select>
      </div>

      {/* Deliveries List */}
      <div className="space-y-3">
        {filteredDeliveries.length === 0 ? (
          <div className="py-14 text-center text-zinc-500 bg-zinc-900 rounded-3xl border border-zinc-800">
            <Truck className="w-10 h-10 mx-auto text-zinc-700 mb-2" />
            <p className="font-bold text-sm">لا توجد شحنات توصيل مسجلة</p>
          </div>
        ) : (
          filteredDeliveries.map((d) => {
            const cleanCustPhone = d.customerPhone?.replace(/\D/g, '') || '';
            const linkedOrder = orders.find((o) => o.id === d.orderId || o.orderNumber === d.orderNumber);
            const isCOD = linkedOrder?.paymentMethod === 'cash_on_delivery' && linkedOrder.paymentStatus !== 'paid';

            return (
              <div
                key={d.id}
                className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-black text-cyan-400 bg-zinc-950 px-3 py-1 rounded-xl border border-zinc-800">
                      {d.orderNumber}
                    </span>
                    <span className="font-bold text-white text-sm">{d.customerName}</span>
                    {linkedOrder && (
                      <span
                        className={`px-2.5 py-0.5 rounded-lg font-bold text-[11px] flex items-center gap-1 ${
                          isCOD
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        {isCOD
                          ? `تحصيل عند التسليم: ${formatPrice(linkedOrder.total)}`
                          : 'مدفوع / محفظة'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-zinc-400 text-[11px]">
                    <span className="flex items-center gap-1 text-zinc-300">
                      <MapPin className="w-3.5 h-3.5 text-pink-400" />
                      {d.address}
                    </span>

                    <span className="flex items-center gap-1 text-zinc-300">
                      <User className="w-3.5 h-3.5 text-cyan-400" />
                      المندوب: <strong>{d.driverName}</strong>
                    </span>

                    {d.deliveryFee > 0 && (
                      <span className="text-pink-400 font-mono font-bold">
                        أجرة التوصيل: {formatPrice(d.deliveryFee)}
                      </span>
                    )}
                  </div>

                  {/* Driver Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {cleanCustPhone && (
                      <>
                        <a
                          href={`tel:${cleanCustPhone}`}
                          className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold flex items-center gap-1"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-pink-400" />
                          <span>اتصال بالعميل</span>
                        </a>
                        <a
                          href={`https://wa.me/${cleanCustPhone.startsWith('967') ? cleanCustPhone : '967' + cleanCustPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 font-bold flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      </>
                    )}
                    {linkedOrder?.customerLocation?.mapsUrl && (
                      <a
                        href={linkedOrder.customerLocation.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 font-bold flex items-center gap-1"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>فتح الموقع في خرائط جوجل (GPS)</span>
                      </a>
                    )}
                  </div>

                  {d.notes && (
                    <p className="text-[11px] text-zinc-400 bg-zinc-950 px-3 py-1.5 rounded-lg border border-zinc-800/80">
                      ملاحظات: {d.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 border-t md:border-t-0 pt-2 md:pt-0 border-zinc-800 shrink-0">
                  <select
                    value={d.status}
                    disabled={!canUpdateDelivery}
                    onChange={(e) =>
                      handleStatusChange(d, e.target.value as DeliveryRecord['status'], linkedOrder)
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold border disabled:opacity-60 ${
                      d.status === 'delivered'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : d.status === 'on_the_way'
                        ? 'bg-pink-500/20 text-pink-300 border-pink-500/40'
                        : 'bg-zinc-800 text-zinc-200 border-zinc-700'
                    }`}
                  >
                    <option value="waiting">في الانتظار</option>
                    <option value="assigned">تم التعيين للمندوب</option>
                    <option value="picked_up">تم الاستلام من المحل</option>
                    <option value="on_the_way">في الطريق للعميل</option>
                    <option value="delivered">تم التسليم (توثيق OTP)</option>
                  </select>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Proof of Delivery OTP Modal */}
      {podTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmProofOfDelivery}
            className="w-full max-w-md bg-zinc-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl text-right space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-400" />
                <span>توثيق التسليم وإدخال رمز العميل</span>
              </h3>
              <button
                type="button"
                onClick={() => setPodTarget(null)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-400">رقم الطلب:</span>
                <span className="font-mono font-black text-pink-400">{podTarget.delivery.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">العميل:</span>
                <span className="font-bold text-white">{podTarget.delivery.customerName}</span>
              </div>
              {podTarget.order?.paymentMethod === 'cash_on_delivery' && (
                <div className="flex justify-between pt-1 border-t border-zinc-800">
                  <span className="text-rose-400 font-bold">المطلوب تحصيله نقداً:</span>
                  <span className="font-mono font-black text-rose-300">
                    {formatPrice(podTarget.order.total)}
                  </span>
                </div>
              )}
            </div>

            {podTarget.order?.deliveryOtp && (
              <div>
                <label className="block text-zinc-300 font-bold mb-1">
                  رمز تأكيد الاستلام من العميل (4 أرقام) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={podOtp}
                  onChange={(e) => setPodOtp(e.target.value)}
                  placeholder="أدخل رمز OTP من شاشة العميل"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2.5 text-center font-mono text-lg tracking-widest text-emerald-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <label className="block text-zinc-400 mb-1">اسم المستلم الفعلي</label>
              <input
                type="text"
                value={podSignatureName}
                onChange={(e) => setPodSignatureName(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">ملاحظات التسليم (اختياري)</label>
              <input
                type="text"
                value={podNote}
                onChange={(e) => setPodNote(e.target.value)}
                placeholder="مثال: تم استلام المبلغ كاملاً وتسليم الشحنة"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPodTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>اعتماد التسليم النهائي</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Delivery Modal */}
      {isModalOpen && canManageDispatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">إسناد شحنة وتعيين مندوب توصيل</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDelivery} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">اختر الطلب المراد توصيله *</label>
                <select
                  value={formOrderId}
                  onChange={(e) => setFormOrderId(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                >
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.customerName} ({o.customerCity} - {o.customerAddress}) — {formatPrice(o.total)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">اسم مندوب التوصيل *</label>
                  <input
                    type="text"
                    required
                    value={formDriverName}
                    onChange={(e) => setFormDriverName(e.target.value)}
                    placeholder="اسم المندوب"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">رقم هاتف المندوب *</label>
                  <input
                    type="tel"
                    required
                    value={formDriverPhone}
                    onChange={(e) => setFormDriverPhone(e.target.value)}
                    placeholder="777XXXXXX"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">رسوم وأجرة التوصيل</label>
                <input
                  type="number"
                  min="0"
                  value={formFee}
                  onChange={(e) => setFormFee(parseFloat(e.target.value) || 0)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات وتعليمات التسليم</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="رقم هاتف احتياطي، وقت التسليم المفضل..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold shadow-lg shadow-pink-500/20"
                >
                  إسناد الشحنة وتعيين المندوب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
