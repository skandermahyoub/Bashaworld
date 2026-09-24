/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Award,
  Truck,
  MessageCircle,
  Clock,
  MapPin,
  Phone,
  Mail,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { StoreId, Product } from '../../types';

export const StorefrontHome: React.FC = () => {
  const {
    stores,
    selectedStore,
    setSelectedStore,
    setSelectedProductForModal,
    addToCart,
    settings,
    setIsGlobalSearchOpen,
    refreshCounter,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_low' | 'price_high' | 'newest'>('featured');

  // Fetch live products
  const products = useMemo(() => {
    return StorageService.getProducts({
      storeId: selectedStore === 'all' ? undefined : selectedStore,
      categoryId: selectedCategory,
      search: searchQuery,
    });
  }, [selectedStore, selectedCategory, searchQuery, refreshCounter]);

  // Categories for active store
  const categories = useMemo(() => {
    return StorageService.getCategories(selectedStore === 'all' ? undefined : selectedStore);
  }, [selectedStore, refreshCounter]);

  // Offers
  const offers = useMemo(() => {
    return StorageService.getOffers().filter(o => o.active);
  }, [refreshCounter]);

  // Sort products
  const sortedProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === 'price_low') {
      list.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sortBy === 'price_high') {
      list.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (sortBy === 'newest') {
      list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    }
    return list;
  }, [products, sortBy]);

  const getStoreIcon = (id: StoreId) => {
    switch (id) {
      case 'shisha': return <Flame className="w-5 h-5 text-amber-500" />;
      case 'vape': return <Zap className="w-5 h-5 text-cyan-400" />;
      case 'perfume': return <Sparkles className="w-5 h-5 text-yellow-400" />;
      case 'boutique': return <Gift className="w-5 h-5 text-rose-400" />;
      case 'pets': return <Heart className="w-5 h-5 text-emerald-400" />;
    }
  };

  const activeStoreObj = stores.find(s => s.id === selectedStore);

  const handleWhatsAppClick = () => {
    const text = 'مرحبًا عالم الباشا، أود الاستفسار عن منتجاتكم وخدماتكم.';
    const url = `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Hero Section */}
      <section className="relative w-full min-h-[460px] sm:min-h-[520px] flex items-center overflow-hidden border-b border-zinc-800">
        <div className="absolute inset-0 z-0">
          <img
            src={activeStoreObj ? activeStoreObj.coverImage : '/src/assets/images/hero_albasha_luxury_1790188129193.jpg'}
            alt="عالم الباشا"
            className="w-full h-full object-cover object-center filter brightness-[0.38] scale-105 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/90 via-zinc-950/40 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 text-right w-full">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold backdrop-blur-sm">
              <Award className="w-4 h-4" />
              <span>{activeStoreObj ? activeStoreObj.badge : 'العلامة التجارية الأولى في التجارة المتكاملة'}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
              {activeStoreObj ? activeStoreObj.nameAr : 'عالم الباشا | ALBASHA WORLD'}
            </h1>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
              {activeStoreObj
                ? activeStoreObj.description
                : 'خمسة عوالم تجارية استثنائية في وجهة واحدة: الشيش الملكية، أجهزة وسوائل الفيب الأصلية، نوادر العود والمسك، تحف وهدايا البوتيك، ومستلزمات الحيوانات الأليفة الفاخرة.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => {
                  const el = document.getElementById('products-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-sm shadow-xl shadow-amber-500/20 transition flex items-center gap-2"
              >
                <span>تصفح المنتجات</span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={handleWhatsAppClick}
                className="px-5 py-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 text-white font-bold text-sm border border-zinc-700/80 backdrop-blur transition flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>طلب مباشر عبر واتساب</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* The 5 Department Cards (Visual Showcase) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-10 relative z-20 w-full">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {stores.map((store) => {
            const isSelected = selectedStore === store.id;

            return (
              <div
                key={store.id}
                onClick={() => {
                  if (isSelected) {
                    setSelectedStore('all');
                    setSelectedCategory('all');
                  } else {
                    setSelectedStore(store.id);
                    setSelectedCategory('all');
                  }
                }}
                style={{
                  borderColor: isSelected ? store.accentColor : undefined,
                }}
                className={`group relative rounded-2xl overflow-hidden cursor-pointer p-4 border transition-all duration-300 flex flex-col justify-between min-h-[140px] shadow-lg ${
                  isSelected
                    ? 'bg-zinc-900 ring-2 ring-amber-500/50 scale-[1.02]'
                    : 'bg-zinc-900/90 hover:bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border shadow"
                    style={{
                      backgroundColor: store.accentBg,
                      borderColor: store.accentBorder,
                    }}
                  >
                    {getStoreIcon(store.id)}
                  </div>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: store.accentBg,
                      color: store.accentColor,
                    }}
                  >
                    {store.badge}
                  </span>
                </div>

                <div className="mt-3 text-right">
                  <h3 className="text-sm font-black text-white group-hover:text-amber-400 transition">
                    {store.nameAr}
                  </h3>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                    {store.tagline}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Promo Offers Carousel Banner */}
      {offers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 w-full">
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 via-zinc-900 to-zinc-900 border border-amber-500/30 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-right">
              <div className="p-2.5 rounded-xl bg-amber-500 text-black font-black">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-amber-400">عروض وتخفيضات عالم الباشا الحالية</span>
                <h3 className="text-sm sm:text-base font-black text-white">{offers[0].title}</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400">كوبون إضافي: <strong className="text-white font-mono">BASHA10</strong></span>
              <button
                onClick={() => {
                  setSelectedStore('perfume');
                  const el = document.getElementById('products-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition whitespace-nowrap"
              >
                تسوق العرض الآن
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog & Filter Section */}
      <section id="products-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 w-full flex-1">
        {/* Filter Controls Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 pb-4 border-b border-zinc-800">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              {selectedStore === 'all'
                ? 'جميع منتجات عالم الباشا'
                : activeStoreObj?.nameAr}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              عرض {sortedProducts.length} منتج متوفر بالمخزن
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو الباركود..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Sort Selector */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-amber-500"
            >
              <option value="featured">المميزة أولاً</option>
              <option value="price_low">الأقل سعراً</option>
              <option value="price_high">الأعلى سعراً</option>
              <option value="newest">الوصل حديثاً</option>
            </select>
          </div>
        </div>

        {/* Categories Bar */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 scrollbar-none">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-black border-amber-500 shadow'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              الكل ({products.length})
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-black border-amber-500 shadow'
                    : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                }`}
              >
                {cat.nameAr}
              </button>
            ))}
          </div>
        )}

        {/* Products Grid */}
        {sortedProducts.length === 0 ? (
          <div className="py-20 text-center text-zinc-500 space-y-3">
            <p className="text-base font-bold text-zinc-400">لا توجد منتجات مطابقة لخيارات البحث</p>
            <p className="text-xs">جرّب تغيير التصنيف أو مسح نص البحث</p>
            <button
              onClick={() => {
                setSelectedStore('all');
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-amber-400 text-xs font-bold hover:bg-zinc-700 transition"
            >
              عرض جميع المنتجات
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {sortedProducts.map((product) => {
              const discount = product.comparePrice && product.comparePrice > product.sellingPrice
                ? Math.round(((product.comparePrice - product.sellingPrice) / product.comparePrice) * 100)
                : 0;

              return (
                <div
                  key={product.id}
                  className="group rounded-2xl bg-zinc-900 border border-zinc-800/80 hover:border-zinc-700 overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:shadow-amber-500/5"
                >
                  {/* Image container */}
                  <div
                    onClick={() => setSelectedProductForModal(product)}
                    className="relative aspect-square overflow-hidden bg-zinc-950 cursor-pointer"
                  >
                    <img
                      src={product.mainImage}
                      alt={product.nameAr}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Discount & Tags */}
                    <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
                      {discount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-bold text-[10px] shadow">
                          -{discount}%
                        </span>
                      )}
                      {product.bestseller && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500 text-black font-black text-[10px] shadow">
                          الأكثر مبيعًا
                        </span>
                      )}
                    </div>

                    {/* Store badge */}
                    <div className="absolute bottom-2.5 right-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur text-zinc-300 text-[9px] font-semibold">
                        {stores.find(s => s.id === product.storeId)?.nameAr}
                      </span>
                    </div>
                  </div>

                  {/* Body details */}
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between text-right">
                    <div>
                      <span className="text-[10px] font-bold text-amber-400/90 uppercase tracking-wider">
                        {product.brand}
                      </span>
                      <h3
                        onClick={() => setSelectedProductForModal(product)}
                        className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 transition line-clamp-2 mt-1 cursor-pointer"
                      >
                        {product.nameAr}
                      </h3>
                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-1">
                        {product.shortDescription}
                      </p>
                    </div>

                    {/* Price & Action */}
                    <div className="pt-3 mt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                      <div className="text-right">
                        <span className="text-sm sm:text-base font-black text-amber-400 tabular-nums">
                          {product.sellingPrice} <span className="text-[11px] font-bold">ر.س</span>
                        </span>
                        {product.comparePrice && product.comparePrice > product.sellingPrice && (
                          <span className="block text-[10px] text-zinc-500 line-through tabular-nums">
                            {product.comparePrice} ر.س
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => addToCart(product)}
                        disabled={product.stock <= 0}
                        className="p-2 sm:px-3 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed shadow"
                        title="إضافة سريعة للسلة"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">أضف</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating WhatsApp Quick Action Button */}
      <button
        onClick={handleWhatsAppClick}
        className="fixed bottom-5 right-5 z-30 p-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-2xl flex items-center justify-center transition-transform hover:scale-110"
        title="تواصل معنا فوريًا عبر واتساب"
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {/* Luxury Footer */}
      <footer className="w-full border-t border-zinc-800 bg-zinc-950 mt-auto text-zinc-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-right">
            {/* Col 1: About */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center text-black font-black text-sm">
                  ب
                </div>
                <h3 className="text-base font-bold text-white">عالم الباشا | ALBASHA WORLD</h3>
              </div>
              <p className="text-zinc-400 text-xs leading-relaxed">
                منظومة تجارية متكاملة تضم خمسة متاجر متخصصة في الشيشة الملكية، أجهزة الفيب، العطور والعود، التحف والهدايا، ومستلزمات الحيوانات الأليفة.
              </p>
              <p className="text-[11px] text-zinc-500">الرقم الضريبي الموحد: 310009988770003</p>
            </div>

            {/* Col 2: Stores */}
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-white mb-3">أقسام عالم الباشا</h4>
              {stores.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedStore(s.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="block text-zinc-400 hover:text-amber-400 text-xs transition"
                >
                  {s.nameAr}
                </button>
              ))}
            </div>

            {/* Col 3: Customer Care */}
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-white mb-3">خدمة العملاء والضمان</h4>
              <p className="text-xs text-zinc-400">شحن سريع لكافة مدن المملكة ودول الخليج</p>
              <p className="text-xs text-zinc-400">ضمان أصالة المنتجات 100%</p>
              <p className="text-xs text-zinc-400">سياسة استبدال واسترجاع مرنة</p>
              <p className="text-xs text-zinc-400">فواتير إلكترونية متوافقة مع هيئة الزكاة</p>
            </div>

            {/* Col 4: Contact */}
            <div className="space-y-2.5">
              <h4 className="text-sm font-bold text-white mb-3">الفروع والتواصل</h4>
              <div className="flex items-center gap-2 text-zinc-300">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{settings.address}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-300">
                <Phone className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{settings.phone}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-300">
                <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{settings.email}</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-zinc-900 flex flex-col sm:flex-row items-center justify-between text-zinc-500 text-[11px] gap-2">
            <p>© {new Date().getFullYear()} عالم الباشا (ALBASHA WORLD). جميع الحقوق محفوظة.</p>
            <p>منصة تجارة وتشغيل موحدة - E-Commerce · POS · Inventory · Operations</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
