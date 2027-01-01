/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Customer Account, Loyalty Points, Order History & Wishlist (/account & /wishlist)
 */

import React, { useState, useMemo } from 'react';
import {
  Heart,
  Award,
  ShoppingBag,
  RotateCcw,
  Phone,
  ArrowRight,
  Trash2,
  Package,
  Sparkles,
  LogOut,
  Mail,
  LayoutDashboard,
  Store,
  MessageCircle,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StorageService } from '../../services/storage';
import { Order } from '../../types';
import { getOrderStatusLabel, getOrderStatusBadgeClass } from '../../utils/orderStatus';
import { ROLE_DEFINITIONS } from '../../types/auth';
import { buildPriceInquiryWhatsAppUrl, isPriceOnRequest } from '../../utils/productPricing';
import { ProductLogoWatermark } from '../common/ProductLogoWatermark';
import { ProductImage } from '../common/MissingProductImage';
import { isMissingProductPhoto } from '../../utils/productImage';
import {
  getEffectiveLoyaltyConfig,
  getNextTierProgress,
  getSortedTiers,
} from '../../utils/loyaltyEngine';

export const CustomerAccountPage: React.FC<{ initialTab?: 'account' | 'wishlist' }> = ({
  initialTab = 'account',
}) => {
  const {
    wishlistIds,
    toggleWishlist,
    addToCart,
    setSelectedProductForModal,
    setMainView,
    formatPrice,
    settings,
    stores,
    showToast,
    setIsCartDrawerOpen,
  } = useApp();
  const { authUser, isAuthenticated, isSupabaseReady, signInWithEmail, signUpWithEmail, resetPassword, signOut, can, role } = useAuth();
  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPass, setAccountPass] = useState('');
  const [accountPassConfirm, setAccountPassConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [tab, setTab] = useState<'account' | 'wishlist'>(initialTab);
  const [phoneLookup, setPhoneLookup] = useState<string>(() => {
    try {
      return localStorage.getItem('albasha_customer_phone_v1') || '';
    } catch {
      return '';
    }
  });
  const [activePhone, setActivePhone] = useState<string>(phoneLookup);

  const wishlistProducts = useMemo(() => {
    const all = StorageService.getProducts();
    return all.filter((p) => wishlistIds.includes(p.id));
  }, [wishlistIds]);

  const customerProfile = useMemo(() => {
    if (!activePhone.trim()) return undefined;
    return StorageService.findCustomerByPhone(activePhone);
  }, [activePhone]);

  const customerOrders = useMemo(() => {
    if (!activePhone.trim()) return [];
    return StorageService.getOrdersByPhone(activePhone);
  }, [activePhone]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = phoneLookup.trim();
    if (clean.replace(/\D/g, '').length < 6) {
      showToast({ type: 'warning', title: 'يرجى إدخال رقم هاتف صحيح' });
      return;
    }
    setActivePhone(clean);
    try {
      localStorage.setItem('albasha_customer_phone_v1', clean);
    } catch {}
  };

  const handleReorder = (order: Order) => {
    let added = 0;
    for (const item of order.items) {
      const prod = StorageService.getProductById(item.productId);
      if (!prod) continue;
      const matchedVariant = item.variantId
        ? prod.variants?.find((v) => v.id === item.variantId)
        : undefined;
      const availableStock = matchedVariant ? matchedVariant.stock : prod.stock;
      if (availableStock > 0) {
        addToCart(prod, matchedVariant, item.quantity);
        added++;
      }
    }
    if (added > 0) {
      setIsCartDrawerOpen(true);
    } else {
      showToast({ type: 'warning', title: 'منتجات هذا الطلب غير متوفرة حالياً في المخزون' });
    }
  };

  const loyaltyConfig = useMemo(() => getEffectiveLoyaltyConfig(settings), [settings]);
  const sortedTiers = useMemo(() => getSortedTiers(loyaltyConfig), [loyaltyConfig]);
  const nextTierProgress = useMemo(
    () => (customerProfile ? getNextTierProgress(customerProfile.totalSpent, loyaltyConfig) : null),
    [customerProfile, loyaltyConfig]
  );

  const tierStyles: Record<string, string> = {
    vip: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/40',
    gold: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    silver: 'bg-zinc-400/20 text-zinc-700 dark:text-zinc-200 border-zinc-400/40',
    bronze: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 border-zinc-500/30',
  };

  return (
    <div className="flex-1 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 py-8 px-4 sm:px-6 pb-28">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Award className="w-6 h-6 text-pink-600 dark:text-pink-400" />
              <span>حسابي، نقاط الولاء والمفضلة</span>
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              تابع رصيد نقاطك، طلباتك السابقة، والمنتجات المحفوظة في المفضلة
            </p>
          </div>
          <button
            onClick={() => setMainView('storefront')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للتسوق</span>
          </button>
        </div>

        {/* Sub Tabs */}
        <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <button
            onClick={() => setTab('account')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              tab === 'account'
                ? 'bg-pink-600 text-white shadow-sm'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>نقاطي وطلباتي</span>
          </button>
          <button
            onClick={() => setTab('wishlist')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              tab === 'wishlist'
                ? 'bg-pink-600 text-white shadow-sm'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>المفضلة ({wishlistProducts.length})</span>
          </button>
        </div>

        {tab === 'wishlist' ? (
          wishlistProducts.length === 0 ? (
            <div className="py-16 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
              <Heart className="w-12 h-12 mx-auto text-zinc-300 dark:text-zinc-700" />
              <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">قائمة المفضلة فارغة حالياً</p>
              <p className="text-xs text-zinc-500">اضغط على أيقونة القلب في أي منتج لحفظه هنا للعودة إليه لاحقاً</p>
              <button
                onClick={() => setMainView('storefront')}
                className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold"
              >
                استكشاف المنتجات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {wishlistProducts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col justify-between shadow-sm"
                >
                  <div
                    onClick={() => setSelectedProductForModal(p)}
                    className="relative aspect-square bg-zinc-100 dark:bg-zinc-950 cursor-pointer"
                  >
                    <ProductImage
                      src={p.mainImage}
                      alt={p.nameAr}
                      storeId={p.storeId}
                      size="md"
                      className="w-full h-full object-cover"
                    />
                    {!isMissingProductPhoto(p.mainImage) && (
                      <ProductLogoWatermark size="sm" className="absolute top-2 right-2 z-[1]" />
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(p.id);
                      }}
                      className="absolute top-2 left-2 p-1.5 rounded-full bg-white/90 dark:bg-black/70 text-rose-500 hover:bg-white dark:hover:bg-black shadow"
                      title="إزالة من المفضلة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-3 space-y-2">
                    <h3
                      onClick={() => setSelectedProductForModal(p)}
                      className="text-xs font-bold text-zinc-900 dark:text-white line-clamp-1 cursor-pointer hover:text-pink-600 dark:hover:text-pink-400"
                    >
                      {p.nameAr}
                    </h3>
                    <div className="flex items-center justify-between gap-2">
                      {isPriceOnRequest(p.sellingPrice) ? (
                        <>
                          <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                            عند الاستفسار
                          </span>
                          <a
                            href={buildPriceInquiryWhatsAppUrl(settings.whatsapp, {
                              nameAr: p.nameAr,
                              sku: p.sku,
                              storeName: stores.find((s) => s.id === p.storeId)?.nameAr,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>واتساب</span>
                          </a>
                        </>
                      ) : (
                        <>
                          <span className="text-xs font-black text-pink-600 dark:text-pink-400">
                            {formatPrice(p.sellingPrice)}
                          </span>
                          <button
                            onClick={() => addToCart(p)}
                            disabled={p.stock <= 0 && !p.allowBackorder}
                            className="px-2.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-extrabold flex items-center gap-1 disabled:opacity-40"
                          >
                            <ShoppingBag className="w-3 h-3" />
                            <span>أضف</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-6">
            {/* Phone / Account Connector */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <form
                onSubmit={handleLookup}
                className="md:col-span-2 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs shadow-sm"
              >
                <div className="flex items-center gap-2 text-pink-600 dark:text-pink-400 font-bold">
                  <Phone className="w-4 h-4" />
                  <span>عرض نقاط الولاء وسجل الطلبات برقم الجوال</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="tel"
                    value={phoneLookup}
                    onChange={(e) => setPhoneLookup(e.target.value)}
                    placeholder="أدخل رقم الهاتف المستخدم في الطلبات (مثال: 777XXXXXX)"
                    className="flex-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold"
                  >
                    عرض حسابي
                  </button>
                </div>
              </form>

              <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between text-xs space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900 dark:text-white">حساب الباشا السحابي</span>
                  {isAuthenticated && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">متصل</span>}
                </div>
                {isAuthenticated ? (
                  <div className="space-y-2.5 text-zinc-500 dark:text-zinc-400">
                    <div>
                      <p className="font-bold text-zinc-900 dark:text-zinc-200 truncate">{authUser?.displayName}</p>
                      <p className="font-mono text-[11px] truncate">{authUser?.email}</p>
                      {role ? (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-600 dark:text-pink-400 text-[10px] font-black">
                          الدور: {ROLE_DEFINITIONS[role]?.labelAr || role}
                        </span>
                      ) : (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-bold">
                          حساب عميل
                        </span>
                      )}
                    </div>
                    {(can('admin.access') || can('inventory.view') || can('delivery.view') || can('pos.access')) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(can('admin.access') || can('inventory.view') || can('delivery.view')) && (
                          <button
                            onClick={() => setMainView('admin')}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-[11px] flex items-center justify-center gap-1 transition shadow"
                          >
                            <LayoutDashboard className="w-3.5 h-3.5" />
                            <span>{can('admin.access') ? 'لوحة الإدارة' : can('inventory.view') ? 'المستودع' : 'التوصيل'}</span>
                          </button>
                        )}
                        {can('pos.access') && (
                          <button
                            onClick={() => setMainView('pos')}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:border-pink-500 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-extrabold text-[11px] flex items-center justify-center gap-1 transition"
                          >
                            <Store className="w-3.5 h-3.5 text-pink-500" />
                            <span>نقطة البيع</span>
                          </button>
                        )}
                      </div>
                    )}
                    <button
                      onClick={() => signOut()}
                      className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-bold text-[11px] flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {!isSupabaseReady && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>خدمة الحسابات السحابية غير مفعلة حالياً في إعدادات الاستضافة.</span>
                      </div>
                    )}
                    {authFeedback && (
                      <div
                        className={`p-2.5 rounded-xl border text-[11px] font-bold leading-relaxed ${
                          authFeedback.type === 'success'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {authFeedback.text}
                      </div>
                    )}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setAuthFeedback(null);
                        const cleanEmail = accountEmail.trim();
                        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                          setAuthFeedback({ type: 'error', text: 'يرجى إدخال بريد إلكتروني صحيح.' });
                          return;
                        }
                        if (!accountPass || accountPass.length < 6) {
                          setAuthFeedback({
                            type: 'error',
                            text: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
                          });
                          return;
                        }
                        if (isSignUpMode) {
                          if (!accountName.trim()) {
                            setAuthFeedback({ type: 'error', text: 'يرجى إدخال اسمك الكامل.' });
                            return;
                          }
                          if (accountPass !== accountPassConfirm) {
                            setAuthFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
                            return;
                          }
                        }
                        try {
                          setAuthBusy(true);
                          if (isSignUpMode) {
                            const res = await signUpWithEmail(cleanEmail, accountPass, accountName.trim());
                            const successText = res.needsEmailConfirmation
                              ? 'تم إنشاء الحساب! يرجى فتح بريدك الإلكتروني والضغط على رابط التأكيد لتفعيل الحساب.'
                              : 'تم إنشاء الحساب وتسجيل الدخول بنجاح.';
                            setAuthFeedback({ type: 'success', text: successText });
                            setAccountPass('');
                            setAccountPassConfirm('');
                            showToast({
                              type: 'success',
                              title: res.needsEmailConfirmation ? 'تحقق من بريدك لتأكيد الحساب' : 'تم إنشاء الحساب بنجاح',
                            });
                          } else {
                            await signInWithEmail(cleanEmail, accountPass);
                            setAccountPass('');
                            setAuthFeedback(null);
                            showToast({ type: 'success', title: 'تم تسجيل الدخول بنجاح' });
                          }
                        } catch (err) {
                          const errText = err instanceof Error ? err.message : 'تحقق من البيانات وحاول مجدداً';
                          setAuthFeedback({ type: 'error', text: errText });
                          showToast({
                            type: 'error',
                            title: isSignUpMode ? 'تعذر إنشاء الحساب' : 'تعذر الدخول',
                            message: errText,
                          });
                        } finally {
                          setAuthBusy(false);
                        }
                      }}
                      className="space-y-2"
                    >
                      {isSignUpMode && (
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={accountName}
                          onChange={(e) => setAccountName(e.target.value)}
                          placeholder="الاسم الكامل"
                          className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-[11px] text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500"
                        />
                      )}
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={accountEmail}
                        onChange={(e) => setAccountEmail(e.target.value)}
                        placeholder="البريد الإلكتروني"
                        dir="ltr"
                        className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-[11px] text-left font-mono text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500"
                      />
                      <div className="relative">
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete={isSignUpMode ? 'new-password' : 'current-password'}
                          value={accountPass}
                          onChange={(e) => setAccountPass(e.target.value)}
                          placeholder={isSignUpMode ? 'كلمة المرور (6 أحرف على الأقل)' : 'كلمة المرور'}
                          dir="ltr"
                          className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 pr-9 text-[11px] text-left font-mono text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          className="absolute inset-y-0 right-2.5 flex items-center text-zinc-400 hover:text-pink-500 transition"
                        >
                          {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      {isSignUpMode && (
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={accountPassConfirm}
                          onChange={(e) => setAccountPassConfirm(e.target.value)}
                          placeholder="تأكيد كلمة المرور"
                          dir="ltr"
                          className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-[11px] text-left font-mono text-zinc-900 dark:text-white focus:outline-none focus:border-pink-500"
                        />
                      )}
                      <button
                        type="submit"
                        disabled={authBusy || !isSupabaseReady}
                        className="w-full py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{authBusy ? 'جاري التحقق...' : isSignUpMode ? 'إنشاء حساب' : 'دخول بالبريد'}</span>
                      </button>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsSignUpMode((v) => !v);
                            setAuthFeedback(null);
                            setAccountPassConfirm('');
                          }}
                          className="text-[10px] text-pink-600 dark:text-pink-400 hover:underline font-bold"
                        >
                          {isSignUpMode ? 'لديك حساب؟ سجل الدخول' : 'مستخدم جديد؟ أنشئ حساباً'}
                        </button>
                        {!isSignUpMode && (
                          <button
                            type="button"
                            disabled={authBusy || !isSupabaseReady}
                            onClick={async () => {
                              setAuthFeedback(null);
                              if (!accountEmail.trim()) {
                                const msg = 'أدخل بريدك الإلكتروني أولاً لاستعادة كلمة المرور.';
                                setAuthFeedback({ type: 'error', text: msg });
                                showToast({ type: 'warning', title: msg });
                                return;
                              }
                              try {
                                setAuthBusy(true);
                                await resetPassword(accountEmail.trim());
                                const msg = 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.';
                                setAuthFeedback({ type: 'success', text: msg });
                                showToast({ type: 'success', title: msg });
                              } catch (err) {
                                const errText = err instanceof Error ? err.message : 'تحقق من البريد الإلكتروني';
                                setAuthFeedback({ type: 'error', text: errText });
                                showToast({
                                  type: 'error',
                                  title: 'تعذر إرسال رابط الاستعادة',
                                  message: errText,
                                });
                              } finally {
                                setAuthBusy(false);
                              }
                            }}
                            className="text-[10px] text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 hover:underline font-bold disabled:opacity-50"
                          >
                            نسيت كلمة المرور؟
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>

            {/* Loyalty Card */}
            {customerProfile && (
              <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-pink-500/30 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
                  <div className="sm:col-span-2 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-pink-600 dark:text-pink-400 shrink-0" />
                      <h2 className="text-base font-black text-zinc-900 dark:text-white">{customerProfile.name}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                          tierStyles[nextTierProgress?.currentTier.id || customerProfile.tier] || tierStyles.bronze
                        }`}
                      >
                        {nextTierProgress?.currentTier.nameAr || 'عضوية البداية'}
                      </span>
                      {loyaltyConfig.enabled && nextTierProgress && (
                        <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 font-mono">
                          مضاعف النقاط {nextTierProgress.currentTier.earnMultiplier}×
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                      رصيد {loyaltyConfig.programTitle}
                    </span>
                    <span className="text-2xl font-black text-pink-600 dark:text-pink-400 font-mono tabular-nums">
                      {customerProfile.loyaltyPoints.toLocaleString()} {loyaltyConfig.pointUnitName}
                    </span>
                    {loyaltyConfig.enabled && customerProfile.loyaltyPoints > 0 && (
                      <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                        تعادل خصماً بقيمة {formatPrice(Math.floor(customerProfile.loyaltyPoints * loyaltyConfig.redeemPointValue))}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">إجمالي المشتريات</span>
                    <span className="text-lg font-black text-zinc-900 dark:text-white font-mono tabular-nums">
                      {formatPrice(customerProfile.totalSpent)}
                    </span>
                  </div>
                </div>

                {loyaltyConfig.enabled && nextTierProgress && (
                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-600 dark:text-zinc-300 font-bold">
                        {nextTierProgress.nextTier
                          ? `المتبقي للوصول إلى ${nextTierProgress.nextTier.nameAr}: ${formatPrice(nextTierProgress.remainingToNext)}`
                          : 'تهانينا! لقد وصلت إلى أعلى فئة في برنامج الولاء'}
                      </span>
                      <span className="font-mono font-bold text-pink-600 dark:text-pink-400">
                        {nextTierProgress.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-pink-600 rounded-full transition-all duration-300"
                        style={{ width: `${nextTierProgress.progressPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Dynamic Loyalty Program Rules, Tiers & Terms */}
            {loyaltyConfig.enabled && (
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
                      <Award className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                      <span>{loyaltyConfig.programTitle}</span>
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      {loyaltyConfig.programSubtitle}
                    </p>
                  </div>
                  {loyaltyConfig.welcomeBonusPoints > 0 && (
                    <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                      مكافأة أول طلب: +{loyaltyConfig.welcomeBonusPoints} {loyaltyConfig.pointUnitName}
                    </div>
                  )}
                </div>

                {/* Valuation & Conditions Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">آلية كسب النقاط</span>
                    <p className="font-bold text-zinc-900 dark:text-white">
                      كل {formatPrice(loyaltyConfig.earnSpendAmount)} ={' '}
                      <span className="text-pink-600 dark:text-pink-400 font-mono">
                        {loyaltyConfig.earnPointsPerStep} {loyaltyConfig.pointUnitName}
                      </span>
                    </p>
                    {loyaltyConfig.minOrderToEarn > 0 && (
                      <p className="text-[10px] text-zinc-500 mt-1">
                        للأوامر بقيمة {formatPrice(loyaltyConfig.minOrderToEarn)} فأكثر
                      </p>
                    )}
                  </div>
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">قيمة استبدال النقاط</span>
                    <p className="font-bold text-zinc-900 dark:text-white">
                      كل 1 {loyaltyConfig.pointUnitName} ={' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                        {formatPrice(loyaltyConfig.redeemPointValue)}
                      </span>
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      أدنى رصيد للاستبدال: {loyaltyConfig.minPointsToRedeem} {loyaltyConfig.pointUnitName}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">شروط الاستبدال</span>
                    <p className="font-bold text-zinc-900 dark:text-white">
                      حد أقصى {loyaltyConfig.maxRedeemPercentOfOrder}% من قيمة الطلب
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      {loyaltyConfig.minOrderToRedeem > 0
                        ? `أدنى طلب للاستبدال: ${formatPrice(loyaltyConfig.minOrderToRedeem)}`
                        : 'بدون حد أدنى لقيمة الطلب'}{' '}
                      · {loyaltyConfig.allowWithCoupons ? 'يُدمج مع الكوبونات' : 'لا يُدمج مع الكوبونات'}
                    </p>
                  </div>
                </div>

                {/* Membership Tiers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {sortedTiers.map((tier) => {
                    const isCurrent = nextTierProgress?.currentTier.id === tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                          isCurrent
                            ? 'bg-pink-500/10 border-pink-500/40'
                            : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-zinc-900 dark:text-white">{tier.nameAr}</span>
                          <span className="font-mono font-black text-pink-600 dark:text-pink-400">
                            {tier.earnMultiplier}×
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                          {tier.minTotalSpent === 0 ? 'فورية من أول طلب' : `من ${formatPrice(tier.minTotalSpent)}`}
                        </p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          {tier.perkSummary}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Owner-defined Terms & Conditions */}
                {loyaltyConfig.termsAndConditions.length > 0 && (
                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                    <h4 className="text-xs font-extrabold text-zinc-800 dark:text-zinc-200">
                      شروط وأحكام برنامج الولاء
                    </h4>
                    <ul className="space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 list-disc pr-4">
                      {loyaltyConfig.termsAndConditions.map((term, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {term}
                        </li>
                      ))}
                    </ul>
                    {loyaltyConfig.expiryDays > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-bold pt-1">
                        صلاحية النقاط المكتسبة: {loyaltyConfig.expiryDays} يوماً من تاريخ الكسب.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Past Orders */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                <span>سجل طلباتي ({customerOrders.length})</span>
              </h3>

              {customerOrders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500">
                  {activePhone
                    ? isSupabaseReady
                      ? 'لا توجد طلبات مطابقة لهذا الرقم حالياً. يمكنك أيضاً تتبع أي طلب عبر رقم الطلب من صفحة تتبع الطلب.'
                      : 'لا توجد طلبات مسجلة لهذا الرقم على هذا الجهاز حتى الآن.'
                    : 'أدخل رقم هاتفك أعلاه لاستعراض سجل طلباتك ونقاط الولاء.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {customerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-pink-600 dark:text-pink-400">{ord.orderNumber}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getOrderStatusBadgeClass(ord.status)}`}>
                            {getOrderStatusLabel(ord.status)}
                          </span>
                        </div>
                        <p className="text-zinc-500 dark:text-zinc-400">
                          {ord.items.map((i) => `${i.nameAr} (${i.quantity})`).join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-black text-zinc-900 dark:text-white">{formatPrice(ord.total)}</span>
                        <button
                          onClick={() => handleReorder(ord)}
                          className="px-3 py-1.5 rounded-xl bg-pink-500/15 hover:bg-pink-500/25 text-pink-600 dark:text-pink-300 border border-pink-500/30 font-bold flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة الطلب</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
