/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Storefront Homepage Modules
 * Department Category Carousels, Horizontal Offers, Popular Products, Features,
 * Interactive Polls, Editorial Magazine (with Linked Products), and Contact Us.
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  ChevronLeft,
  ChevronRight,
  Tag,
  TrendingUp,
  Award,
  ShieldCheck,
  Truck,
  Wallet,
  RefreshCw,
  BarChart3,
  CheckCircle2,
  BookOpen,
  Clock,
  X,
  ShoppingBag,
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  Layers,
  Star,
  Quote,
  Copy,
  Check,
  Share2,
  Percent,
  MessageSquarePlus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { MagazineArticle, Product, StoreId } from '../../types';
import { ProductCard } from './ProductCard';
import { getStoreTheme } from '../../utils/storeThemes';
import { buildPriceInquiryWhatsAppUrl, isPriceOnRequest } from '../../utils/productPricing';
import { ProductLogoWatermark } from '../common/ProductLogoWatermark';
import { ProductImage } from '../common/MissingProductImage';
import { isMissingProductPhoto } from '../../utils/productImage';
import {
  applyImgFallback,
  BUNDLED_HERO_OFFERS,
  getBundledStoreBanner,
  resolveStoreBannerImage,
} from '../../utils/bundledAssets';
import {
  applyArticleSeo,
  applyDefaultStorefrontSeo,
  getArticleShareUrl,
  getArticleSlug,
  injectBlogIndexJsonLd,
} from '../../utils/seo';

const getDeptIcon = (id: StoreId, className = 'w-5 h-5') => {
  const t = getStoreTheme(id);
  switch (id) {
    case 'shisha':
      return <Flame className={`${className} ${t.iconText}`} />;
    case 'vape':
      return <Zap className={`${className} ${t.iconText}`} />;
    case 'perfume':
      return <Sparkles className={`${className} ${t.iconText}`} />;
    case 'boutique':
      return <Gift className={`${className} ${t.iconText}`} />;
    case 'pets':
      return <Heart className={`${className} ${t.iconText}`} />;
  }
};

const CarouselNavButtons: React.FC<{
  scrollRef: React.RefObject<HTMLDivElement | null>;
  step?: number;
}> = ({ scrollRef, step = 340 }) => {
  const scrollDir = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => scrollDir(step)}
        aria-label="السابق"
        className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 text-zinc-700 dark:text-zinc-200 hover:text-pink-600 dark:hover:text-pink-400 flex items-center justify-center transition shadow-sm active:scale-95"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollDir(-step)}
        aria-label="التالي"
        className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 text-zinc-700 dark:text-zinc-200 hover:text-pink-600 dark:hover:text-pink-400 flex items-center justify-center transition shadow-sm active:scale-95"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
    </div>
  );
};

/* ============================================================================
 * 1. Department Category Carousels (One Horizontal Carousel per Department)
 * ========================================================================== */
export const DepartmentCarouselsSection: React.FC = () => {
  const { stores, setSelectedStore, setSelectedCategory, refreshCounter } = useApp();

  const categories = useMemo(() => StorageService.getCategories(), [refreshCounter]);
  const products = useMemo(
    () => StorageService.getProducts().filter((p) => p.status === 'active'),
    [refreshCounter]
  );

  const activeStores = stores.filter((s) => s.active).sort((a, b) => a.order - b.order);

  return (
    <section id="department-carousels" className="max-w-7xl mx-auto px-3 sm:px-6 pt-8 w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <Layers className="w-3.5 h-3.5" />
            تصفح أقسام عالم الباشا
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            تصنيفات كل قسم — دخول مباشر للتصنيف
          </h2>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          اسحب أفقياً داخل أي قسم واختر التصنيف المطلوب مباشرة
        </p>
      </div>

      <div className="space-y-7">
        {activeStores.map((store) => {
          const storeProducts = products.filter((p) => p.storeId === store.id);
          const storeCats = categories
            .filter((c) => c.storeId === store.id)
            .sort((a, b) => a.order - b.order)
            .filter((c) => storeProducts.some((p) => p.categoryId === c.id));

          if (storeCats.length === 0) return null;
          const deptTheme = getStoreTheme(store.id);

          return (
            <div
              key={store.id}
              className={`rounded-3xl bg-white dark:bg-zinc-900/75 border border-zinc-200 dark:border-zinc-800/90 ${deptTheme.ringAccent} p-4 sm:p-5 shadow-sm`}
            >
              {/* Department Header */}
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${deptTheme.iconBox}`}>
                    {getDeptIcon(store.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white truncate">
                        {store.nameAr}
                      </h3>
                      <span className={`hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${deptTheme.badgeSoft}`}>
                        {store.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {store.tagline}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedStore(store.id);
                    setSelectedCategory('all');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 ${deptTheme.hoverSolidBtn} text-[11px] font-extrabold flex items-center gap-1 transition shrink-0`}
                >
                  <span>عرض الكل ({storeProducts.length})</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Horizontal Scrollable Category Carousel */}
              <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
                {storeCats.map((cat) => {
                  const catProducts = storeProducts.filter((p) => p.categoryId === cat.id);
                  const realPhotoProduct = catProducts.find(
                    (p) => !isMissingProductPhoto(p.mainImage)
                  );
                  const rawPreviewImg =
                    realPhotoProduct?.mainImage || catProducts[0]?.mainImage || store.coverImage;
                  const previewImg = isMissingProductPhoto(rawPreviewImg)
                    ? resolveStoreBannerImage(store.id, rawPreviewImg)
                    : rawPreviewImg;

                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setSelectedStore(store.id);
                        setSelectedCategory(cat.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`snap-start shrink-0 w-[165px] sm:w-[200px] group rounded-2xl overflow-hidden bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 ${deptTheme.borderHover} transition-all text-right flex flex-col justify-between shadow-sm hover:shadow-lg ${deptTheme.cardShadowHover}`}
                    >
                      <div className="relative h-28 w-full overflow-hidden bg-zinc-200 dark:bg-zinc-900">
                        <img
                          src={previewImg}
                          alt={cat.nameAr}
                          onError={(e) => applyImgFallback(e, getBundledStoreBanner(store.id))}
                          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                        <ProductLogoWatermark size="sm" className="absolute top-2 right-2 z-[1]" />
                        <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black shadow ${deptTheme.badgeSolid}`}>
                          {catProducts.length} منتج
                        </span>
                      </div>

                      <div className="p-3 flex items-center justify-between gap-2 w-full">
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-[13px] font-black text-zinc-900 dark:text-white truncate transition">
                            {cat.nameAr}
                          </h4>
                          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block truncate">
                            {cat.nameEn}
                          </span>
                        </div>
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${deptTheme.brandBadge}`}>
                          <ChevronLeft className="w-4 h-4" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 2. Featured Offers Horizontal Ad Cards (Synced with Admin OffersTab CMS)
 * ========================================================================== */
export const OffersSection: React.FC = () => {
  const { stores, setSelectedStore, setSelectedCategory, refreshCounter } = useApp();

  const offers = useMemo(
    () => StorageService.getOffers().filter((o) => o.active),
    [refreshCounter]
  );

  if (offers.length === 0) return null;

  const typeLabels: Record<string, string> = {
    flash_sale: 'عرض خاطف',
    bundle: 'باقة توفير',
    category: 'تخفيض تصنيف',
    store: 'خصم قسم خاص',
  };

  return (
    <section id="offers-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 w-full space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <Tag className="w-3.5 h-3.5" />
            العروض والتخفيضات الحصرية
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            عروض الباشا المميزة
          </h2>
        </div>
        <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
          {offers.length} عروض نشطة الآن
        </span>
      </div>

      {/* Horizontal Ad Banner Cards */}
      <div className="flex items-stretch gap-4 overflow-x-auto no-scrollbar pb-2 snap-x">
        {offers.map((offer) => {
          const storeObj = stores.find((s) => s.id === offer.storeId);
          const offerTheme = getStoreTheme(offer.storeId);
          const bgImg = resolveStoreBannerImage(
            offer.storeId,
            offer.bannerImage || storeObj?.coverImage || BUNDLED_HERO_OFFERS
          );

          return (
            <div
              key={offer.id}
              onClick={() => {
                if (offer.storeId) setSelectedStore(offer.storeId);
                setSelectedCategory('all');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`snap-start shrink-0 w-[86vw] sm:w-[420px] md:w-[460px] h-48 sm:h-56 relative rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 ${offerTheme.borderHover} cursor-pointer group shadow-lg hover:shadow-2xl ${offerTheme.cardShadowHover} transition-all`}
            >
              <img
                src={bgImg}
                alt={offer.title}
                onError={(e) => applyImgFallback(e, BUNDLED_HERO_OFFERS)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-l from-zinc-950/95 via-zinc-950/70 to-black/30" />
              <div className={`absolute inset-0 bg-gradient-to-tr ${offerTheme.heroAmbient} via-transparent to-transparent`} />

              <div className="absolute inset-0 p-5 sm:p-6 flex flex-col justify-between text-right">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black shadow ${offerTheme.badgeSolid}`}>
                    {offer.badgeText || typeLabels[offer.type] || 'عرض مميز'}
                  </span>
                  {offer.discountPercent > 0 && (
                    <span className="px-3 py-1 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 text-white font-black text-xs">
                      وفر {offer.discountPercent}%
                    </span>
                  )}
                </div>

                <div>
                  {storeObj && (
                    <span className="text-[11px] font-bold text-zinc-200 flex items-center gap-1.5 mb-1">
                      <span className={`w-2 h-2 rounded-full ${offerTheme.dotBg}`} />
                      <span>{storeObj.nameAr}</span>
                    </span>
                  )}
                  <h3 className="text-base sm:text-lg font-black text-white leading-snug line-clamp-2">
                    {offer.title}
                  </h3>
                  <div className="flex items-center justify-between gap-2 mt-3">
                    <span className="text-[10px] text-zinc-300 font-mono">
                      حتى {offer.endDate}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition shadow ${offerTheme.btnSolid}`}>
                      <span>استفد من العرض</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 3. Popular Products Showcase (الأكثر مبيعاً · الأكثر طلباً · العروض · الجديد)
 * ========================================================================== */
export const PopularProductsSection: React.FC<{ onBrowseAll: () => void }> = ({ onBrowseAll }) => {
  const { refreshCounter } = useApp();
  const [activeTab, setActiveTab] = useState<'bestseller' | 'most_requested' | 'offers' | 'new'>('bestseller');

  const allProducts = useMemo(
    () => StorageService.getProducts().filter((p) => p.status === 'active'),
    [refreshCounter]
  );

  // Compute true demand scores from orders + POS invoices
  const demandScoreMap = useMemo(() => {
    const scores = new Map<string, number>();
    const orders = StorageService.getOrders();
    const invoices = StorageService.getInvoices();

    for (const o of orders) {
      for (const item of o.items || []) {
        scores.set(item.productId, (scores.get(item.productId) || 0) + item.quantity);
      }
    }
    for (const inv of invoices) {
      for (const item of inv.items || []) {
        scores.set(item.productId, (scores.get(item.productId) || 0) + item.quantity);
      }
    }
    return scores;
  }, [refreshCounter]);

  const tabProducts = useMemo(() => {
    const pricedActive = allProducts.filter((p) => p.sellingPrice > 0);
    const pool = pricedActive.length > 0 ? pricedActive : allProducts;

    if (activeTab === 'bestseller') {
      const list = pool.filter((p) => p.bestseller);
      return (list.length > 0 ? list : pool).slice(0, 8);
    }
    if (activeTab === 'most_requested') {
      return [...pool]
        .sort((a, b) => {
          const scoreA =
            (demandScoreMap.get(a.id) || 0) * 10 +
            (a.featured ? 5 : 0) +
            (a.stock > 0 ? 3 : 0) +
            (a.reviewsCount || 0);
          const scoreB =
            (demandScoreMap.get(b.id) || 0) * 10 +
            (b.featured ? 5 : 0) +
            (b.stock > 0 ? 3 : 0) +
            (b.reviewsCount || 0);
          return scoreB - scoreA;
        })
        .slice(0, 8);
    }
    if (activeTab === 'offers') {
      const discounted = pool.filter((p) => p.comparePrice && p.comparePrice > p.sellingPrice);
      return (discounted.length > 0 ? discounted : pool).slice(0, 8);
    }
    const newest = pool.filter((p) => p.isNew);
    return (newest.length > 0 ? newest : pool).slice(0, 8);
  }, [activeTab, allProducts, demandScoreMap]);

  const tabs: Array<{ id: typeof activeTab; label: string }> = [
    { id: 'bestseller', label: 'الأكثر مبيعاً' },
    { id: 'most_requested', label: 'الأكثر طلباً' },
    { id: 'offers', label: 'العروض' },
    { id: 'new', label: 'الجديد' },
  ];

  return (
    <section id="popular-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <TrendingUp className="w-3.5 h-3.5" />
            مختارات العملاء في عدن
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            المنتجات الشهيرة
          </h2>
        </div>

        {/* Animated Segmented Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-zinc-200/80 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-800 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                  active ? 'text-white' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="popular-tab-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 shadow-md"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
        {tabProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <div className="flex justify-center pt-2">
        <button
          onClick={onBrowseAll}
          className="px-6 py-3 rounded-2xl bg-white dark:bg-zinc-900 hover:bg-pink-600 dark:hover:bg-pink-600 text-zinc-900 dark:text-white hover:text-white border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm transition"
        >
          <span>عرض جميع المنتجات في الكتالوج الكامل ({allProducts.length})</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};

/* ============================================================================
 * 4. Store Features Module (مميزات متجر عالم الباشا)
 * ========================================================================== */
export const StoreFeaturesSection: React.FC = () => {
  const features = [
    {
      icon: ShieldCheck,
      title: 'أصالة مضمونة 100%',
      desc: 'جميع الأجهزة والعطور والشيش المستوردة أصلية ومختومة بضمان الجودة من الوكلاء المعتمدين.',
    },
    {
      icon: Truck,
      title: 'توصيل فوري داخل عدن',
      desc: 'مندوبونا يغطون خور مكسر، كريتر، المنصورة، الشيخ عثمان، والبريقة بسرعة فائقة وتتبع لحظي.',
    },
    {
      icon: Wallet,
      title: 'دفع مرن بالمحافظ المحلية',
      desc: 'ادفع عبر بنك الكريمي، جوالي، ون كاش، فلوسك، أو كاش عند الاستلام بكل أمان وشفافية.',
    },
    {
      icon: RefreshCw,
      title: 'خدمة عملاء واستبدال مرن',
      desc: 'سياسة استبدال واضحة وفريق استشاري متخصص لمساعدتك في اختيار النكهات والعطور والهدايا.',
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 w-full space-y-5">
      <div className="text-right">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
          <Award className="w-3.5 h-3.5" />
          لماذا يختارنا عملاء عدن
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
          مميزات التسوق في عالم الباشا
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {features.map((f, idx) => {
          const Icon = f.icon;
          return (
            <div
              key={idx}
              className="p-5 rounded-3xl bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 hover:border-pink-400/60 transition group shadow-sm"
            >
              <div className="w-11 h-11 rounded-2xl bg-pink-500/12 border border-pink-500/25 flex items-center justify-center text-pink-600 dark:text-pink-400 mb-4 group-hover:scale-110 transition">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-black text-zinc-900 dark:text-white mb-1.5">{f.title}</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 5. Interactive Polls Module (استطلاعات الرأي)
 * ========================================================================== */
export const PollsSection: React.FC = () => {
  const { refreshCounter, refreshData, showToast } = useApp();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [votedMap, setVotedMap] = useState<Record<string, string>>(() =>
    StorageService.getUserPollVotes()
  );
  const [votingPollId, setVotingPollId] = useState<string | null>(null);

  const polls = useMemo(
    () => StorageService.getPolls().filter((p) => p.active),
    [refreshCounter]
  );

  if (polls.length === 0) return null;

  const handleVote = async (pollId: string, optionId: string) => {
    if (votingPollId === pollId) return;
    if (votedMap[pollId]) {
      showToast({ type: 'info', title: 'تم تسجيل صوتك مسبقاً في هذا الاستطلاع' });
      return;
    }
    setVotingPollId(pollId);
    try {
      const updated = await StorageService.voteInPollAsync(pollId, optionId);
      setVotedMap(StorageService.getUserPollVotes());
      if (updated) {
        refreshData();
        showToast({ type: 'success', title: 'شكراً لمشاركتك! تم احتساب صوتك بنجاح' });
      } else {
        showToast({ type: 'info', title: 'تم تسجيل صوتك مسبقاً في هذا الاستطلاع' });
      }
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'تعذر تسجيل التصويت',
        message: err instanceof Error ? err.message : 'حاول مرة أخرى',
      });
    } finally {
      setVotingPollId(null);
    }
  };

  return (
    <section id="polls-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 w-full space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <BarChart3 className="w-3.5 h-3.5" />
            رأيك يصنع تشكيلتنا القادمة
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            استطلاعات رأي مجتمع الباشا
          </h2>
        </div>
        <CarouselNavButtons scrollRef={scrollRef} step={420} />
      </div>

      <div
        ref={scrollRef}
        className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar snap-x scroll-smooth pb-2"
      >
        {polls.map((poll) => {
          const userChoice = votedMap[poll.id];
          const totalVotes = poll.options.reduce((sum, o) => sum + (o.votes || 0), 0);

          return (
            <div
              key={poll.id}
              className="snap-start shrink-0 w-[86vw] sm:w-[430px] lg:w-[calc(50%-10px)] p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-1">
                <h3 className="text-base font-black text-zinc-900 dark:text-white leading-snug">
                  {poll.question}
                </h3>
                {poll.description && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{poll.description}</p>
                )}
              </div>

              <div className="space-y-2.5">
                {poll.options.map((opt) => {
                  const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
                  const isChosen = userChoice === opt.id;

                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleVote(poll.id, opt.id)}
                      className={`relative w-full text-right rounded-2xl border overflow-hidden transition p-3 ${
                        isChosen
                          ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/30'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 hover:border-pink-400/60'
                      }`}
                    >
                      {/* Animated Percentage Bar */}
                      {userChoice && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.6, ease: 'easeOut' }}
                          className={`absolute inset-y-0 right-0 ${
                            isChosen ? 'bg-pink-500/20' : 'bg-zinc-300/40 dark:bg-zinc-800/70'
                          }`}
                        />
                      )}

                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-2">
                          {isChosen && <CheckCircle2 className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />}
                          <span>{opt.text}</span>
                        </span>

                        {userChoice ? (
                          <span className="font-black text-pink-600 dark:text-pink-400 font-mono shrink-0">
                            {pct}% ({opt.votes})
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-zinc-400 shrink-0">تصويت</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
                <span>إجمالي المشاركين: {totalVotes} صوت</span>
                {poll.endsAt && <span className="font-mono">متاح حتى: {poll.endsAt}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 6. Albasha Magazine / Blog + Rich Article Reader Modal with Linked Products
 * ========================================================================== */
export const MagazineSection: React.FC = () => {
  const { stores, settings, refreshCounter, setSelectedProductForModal, addToCart, formatPrice, showToast } = useApp();
  const [selectedDept, setSelectedDept] = useState<StoreId | 'all'>('all');
  const [activeArticle, setActiveArticle] = useState<MagazineArticle | null>(null);
  const [copiedArticleId, setCopiedArticleId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const allActiveArticles = useMemo(
    () => StorageService.getArticles().filter((a) => a.active),
    [refreshCounter]
  );

  const articles = useMemo(() => {
    if (selectedDept === 'all') return allActiveArticles;
    return allActiveArticles.filter((a) => a.storeId === selectedDept);
  }, [allActiveArticles, selectedDept]);

  // Inject Blog Schema.org JSON-LD index for search engines
  useEffect(() => {
    injectBlogIndexJsonLd(allActiveArticles);
  }, [allActiveArticles]);

  // Auto-open article when arriving from a shared/indexed SEO deep-link (?article=<slug>)
  useEffect(() => {
    if (typeof window === 'undefined' || allActiveArticles.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const targetSlug = params.get('article');
    if (!targetSlug) return;
    const matched = allActiveArticles.find(
      (a) => getArticleSlug(a) === targetSlug || a.id === targetSlug
    );
    if (matched) {
      setActiveArticle(matched);
    }
  }, [allActiveArticles]);

  // Dynamically sync page <title>, meta description, OG/Twitter tags, canonical URL & BlogPosting JSON-LD
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeArticle) {
      const deptName = stores.find((s) => s.id === activeArticle.storeId)?.nameAr;
      applyArticleSeo(activeArticle, deptName);
      const url = new URL(window.location.href);
      url.searchParams.set('article', getArticleSlug(activeArticle));
      window.history.replaceState({}, '', url.toString());
    } else {
      applyDefaultStorefrontSeo();
      const url = new URL(window.location.href);
      if (url.searchParams.has('article')) {
        url.searchParams.delete('article');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [activeArticle, stores]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [selectedDept]);

  const allProducts = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const getLinkedProducts = (article: MagazineArticle): Product[] => {
    const explicit = (article.relatedProductIds || [])
      .map((id) => allProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (explicit.length > 0) return explicit;
    const candidates = allProducts.filter(
      (p) => p.storeId === article.storeId && p.status === 'active' && p.sellingPrice > 0
    );
    const withRealPhoto = candidates.filter((p) => !isMissingProductPhoto(p.mainImage));
    const withoutRealPhoto = candidates.filter((p) => isMissingProductPhoto(p.mainImage));
    return [...withRealPhoto, ...withoutRealPhoto].slice(0, 4);
  };

  const handleCopyArticleLink = async (article: MagazineArticle) => {
    const shareUrl = getArticleShareUrl(article);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedArticleId(article.id);
      showToast({ type: 'success', title: 'تم نسخ رابط المقال للمشاركة' });
      setTimeout(() => setCopiedArticleId(null), 2200);
    } catch {
      showToast({ type: 'info', title: 'رابط المقال', message: shareUrl });
    }
  };

  return (
    <section id="magazine-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 w-full space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div className="flex items-end justify-between gap-3 w-full md:w-auto">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
              <BookOpen className="w-3.5 h-3.5" />
              مقالات وإصدارات إعلانية مصورة
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
              مجلة عالم الباشا
            </h2>
          </div>
          <div className="md:hidden">
            <CarouselNavButtons scrollRef={scrollRef} step={320} />
          </div>
        </div>

        {/* Department Filter Pills + Desktop Carousel Arrows */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setSelectedDept('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition ${
                selectedDept === 'all'
                  ? 'bg-pink-600 text-white border-pink-500 shadow'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              كل الأقسام
            </button>
            {stores.map((s) => {
              const sTheme = getStoreTheme(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedDept(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition flex items-center gap-1.5 ${
                    selectedDept === s.id
                      ? sTheme.activeChip
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      selectedDept === s.id ? 'bg-white' : sTheme.dotBg
                    }`}
                  />
                  <span>{s.nameAr}</span>
                </button>
              );
            })}
          </div>
          <div className="hidden md:block">
            <CarouselNavButtons scrollRef={scrollRef} step={380} />
          </div>
        </div>
      </div>

      {articles.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500">
          لا توجد مقالات منشورة في هذا القسم حالياً.
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar snap-x scroll-smooth pb-2"
        >
          {articles.map((article) => {
            const dept = stores.find((s) => s.id === article.storeId);
            const artTheme = getStoreTheme(article.storeId);
            const linkedCount = getLinkedProducts(article).length;

            return (
              <article
                key={article.id}
                onClick={() => setActiveArticle(article)}
                className={`snap-start shrink-0 w-[82vw] sm:w-[330px] lg:w-[calc(33.333%-14px)] group cursor-pointer rounded-3xl overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 ${artTheme.borderHover} shadow-sm hover:shadow-xl ${artTheme.cardShadowHover} transition-all flex flex-col justify-between`}
              >
                <div className="relative h-48 overflow-hidden bg-zinc-200 dark:bg-zinc-950">
                  <img
                    src={article.coverImage}
                    alt={article.title}
                    onError={(e) => applyImgFallback(e, getBundledStoreBanner(article.storeId))}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black shadow ${artTheme.badgeSolid}`}>
                      {dept?.nameAr || article.storeId}
                    </span>
                    {article.featured && (
                      <span className="px-2 py-1 rounded-lg bg-black/70 text-pink-300 text-[10px] font-bold">
                        مقال مميز
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/70 text-zinc-200 text-[10px]">
                    <Clock className="w-3 h-3 text-pink-400" />
                    <span>{article.readTimeMinutes} د قراءة</span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between text-right space-y-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400 transition line-clamp-2">
                      {article.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1.5 leading-relaxed">
                      {article.subtitle}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-zinc-500 dark:text-zinc-400">
                      {article.authorName}
                    </span>
                    <span className="font-black text-pink-600 dark:text-pink-400 flex items-center gap-1">
                      <span>
                        اقرأ المقال{linkedCount > 0 ? ` (${linkedCount} منتجات)` : ''}
                      </span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rich Article Reader Modal with "منتجات قد تعجبك" Linked Products */}
      <AnimatePresence>
        {activeArticle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-right"
            >
              {/* Cover Header */}
              <div className="relative h-56 sm:h-72 shrink-0 bg-zinc-900">
                <img
                  src={activeArticle.coverImage}
                  alt={activeArticle.title}
                  onError={(e) =>
                    applyImgFallback(e, getBundledStoreBanner(activeArticle.storeId))
                  }
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/50 to-transparent" />
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyArticleLink(activeArticle)}
                    title="نسخ رابط المقال للمشاركة"
                    className="px-3 py-2 rounded-xl bg-black/60 hover:bg-pink-600 text-white text-[11px] font-bold flex items-center gap-1.5 transition backdrop-blur-sm"
                  >
                    {copiedArticleId === activeArticle.id ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>مشاركة المقال</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveArticle(null)}
                    aria-label="إغلاق المقال"
                    className="p-2 rounded-xl bg-black/60 hover:bg-pink-600 text-white transition backdrop-blur-sm"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="absolute bottom-5 right-5 left-5">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${getStoreTheme(activeArticle.storeId).badgeSolid}`}>
                    {stores.find((s) => s.id === activeArticle.storeId)?.nameAr}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-white mt-2 leading-snug">
                    {activeArticle.title}
                  </h2>
                  <p className="text-xs text-zinc-300 mt-1">
                    بقلم: {activeArticle.authorName} · {activeArticle.publishedAt} · {activeArticle.readTimeMinutes} دقائق قراءة
                  </p>
                </div>
              </div>

              {/* Body + Linked Products */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
                <p className="text-sm sm:text-base font-bold text-pink-600 dark:text-pink-400 leading-relaxed">
                  {activeArticle.subtitle}
                </p>

                <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-200 leading-loose whitespace-pre-line">
                  {activeArticle.content}
                </div>

                {activeArticle.tags && activeArticle.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/70">
                    {activeArticle.tags.map((tag, i) => (
                      <span
                        key={i}
                        className="text-xs font-bold text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 transition"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Linked "You May Also Like" Products */}
                {getLinkedProducts(activeArticle).length > 0 && (
                  <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <h3 className="text-sm font-black text-zinc-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-pink-500" />
                      <span>منتجات قد تعجبك من هذا المقال</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {getLinkedProducts(activeArticle).map((prod) => (
                        <div
                          key={prod.id}
                          className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                        >
                          <div
                            onClick={() => {
                              setActiveArticle(null);
                              setSelectedProductForModal(prod);
                            }}
                            className="flex items-center gap-3 cursor-pointer min-w-0"
                          >
                            <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                              <ProductImage
                                src={prod.mainImage}
                                alt={prod.nameAr}
                                storeId={prod.storeId}
                                size="sm"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-black text-zinc-900 dark:text-white truncate hover:text-pink-500">
                                {prod.nameAr}
                              </h4>
                              <span className="text-xs font-black text-pink-600 dark:text-pink-400">
                                {isPriceOnRequest(prod.sellingPrice) ? 'السعر عند الاستفسار' : formatPrice(prod.sellingPrice)}
                              </span>
                            </div>
                          </div>
                          {isPriceOnRequest(prod.sellingPrice) ? (
                            <a
                              href={buildPriceInquiryWhatsAppUrl(settings.whatsapp, {
                                nameAr: prod.nameAr,
                                sku: prod.sku,
                                storeName: stores.find((s) => s.id === prod.storeId)?.nameAr,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب</span>
                            </a>
                          ) : (
                            <button
                              onClick={() => addToCart(prod)}
                              className="px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>أضف</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};

/* ============================================================================
 * 7. Contact Us Module (تواصل معنا وخدمة العملاء)
 * ========================================================================== */
export const ContactSection: React.FC = () => {
  const { settings, showToast } = useApp();
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('استفسار عن منتج');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      showToast({ type: 'warning', title: 'اكتب رسالتك أولاً' });
      return;
    }
    const compiled = `مرحباً عالم الباشا،\nالاسم: ${name || 'عميل'}\nالموضوع: ${topic}\nالرسالة: ${message}`;
    const waUrl = `https://wa.me/${(settings.whatsapp || '967777313313').replace(/\D/g, '')}?text=${encodeURIComponent(compiled)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast({ type: 'success', title: 'جاري تحويلك لخدمة العملاء عبر واتساب' });
    setMessage('');
  };

  return (
    <section id="contact-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 pb-10 w-full">
      <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6 text-right">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <MessageCircle className="w-3.5 h-3.5" />
            خدمة عملاء عالم الباشا — عدن
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
            تواصل معنا مباشرة
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
            فريقنا في فرع خور مكسر جاهز للرد على استفساراتكم وطلبات التجهيز والهدايا والتوصيل السريع يومياً من 9 صباحاً حتى 11 مساءً.
          </p>

          <div className="space-y-2.5 pt-2 text-xs">
            <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200">
              <div className="w-8 h-8 rounded-xl bg-pink-500/12 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="font-bold">{settings.address}</span>
            </div>
            <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200">
              <div className="w-8 h-8 rounded-xl bg-pink-500/12 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <span dir="ltr" className="font-mono font-bold inline-block text-left">{settings.phone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200">
              <div className="w-8 h-8 rounded-xl bg-pink-500/12 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <span dir="ltr" className="font-mono inline-block text-left">{settings.email}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 bg-zinc-50 dark:bg-zinc-950/70 p-4 sm:p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">الاسم</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسمك الكريم"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">الموضوع</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500"
              >
                <option value="استفسار عن منتج">استفسار عن منتج</option>
                <option value="تجهيز هدية خاصة">تجهيز هدية خاصة</option>
                <option value="متابعة طلب توصيل">متابعة طلب توصيل</option>
                <option value="مقترح أو شكوى">مقترح أو شكوى</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">تفاصيل الرسالة</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب رسالتك هنا وسيتواصل معك فريقنا فوراً..."
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500 resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-pink-600/20 transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>إرسال عبر واتساب عالم الباشا</span>
          </button>
        </form>
      </div>
    </section>
  );
};

/* ============================================================================
 * 8. Famous Brands Carousel (العلامات التجارية الشهيرة - تحرك تلقائي ويدوي)
 * ========================================================================== */
export const BrandsSection: React.FC = () => {
  const { setSelectedStore, setSelectedCategory, refreshCounter } = useApp();
  const brands = useMemo(() => StorageService.getBrands(), [refreshCounter]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || brands.length <= 2) return;
    const timer = setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      if (Math.abs(el.scrollLeft) >= maxScroll - 10) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -210, behavior: 'smooth' });
      }
    }, 2600);
    return () => clearInterval(timer);
  }, [isPaused, brands.length]);

  return (
    <section id="brands-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 w-full space-y-4">
      <div className="flex items-end justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <Award className="w-3.5 h-3.5" />
            العلامات التجارية النخبوية
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            الوكلاء والماركات العالمية المعتمدة في عالم الباشا
          </h2>
        </div>

        <CarouselNavButtons scrollRef={scrollRef} step={260} />
      </div>

      <div
        ref={scrollRef}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x scroll-smooth py-1"
      >
        {brands.map((b) => {
          const brandTheme = getStoreTheme(b.storeId);
          return (
            <button
              key={b.id}
              onClick={() => {
                setSelectedStore(b.storeId);
                setSelectedCategory('all');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`snap-start shrink-0 w-[132px] sm:w-[154px] p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 ${brandTheme.borderHover} transition-all text-center flex flex-col items-center justify-center gap-2 shadow-sm group hover:shadow-md ${brandTheme.cardShadowHover} hover:-translate-y-0.5`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm transition-colors ${brandTheme.brandBadge}`}>
                {b.name.charAt(0)}
              </div>
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate w-full">
                {b.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 9. Promotional Mid-Page Ad Banner (الموديول الإعلاني + كود الخصم)
 * ========================================================================== */
export const PromoAdBannerSection: React.FC<{ onBrowseOffers?: () => void }> = ({ onBrowseOffers }) => {
  const { showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const couponCode = 'BASHA_ADEN';

  const handleCopyCoupon = async () => {
    try {
      await navigator.clipboard.writeText(couponCode);
      setCopied(true);
      showToast({ type: 'success', title: `تم نسخ كود الخصم: ${couponCode}` });
      setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast({ type: 'info', title: 'استخدم كود الخصم عند إتمام الطلب', message: couponCode });
    }
  };

  return (
    <section id="promo-ad-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 w-full">
      <div className="relative rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-xl min-h-[220px] sm:min-h-[260px] flex items-center">
        <img
          src={BUNDLED_HERO_OFFERS}
          alt="إعلان وعروض عالم الباشا عدن"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-zinc-950/95 via-zinc-950/75 to-zinc-950/35" />
        <div className="absolute inset-0 bg-gradient-to-tr from-pink-600/20 via-transparent to-transparent" />

        <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-right">
          <div className="max-w-xl space-y-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-300">
              <Percent className="w-3.5 h-3.5" />
              إعلان حصري لعملاء عدن — لفترة محدودة
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
              خصم خاص على أول طلب إلكتروني مع توصيل سريع داخل عدن
            </h2>
            <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
              انسخ كود الخصم واستفد من التوفير على باقات العطور، الفيب، الشيشة الكريستال، الزهور والهدايا، ومستلزمات الحيوانات الأليفة.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCopyCoupon}
              className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white flex items-center justify-between sm:justify-center gap-3 transition active:scale-95"
            >
              <span className="text-[11px] font-bold text-zinc-200">كود الخصم:</span>
              <span dir="ltr" className="font-mono font-black tracking-wider text-sm text-pink-300">
                {couponCode}
              </span>
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 text-zinc-200 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (onBrowseOffers) {
                  onBrowseOffers();
                } else {
                  document.getElementById('offers-section')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="px-6 py-3 rounded-2xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-pink-600/30 flex items-center justify-center gap-2 transition active:scale-95"
            >
              <span>تصفح العروض الآن</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 10. Customer Reviews & Testimonials Carousel (تقييم وآراء العملاء - كاروسال)
 * ========================================================================== */
interface DisplayTestimonial {
  id: string;
  customerName: string;
  locationLabel: string;
  rating: number;
  comment: string;
  storeId?: StoreId;
  productName?: string;
  verified?: boolean;
  isLiveReview?: boolean;
}

const CURATED_ADEN_TESTIMONIALS: DisplayTestimonial[] = [
  {
    id: 'curated-rev-1',
    customerName: 'أحمد العولقي',
    locationLabel: 'خور مكسر — عدن',
    rating: 5,
    comment: 'طلبت دهن عود كمبودي وبخور مروكي، الثبات خيالي والتغليف ملكي فعلاً. التوصيل وصلني بنفس اليوم خلال ساعتين.',
    storeId: 'perfume',
    verified: true,
  },
  {
    id: 'curated-rev-2',
    customerName: 'سالم باوزير',
    locationLabel: 'كريتر — عدن',
    rating: 5,
    comment: 'أفضل مكان لأجهزة الفيب والنكهات الأصلية في عدن، تأكدت من الباركود وكل القطع أصلية ومختومة وتعامل الشباب راقي جداً.',
    storeId: 'vape',
    verified: true,
  },
  {
    id: 'curated-rev-3',
    customerName: 'ريم عبدالله',
    locationLabel: 'المنصورة — عدن',
    rating: 5,
    comment: 'باقة الورد الطبيعي وتنسيق صندوق الهدية كانوا أجمل من الصورة بكثير! شكراً لبوتيك الباشا على الذوق والاهتمام بالتفاصيل.',
    storeId: 'boutique',
    verified: true,
  },
  {
    id: 'curated-rev-4',
    customerName: 'محمد اليافعي',
    locationLabel: 'المعلا — عدن',
    rating: 5,
    comment: 'الشيشة الكريستال وفحم جوز الهند من عندهم فرقوا معي 180 درجة. أسعارهم واضحة ومنافسة والتعامل عبر الواتساب سريع.',
    storeId: 'shisha',
    verified: true,
  },
  {
    id: 'curated-rev-5',
    customerName: 'نجوى سعيد',
    locationLabel: 'التواهي — عدن',
    rating: 5,
    comment: 'أشتري طعام ورمل قططي شهرياً من قسم الحيوانات الأليفة، كل الماركات متوفرة وتاريخ الصلاحية جديد دائماً.',
    storeId: 'pets',
    verified: true,
  },
];

export const CustomerTestimonialsSection: React.FC = () => {
  const { stores, refreshCounter, refreshData, showToast } = useApp();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const products = useMemo(
    () => StorageService.getProducts().filter((p) => p.status === 'active'),
    [refreshCounter]
  );

  const liveReviews = useMemo(
    () => StorageService.getAllReviews(),
    [refreshCounter]
  );

  const items: DisplayTestimonial[] = useMemo(() => {
    const mappedLive: DisplayTestimonial[] = liveReviews.slice(0, 8).map((r) => {
      const prod = products.find((p) => p.id === r.productId);
      const storeName = stores.find((s) => s.id === prod?.storeId)?.nameAr;
      return {
        id: r.id,
        customerName: r.customerName,
        locationLabel: storeName || 'عميل عالم الباشا',
        rating: r.rating,
        comment: r.comment,
        storeId: prod?.storeId,
        productName: prod?.nameAr,
        verified: r.verifiedPurchase,
        isLiveReview: true,
      };
    });

    if (mappedLive.length >= 4) return mappedLive;
    return [...mappedLive, ...CURATED_ADEN_TESTIMONIALS];
  }, [liveReviews, products, stores]);

  const avgRating = useMemo(() => {
    if (items.length === 0) return 5.0;
    const sum = items.reduce((acc, it) => acc + (it.rating || 5), 0);
    return Number((sum / items.length).toFixed(1));
  }, [items]);

  // Smooth auto-scrolling carousel (pauses on hover/touch or modal open)
  useEffect(() => {
    if (isPaused || isReviewModalOpen || items.length <= 2) return;
    const timer = setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 8) return;
      if (Math.abs(el.scrollLeft) >= maxScroll - 16) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -360, behavior: 'smooth' });
      }
    }, 4200);
    return () => clearInterval(timer);
  }, [isPaused, isReviewModalOpen, items.length]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProductId = selectedProdId || products[0]?.id;
    if (!targetProductId) {
      showToast({ type: 'warning', title: 'لا يوجد منتج متاح للتقييم حالياً' });
      return;
    }
    if (!reviewerName.trim() || !comment.trim()) {
      showToast({ type: 'warning', title: 'يرجى كتابة الاسم ورأيك حول التجربة' });
      return;
    }
    setSubmitting(true);
    try {
      await StorageService.addProductReviewAsync({
        productId: targetProductId,
        customerName: reviewerName.trim(),
        rating,
        comment: comment.trim(),
      });
      refreshData();
      setReviewerName('');
      setComment('');
      setRating(5);
      setIsReviewModalOpen(false);
      showToast({ type: 'success', title: 'شكراً لك! تم نشر تقييمك بنجاح' });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'تعذر نشر التقييم',
        message: err instanceof Error ? err.message : 'حاول مرة أخرى',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="testimonials-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-pink-600 dark:text-pink-400">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            تقييم {avgRating} من 5 — ثقة عملاء عدن
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white mt-0.5">
            تقييم وآراء عملاء عالم الباشا
          </h2>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setIsReviewModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 hover:bg-pink-600 dark:hover:bg-pink-600 text-zinc-800 dark:text-zinc-100 hover:text-white border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 text-xs font-black flex items-center gap-1.5 transition shadow-sm"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>أضف تقييمك</span>
          </button>
          <CarouselNavButtons scrollRef={scrollRef} step={360} />
        </div>
      </div>

      <div
        ref={scrollRef}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        className="flex items-stretch gap-4 overflow-x-auto no-scrollbar snap-x scroll-smooth pb-2"
      >
        {items.map((item) => {
          const storeTheme = getStoreTheme(item.storeId);
          return (
            <article
              key={item.id}
              className="snap-start shrink-0 w-[84vw] sm:w-[350px] lg:w-[calc(33.333%-11px)] p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-400/60 transition shadow-sm flex flex-col justify-between gap-4 text-right"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5" aria-label={`${item.rating} من 5 نجوم`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= item.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-zinc-300 dark:text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                  <Quote className="w-5 h-5 text-pink-500/35 shrink-0" />
                </div>

                <p className="text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-200 leading-relaxed font-medium">
                  «{item.comment}»
                </p>

                {item.productName && (
                  <p className="text-[11px] font-bold text-pink-600 dark:text-pink-400 truncate">
                    عن منتج: {item.productName}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${storeTheme.brandBadge}`}
                  >
                    {item.customerName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-zinc-900 dark:text-white truncate">
                        {item.customerName}
                      </span>
                      {item.verified && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-label="عميل موثق" />
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                      {item.locationLabel}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Quick Review Submission Modal */}
      <AnimatePresence>
        {isReviewModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="w-full max-w-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-right space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-white">
                    شارك تجربتك مع عالم الباشا
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    رأيك يساعد عملاء عدن على اختيار الأفضل
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  aria-label="إغلاق"
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-pink-600 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitReview} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1.5">
                    التقييم بالنجوم
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1 transition hover:scale-110"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-700'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">
                    الاسم الكريم
                  </label>
                  <input
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="مثال: خالد المنصوري"
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500"
                  />
                </div>

                {products.length > 0 && (
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">
                      المنتج (اختياري)
                    </label>
                    <select
                      value={selectedProdId || products[0]?.id || ''}
                      onChange={(e) => setSelectedProdId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500"
                    >
                      {products.slice(0, 40).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 block mb-1">
                    رأيك وتعليقك
                  </label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="كيف كانت جودة المنتجات وسرعة التوصيل؟"
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-pink-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-60 text-white font-black text-xs transition shadow-lg shadow-pink-600/25"
                >
                  {submitting ? 'جاري النشر...' : 'نشر التقييم'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
