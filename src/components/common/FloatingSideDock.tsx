/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Floating Left-Edge Utility Dock
 * Contains Theme Toggle (Dark/Light), Currency Switcher, and Global Search
 */

import React, { useState } from 'react';
import { Sun, Moon, Search, Coins, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';

export const FloatingSideDock: React.FC = () => {
  const {
    themeMode,
    toggleThemeMode,
    activeCurrency,
    setActiveCurrency,
    setIsGlobalSearchOpen,
    mainView,
  } = useApp();

  const [isCurrencyMenuOpen, setIsCurrencyMenuOpen] = useState(false);

  // Keep POS & Admin workspace uncluttered
  if (mainView === 'pos' || mainView === 'admin') return null;

  const currencies: Array<{ code: 'YER' | 'SAR' | 'USD'; label: string; short: string }> = [
    { code: 'YER', label: 'ريال يمني (ر.ي)', short: 'YER' },
    { code: 'SAR', label: 'ريال سعودي (ر.س)', short: 'SAR' },
    { code: 'USD', label: 'دولار أمريكي ($)', short: 'USD' },
  ];

  return (
    <div
      aria-label="شريط الأدوات العائم"
      className="fixed left-2 sm:left-3 top-1/2 -translate-y-1/2 z-40 flex items-center"
    >
      {/* Vertical Floating Pill */}
      <div className="flex flex-col items-center gap-1.5 p-1.5 rounded-2xl bg-white/90 dark:bg-zinc-900/90 border border-zinc-200/90 dark:border-zinc-800 shadow-2xl shadow-pink-600/10 backdrop-blur-xl">
        {/* 1. Theme Dark / Light Toggle */}
        <button
          onClick={toggleThemeMode}
          aria-label={themeMode === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
          title={themeMode === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-zinc-100 hover:bg-pink-50 dark:bg-zinc-800 dark:hover:bg-pink-950/40 text-zinc-700 dark:text-zinc-200 hover:text-pink-600 dark:hover:text-pink-400 transition active:scale-90"
        >
          {themeMode === 'dark' ? (
            <Sun className="w-4 h-4 text-pink-400" />
          ) : (
            <Moon className="w-4 h-4 text-pink-600" />
          )}
        </button>

        {/* Divider */}
        <div className="w-5 h-px bg-zinc-200 dark:bg-zinc-800" />

        {/* 2. Currency Switcher */}
        <div className="relative">
          <button
            onClick={() => setIsCurrencyMenuOpen((prev) => !prev)}
            aria-label="تغيير العملة"
            title="تغيير العملة"
            className={`w-9 h-9 rounded-xl flex flex-col items-center justify-center transition active:scale-90 ${
              isCurrencyMenuOpen
                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/25'
                : 'bg-zinc-100 hover:bg-pink-50 dark:bg-zinc-800 dark:hover:bg-pink-950/40 text-zinc-700 dark:text-zinc-200 hover:text-pink-600 dark:hover:text-pink-400'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span className="text-[8px] font-black leading-none mt-0.5 tracking-tighter">
              {activeCurrency}
            </span>
          </button>

          {/* Currency Popover extending rightward into view */}
          <AnimatePresence>
            {isCurrencyMenuOpen && (
              <motion.div
                initial={{ opacity: 0, x: -8, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.95 }}
                transition={{ duration: 0.16 }}
                className="absolute left-full top-1/2 -translate-y-1/2 ml-2.5 w-44 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-1.5 text-right z-50"
              >
                <p className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 px-2.5 py-1">
                  اختر عملة العرض
                </p>
                {currencies.map((curr) => (
                  <button
                    key={curr.code}
                    onClick={() => {
                      setActiveCurrency(curr.code);
                      setIsCurrencyMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition ${
                      activeCurrency === curr.code
                        ? 'bg-pink-600 text-white shadow-sm'
                        : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span>{curr.label}</span>
                    {activeCurrency === curr.code && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Divider */}
        <div className="w-5 h-px bg-zinc-200 dark:bg-zinc-800" />

        {/* 3. Global Search Trigger */}
        <button
          onClick={() => {
            setIsCurrencyMenuOpen(false);
            setIsGlobalSearchOpen(true);
          }}
          aria-label="البحث السريع"
          title="البحث السريع في المتجر"
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-pink-600 hover:bg-pink-500 text-white shadow-md shadow-pink-600/25 transition active:scale-90"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
