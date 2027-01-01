/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Animated 5-Button Bottom Navigation Bar
 * Items: الرئيسية, المفضلة, المقارنة, السلة, حسابي
 */

import React from 'react';
import { Home, Heart, GitCompareArrows, ShoppingBag, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';

export const MobileBottomNav: React.FC = () => {
  const {
    mainView,
    setMainView,
    selectedStore,
    setSelectedStore,
    selectedCategory,
    setSelectedCategory,
    cart,
    wishlistIds,
    compareIds,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
  } = useApp();

  // Hide inside full-screen POS / Admin consoles on medium+ viewports so cashier tools aren't obstructed
  if (mainView === 'pos' || mainView === 'admin') return null;

  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const items = [
    {
      key: 'home',
      label: 'الرئيسية',
      icon: Home,
      isActive:
        mainView === 'storefront' &&
        selectedStore === 'all' &&
        selectedCategory === 'all' &&
        !isCartDrawerOpen,
      badge: 0,
      onClick: () => {
        setIsCartDrawerOpen(false);
        setSelectedStore('all');
        setSelectedCategory('all');
        setMainView('storefront');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      key: 'wishlist',
      label: 'المفضلة',
      icon: Heart,
      isActive: mainView === 'wishlist' && !isCartDrawerOpen,
      badge: wishlistIds.length,
      onClick: () => {
        setIsCartDrawerOpen(false);
        setMainView('wishlist');
      },
    },
    {
      key: 'compare',
      label: 'المقارنة',
      icon: GitCompareArrows,
      isActive: mainView === 'compare' && !isCartDrawerOpen,
      badge: compareIds.length,
      onClick: () => {
        setIsCartDrawerOpen(false);
        setMainView('compare');
      },
    },
    {
      key: 'cart',
      label: 'السلة',
      icon: ShoppingBag,
      isActive: isCartDrawerOpen,
      badge: cartItemsCount,
      onClick: () => {
        setIsCartDrawerOpen(true);
      },
    },
    {
      key: 'account',
      label: 'حسابي',
      icon: User,
      isActive: (mainView === 'account' || mainView === 'track') && !isCartDrawerOpen,
      badge: 0,
      onClick: () => {
        setIsCartDrawerOpen(false);
        setMainView('account');
      },
    },
  ];

  return (
    <nav
      aria-label="شريط التنقل السفلي"
      className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-[min(92vw,540px)] z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-2xl border-t md:border border-zinc-200 dark:border-zinc-800/90 md:rounded-3xl px-2 sm:px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:py-2 shadow-[0_-8px_30px_rgba(219,39,119,0.08)] md:shadow-2xl md:shadow-pink-600/15 transition-colors duration-300"
    >
      <div className="grid grid-cols-5 items-center gap-1 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.key}
              onClick={item.onClick}
              whileTap={{ scale: 0.9 }}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors ${
                item.isActive
                  ? 'text-pink-600 dark:text-pink-400 font-black'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-semibold'
              }`}
            >
              {/* Animated Spring Pill Indicator */}
              {item.isActive && (
                <motion.div
                  layoutId="bottom-nav-royal-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-pink-500/12 dark:bg-pink-500/20 border border-pink-500/30"
                />
              )}

              <motion.div
                animate={{
                  y: item.isActive ? -2 : 0,
                  scale: item.isActive ? 1.08 : 1,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className="relative z-10 flex items-center justify-center"
              >
                <Icon className="w-5 h-5" />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -left-2 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-tr from-pink-600 to-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow-md shadow-pink-600/30 ring-2 ring-white dark:ring-zinc-950">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </motion.div>

              <span className="relative z-10 text-[10px] sm:text-[11px] mt-1 tracking-tight">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
};
