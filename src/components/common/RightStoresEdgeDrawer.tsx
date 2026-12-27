/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Right-Edge Pull-Out Tab for Instant 5-Department Switching
 * Flush at right-0 center, collapses to a minimal curved arrow handle and slides
 * out smoothly to reveal the five specialized Albasha stores.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Zap,
  Sparkles,
  Gift,
  Heart,
  LayoutGrid,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { StoreId } from '../../types';
import { getStoreTheme } from '../../utils/storeThemes';

const getDeptIcon = (id: StoreId, className = 'w-4 h-4') => {
  switch (id) {
    case 'shisha':
      return <Flame className={className} />;
    case 'vape':
      return <Zap className={className} />;
    case 'perfume':
      return <Sparkles className={className} />;
    case 'boutique':
      return <Gift className={className} />;
    case 'pets':
      return <Heart className={className} />;
  }
};

export const RightStoresEdgeDrawer: React.FC = () => {
  const {
    stores,
    selectedStore,
    setSelectedStore,
    setSelectedCategory,
    mainView,
    setMainView,
    refreshCounter,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  // Keep POS & Admin workspace uncluttered
  const activeStores = useMemo(
    () => stores.filter((s) => s.active).sort((a, b) => a.order - b.order),
    [stores]
  );

  const countByStore = useMemo(() => {
    const map = new Map<string, number>();
    const activeProducts = StorageService.getProducts().filter((p) => p.status === 'active');
    for (const p of activeProducts) {
      map.set(p.storeId, (map.get(p.storeId) || 0) + 1);
    }
    return map;
  }, [refreshCounter]);

  if (mainView === 'pos' || mainView === 'admin' || activeStores.length === 0) return null;

  const handleSelectStore = (storeId: StoreId | 'all') => {
    setSelectedStore(storeId);
    setSelectedCategory('all');
    setMainView('storefront');
    setIsOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      ref={containerRef}
      aria-label="الانتقال السريع بين المتاجر"
      className="fixed right-0 top-1/2 -translate-y-1/2 z-40 flex items-center"
    >
      {/* Minimal Flush Right-Edge Arrow Handle */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'إغلاق قائمة المتاجر' : 'فتح قائمة المتاجر الخمسة'}
        title="المتاجر الخمسة"
        className={`relative z-10 flex flex-col items-center justify-center gap-1 py-4 px-1.5 sm:px-2 rounded-tl-[24px] rounded-bl-[24px] rounded-r-none bg-gradient-to-b from-zinc-900 via-zinc-900 to-zinc-800 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-800 border-y border-l border-pink-500/45 text-white shadow-[-4px_8px_24px_rgba(219,39,119,0.28)] backdrop-blur-xl transition-all active:scale-95 hover:border-pink-400 hover:pr-2.5 ${
          isOpen ? 'bg-pink-600 from-pink-600 via-pink-600 to-rose-600 border-pink-300/60' : ''
        }`}
      >
        {isOpen ? (
          <ChevronRight className="w-4 h-4 text-white" />
        ) : (
          <ChevronLeft className="w-4 h-4 text-pink-400 animate-pulse" />
        )}
        <span className="text-[9px] font-black tracking-tight text-white/90 [writing-mode:vertical-rl] rotate-180 leading-none py-1">
          المتاجر
        </span>
      </button>

      {/* Slide-Out 5 Departments Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="mr-2 w-60 sm:w-64 rounded-3xl bg-white/95 dark:bg-zinc-950/95 border border-zinc-200 dark:border-zinc-800 shadow-2xl shadow-pink-600/15 backdrop-blur-2xl p-2.5 text-right space-y-1.5"
          >
            <div className="flex items-center justify-between px-2.5 pt-1 pb-1.5 border-b border-zinc-200 dark:border-zinc-800/90">
              <div className="flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-pink-500" />
                <span className="text-xs font-black text-zinc-900 dark:text-white">
                  متاجر عالم الباشا ({activeStores.length})
                </span>
              </div>
              {selectedStore !== 'all' && (
                <button
                  type="button"
                  onClick={() => handleSelectStore('all')}
                  className="text-[10px] font-extrabold text-pink-600 dark:text-pink-400 hover:underline"
                >
                  الرئيسية
                </button>
              )}
            </div>

            <div className="space-y-1">
              {activeStores.map((store) => {
                const theme = getStoreTheme(store.id);
                const isActive = mainView === 'storefront' && selectedStore === store.id;
                const prodCount = countByStore.get(store.id) || 0;

                return (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => handleSelectStore(store.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl border transition-all text-right group ${
                      isActive
                        ? theme.activeNavCard
                        : 'bg-zinc-50/70 dark:bg-zinc-900/70 border-zinc-200/70 dark:border-zinc-800/80 hover:border-pink-400/50 text-zinc-800 dark:text-zinc-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition ${theme.iconBox}`}
                      >
                        {getDeptIcon(store.id)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black truncate">{store.nameAr}</p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold">
                          {prodCount} منتج
                        </p>
                      </div>
                    </div>
                    <ChevronLeft className="w-3.5 h-3.5 text-zinc-400 group-hover:text-pink-500 shrink-0 transition" />
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
