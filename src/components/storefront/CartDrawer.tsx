/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Tag,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Truck,
  Building2,
  Wallet,
  ShoppingBag,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { Order } from '../../types';

export const CartDrawer: React.FC = () => {
  const {
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    cartSubtotal,
    cartDiscount,
    cartShippingFee,
    cartTotal,
    settings,
    showToast,
    refreshData,
  } = useApp();

  const [couponInput, setCouponInput] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  // Checkout form fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('الرياض');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash_on_delivery' | 'card' | 'bank_transfer' | 'wallet'>('cash_on_delivery');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isCartDrawerOpen) return null;

  // Free shipping calculation
  const amountToFreeShipping = Math.max(0, settings.freeShippingThreshold - cartSubtotal);
  const freeShippingProgress = Math.min(100, (cartSubtotal / settings.freeShippingThreshold) * 100);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    applyCouponCode(couponInput.trim());
    setCouponInput('');
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      showToast({ type: 'warning', title: 'يرجى ملء جميع الحقول الإلزامية (الاسم، الجوال، العنوان)' });
      return;
    }

    setIsSubmitting(true);

    try {
      // Create idempotent submission key
      const idempotencyKey = `checkout-${Date.now()}-${phone.trim()}`;

      const orderItems = cart.map(c => ({
        productId: c.product.id,
        variantId: c.variant?.id,
        nameAr: c.variant ? `${c.product.nameAr} (${c.variant.title})` : c.product.nameAr,
        storeId: c.product.storeId,
        quantity: c.quantity,
        unitPrice: c.variant ? c.variant.price : c.product.sellingPrice,
        costPrice: c.variant ? c.variant.costPrice : c.product.costPrice,
        totalPrice: (c.variant ? c.variant.price : c.product.sellingPrice) * c.quantity,
        image: c.product.mainImage,
      }));

      const newOrder = StorageService.createOrder({
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        customerAddress: address.trim(),
        customerCity: city,
        customerNotes: notes.trim(),
        items: orderItems,
        subtotal: cartSubtotal,
        discount: cartDiscount,
        couponCode: appliedCoupon?.code,
        shippingFee: cartShippingFee,
        total: cartTotal,
        paymentMethod,
        paymentStatus: paymentMethod === 'card' ? 'paid' : 'unpaid',
      }, idempotencyKey);

      setCompletedOrder(newOrder);
      clearCart();
      refreshData();
      showToast({ type: 'success', title: `تم تأكيد طلبكم بنجاح برقم: ${newOrder.orderNumber}` });
    } catch (err: unknown) {
      const error = err as Error;
      showToast({ type: 'error', title: 'تعذر إكمال الطلب', message: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppInquiry = (order: Order) => {
    const text = `مرحبًا عالم الباشا، أود الاستفسار ومتابعة طلبي رقم: ${order.orderNumber} بمبلغ ${order.total} ر.س. باسم ${order.customerName}.`;
    const url = `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-zinc-900 border-r border-zinc-800 h-full shadow-2xl flex flex-col text-right text-zinc-100">
        {/* Drawer Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              {completedOrder
                ? 'تم استلام طلبكم'
                : isCheckingOut
                ? 'إتمام عملية الشراء'
                : `سلة مشتريات عالم الباشا (${cart.length})`}
            </h2>
          </div>
          <button
            onClick={() => {
              setIsCartDrawerOpen(false);
              setIsCheckingOut(false);
              setCompletedOrder(null);
            }}
            className="p-1 text-zinc-400 hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Order Success State */}
        {completedOrder ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">شكرًا لثقتكم بعالم الباشا!</h3>
              <p className="text-xs text-zinc-400 mt-1">تم تسجيل طلبكم بنجاح وجارٍ إعداده للشحن الفوري</p>
            </div>

            <div className="w-full bg-zinc-800/60 p-4 rounded-2xl border border-zinc-700/60 text-right space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-zinc-700/40">
                <span className="text-zinc-400">رقم الطلب:</span>
                <span className="font-mono font-bold text-amber-400">{completedOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-700/40">
                <span className="text-zinc-400">اسم العميل:</span>
                <span className="font-semibold text-white">{completedOrder.customerName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-700/40">
                <span className="text-zinc-400">وجهة التوصيل:</span>
                <span className="font-semibold text-white">{completedOrder.customerCity} - {completedOrder.customerAddress}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-700/40">
                <span className="text-zinc-400">وسيلة الدفع:</span>
                <span className="font-semibold text-white">
                  {completedOrder.paymentMethod === 'cash_on_delivery' && 'الدفع عند الاستلام'}
                  {completedOrder.paymentMethod === 'card' && 'بطاقة مدى / ائتمانية'}
                  {completedOrder.paymentMethod === 'bank_transfer' && 'تحويل بنكي مباشر'}
                  {completedOrder.paymentMethod === 'wallet' && 'محفظة العميل'}
                </span>
              </div>
              <div className="flex justify-between py-1 text-sm font-bold pt-1">
                <span className="text-zinc-300">الإجمالي النهائي:</span>
                <span className="text-amber-400">{completedOrder.total} ر.س</span>
              </div>
            </div>

            <div className="w-full space-y-2 pt-2">
              <button
                onClick={() => handleWhatsAppInquiry(completedOrder)}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition"
              >
                <span>متابعة الطلب عبر واتساب</span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setCompletedOrder(null);
                  setIsCheckingOut(false);
                  setIsCartDrawerOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition"
              >
                متابعة التسوق
              </button>
            </div>
          </div>
        ) : isCheckingOut ? (
          /* Checkout Step */
          <form onSubmit={handlePlaceOrder} className="flex-1 overflow-y-auto p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3 text-xs">
              <button
                type="button"
                onClick={() => setIsCheckingOut(false)}
                className="flex items-center gap-1.5 text-zinc-400 hover:text-amber-400 text-xs mb-2 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>العودة لتعديل السلة</span>
              </button>

              <h3 className="font-bold text-sm text-white border-b border-zinc-800 pb-2">
                بيانات التوصيل والاستلام
              </h3>

              <div>
                <label className="block text-zinc-400 mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: عبد الله السالم"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">رقم الجوال *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500 font-mono text-left"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1">المدينة *</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="الرياض">الرياض</option>
                    <option value="جدة">جدة</option>
                    <option value="الدمام">الدمام</option>
                    <option value="مكة المكرمة">مكة المكرمة</option>
                    <option value="المدينة المنورة">المدينة المنورة</option>
                    <option value="الخبر">الخبر</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">الحي / المنطقة</label>
                  <input
                    type="text"
                    placeholder="مثال: حي النرجس"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">العنوان التفصيلي / الشارع ورقم المبنى *</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="مثال: شارع أنس بن مالك، فيلا 24"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات التوصيل (اختياري)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات خاصة بموعد الاستلام أو كود الباب..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Payment Method Selector */}
              <h3 className="font-bold text-sm text-white border-t border-zinc-800 pt-3 pb-1">
                طريقة الدفع
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <label
                  onClick={() => setPaymentMethod('cash_on_delivery')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer text-center transition ${
                    paymentMethod === 'cash_on_delivery'
                      ? 'border-amber-500 bg-amber-500/10 text-white font-bold'
                      : 'border-zinc-800 bg-zinc-800/40 text-zinc-400'
                  }`}
                >
                  <Truck className="w-5 h-5 text-amber-400" />
                  <span>دفع عند الاستلام</span>
                </label>

                <label
                  onClick={() => setPaymentMethod('card')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer text-center transition ${
                    paymentMethod === 'card'
                      ? 'border-amber-500 bg-amber-500/10 text-white font-bold'
                      : 'border-zinc-800 bg-zinc-800/40 text-zinc-400'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-amber-400" />
                  <span>بطاقة مدى / فيزا</span>
                </label>

                <label
                  onClick={() => setPaymentMethod('bank_transfer')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer text-center transition ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-amber-500 bg-amber-500/10 text-white font-bold'
                      : 'border-zinc-800 bg-zinc-800/40 text-zinc-400'
                  }`}
                >
                  <Building2 className="w-5 h-5 text-amber-400" />
                  <span>تحويل بنكي</span>
                </label>

                <label
                  onClick={() => setPaymentMethod('wallet')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer text-center transition ${
                    paymentMethod === 'wallet'
                      ? 'border-amber-500 bg-amber-500/10 text-white font-bold'
                      : 'border-zinc-800 bg-zinc-800/40 text-zinc-400'
                  }`}
                >
                  <Wallet className="w-5 h-5 text-amber-400" />
                  <span>رصيد المحفظة</span>
                </label>
              </div>
            </div>

            {/* Financial summary & Submit button */}
            <div className="border-t border-zinc-800 pt-3 space-y-2">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>إجمالي الطلب مع التوصيل:</span>
                <span className="text-base font-black text-amber-400 tabular-nums">{cartTotal} ر.س</span>
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
              >
                {isSubmitting ? 'جارٍ تسجيل الطلب...' : 'تأكيد وإرسال الطلب الآن'}
              </button>
            </div>
          </form>
        ) : (
          /* Cart Items List */
          <div className="flex-1 overflow-y-auto flex flex-col justify-between">
            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-500 space-y-3">
                <ShoppingBag className="w-16 h-16 text-zinc-700" />
                <p className="text-sm font-bold text-zinc-300">سلة المشتريات فارغة</p>
                <p className="text-xs text-zinc-500">تصفح أقسام عالم الباشا الخمسة وأضف ما يعجبك إلى السلة الموحدة</p>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                {/* Free Shipping Notification */}
                <div className="bg-zinc-800/40 p-3 rounded-2xl border border-zinc-800 space-y-1.5 text-xs">
                  <div className="flex justify-between font-semibold">
                    {amountToFreeShipping === 0 ? (
                      <span className="text-emerald-400 font-bold">تهانينا! حصلت على شحن مجاني لكامل طلبك</span>
                    ) : (
                      <span className="text-zinc-300">
                        أضف <strong className="text-amber-400 font-bold">{amountToFreeShipping} ر.س</strong> للحصول على شحن مجاني
                      </span>
                    )}
                    <span className="text-zinc-500 font-mono">{Math.round(freeShippingProgress)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-500"
                      style={{ width: `${freeShippingProgress}%` }}
                    />
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-3">
                  {cart.map((item, idx) => {
                    const price = item.variant ? item.variant.price : item.product.sellingPrice;
                    const maxStock = item.variant ? item.variant.stock : item.product.stock;

                    return (
                      <div
                        key={`${item.product.id}-${item.variant?.id || 'base'}-${idx}`}
                        className="p-3 rounded-2xl bg-zinc-800/50 border border-zinc-800 flex items-center gap-3"
                      >
                        <img
                          src={item.product.mainImage}
                          alt={item.product.nameAr}
                          className="w-14 h-14 rounded-xl object-cover bg-zinc-950 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">
                            {item.product.nameAr}
                          </h4>
                          {item.variant && (
                            <p className="text-[11px] text-amber-400 font-medium">
                              الخيار: {item.variant.title}
                            </p>
                          )}
                          <p className="text-xs font-bold text-zinc-300 mt-1 tabular-nums">
                            {price} ر.س
                          </p>
                        </div>

                        {/* Quantity Counter & Remove */}
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <button
                            onClick={() => removeFromCart(item.product.id, item.variant?.id)}
                            className="text-zinc-500 hover:text-rose-400 transition"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center rounded-lg bg-zinc-900 border border-zinc-700 overflow-hidden">
                            <button
                              onClick={() => updateCartQuantity(item.product.id, item.variant?.id, item.quantity - 1)}
                              className="px-2 py-1 text-zinc-400 hover:text-white"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateCartQuantity(item.product.id, item.variant?.id, item.quantity + 1)}
                              className="px-2 py-1 text-zinc-400 hover:text-white disabled:opacity-30"
                              disabled={item.quantity >= maxStock}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Coupon input */}
                <div className="pt-2">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs">
                      <div className="flex items-center gap-2 text-amber-400">
                        <Tag className="w-4 h-4" />
                        <span>الكوبون الفعال: <strong>{appliedCoupon.code}</strong></span>
                      </div>
                      <button
                        onClick={removeCoupon}
                        className="text-xs text-rose-400 hover:underline"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="أدخل كود الخصم (مثال: BASHA10)"
                        className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white uppercase focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold border border-zinc-700 transition"
                      >
                        تطبيق
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Cart Footer */}
            {cart.length > 0 && (
              <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 space-y-3">
                <div className="space-y-1.5 text-xs text-zinc-400">
                  <div className="flex justify-between">
                    <span>المجموع الفرعي:</span>
                    <span className="text-white font-mono">{cartSubtotal} ر.س</span>
                  </div>
                  {cartDiscount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>خصم الكوبون:</span>
                      <span className="font-mono">-{cartDiscount} ر.س</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>رسوم التوصيل:</span>
                    <span className="text-white font-mono">
                      {cartShippingFee === 0 ? <strong className="text-emerald-400">مجاني</strong> : `${cartShippingFee} ر.س`}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-black text-white pt-2 border-t border-zinc-800">
                    <span>المجموع الإجمالي:</span>
                    <span className="text-amber-400 text-base font-black tabular-nums">{cartTotal} ر.س</span>
                  </div>
                </div>

                <button
                  onClick={() => setIsCheckingOut(true)}
                  className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition"
                >
                  متابعة الشراء (Checkout)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
