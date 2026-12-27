/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Sticky Minimal Header + Full Slide-Over Main Navigation Drawer
 */

import React, { useState } from 'react';
import {
  Menu,
  X,
  Store,
  LayoutDashboard,
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  LogIn,
  LogOut,
  Shield,
  AlertTriangle,
  Truck,
  Boxes,
  Copy,
  Check,
  PackageSearch,
  GitCompareArrows,
  ShoppingBag,
  User,
  Home,
  Tag,
  TrendingUp,
  BarChart3,
  BookOpen,
  PhoneCall,
  ChevronLeft,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { StoreId } from '../../types';
import { ROLE_DEFINITIONS, UserRole } from '../../types/auth';
import { getStoreTheme } from '../../utils/storeThemes';

export const Header: React.FC = () => {
  const {
    mainView,
    setMainView,
    setAdminTab,
    cart,
    setIsCartDrawerOpen,
    selectedStore,
    setSelectedStore,
    setSelectedCategory,
    stores,
    settings,
    showToast,
    wishlistIds,
    compareIds,
  } = useApp();

  const {
    authUser,
    userProfile,
    role,
    isAuthenticated,
    isLoading: isAuthLoading,
    isActive,
    isProfileMissing,
    can,
    signOut,
    canUseUiPreview,
    previewRole,
    setPreviewRole,
  } = useAuth();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const getStoreIcon = (id: StoreId) => {
    const t = getStoreTheme(id);
    switch (id) {
      case 'shisha':
        return <Flame className={`w-4 h-4 ${t.iconText}`} />;
      case 'vape':
        return <Zap className={`w-4 h-4 ${t.iconText}`} />;
      case 'perfume':
        return <Sparkles className={`w-4 h-4 ${t.iconText}`} />;
      case 'boutique':
        return <Gift className={`w-4 h-4 ${t.iconText}`} />;
      case 'pets':
        return <Heart className={`w-4 h-4 ${t.iconText}`} />;
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setIsDrawerOpen(false);
      setMainView('storefront');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const scrollToHomeSection = (sectionId: string) => {
    setIsDrawerOpen(false);
    setSelectedStore('all');
    setSelectedCategory('all');
    setMainView('storefront');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const roleMeta = role ? ROLE_DEFINITIONS[role] : null;

  return (
    <>
      {/* Minimal Sticky Header: ONLY Logo + Name + Small Slogan + Main Menu Button */}
      <header className="fixed top-0 inset-x-0 z-40 w-full border-b border-zinc-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl shadow-sm transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* App Logo + Store Name + Small Slogan Underneath */}
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('all');
              setSelectedCategory('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 text-right focus:outline-none group min-w-0"
          >
            <img
              src="/assets/albasha-logo-light.png"
              alt={settings.storeNameAr || 'عالم الباشا للتسوق'}
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain drop-shadow-md group-hover:scale-105 transition shrink-0 dark:hidden"
            />
            <img
              src="/assets/albasha-logo-dark.png"
              alt={settings.storeNameAr || 'عالم الباشا للتسوق'}
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain drop-shadow-md group-hover:scale-105 transition shrink-0 hidden dark:block"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-lg font-black tracking-tight text-zinc-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400 transition truncate">
                {settings.storeNameAr || 'عالم الباشا'}
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate max-w-[210px] sm:max-w-xs">
                {settings.sloganAr || 'نخبوية الفخامة في عدن — خمس متاجر في منصة واحدة'}
              </span>
            </div>
          </button>

          {/* Main Menu Drawer Button Icon-Only (Borderless) */}
          <button
            onClick={() => setIsDrawerOpen(true)}
            aria-label="القائمة الرئيسية"
            className="p-2 text-pink-600 dark:text-pink-400 hover:text-pink-500 dark:hover:text-pink-300 transition-transform hover:scale-105 active:scale-90 focus:outline-none shrink-0"
            title="القائمة الرئيسية"
          >
            <Menu className="w-6 h-6 stroke-[2.25]" />
          </button>
        </div>
      </header>

      {/* Slide-Over Main Navigation Drawer */}
      <AnimatePresence>
        {isDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-start">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDrawerOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />

            {/* Drawer Panel (RTL right-hand side) */}
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 w-[86vw] max-w-sm h-full bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col text-right overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-900/60">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/albasha-logo-light.png"
                    alt={settings.storeNameAr || 'عالم الباشا للتسوق'}
                    className="w-12 h-12 object-contain drop-shadow-sm shrink-0 dark:hidden"
                  />
                  <img
                    src="/assets/albasha-logo-dark.png"
                    alt={settings.storeNameAr || 'عالم الباشا للتسوق'}
                    className="w-12 h-12 object-contain drop-shadow-sm shrink-0 hidden dark:block"
                  />
                  <div>
                    <h2 className="text-sm font-black text-zinc-900 dark:text-white">
                      {settings.storeNameAr || 'عالم الباشا'}
                    </h2>
                    <p className="text-[10px] text-pink-600 dark:text-pink-400 font-semibold">
                      القائمة الرئيسية والتصفح السريع
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-2 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-pink-600 dark:hover:text-pink-400 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Quick Customer Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setMainView('storefront');
                      setSelectedStore('all');
                      setSelectedCategory('all');
                      setIsDrawerOpen(false);
                    }}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition ${
                      mainView === 'storefront' && selectedStore === 'all'
                        ? 'bg-pink-600 text-white border-pink-500 shadow-md shadow-pink-600/20'
                        : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                    <span>الرئيسية</span>
                  </button>

                  <button
                    onClick={() => {
                      setMainView('track');
                      setIsDrawerOpen(false);
                    }}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition ${
                      mainView === 'track'
                        ? 'bg-pink-600 text-white border-pink-500 shadow-md shadow-pink-600/20'
                        : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400'
                    }`}
                  >
                    <PackageSearch className="w-4 h-4" />
                    <span>تتبع الطلب</span>
                  </button>

                  <button
                    onClick={() => {
                      setMainView('wishlist');
                      setIsDrawerOpen(false);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400 text-xs font-bold transition"
                  >
                    <span className="flex items-center gap-2">
                      <Heart className="w-4 h-4 text-pink-500" />
                      <span>المفضلة</span>
                    </span>
                    {wishlistIds.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-pink-600 text-white text-[10px]">
                        {wishlistIds.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setMainView('compare');
                      setIsDrawerOpen(false);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400 text-xs font-bold transition"
                  >
                    <span className="flex items-center gap-2">
                      <GitCompareArrows className="w-4 h-4 text-pink-500" />
                      <span>المقارنة</span>
                    </span>
                    {compareIds.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-pink-600 text-white text-[10px]">
                        {compareIds.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setIsCartDrawerOpen(true);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400 text-xs font-bold transition"
                  >
                    <span className="flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-pink-500" />
                      <span>السلة</span>
                    </span>
                    {cartItemsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-pink-600 text-white text-[10px]">
                        {cartItemsCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setMainView('account');
                      setIsDrawerOpen(false);
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-pink-400 text-xs font-bold transition"
                  >
                    <User className="w-4 h-4 text-pink-500" />
                    <span>حسابي</span>
                  </button>
                </div>

                {/* Five Stores Departments */}
                <div>
                  <p className="text-[11px] font-black text-zinc-500 dark:text-zinc-400 mb-2.5 px-1">
                    أقسام عالم الباشا الخمسة
                  </p>
                  <div className="space-y-1.5">
                    {stores
                      .filter((s) => s.active)
                      .sort((a, b) => a.order - b.order)
                      .map((store) => {
                        const storeTheme = getStoreTheme(store.id);
                        return (
                          <button
                            key={store.id}
                            onClick={() => {
                              setSelectedStore(store.id);
                              setMainView('storefront');
                              setIsDrawerOpen(false);
                            }}
                            className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs transition ${
                              selectedStore === store.id && mainView === 'storefront'
                                ? storeTheme.activeNavCard
                                : `bg-zinc-50 dark:bg-zinc-900/70 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 ${storeTheme.borderHover}`
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${storeTheme.iconBox}`}
                              >
                                {getStoreIcon(store.id)}
                              </span>
                              <div className="text-right">
                                <span className="block font-bold">{store.nameAr}</span>
                                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">{store.badge}</span>
                              </div>
                            </div>
                            <ChevronLeft className="w-4 h-4 text-zinc-400" />
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Storefront Sections Shortcuts */}
                <div>
                  <p className="text-[11px] font-black text-zinc-500 dark:text-zinc-400 mb-2.5 px-1">
                    أقسام الصفحة الرئيسية
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      onClick={() => scrollToHomeSection('offers-section')}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-pink-400 font-semibold transition"
                    >
                      <Tag className="w-3.5 h-3.5 text-pink-500" />
                      <span>العروض المميزة</span>
                    </button>
                    <button
                      onClick={() => scrollToHomeSection('popular-section')}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-pink-400 font-semibold transition"
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-pink-500" />
                      <span>الأكثر مبيعاً</span>
                    </button>
                    <button
                      onClick={() => scrollToHomeSection('polls-section')}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-pink-400 font-semibold transition"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-pink-500" />
                      <span>استطلاعات الرأي</span>
                    </button>
                    <button
                      onClick={() => scrollToHomeSection('magazine-section')}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-pink-400 font-semibold transition"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-pink-500" />
                      <span>مجلة الباشا</span>
                    </button>
                    <button
                      onClick={() => scrollToHomeSection('contact-section')}
                      className="col-span-2 flex items-center justify-center gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-pink-400 font-semibold transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-pink-500" />
                      <span>تواصل معنا وخدمة العملاء</span>
                    </button>
                  </div>
                </div>

                {/* Staff / ERP Portal (POS & Admin) */}
                {(can('pos.access') || can('admin.access') || can('inventory.view') || can('delivery.view')) && (
                  <div className="p-3 rounded-2xl bg-pink-50/70 dark:bg-pink-950/20 border border-pink-200 dark:border-pink-900/50 space-y-2">
                    <p className="text-[11px] font-black text-pink-700 dark:text-pink-300">بوابة الإدارة ونقاط البيع</p>
                    <div className="flex flex-wrap gap-2">
                      {can('pos.access') && (
                        <button
                          onClick={() => {
                            setMainView('pos');
                            setIsDrawerOpen(false);
                          }}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition ${
                            mainView === 'pos'
                              ? 'bg-pink-600 text-white shadow-md'
                              : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 hover:border-pink-400'
                          }`}
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>نقطة البيع POS</span>
                        </button>
                      )}

                      {(can('admin.access') || can('inventory.view') || can('delivery.view')) && (
                        <button
                          onClick={() => {
                            if (!can('admin.access')) {
                              if (can('inventory.view')) setAdminTab('inventory');
                              else if (can('delivery.view')) setAdminTab('delivery');
                            }
                            setMainView('admin');
                            setIsDrawerOpen(false);
                          }}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition ${
                            mainView === 'admin'
                              ? 'bg-pink-600 text-white shadow-md'
                              : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 hover:border-pink-400'
                          }`}
                        >
                          {can('admin.access') ? (
                            <>
                              <LayoutDashboard className="w-3.5 h-3.5" />
                              <span>لوحة الإدارة</span>
                            </>
                          ) : can('inventory.view') ? (
                            <>
                              <Boxes className="w-3.5 h-3.5" />
                              <span>المستودع</span>
                            </>
                          ) : (
                            <>
                              <Truck className="w-3.5 h-3.5" />
                              <span>التوصيل</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Identity & Auth Section */}
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  {isAuthenticated ? (
                    <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {roleMeta ? (
                            <Shield className="w-4 h-4 text-pink-500 shrink-0" />
                          ) : (
                            <User className="w-4 h-4 text-pink-500 shrink-0" />
                          )}
                          <span className="text-xs font-black text-zinc-900 dark:text-white truncate">
                            {userProfile?.displayName || authUser?.displayName || 'مستخدم مسجل'}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${
                            roleMeta
                              ? roleMeta.badgeColor
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                          }`}
                        >
                          {roleMeta ? roleMeta.labelAr.split(' ')[0] : 'عميل'}
                        </span>
                      </div>

                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                        {authUser?.email}
                      </p>

                      {/* Only display UID block for staff profiles (not regular customers) */}
                      {authUser?.uid && userProfile && (
                        <div className="flex items-center justify-between gap-2 bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                          <span className="text-[10px] text-zinc-500 font-mono truncate">UID: {authUser.uid}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(authUser.uid);
                              setCopiedUid(true);
                              showToast({ type: 'info', title: 'تم نسخ معرف UID' });
                              setTimeout(() => setCopiedUid(false), 2000);
                            }}
                            className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 shrink-0"
                          >
                            {copiedUid ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}

                      {isProfileMissing && (
                        <button
                          onClick={() => {
                            setIsDrawerOpen(false);
                            setMainView('account');
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-pink-500/10 hover:bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/20 text-xs font-bold transition flex items-center justify-center gap-1.5"
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>إدارة حسابي وطلباتي</span>
                        </button>
                      )}

                      {!isActive && userProfile && (
                        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-600 dark:text-rose-300 flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>هذا الحساب معطل حالياً. تواصل مع الإدارة.</span>
                        </div>
                      )}

                      {canUseUiPreview && (
                        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
                          <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="font-bold text-zinc-700 dark:text-zinc-300">معاينة واجهة الدور:</span>
                            {previewRole && (
                              <button
                                onClick={() => setPreviewRole(null)}
                                className="text-[10px] text-pink-600 dark:text-pink-400 hover:underline"
                              >
                                إلغاء المعاينة
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(['owner', 'admin', 'cashier', 'inventory_manager', 'delivery'] as UserRole[]).map((r) => (
                              <button
                                key={r}
                                onClick={() => {
                                  setPreviewRole(r);
                                  setIsDrawerOpen(false);
                                }}
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition ${
                                  role === r
                                    ? 'bg-pink-600 text-white border-pink-500'
                                    : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                                }`}
                              >
                                {ROLE_DEFINITIONS[r].labelAr.split(' ')[0]}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        onClick={handleSignOut}
                        className="w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-bold transition flex items-center justify-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>تسجيل الخروج</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        onClick={() => {
                          setIsDrawerOpen(false);
                          setMainView('account');
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-xs shadow-lg shadow-pink-600/20 flex items-center justify-center gap-2 transition"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>تسجيل الدخول / إنشاء حساب</span>
                      </button>
                      <button
                        onClick={() => {
                          setIsDrawerOpen(false);
                          setMainView('admin');
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 font-bold text-[11px] flex items-center justify-center gap-1.5 transition"
                      >
                        <Shield className="w-3.5 h-3.5 text-zinc-400" />
                        <span>بوابة الموظفين والإدارة</span>
                      </button>
                    </div>
                  )}

                  {/* PWA Install inside Drawer */}
                  <div className="flex justify-center">
                    <PWAInstallButton />
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
