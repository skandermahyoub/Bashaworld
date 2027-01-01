/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Flush Left-Edge Floating Utility Dock
 * Royal Pink curved dock anchored flush at left-0 with white buttons:
 * Theme Toggle (Dark/Light), Currency Switcher, Global Search, and WhatsApp.
 */

import React, { useState } from 'react';
import { Sun, Moon, Search, Coins, Check, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { CurrencyCode } from '../../types';

export const FloatingSideDock: React.FC = () => {
  const {
    themeMode,
    toggleThemeMode,
    activeCurrency,
    setActiveCurrency,
    setIsGlobalSearchOpen,
    mainView,
    settings,
  } = useApp();

  const [isCurrencyMenuOpen, setIsCurrencyMenuOpen] = useState(false);

  // Keep POS & Admin workspace uncluttered
  if (mainView === 'pos' || mainView === 'admin') return null;

  const currencies: Array<{ code: CurrencyCode; label: string; short: string }> = [
    { code: 'YER', label: 'ريال يمني جديد (ر.ي)', short: 'YER' },
    { code: 'YER_OLD', label: 'ريال يمني قديم (ر.ق)', short: 'قديم' },
    { code: 'SAR', label: 'ريال سعودي (ر.س)', short: 'SAR' },
    { code: 'USD', label: 'دولار أمريكي ($)', short: 'USD' },
  ];
  const activeCurrencyShort =
    currencies.find((c) => c.code === activeCurrency)?.short || activeCurrency;

  const whatsappDirectUrl = `https://wa.me/${(settings.whatsapp || '967777313313').replace(/\D/g, '') || '967777313313'}?text=${encodeURIComponent(
    'مرحبًا عالم الباشا، أود الاستفسار عن منتجاتكم وخدماتكم.'
  )}`;

  return (
    <div
      aria-label="شريط الأدوات العائم"
      className="fixed left-0 top-1/2 -translate-y-1/2 z-40 flex items-center"
    >
      {/* Flush Left-Edge Curved Royal Pink Dock with White Icons */}
      <div className="flex flex-col items-center gap-1.5 py-3 px-1.5 sm:px-2 rounded-tr-[32px] rounded-br-[32px] rounded-l-none bg-gradient-to-b from-pink-500 via-pink-600 to-rose-600 border-y border-r border-pink-300/40 shadow-[4px_8px_28px_rgba(219,39,119,0.38)] backdrop-blur-xl">
        {/* 1. Theme Dark / Light Toggle */}
        <button
          onClick={toggleThemeMode}
          aria-label={themeMode === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
          title={themeMode === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition active:scale-90"
        >
          {themeMode === 'dark' ? (
            <Sun className="w-4 h-4 text-white" />
          ) : (
            <Moon className="w-4 h-4 text-white" />
          )}
        </button>

        {/* Subtle Divider */}
        <div className="w-5 h-px bg-white/25" />

        {/* 2. Currency Switcher */}
        <div className="relative">
          <button
            onClick={() => setIsCurrencyMenuOpen((prev) => !prev)}
            aria-label="تغيير العملة"
            title="تغيير العملة"
            className={`w-9 h-9 rounded-full flex flex-col items-center justify-center text-white transition active:scale-90 ${
              isCurrencyMenuOpen ? 'bg-white/25 ring-1 ring-white/50' : 'hover:bg-white/20'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-white" />
            <span className="text-[8px] font-black leading-none mt-0.5 tracking-tighter text-white">
              {activeCurrencyShort}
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

        {/* Subtle Divider */}
        <div className="w-5 h-px bg-white/25" />

        {/* 3. Global Search Trigger */}
        <button
          onClick={() => {
            setIsCurrencyMenuOpen(false);
            setIsGlobalSearchOpen(true);
          }}
          aria-label="البحث السريع"
          title="البحث السريع في المتجر"
          className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition active:scale-90"
        >
          <Search className="w-4 h-4 text-white" />
        </button>

        {/* Subtle Divider */}
        <div className="w-5 h-px bg-white/25" />

        {/* 4. WhatsApp Direct Inquiry */}
        <a
          href={whatsappDirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setIsCurrencyMenuOpen(false)}
          aria-label="تواصل معنا عبر واتساب"
          title="تواصل معنا فورياً عبر واتساب"
          className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition active:scale-90"
        >
          <MessageCircle className="w-4 h-4 text-white" />
        </a>
      </div>
    </div>
  );
};
