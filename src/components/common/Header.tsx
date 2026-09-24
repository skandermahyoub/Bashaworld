/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShoppingBag,
  Store,
  LayoutDashboard,
  Search,
  ChevronDown,
  UserCheck,
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  Download,
  Cloud,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PWAInstallButton } from './PWAInstallButton';
import { StoreId } from '../../types';

export const Header: React.FC = () => {
  const {
    mainView,
    setMainView,
    cart,
    setIsCartDrawerOpen,
    currentUser,
    switchUser,
    users,
    setIsGlobalSearchOpen,
    selectedStore,
    setSelectedStore,
    stores,
    isCloudConnected,
  } = useApp();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isStoreMenuOpen, setIsStoreMenuOpen] = useState(false);

  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const getStoreIcon = (id: StoreId) => {
    switch (id) {
      case 'shisha': return <Flame className="w-3.5 h-3.5 text-amber-500" />;
      case 'vape': return <Zap className="w-3.5 h-3.5 text-cyan-400" />;
      case 'perfume': return <Sparkles className="w-3.5 h-3.5 text-yellow-400" />;
      case 'boutique': return <Gift className="w-3.5 h-3.5 text-rose-400" />;
      case 'pets': return <Heart className="w-3.5 h-3.5 text-emerald-400" />;
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single text element Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('all');
            }}
            className="flex items-center gap-2.5 text-right focus:outline-none group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-black font-black text-lg shadow-lg shadow-amber-500/10 group-hover:scale-105 transition">
              ب
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold tracking-tight text-white group-hover:text-amber-400 transition">
                عالم الباشا
              </span>
              <span className="text-[10px] font-semibold text-zinc-400 tracking-wider">
                ALBASHA WORLD
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: 4-6 clean text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-300">
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('all');
            }}
            className={`hover:text-amber-400 transition whitespace-nowrap ${
              mainView === 'storefront' && selectedStore === 'all' ? 'text-amber-400 font-semibold' : ''
            }`}
          >
            الرئيسية
          </button>

          {/* Department switcher dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsStoreMenuOpen(!isStoreMenuOpen)}
              className={`flex items-center gap-1.5 hover:text-amber-400 transition whitespace-nowrap ${
                selectedStore !== 'all' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              <span>
                {selectedStore === 'all'
                  ? 'الأقسام الخمسة'
                  : stores.find((s) => s.id === selectedStore)?.nameAr}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {isStoreMenuOpen && (
              <div className="absolute top-full right-0 mt-2 w-56 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl p-1 z-50 text-right">
                <button
                  onClick={() => {
                    setSelectedStore('all');
                    setMainView('storefront');
                    setIsStoreMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition ${
                    selectedStore === 'all' ? 'bg-amber-500/15 text-amber-400' : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span>جميع الأقسام</span>
                  <span className="text-[10px] text-zinc-500">5 متاجر</span>
                </button>
                <div className="my-1 border-t border-zinc-800/80" />
                {stores.map((store) => (
                  <button
                    key={store.id}
                    onClick={() => {
                      setSelectedStore(store.id);
                      setMainView('storefront');
                      setIsStoreMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition ${
                      selectedStore === store.id ? 'bg-amber-500/15 text-amber-400 font-semibold' : 'text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {getStoreIcon(store.id)}
                      <span>{store.nameAr}</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                      {store.badge}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('perfume');
            }}
            className="hover:text-amber-400 transition whitespace-nowrap"
          >
            العطور والعود
          </button>
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('shisha');
            }}
            className="hover:text-amber-400 transition whitespace-nowrap"
          >
            الشيش الملكية
          </button>
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('vape');
            }}
            className="hover:text-amber-400 transition whitespace-nowrap"
          >
            الفيب والنكهات
          </button>
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('boutique');
            }}
            className="hover:text-amber-400 transition whitespace-nowrap"
          >
            البوتيك والهدايا
          </button>
          <button
            onClick={() => {
              setMainView('storefront');
              setSelectedStore('pets');
            }}
            className="hover:text-amber-400 transition whitespace-nowrap"
          >
            عالم الحيوانات
          </button>
        </nav>

        {/* Zone 3: 1-2 primary actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Search trigger */}
          <button
            onClick={() => setIsGlobalSearchOpen(true)}
            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
            title="البحث الذكي السريع"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Cloud Database Status Badge */}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border ${
              isCloudConnected
                ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800/50'
                : 'bg-amber-950/30 text-amber-400 border-amber-800/40'
            }`}
            title={isCloudConnected ? 'متصل سحابياً بـ Google Cloud Firestore' : 'جاري المزامنة السحابية'}
          >
            <span className={`w-2 h-2 rounded-full ${isCloudConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="hidden sm:inline">{isCloudConnected ? 'سحابي متصل' : 'سحابي'}</span>
          </div>

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Direct Code Download */}
          <a
            href="/albasha-source.tar.gz"
            download="albasha-world-source.tar.gz"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 hover:bg-zinc-800 text-xs font-medium text-amber-400 transition"
            title="تحميل الكود المصدري كاملاً (Source Code Archive)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">تحميل الكود</span>
          </a>

          {/* Mode Switcher Buttons */}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setMainView('storefront')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
                mainView === 'storefront'
                  ? 'bg-amber-500 text-black font-bold shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="واجهة المتجر الإلكتروني للعملاء"
            >
              <Store className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">المتجر</span>
            </button>
            <button
              onClick={() => setMainView('pos')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
                mainView === 'pos'
                  ? 'bg-amber-500 text-black font-bold shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="نقطة بيع الكاشير وقارئ الباركود"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>POS</span>
            </button>
            <button
              onClick={() => setMainView('admin')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
                mainView === 'admin'
                  ? 'bg-amber-500 text-black font-bold shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="مركز التحكم والإدارة الشاملة"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">الإدارة</span>
            </button>
          </div>

          {/* User Role Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-300 transition"
              title="تبديل المستخدم والدور (RBAC)"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="max-w-[80px] truncate hidden md:inline">{currentUser.role}</span>
              <ChevronDown className="w-3 h-3 text-zinc-500" />
            </button>

            {isUserMenuOpen && (
              <div className="absolute top-full left-0 mt-2 w-64 rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl p-2 z-50 text-right">
                <div className="px-2 py-1.5 mb-1 border-b border-zinc-800">
                  <p className="text-xs font-bold text-white">{currentUser.name}</p>
                  <p className="text-[11px] text-amber-400 font-medium">الصلاحية: {currentUser.role}</p>
                </div>
                <div className="text-[11px] font-semibold text-zinc-500 px-2 py-1">تبديل الحساب التجريبي:</div>
                {users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      switchUser(u.id);
                      setIsUserMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-lg transition ${
                      currentUser.id === u.id
                        ? 'bg-amber-500/15 text-amber-400 font-semibold'
                        : 'text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <span>{u.name}</span>
                    <span className="text-[10px] text-zinc-500">{u.role}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Shopping Cart Drawer Trigger */}
          <button
            onClick={() => setIsCartDrawerOpen(true)}
            className="relative p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition"
            title="سلة المشتريات الموحدة"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            {cartItemsCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 bg-amber-500 text-black text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow">
                {cartItemsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
