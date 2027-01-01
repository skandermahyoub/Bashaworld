/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Storefront Home & Direct Department/Category Catalog View
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ChevronLeft,
  Award,
  MessageCircle,
  MapPin,
  Phone,
  Mail,
  Wallet,
  Home,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { getStoreTheme } from '../../utils/storeThemes';
import {
  applyImgFallback,
  getBundledStoreBanner,
  resolveStoreBannerImage,
} from '../../utils/bundledAssets';
import { HeroSlider } from './HeroSlider';
import { NewsTickerBar } from './NewsTickerBar';
import { ProductCard } from './ProductCard';
import {
  DepartmentCarouselsSection,
  OffersSection,
  PromoAdBannerSection,
  BrandsSection,
  PopularProductsSection,
  StoreFeaturesSection,
  CustomerTestimonialsSection,
  PollsSection,
  MagazineSection,
  ContactSection,
} from './HomeModules';

export const StorefrontHome: React.FC = () => {
  const {
    stores,
    selectedStore,
    setSelectedStore,
    selectedCategory,
    setSelectedCategory,
    settings,
    refreshCounter,
    setMainView,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_low' | 'price_high' | 'newest'>('featured');
  const [showAllCatalogOnHome, setShowAllCatalogOnHome] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(24);

  useEffect(() => {
    setVisibleCount(24);
  }, [selectedStore, selectedCategory, searchQuery, sortBy, showAllCatalogOnHome]);

  const isFilteredView =
    selectedStore !== 'all' || selectedCategory !== 'all' || showAllCatalogOnHome || searchQuery.trim().length > 0;

  const products = useMemo(() => {
    return StorageService.getProducts({
      storeId: selectedStore === 'all' ? undefined : selectedStore,
      categoryId: selectedCategory,
      search: searchQuery,
    }).filter((p) => p.status === 'active');
  }, [selectedStore, selectedCategory, searchQuery, refreshCounter]);

  const categories = useMemo(() => {
    const storeAllActive = StorageService.getProducts({
      storeId: selectedStore === 'all' ? undefined : selectedStore,
    }).filter((p) => p.status === 'active');
    const populatedIds = new Set(storeAllActive.map((p) => p.categoryId));
    return StorageService.getCategories(selectedStore === 'all' ? undefined : selectedStore).filter(
      (c) => populatedIds.has(c.id) || c.id === selectedCategory
    );
  }, [selectedStore, selectedCategory, refreshCounter]);

  const sortedProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === 'price_low') {
      list.sort((a, b) => {
        const aZero = a.sellingPrice <= 0 ? 1 : 0;
        const bZero = b.sellingPrice <= 0 ? 1 : 0;
        if (aZero !== bZero) return aZero - bZero;
        return a.sellingPrice - b.sellingPrice;
      });
    } else if (sortBy === 'price_high') {
      list.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (sortBy === 'newest') {
      list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    } else {
      // Featured: prioritize featured items, then priced in-stock items
      list.sort((a, b) => {
        const scoreA = (a.featured ? 8 : 0) + (a.bestseller ? 4 : 0) + (a.sellingPrice > 0 ? 2 : 0) + (a.stock > 0 ? 1 : 0);
        const scoreB = (b.featured ? 8 : 0) + (b.bestseller ? 4 : 0) + (b.sellingPrice > 0 ? 2 : 0) + (b.stock > 0 ? 1 : 0);
        return scoreB - scoreA;
      });
    }
    return list;
  }, [products, sortBy]);

  const visibleProducts = useMemo(
    () => sortedProducts.slice(0, visibleCount),
    [sortedProducts, visibleCount]
  );

  const activeStoreObj = stores.find((s) => s.id === selectedStore);
  const activeCategoryObj = categories.find((c) => c.id === selectedCategory);
  const activeTheme = getStoreTheme(selectedStore);

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col transition-colors duration-300">
      {/* Main Homepage Experience vs Focused Department/Category Page */}
      {!isFilteredView ? (
        <>
          {/* 1. Cinema Mobile-Vertical Hero Slider */}
          <HeroSlider />

          {/* 2. Animated News & Categories Ticker */}
          <NewsTickerBar />

          {/* 3. Per-Department Category Carousels */}
          <DepartmentCarouselsSection />

          {/* 4. Featured Offers Horizontal Ad Cards */}
          <OffersSection />

          {/* 4.2 Mid-Page Promotional Ad Banner */}
          <PromoAdBannerSection />

          {/* 4.5 Famous Brands Section */}
          <BrandsSection />

          {/* 5. Popular Products Showcase (Bestsellers, Most Requested, Offers, New) */}
          <PopularProductsSection
            onBrowseAll={() => {
              setShowAllCatalogOnHome(true);
              setTimeout(() => {
                document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
          />

          {/* 6. Store Features Module */}
          <StoreFeaturesSection />

          {/* 6.5 Customer Reviews & Testimonials Carousel */}
          <CustomerTestimonialsSection />

          {/* 7. Interactive Community Polls */}
          <PollsSection />

          {/* 8. Albasha Magazine / Blog with Linked Products & SEO */}
          <MagazineSection />

          {/* 9. Contact Us Module */}
          <ContactSection />
        </>
      ) : (
        /* Focused Department / Category Catalog Page */
        <>
          {/* Department Banner */}
          <section className="relative w-full min-h-[210px] sm:min-h-[280px] flex items-center overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
            <div className="absolute inset-0 z-0">
              <img
                src={resolveStoreBannerImage(
                  activeStoreObj?.id || selectedStore,
                  activeStoreObj?.coverImage
                )}
                alt={activeStoreObj?.nameAr || 'عالم الباشا'}
                onError={(e) =>
                  applyImgFallback(e, getBundledStoreBanner(activeStoreObj?.id || selectedStore))
                }
                className="w-full h-full object-cover object-center filter brightness-[0.35] scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-l from-zinc-950/90 via-zinc-950/40 to-transparent" />
              <div className={`absolute inset-0 bg-gradient-to-tr ${activeTheme.heroAmbient} via-transparent to-transparent`} />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 text-right w-full space-y-3">
              {/* Breadcrumb */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-300">
                <button
                  onClick={() => {
                    setSelectedStore('all');
                    setSelectedCategory('all');
                    setShowAllCatalogOnHome(false);
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1 hover:text-pink-400 font-bold transition"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>الرئيسية</span>
                </button>
                {activeStoreObj && (
                  <>
                    <ChevronLeft className="w-3.5 h-3.5 text-zinc-500" />
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className="hover:text-white font-bold transition"
                    >
                      {activeStoreObj.nameAr}
                    </button>
                  </>
                )}
                {activeCategoryObj && (
                  <>
                    <ChevronLeft className="w-3.5 h-3.5 text-zinc-500" />
                    <span className="text-white font-black">{activeCategoryObj.nameAr}</span>
                  </>
                )}
              </div>

              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold backdrop-blur-md ${activeTheme.heroBadge}`}>
                <Award className="w-3.5 h-3.5" />
                <span>{activeStoreObj ? activeStoreObj.badge : 'كتالوج عالم الباشا الكامل'}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-white">
                {activeCategoryObj
                  ? activeCategoryObj.nameAr
                  : activeStoreObj
                  ? activeStoreObj.nameAr
                  : 'جميع منتجات عالم الباشا'}
              </h1>

              {activeStoreObj && (
                <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl leading-relaxed">
                  {activeStoreObj.description}
                </p>
              )}
            </div>
          </section>

          {/* Catalog Controls & Grid */}
          <section id="catalog-section" className="max-w-7xl mx-auto px-3 sm:px-6 py-8 w-full flex-1">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setSelectedStore('all');
                    setSelectedCategory('all');
                    setShowAllCatalogOnHome(false);
                    setSearchQuery('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Home className="w-3.5 h-3.5 text-pink-500" />
                  <span>العودة للرئيسية</span>
                </button>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-bold">
                  {sortedProducts.length} منتج متاح
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث داخل القسم..."
                    className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pr-9 pl-3 py-2 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-pink-500"
                  />
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-pink-500"
                >
                  <option value="featured">المميزة أولاً</option>
                  <option value="price_low">الأقل سعراً</option>
                  <option value="price_high">الأعلى سعراً</option>
                  <option value="newest">الوصل حديثاً</option>
                </select>
              </div>
            </div>

            {/* Category Filter Chips */}
            {categories.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-5">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition whitespace-nowrap border ${
                    selectedCategory === 'all'
                      ? activeTheme.activeChip
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  الكل
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                      selectedCategory === cat.id
                        ? activeTheme.activeChip
                        : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {cat.nameAr}
                  </button>
                ))}
              </div>
            )}

            {sortedProducts.length === 0 ? (
              <div className="py-20 text-center text-zinc-500 space-y-3 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <p className="text-base font-bold text-zinc-700 dark:text-zinc-300">
                  لا توجد منتجات مطابقة في هذا التصنيف
                </p>
                <button
                  onClick={() => {
                    setSelectedStore('all');
                    setSelectedCategory('all');
                    setShowAllCatalogOnHome(false);
                    setSearchQuery('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-pink-600 text-white text-xs font-black hover:bg-pink-500 transition"
                >
                  العودة للصفحة الرئيسية
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
                  {visibleProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {visibleCount < sortedProducts.length && (
                  <div className="flex flex-col items-center gap-2 pt-2">
                    <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                      يتم عرض {visibleProducts.length} من أصل {sortedProducts.length} منتج
                    </p>
                    <button
                      onClick={() => setVisibleCount((prev) => prev + 24)}
                      className="px-6 py-2.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-pink-600 dark:hover:bg-pink-600 text-zinc-900 dark:text-white hover:text-white border border-zinc-200 dark:border-zinc-800 hover:border-pink-500 text-xs font-black transition shadow-sm"
                    >
                      عرض المزيد من المنتجات (+{Math.min(24, sortedProducts.length - visibleCount)})
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Luxury Aden Footer */}
      <footer className="w-full border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 mt-auto text-zinc-600 dark:text-zinc-400 text-xs pb-24 md:pb-24 transition-colors">
        <div className="border-b border-zinc-200 dark:border-zinc-900 bg-zinc-50 dark:bg-zinc-900/50 py-4 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-right">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
              <span className="text-xs font-bold text-zinc-900 dark:text-white">
                وسائل الدفع والمحافظ الرقمية المعتمدة في عدن:
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(
                settings.paymentWallets?.filter((w) => w.isActive).map((w) => w.name).length
                  ? [...settings.paymentWallets.filter((w) => w.isActive).map((w) => w.name), 'الدفع عند الاستلام (COD)']
                  : ['بنك الكريمي (حاسب)', 'محفظة جوالي', 'ون كاش OneCash', 'محفظة فلوسك', 'بنك القطيبي', 'بنك البسيري', 'الدفع عند الاستلام (COD)']
              ).map((w, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/80 text-zinc-700 dark:text-zinc-200 text-[11px] font-bold shadow-sm"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-right">
            <div className="space-y-3 flex flex-col items-center text-center">
              <div className="flex flex-col items-center gap-3">
                <img
                  src="/assets/albasha-logo-light.png"
                  alt="عالم الباشا للتسوق"
                  className="w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-lg shrink-0 dark:hidden"
                />
                <img
                  src="/assets/albasha-logo-dark.png"
                  alt="عالم الباشا للتسوق"
                  className="w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-lg shrink-0 hidden dark:block"
                />
                <h3 className="text-base font-black text-zinc-900 dark:text-white">
                  عالم الباشا | ALBASHA WORLD
                </h3>
              </div>
              <p className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed max-w-xs">
                {settings.footerAbout ||
                  'منظومة تجارية متكاملة ورائدة في عدن تضم خمسة متاجر متخصصة في الشيشة الملكية، أجهزة الفيب، العطور والعود، الزهور والهدايا، ومستلزمات الحيوانات الأليفة.'}
              </p>
              <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-pink-500/10 border border-pink-500/20 text-pink-600 dark:text-pink-400 text-[11px] font-bold">
                <MapPin className="w-3.5 h-3.5" />
                <span>المركز الرئيسي: {settings.branchOrigin || 'اليمن - عدن - خور مكسر'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-black text-zinc-900 dark:text-white mb-3">أقسام عالم الباشا</h4>
              {stores.map((s) => {
                const stTheme = getStoreTheme(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSelectedStore(s.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xs transition font-semibold"
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${stTheme.dotBg}`} />
                    <span>{s.nameAr}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-black text-zinc-900 dark:text-white mb-3">خدمات العملاء</h4>
              <button
                onClick={() => setMainView('track')}
                className="block text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 text-xs transition font-semibold"
              >
                تتبع حالة الطلب
              </button>
              <button
                onClick={() => setMainView('account')}
                className="block text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 text-xs transition font-semibold"
              >
                نقاط الولاء وسجل الطلبات
              </button>
              <button
                onClick={() => setMainView('wishlist')}
                className="block text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 text-xs transition font-semibold"
              >
                قائمة المفضلة
              </button>
              <button
                onClick={() => setMainView('compare')}
                className="block text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400 text-xs transition font-semibold"
              >
                مقارنة المنتجات
              </button>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-sm font-black text-zinc-900 dark:text-white mb-3">الفروع والتواصل</h4>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <MapPin className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                <span>{settings.address}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Phone className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                <span dir="ltr" className="inline-block font-mono">{settings.phone}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <a
                  href={`https://wa.me/${(settings.whatsapp || '967777313313').replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  واتساب المباشر: <span dir="ltr" className="inline-block font-mono">{settings.whatsapp}</span>
                </a>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Mail className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                <span dir="ltr" className="inline-block font-mono">{settings.email}</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-zinc-200 dark:border-zinc-900 flex flex-col items-center justify-center text-center text-zinc-500 dark:text-zinc-400 text-xs gap-1.5">
            <p className="font-bold text-zinc-700 dark:text-zinc-200">
              {(settings.footerCopyright
                ? settings.footerCopyright.replace(/2026|٢٠٢٦/g, '٢٠٢٧')
                : `كافة الحقوق محفوظة لـ ${settings.storeNameAr || 'عالم الباشا'} © ٢٠٢٧`)}
            </p>
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              يعمل بواسطة : <span dir="ltr" className="inline-block font-mono">oryx.business V. 10.1</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
