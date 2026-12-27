/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Product Detail Modal with Reviews, Wishlist, Compare, Restock Alert & Deep-Link Sharing
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  Share2,
  Check,
  Star,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  Heart,
  Bell,
  MessageSquare,
  MessageCircle,
  GitCompareArrows,
} from 'lucide-react';
import { ProductVariant } from '../../types';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { buildPriceInquiryWhatsAppUrl, isPriceOnRequest } from '../../utils/productPricing';
import { ProductLogoWatermark } from '../common/ProductLogoWatermark';
import { ProductImage } from '../common/MissingProductImage';
import { isMissingProductPhoto } from '../../utils/productImage';

export const ProductDetailModal: React.FC = () => {
  const {
    selectedProductForModal,
    setSelectedProductForModal,
    addToCart,
    setIsCartDrawerOpen,
    showToast,
    formatPrice,
    settings,
    stores,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    refreshCounter,
    refreshData,
  } = useApp();

  const product = selectedProductForModal;

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [copiedShare, setCopiedShare] = useState(false);

  // Restock Alert State
  const [alertPhone, setAlertPhone] = useState('');
  const [alertSaved, setAlertSaved] = useState(false);

  // Reviews Form State
  const [reviewName, setReviewName] = useState('');
  const [reviewPhone, setReviewPhone] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants && product.variants.length > 0 ? product.variants[0] : undefined);
      setSelectedImage(product.mainImage);
      setQuantity(1);
      setAlertSaved(false);
    }
  }, [product?.id]);

  const reviews = useMemo(() => {
    if (!product) return [];
    return StorageService.getProductReviews(product.id);
  }, [product?.id, refreshCounter]);

  if (!product) return null;

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const currentPrice = selectedVariant ? selectedVariant.price : product.sellingPrice;
  const comparePrice = product.comparePrice;
  const discountPercent =
    comparePrice && comparePrice > currentPrice
      ? Math.round(((comparePrice - currentPrice) / comparePrice) * 100)
      : 0;
  const currentStock = selectedVariant ? selectedVariant.stock : product.stock;

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const shareUrl = `${window.location.origin}/product/${encodeURIComponent(product.id)}`;

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: product.nameAr,
          text: `تسوق ${product.nameAr} من عالم الباشا بسعر ${formatPrice(currentPrice)}`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      showToast({ type: 'success', title: 'تم نسخ رابط المنتج المباشر للمشاركة' });
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const handleAddToCart = () => {
    addToCart(product, selectedVariant, quantity);
  };

  const handleBuyNow = () => {
    addToCart(product, selectedVariant, quantity);
    setSelectedProductForModal(null);
    setIsCartDrawerOpen(true);
  };

  const handleRestockSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (alertPhone.replace(/\D/g, '').length < 6) {
      showToast({ type: 'warning', title: 'يرجى إدخال رقم هاتف صحيح للتنبيه' });
      return;
    }
    StorageService.subscribeRestockAlert(product.id, product.nameAr, alertPhone);
    setAlertSaved(true);
    setAlertPhone('');
    showToast({ type: 'success', title: 'تم تسجيل رقمك! سنخبرك فور توفر المنتج.' });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;
    if (!reviewName.trim() || !reviewComment.trim()) {
      showToast({ type: 'warning', title: 'يرجى كتابة الاسم والتعليق' });
      return;
    }
    setIsSubmittingReview(true);
    try {
      await StorageService.addProductReviewAsync({
        productId: product.id,
        customerName: reviewName,
        customerPhone: reviewPhone,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewName('');
      setReviewPhone('');
      setReviewComment('');
      setReviewRating(5);
      refreshData();
      showToast({ type: 'success', title: 'شكراً لتقييمك! تم نشر مراجعتك بنجاح.' });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'تعذر إرسال التقييم',
        message: err instanceof Error ? err.message : 'حاول مرة أخرى',
      });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const relatedProducts = StorageService.getProducts({ storeId: product.storeId })
    .filter((p) => p.id !== product.id)
    .slice(0, 3);

  const attrEntries = Object.entries(product.dynamicAttributes || {}).filter(
    ([, val]) => val !== undefined && val !== null && String(val).trim() !== ''
  );

  const attrLabelMap: Record<string, string> = {
    volume: 'الحجم',
    perfumeSize: 'حجم العبوة / التولة',
    concentration: 'التركيز',
    perfumeConcentration: 'التركيز والنوع',
    scentFamily: 'العائلة العطرية',
    scentNotes: 'النوتات العطرية',
    originCountry: 'بلد المنشأ',
    gender: 'الجنس',
    wattage: 'القدرة الكهربائية',
    batteryCapacity: 'البطارية',
    coilResistance: 'المقاومة',
    nicotineStrength: 'النيكوتين',
    puffCount: 'عدد السحبات',
    shishaType: 'النوع',
    shishaHeight: 'الارتفاع',
    shishaMaterial: 'المادة',
    hoseCount: 'عدد الخراطيم',
    flavorOrigin: 'المنشأ',
    boutiqueMaterial: 'الخامة',
    occasion: 'المناسبة',
    dimensions: 'الأبعاد',
    color: 'اللون',
    animalType: 'الفصيلة',
    petAgeRange: 'الفئة العمرية',
    petWeight: 'الوزن',
    petUsageType: 'الاستخدام',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 dark:bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-3xl shadow-2xl overflow-hidden text-right text-zinc-900 dark:text-zinc-100 my-auto animate-fadeIn max-h-[92vh] flex flex-col">
        {/* Close Button */}
        <button
          onClick={() => setSelectedProductForModal(null)}
          className="absolute top-4 left-4 z-10 p-2 rounded-full bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition"
          title="إغلاق النافذة"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto p-4 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Gallery Column */}
            <div className="space-y-4">
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <ProductImage
                  src={selectedImage || product.mainImage}
                  alt={product.nameAr}
                  storeId={product.storeId}
                  size="lg"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 z-[1]">
                  {!isMissingProductPhoto(selectedImage || product.mainImage) && <ProductLogoWatermark size="lg" />}
                  {discountPercent > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-pink-600 text-white font-black text-xs shadow-lg">
                      خصم {discountPercent}%
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    onClick={handleShare}
                    className="p-2 rounded-xl bg-white/90 dark:bg-zinc-900/85 hover:bg-white dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-pink-600 dark:hover:text-pink-400 border border-zinc-200 dark:border-zinc-700/60 shadow backdrop-blur transition"
                    title="نسخ رابط المنتج للمشاركة"
                  >
                    {copiedShare ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => toggleWishlist(product.id)}
                    className={`p-2 rounded-xl border shadow backdrop-blur transition ${
                      isWishlisted
                        ? 'bg-pink-600 text-white border-pink-600'
                        : 'bg-white/90 dark:bg-zinc-900/85 text-zinc-700 dark:text-zinc-300 hover:text-pink-600 dark:hover:text-pink-400 border-zinc-200 dark:border-zinc-700/60'
                    }`}
                    title={isWishlisted ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-white' : ''}`} />
                  </button>
                  <button
                    onClick={() => toggleCompare(product.id)}
                    className={`p-2 rounded-xl border shadow backdrop-blur transition ${
                      isCompared
                        ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-zinc-900 dark:border-white'
                        : 'bg-white/90 dark:bg-zinc-900/85 text-zinc-700 dark:text-zinc-300 hover:text-pink-600 dark:hover:text-pink-400 border-zinc-200 dark:border-zinc-700/60'
                    }`}
                    title={isCompared ? 'إزالة من المقارنة' : 'أضف للمقارنة'}
                  >
                    <GitCompareArrows className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Thumbnails */}
              {product.gallery && product.gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {product.gallery.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                        selectedImage === img
                          ? 'border-pink-600 scale-95'
                          : 'border-zinc-200 dark:border-zinc-800 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Trust Badges */}
              <div className="grid grid-cols-3 gap-2 pt-2 text-center text-zinc-500 dark:text-zinc-400 text-[11px]">
                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                  <span>أصلي 100% مضمون</span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1">
                  <Truck className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                  <span>توصيل سريع بعدن</span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1">
                  <RotateCcw className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                  <span>استرجاع واستبدال</span>
                </div>
              </div>
            </div>

            {/* Purchase & Details Column */}
            <div className="flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-semibold text-pink-600 dark:text-pink-400">{product.brand}</span>
                  <span>·</span>
                  <span>{product.sku}</span>
                  {averageRating && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-pink-600 dark:text-pink-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-pink-500 text-pink-500" />
                        {averageRating} ({reviews.length})
                      </span>
                    </>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white leading-snug">
                  {product.nameAr}
                </h1>
                {product.nameEn && (
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 -mt-2 tracking-wide font-sans">
                    {product.nameEn}
                  </p>
                )}

                <div className="flex items-baseline gap-3 pt-1 flex-wrap">
                  {isPriceOnRequest(currentPrice) ? (
                    <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400">
                      السعر عند الاستفسار عبر واتساب
                    </span>
                  ) : (
                    <>
                      <span className="text-2xl sm:text-3xl font-black text-pink-600 dark:text-pink-400 tabular-nums">
                        {formatPrice(currentPrice)}
                      </span>
                      {comparePrice && comparePrice > currentPrice && (
                        <span className="text-sm text-zinc-400 dark:text-zinc-500 line-through tabular-nums">
                          {formatPrice(comparePrice)}
                        </span>
                      )}
                    </>
                  )}

                  <div className="mr-auto">
                    {currentStock > 5 ? (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        متوفر بالمستودع ({currentStock} {product.unit})
                      </span>
                    ) : currentStock > 0 ? (
                      <span className="text-xs font-semibold text-pink-600 dark:text-pink-400 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-pink-500 animate-ping" />
                        متبقي كمية محدودة ({currentStock} {product.unit})
                      </span>
                    ) : product.allowBackorder ? (
                      <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-500" />
                        متوفر حسب الطلب / التوفر الحالي
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-rose-500">نافد من المخزون حاليًا</span>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed bg-zinc-50 dark:bg-zinc-800/30 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  {product.description}
                </p>

                {attrEntries.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 space-y-2">
                    <h4 className="text-xs font-bold text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>المواصفات الفنية:</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {attrEntries.map(([k, val]) => (
                        <div key={k}>
                          <span className="text-zinc-500 dark:text-zinc-400">{attrLabelMap[k] || k}: </span>
                          <strong className="text-zinc-900 dark:text-zinc-200">{String(val)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {product.variants && product.variants.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">اختر الخيار المناسب:</label>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => {
                            setSelectedVariant(v);
                            if (v.image) setSelectedImage(v.image);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                            selectedVariant?.id === v.id
                              ? 'bg-pink-600 text-white border-pink-600 shadow'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500'
                          }`}
                        >
                          {v.title} ({formatPrice(v.price)})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isPriceOnRequest(currentPrice) && (currentStock > 0 || product.allowBackorder) ? (
                  <div className="flex items-center gap-4 pt-2">
                    <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">الكمية:</span>
                    <div className="flex items-center rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 overflow-hidden">
                      <button
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="px-3 py-2 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
                        disabled={quantity <= 1}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-4 py-1 text-sm font-bold text-zinc-900 dark:text-white tabular-nums">
                        {quantity}
                      </span>
                      <button
                        onClick={() =>
                          setQuantity(product.allowBackorder ? Math.min(99, quantity + 1) : Math.min(currentStock, quantity + 1))
                        }
                        className="px-3 py-2 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
                        disabled={!product.allowBackorder && quantity >= currentStock}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : !isPriceOnRequest(currentPrice) ? (
                  <form
                    onSubmit={handleRestockSubscribe}
                    className="p-3.5 rounded-2xl bg-pink-500/10 border border-pink-500/30 space-y-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-pink-600 dark:text-pink-300">
                      <Bell className="w-4 h-4" />
                      <span>أبلغني عند توفر هذا المنتج في المستودع</span>
                    </div>
                    {alertSaved ? (
                      <p className="text-emerald-600 dark:text-emerald-400 font-bold">
                        تم تسجيل رقمك وسيتم إشعارك فور إعادة التوريد.
                      </p>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          value={alertPhone}
                          onChange={(e) => setAlertPhone(e.target.value)}
                          placeholder="رقم الواتساب للتنبيه..."
                          className="flex-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white font-mono text-left"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold"
                        >
                          نبهني
                        </button>
                      </div>
                    )}
                  </form>
                ) : null}
              </div>

              <div className="space-y-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                {isPriceOnRequest(currentPrice) ? (
                  <a
                    href={buildPriceInquiryWhatsAppUrl(settings.whatsapp, {
                      nameAr: product.nameAr,
                      sku: product.sku,
                      storeName: stores.find((s) => s.id === product.storeId)?.nameAr,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-l from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>اسأل عن السعر مباشرة عبر واتساب</span>
                  </a>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleAddToCart}
                      disabled={currentStock <= 0 && !product.allowBackorder}
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold text-xs sm:text-sm border border-zinc-200 dark:border-zinc-700 transition disabled:opacity-50"
                    >
                      <ShoppingBag className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                      <span>إضافة للسلة</span>
                    </button>

                    <button
                      onClick={handleBuyNow}
                      disabled={currentStock <= 0 && !product.allowBackorder}
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-pink-600/25 transition disabled:opacity-50"
                    >
                      <span>شراء فوري الآن</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Customer Reviews & Ratings Section */}
          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                <span>تقييمات العملاء ({reviews.length})</span>
              </h3>
              {reviews.length === 0 ? (
                <p className="text-xs text-zinc-500 bg-zinc-50 dark:bg-zinc-950/60 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                  لا توجد تقييمات بعد. كن أول من يقيم هذا المنتج!
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-zinc-900 dark:text-white">{rev.customerName}</span>
                          {rev.verifiedPurchase && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold">
                              مشتري موثق
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 text-pink-500">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3 h-3 fill-pink-500" />
                          ))}
                        </div>
                      </div>
                      <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
            >
              <h4 className="font-bold text-pink-600 dark:text-pink-400">أضف تقييمك وتجربتك</h4>
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-500 dark:text-zinc-400 ml-2">التقييم:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-1"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        n <= reviewRating ? 'fill-pink-500 text-pink-500' : 'text-zinc-400 dark:text-zinc-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  placeholder="الاسم *"
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white"
                />
                <input
                  type="tel"
                  value={reviewPhone}
                  onChange={(e) => setReviewPhone(e.target.value)}
                  placeholder="رقم الهاتف (للتحقق)"
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white font-mono text-left"
                />
              </div>
              <textarea
                rows={2}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب رأيك حول الجودة والتجربة..."
                className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={isSubmittingReview}
                className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold disabled:opacity-50"
              >
                {isSubmittingReview ? 'جارٍ النشر...' : 'نشر التقييم'}
              </button>
            </form>
          </div>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-4">منتجات مقترحة من نفس القسم:</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {relatedProducts.map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => setSelectedProductForModal(rel)}
                    className="p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3 cursor-pointer transition group"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 shrink-0">
                      <ProductImage
                        src={rel.mainImage}
                        alt={rel.nameAr}
                        storeId={rel.storeId}
                        size="sm"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-200 group-hover:text-pink-600 dark:group-hover:text-pink-400 truncate">
                        {rel.nameAr}
                      </p>
                      <p className="text-xs font-bold text-pink-600 dark:text-pink-400 mt-0.5">
                        {isPriceOnRequest(rel.sellingPrice) ? 'السعر عند الاستفسار' : formatPrice(rel.sellingPrice)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
