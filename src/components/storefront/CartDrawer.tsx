/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Unified Shopping Cart & Checkout Drawer
 * Supports Aden Delivery Zones, GPS Pin Capture, Wallet Receipt Proof Upload, Loyalty Redemption & Delivery OTP
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Tag,
  ArrowLeft,
  CheckCircle2,
  Wallet,
  ShoppingBag,
  ExternalLink,
  Copy,
  Check,
  MapPin,
  Store,
  Navigation,
  Upload,
  Award,
  Loader2,
  KeyRound,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService, generateUniqueId } from '../../services/storage';
import { uploadMediaFile } from '../../services/mediaService';
import { Order, CustomerLocation } from '../../types';
import { ProductImage } from '../common/MissingProductImage';
import { evaluateCartLoyalty, getEffectiveLoyaltyConfig } from '../../utils/loyaltyEngine';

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
    settings,
    showToast,
    refreshData,
    formatPrice,
    setMainView,
  } = useApp();

  const [couponInput, setCouponInput] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city] = useState(settings.city || 'عدن');
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    settings.shippingZones?.[0]?.id || 'sz_khormaksar'
  );
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>(
    settings.paymentWallets?.[0]?.id || 'kuraimi'
  );
  const [copiedWalletId, setCopiedWalletId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // GPS Location Pin
  const [customerLocation, setCustomerLocation] = useState<CustomerLocation | undefined>(undefined);
  const [isLocating, setIsLocating] = useState(false);

  // Wallet Transfer Verification Proof
  const [transferReference, setTransferReference] = useState('');
  const [transferReceiptUrl, setTransferReceiptUrl] = useState('');
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);

  // Loyalty Points Redemption
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);

  // Stable idempotency key per cart + phone attempt to prevent double orders on retries/double-clicks
  const checkoutAttemptKeyRef = useRef<string>('');
  const cartSignature = useMemo(
    () => cart.map((c) => `${c.product.id}:${c.variant?.id || 'base'}:${c.quantity}`).join('|'),
    [cart]
  );

  useEffect(() => {
    checkoutAttemptKeyRef.current = '';
  }, [cartSignature]);

  const matchedCustomer = useMemo(() => {
    if (phone.replace(/\D/g, '').length < 6) return undefined;
    return StorageService.findCustomerByPhone(phone);
  }, [phone]);

  if (!isCartDrawerOpen) return null;

  const activeZones = (settings.shippingZones || []).filter((z) => z.isActive);
  const adenZones = activeZones.filter((z) => z.zoneGroup !== 'governorate');
  const governorateZones = activeZones.filter((z) => z.zoneGroup === 'governorate');
  const activeWallets = (settings.paymentWallets || []).filter((w) => w.isActive);

  const selectedZone = activeZones.find((z) => z.id === selectedZoneId) || activeZones[0];
  const isGovernorateShipping = selectedZone?.zoneGroup === 'governorate';
  const selectedWallet = activeWallets.find((w) => w.id === selectedWalletId) || activeWallets[0];

  const requiresTransferProof =
    selectedWallet && selectedWallet.id !== 'cod' && selectedWallet.id !== 'branch_pickup';

  const isFreeShipping =
    (appliedCoupon?.discountType === 'free_shipping' && cartSubtotal >= (appliedCoupon?.minOrder || 0)) ||
    (!isGovernorateShipping && cartSubtotal >= settings.freeShippingThreshold && cartSubtotal > 0) ||
    selectedZone?.deliveryFee === 0;

  const effectiveShippingFee = isFreeShipping
    ? 0
    : selectedZone?.deliveryFee ?? settings.defaultShippingFee;

  // Customizable Loyalty Discount & Earned Points Calculation
  const loyaltyConfig = getEffectiveLoyaltyConfig(settings);
  const cartStoreIds = cart.map((c) => c.product.storeId);
  const loyaltyEval = evaluateCartLoyalty({
    customer: matchedCustomer,
    cartSubtotal,
    cartDiscount,
    shippingFee: effectiveShippingFee,
    hasCoupon: Boolean(appliedCoupon),
    cartStoreIds,
    config: loyaltyConfig,
    formatPrice,
  });

  const canApplyLoyalty = loyaltyEval.enabled && loyaltyEval.eligibleToRedeem;
  const maxLoyaltyDiscount = canApplyLoyalty ? loyaltyEval.maxDiscountYER : 0;
  const loyaltyDiscount = useLoyaltyPoints && canApplyLoyalty ? maxLoyaltyDiscount : 0;
  const loyaltyPointsUsed = useLoyaltyPoints && canApplyLoyalty ? loyaltyEval.maxPointsToUse : 0;

  const effectiveTotal = Math.max(0, cartSubtotal - cartDiscount - loyaltyDiscount + effectiveShippingFee);

  const amountToFreeShipping = Math.max(0, settings.freeShippingThreshold - cartSubtotal);
  const freeShippingProgress = Math.min(100, (cartSubtotal / Math.max(1, settings.freeShippingThreshold)) * 100);

  const handleCopyWalletNumber = (accNumber: string, id: string) => {
    navigator.clipboard.writeText(accNumber);
    setCopiedWalletId(id);
    showToast({ type: 'success', title: 'تم نسخ رقم الحساب بنجاح' });
    setTimeout(() => setCopiedWalletId(null), 2500);
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      showToast({ type: 'error', title: 'المتصفح لا يدعم تحديد الموقع الجغرافي' });
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCustomerLocation({
          lat,
          lng,
          mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
        });
        setIsLocating(false);
        showToast({ type: 'success', title: 'تم تثبيت إحداثيات موقعك بدقة للمندوب' });
      },
      () => {
        setIsLocating(false);
        showToast({
          type: 'warning',
          title: 'تعذر الوصول للموقع التلقائي',
          message: 'يرجى التأكد من تفعيل صلاحية الموقع GPS أو كتابة المعلم البارز يدوياً',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingReceipt(true);
    try {
      const res = await uploadMediaFile(file, 'receipts');
      setTransferReceiptUrl(res.url);
      showToast({ type: 'success', title: 'تم إرفاق صورة إيصال التحويل بنجاح' });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'تعذر رفع الإيصال',
        message: err instanceof Error ? err.message : 'حاول مرة أخرى',
      });
    } finally {
      setIsUploadingReceipt(false);
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCouponCode(couponInput.trim());
    if (res.success) {
      setCouponInput('');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال جميع الحقول الإلزامية (الاسم، الهاتف، العنوان)' });
      return;
    }

    setIsSubmitting(true);
    try {
      if (!checkoutAttemptKeyRef.current) {
        checkoutAttemptKeyRef.current = generateUniqueId('chk');
      }
      const idempotencyKey = checkoutAttemptKeyRef.current;

      const orderItems = cart.map((c) => ({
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

      const newOrder = await StorageService.submitOrderAsync(
        {
          customerId: matchedCustomer?.id,
          customerName: fullName.trim(),
          customerPhone: phone.trim(),
          customerAddress: address.trim(),
          customerCity: isGovernorateShipping
            ? selectedZone?.zoneName.split('(')[0].trim() || city
            : city,
          customerArea: selectedZone?.zoneName || 'عدن - خور مكسر',
          customerNotes: notes.trim() || undefined,
          customerLocation,
          items: orderItems,
          subtotal: cartSubtotal,
          discount: cartDiscount + loyaltyDiscount,
          loyaltyPointsUsed,
          loyaltyDiscount,
          couponCode: appliedCoupon?.code,
          shippingFee: effectiveShippingFee,
          total: effectiveTotal,
          paymentMethod:
            selectedWalletId === 'cod'
              ? 'cash_on_delivery'
              : selectedWalletId === 'branch_pickup'
              ? 'branch_pickup'
              : 'wallet',
          paymentStatus: 'unpaid',
          walletName: selectedWallet?.name,
          transferReference: requiresTransferProof && transferReference.trim() ? transferReference.trim() : undefined,
          transferReceiptUrl: requiresTransferProof && transferReceiptUrl ? transferReceiptUrl : undefined,
          paymentVerificationStatus: requiresTransferProof
            ? transferReference.trim() || transferReceiptUrl
              ? 'pending_review'
              : 'not_required'
            : 'not_required',
        },
        idempotencyKey
      );

      checkoutAttemptKeyRef.current = '';
      setCompletedOrder(newOrder);
      clearCart();
      setTransferReference('');
      setTransferReceiptUrl('');
      setCustomerLocation(undefined);
      setUseLoyaltyPoints(false);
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
    const itemsList = order.items
      .map((i) => `• ${i.nameAr} × ${i.quantity} = ${formatPrice(i.totalPrice)}`)
      .join('\n');
    const discountText = order.discount > 0 ? `\nالخصم: -${formatPrice(order.discount)}` : '';
    const shippingText =
      order.shippingFee > 0 ? `\nرسوم التوصيل: +${formatPrice(order.shippingFee)}` : '\nرسوم التوصيل: مجانًا';
    const gpsText = order.customerLocation ? `\nالموقع (GPS): ${order.customerLocation.mapsUrl}` : '';
    const refText = order.transferReference ? `\nمرجع الحوالة: ${order.transferReference}` : '';

    const text = `طلب جديد من عالم الباشا - فرع عدن خور مكسر 🛍️
رقم الطلب: #${order.orderNumber}
الاسم: ${order.customerName}
رقم الهاتف: ${order.customerPhone}
المنطقة والتوصيل: ${order.customerArea || order.customerCity}
العنوان: ${order.customerAddress}${gpsText}
طريقة الدفع: ${selectedWallet?.name || 'محفظة رقمية'}${refText}

المنتجات:
${itemsList}${discountText}${shippingText}
----------------------
الإجمالي المطلوب: ${formatPrice(order.total)}
${order.customerNotes ? `ملاحظات: ${order.customerNotes}` : ''}`;

    const cleanNumber = (settings.whatsapp || '967777313313').replace(/\D/g, '');
    const url = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 dark:bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 h-full shadow-2xl flex flex-col text-right text-zinc-900 dark:text-zinc-100">
        {/* Drawer Header */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-pink-600 dark:text-pink-400" />
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              {completedOrder
                ? 'تم استلام طلبكم'
                : isCheckingOut
                ? 'إتمام الطلب - فرع عدن خور مكسر'
                : `سلة مشتريات عالم الباشا (${cart.length})`}
            </h2>
          </div>
          <button
            onClick={() => {
              setIsCartDrawerOpen(false);
              setIsCheckingOut(false);
              setCompletedOrder(null);
            }}
            className="p-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Order Success State */}
        {completedOrder ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/40 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-black text-zinc-900 dark:text-white">شكرًا لطلبكم من عالم الباشا!</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                تم تسجيل طلبكم بنجاح في فرع عدن خور مكسر وجارٍ تجهيزه للتوصيل
              </p>
            </div>

            {completedOrder.deliveryOtp && (
              <div className="w-full p-3 rounded-2xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-pink-600 dark:text-pink-300">
                  <KeyRound className="w-4 h-4" />
                  <span>رمز استلام الشحنة (يُعطى للمندوب):</span>
                </div>
                <span className="font-mono font-black text-base text-zinc-900 dark:text-white tracking-widest">
                  {completedOrder.deliveryOtp}
                </span>
              </div>
            )}

            <div className="w-full bg-zinc-50 dark:bg-zinc-800/60 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-700/60 text-right space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-700/40">
                <span className="text-zinc-500 dark:text-zinc-400">رقم الطلب:</span>
                <span className="font-mono font-bold text-pink-600 dark:text-pink-400">{completedOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-700/40">
                <span className="text-zinc-500 dark:text-zinc-400">العميل:</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{completedOrder.customerName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-200 dark:border-zinc-700/40">
                <span className="text-zinc-500 dark:text-zinc-400">وجهة التوصيل:</span>
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {completedOrder.customerArea || completedOrder.customerCity} - {completedOrder.customerAddress}
                </span>
              </div>
              <div className="flex justify-between py-1 text-sm font-bold pt-1">
                <span className="text-zinc-700 dark:text-zinc-300">المبلغ الإجمالي:</span>
                <span className="text-pink-600 dark:text-pink-400">{formatPrice(completedOrder.total)}</span>
              </div>
            </div>

            {selectedWallet && selectedWallet.accountNumber && selectedWallet.id !== 'cod' && (
              <div className="w-full p-3.5 rounded-2xl bg-pink-500/10 border border-pink-500/30 text-right text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-pink-600 dark:text-pink-400">بيانات التحويل ({selectedWallet.name}):</span>
                  <button
                    onClick={() => handleCopyWalletNumber(selectedWallet.accountNumber, selectedWallet.id)}
                    className="p-1 text-zinc-500 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
                  >
                    {copiedWalletId === selectedWallet.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="font-mono text-zinc-900 dark:text-white text-sm font-bold bg-white dark:bg-zinc-900/80 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-800">
                  {selectedWallet.accountNumber}
                </div>
                {completedOrder.transferReference && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    تم إرفاق مرجع الحوالة ({completedOrder.transferReference}) للمراجعة.
                  </p>
                )}
              </div>
            )}

            <div className="w-full space-y-2 pt-2">
              <button
                onClick={() => handleWhatsAppInquiry(completedOrder)}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition"
              >
                <span>إرسال وتأكيد الطلب عبر واتساب</span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setCompletedOrder(null);
                  setIsCheckingOut(false);
                  setIsCartDrawerOpen(false);
                  setMainView('track');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-pink-600 dark:text-pink-400 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Truck className="w-4 h-4" />
                <span>تتبع حالة الطلب الآن</span>
              </button>

              <button
                onClick={() => {
                  setCompletedOrder(null);
                  setIsCheckingOut(false);
                  setIsCartDrawerOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-semibold transition"
              >
                متابعة التسوق
              </button>
            </div>
          </div>
        ) : isCheckingOut ? (
          /* Checkout Step */
          <form onSubmit={handlePlaceOrder} className="flex-1 overflow-y-auto p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3.5 text-xs">
              <button
                type="button"
                onClick={() => setIsCheckingOut(false)}
                className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 text-xs mb-2 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>العودة لتعديل السلة</span>
              </button>

              <div className="p-2.5 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center gap-2 text-[11px] text-pink-600 dark:text-pink-300">
                <Store className="w-4 h-4 shrink-0 text-pink-600 dark:text-pink-400" />
                <span>
                  نقطة الانطلاق: <strong>عدن - خور مكسر</strong>
                </span>
              </div>

              <div>
                <label className="block text-zinc-500 dark:text-zinc-400 mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="اسم المستلم الثلاثي"
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500 text-xs"
                />
              </div>

              <div>
                <label className="block text-zinc-500 dark:text-zinc-400 mb-1">رقم الهاتف أو الواتساب *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="مثال: 777XXXXXX أو 73XXXXXXX"
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500 font-mono text-left text-xs"
                />
              </div>

              {/* Customizable Loyalty Points Redemption & Earn Preview */}
              {loyaltyEval.enabled && (matchedCustomer && matchedCustomer.loyaltyPoints > 0 || loyaltyEval.earnedPointsOnOrder > 0) && (
                <div className="p-3 rounded-xl bg-pink-500/10 border border-pink-500/30 space-y-2">
                  {matchedCustomer && matchedCustomer.loyaltyPoints > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <Award className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-bold text-pink-700 dark:text-pink-300 text-[11px] truncate">
                            {loyaltyConfig.programTitle} · {matchedCustomer.loyaltyPoints.toLocaleString()} {loyaltyConfig.pointUnitName}
                          </p>
                          {canApplyLoyalty ? (
                            <p className="text-[10px] text-zinc-600 dark:text-zinc-300">
                              خصم متاح حتى {formatPrice(maxLoyaltyDiscount)} ({loyaltyEval.maxPointsToUse.toLocaleString()} {loyaltyConfig.pointUnitName})
                              {loyaltyConfig.maxRedeemPercentOfOrder < 100 && ` · سقف ${loyaltyConfig.maxRedeemPercentOfOrder}% من الطلب`}
                            </p>
                          ) : (
                            <p className="text-[10px] text-amber-700 dark:text-amber-300 leading-relaxed">
                              {loyaltyEval.ineligibleReason}
                            </p>
                          )}
                        </div>
                      </div>
                      {canApplyLoyalty && (
                        <button
                          type="button"
                          onClick={() => setUseLoyaltyPoints(!useLoyaltyPoints)}
                          className={`px-3 py-1.5 rounded-lg font-bold text-[11px] shrink-0 transition ${
                            useLoyaltyPoints
                              ? 'bg-pink-600 text-white'
                              : 'bg-white dark:bg-zinc-800 text-pink-600 dark:text-pink-400 border border-pink-500/30 hover:bg-pink-500/10'
                          }`}
                        >
                          {useLoyaltyPoints ? 'مفعل ✓' : 'استبدال النقاط'}
                        </button>
                      )}
                    </div>
                  )}

                  {loyaltyEval.earnedPointsOnOrder > 0 && (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1.5">
                      <span className="font-bold">
                        ستكسب +{loyaltyEval.earnedPointsOnOrder.toLocaleString()} {loyaltyConfig.pointUnitName} من هذا الطلب
                        {loyaltyEval.welcomeBonusApplied > 0 && ` (تشمل ${loyaltyEval.welcomeBonusApplied} ترحيبية)`}
                      </span>
                      <span className="font-mono text-[10px] opacity-90">
                        {loyaltyEval.tierRule.earnMultiplier > 1 ? `${loyaltyEval.tierRule.earnMultiplier}×` : loyaltyEval.tierRule.nameAr}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Delivery Zone Selector */}
              <div>
                <label className="block text-zinc-500 dark:text-zinc-400 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400" /> منطقة التوصيل / الاستلام *
                  </span>
                  {selectedZone && (
                    <span className="text-pink-600 dark:text-pink-400 font-bold">
                      {isFreeShipping ? 'شحن مجاني' : formatPrice(effectiveShippingFee)}
                    </span>
                  )}
                </label>
                <select
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500 text-xs"
                >
                  <optgroup label="داخل عدن — توصيل مباشر بالمندوب / استلام من الفرع">
                    {adenZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.zoneName} — {zone.deliveryFee === 0 ? 'مجاناً' : formatPrice(zone.deliveryFee)} ({zone.estimatedHours})
                      </option>
                    ))}
                  </optgroup>
                  {governorateZones.length > 0 && (
                    <optgroup label="المحافظات اليمنية — شحن عبر الفرزات المعتمدة من عدن">
                      {governorateZones.map((zone) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.zoneName} — {zone.deliveryFee === 0 ? 'مجاناً' : formatPrice(zone.deliveryFee)} ({zone.estimatedHours})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {isGovernorateShipping && selectedZone && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3 py-2">
                    <strong>شحن عبر الفرزة المعتمدة:</strong>{' '}
                    {selectedZone.farzaName || 'فرزة النقل المعتمدة من عدن'} · رسوم الفرزة للطرد العادي (التوصيل المجاني داخل عدن لا يشمل الشحن بين المحافظات).
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-zinc-500 dark:text-zinc-400">العنوان التفصيلي / المعلم البارز *</label>
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    disabled={isLocating}
                    className="text-[11px] text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 font-bold"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    <span>{customerLocation ? 'تم تثبيت GPS ✓' : 'تثبيت موقعي GPS'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="مثال: خور مكسر - شارع كلية التربية - بجانب..."
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500 text-xs"
                />
                {customerLocation && (
                  <a
                    href={customerLocation.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline mt-1 inline-block font-mono"
                  >
                    📍 إحداثيات المندوب: {customerLocation.lat}, {customerLocation.lng}
                  </a>
                )}
              </div>

              <div>
                <label className="block text-zinc-500 dark:text-zinc-400 mb-1">ملاحظات التوصيل (اختياري)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تعليمات إضافية للمندوب أو وقت التسليم المفضل..."
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500 text-xs"
                />
              </div>

              {/* Payment Method Selector */}
              <h3 className="font-bold text-sm text-zinc-900 dark:text-white border-t border-zinc-200 dark:border-zinc-800 pt-3 pb-1 flex items-center justify-between">
                <span>طريقة الدفع (المحافظ الرقمية)</span>
                <span className="text-[10px] text-pink-600 dark:text-pink-400 font-normal">اختر المحفظة لنسخ رقم الحساب</span>
              </h3>

              <div className="space-y-2">
                {activeWallets.map((wallet) => {
                  const isSelected = selectedWalletId === wallet.id;
                  return (
                    <div
                      key={wallet.id}
                      onClick={() => setSelectedWalletId(wallet.id)}
                      className={`p-3 rounded-2xl border cursor-pointer transition flex flex-col gap-1.5 ${
                        isSelected
                          ? 'border-pink-500 bg-pink-500/10 text-zinc-900 dark:text-white font-bold'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Wallet className={`w-4 h-4 ${isSelected ? 'text-pink-600 dark:text-pink-400' : 'text-zinc-400'}`} />
                          <span className="text-xs font-bold">{wallet.name}</span>
                        </div>
                        {isSelected && (
                          <span className="text-[10px] text-pink-600 dark:text-pink-300 bg-pink-500/20 px-2 py-0.5 rounded-full font-bold">
                            محدد
                          </span>
                        )}
                      </div>

                      {wallet.accountNumber && wallet.id !== 'cod' && wallet.id !== 'branch_pickup' && (
                        <div className="flex items-center justify-between bg-white dark:bg-zinc-900/60 rounded-xl px-2.5 py-1.5 mt-1 border border-zinc-200 dark:border-zinc-800">
                          <div>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">رقم الحساب:</span>
                            <span className="font-mono text-xs text-pink-600 dark:text-pink-400 font-bold">
                              {wallet.accountNumber}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyWalletNumber(wallet.accountNumber, wallet.id);
                            }}
                            className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition flex items-center gap-1 text-[10px]"
                          >
                            {copiedWalletId === wallet.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>نسخ الرقم</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {wallet.instructions && isSelected && (
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">ℹ️ {wallet.instructions}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Wallet Transfer Proof Input */}
              {requiresTransferProof && (
                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-pink-500/30 space-y-2.5">
                  <p className="text-[11px] font-bold text-pink-600 dark:text-pink-400">
                    إثبات التحويل الإلكتروني (اختياري الآن / يسرّع التأكيد)
                  </p>
                  <input
                    type="text"
                    value={transferReference}
                    onChange={(e) => setTransferReference(e.target.value)}
                    placeholder="رقم المرجع / رقم الإشعار البنكي"
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white font-mono text-xs"
                  />
                  <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer text-[11px] font-bold">
                    {isUploadingReceipt ? (
                      <Loader2 className="w-4 h-4 animate-spin text-pink-600 dark:text-pink-400" />
                    ) : (
                      <Upload className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                    )}
                    <span>{transferReceiptUrl ? 'تم إرفاق صورة الإيصال ✓ (تغيير)' : 'رفع صورة إيصال الحوالة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadReceipt}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Financial summary & Submit */}
            <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3 space-y-2">
              <div className="space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                <div className="flex justify-between">
                  <span>المجموع الفرعي:</span>
                  <span className="text-zinc-900 dark:text-white font-mono">{formatPrice(cartSubtotal)}</span>
                </div>
                {cartDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>خصم الكوبون:</span>
                    <span className="font-mono">-{formatPrice(cartDiscount)}</span>
                  </div>
                )}
                {loyaltyDiscount > 0 && (
                  <div className="flex justify-between text-pink-600 dark:text-pink-400">
                    <span>
                      خصم {loyaltyConfig.programTitle} ({loyaltyPointsUsed.toLocaleString()} {loyaltyConfig.pointUnitName}):
                    </span>
                    <span className="font-mono">-{formatPrice(loyaltyDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>رسوم التوصيل ({selectedZone?.zoneName || 'عدن'}):</span>
                  <span className={`font-mono ${isFreeShipping ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-white'}`}>
                    {isFreeShipping ? 'مجاناً' : formatPrice(effectiveShippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-zinc-900 dark:text-white pt-1 border-t border-zinc-200 dark:border-zinc-800">
                  <span>إجمالي الطلب:</span>
                  <span className="text-base font-black text-pink-600 dark:text-pink-400 tabular-nums">
                    {formatPrice(effectiveTotal)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-pink-600/25 transition disabled:opacity-50"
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
                <ShoppingBag className="w-16 h-16 text-zinc-300 dark:text-zinc-700" />
                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">سلة المشتريات فارغة</p>
                <p className="text-xs text-zinc-500">تصفح أقسام عالم الباشا الخمسة وأضف ما يعجبك إلى السلة الموحدة</p>
              </div>
            ) : (
              <div className="p-4 space-y-4">
                <div className="bg-zinc-50 dark:bg-zinc-800/40 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs">
                  <div className="flex justify-between font-semibold">
                    {amountToFreeShipping === 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">تهانينا! حصلت على توصيل مجاني في عدن</span>
                    ) : (
                      <span className="text-zinc-700 dark:text-zinc-300">
                        أضف <strong className="text-pink-600 dark:text-pink-400 font-bold">{formatPrice(amountToFreeShipping)}</strong> للحصول على توصيل مجاني
                      </span>
                    )}
                    <span className="text-zinc-400 dark:text-zinc-500 font-mono">{Math.round(freeShippingProgress)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-pink-600 to-rose-400 rounded-full transition-all duration-500"
                      style={{ width: `${freeShippingProgress}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {cart.map((item, idx) => {
                    const price = item.variant ? item.variant.price : item.product.sellingPrice;
                    const maxStock = item.variant ? item.variant.stock : item.product.stock;

                    return (
                      <div
                        key={`${item.product.id}-${item.variant?.id || 'base'}-${idx}`}
                        className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3"
                      >
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 shrink-0">
                          <ProductImage
                            src={item.product.mainImage}
                            alt={item.product.nameAr}
                            storeId={item.product.storeId}
                            size="sm"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-zinc-900 dark:text-white truncate">{item.product.nameAr}</h4>
                          {item.variant && (
                            <p className="text-[11px] text-pink-600 dark:text-pink-400 font-medium">الخيار: {item.variant.title}</p>
                          )}
                          <p className="text-xs font-bold text-pink-600 dark:text-pink-400 mt-1 tabular-nums">
                            {formatPrice(price)}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <button
                            onClick={() => removeFromCart(item.product.id, item.variant?.id)}
                            className="text-zinc-400 hover:text-rose-500 transition"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 overflow-hidden">
                            <button
                              onClick={() => updateCartQuantity(item.product.id, item.variant?.id, item.quantity - 1)}
                              className="px-2 py-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 py-0.5 text-xs font-bold text-zinc-900 dark:text-white tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateCartQuantity(item.product.id, item.variant?.id, item.quantity + 1)}
                              className="px-2 py-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30"
                              disabled={!item.product.allowBackorder && item.quantity >= maxStock}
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
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-pink-500/15 border border-pink-500/30 text-xs">
                      <div className="flex items-center gap-2 text-pink-600 dark:text-pink-400">
                        <Tag className="w-4 h-4" />
                        <span>
                          الكوبون الفعال: <strong>{appliedCoupon.code}</strong>
                        </span>
                      </div>
                      <button onClick={removeCoupon} className="text-xs text-rose-500 hover:underline">
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="أدخل كود الخصم (مثال: BASHA_ADEN)"
                        className="flex-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white uppercase focus:outline-none focus:border-pink-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold border border-zinc-200 dark:border-zinc-700 transition"
                      >
                        تطبيق
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {cart.length > 0 && (
              <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-3">
                <div className="space-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex justify-between">
                    <span>المجموع الفرعي:</span>
                    <span className="text-zinc-900 dark:text-white font-mono">{formatPrice(cartSubtotal)}</span>
                  </div>
                  {cartDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>خصم الكوبون:</span>
                      <span className="font-mono">-{formatPrice(cartDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>رسوم التوصيل التقديرية:</span>
                    <span className="text-zinc-700 dark:text-zinc-300 font-mono">
                      {isFreeShipping ? 'مجاناً' : 'تُحدد عند اختيار المنطقة'}
                    </span>
                  </div>
                  <div className="border-t border-zinc-200 dark:border-zinc-800 pt-1.5 flex justify-between text-sm font-bold text-zinc-900 dark:text-white">
                    <span>الإجمالي التقديري:</span>
                    <span className="text-pink-600 dark:text-pink-400 font-black tabular-nums">
                      {formatPrice(cartSubtotal - cartDiscount)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setIsCheckingOut(true)}
                  className="w-full py-3 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-pink-600/25 transition flex items-center justify-center gap-2"
                >
                  <span>متابعة إتمام الطلب</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
