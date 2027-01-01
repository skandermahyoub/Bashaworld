/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Top Announcement & Currency/Theme Bar
 */

import React from 'react';
import {
  MapPin,
  Phone,
  MessageCircle,
  Sun,
  Moon,
  Coins,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencyCode } from '../../types';

export const AnnouncementBar: React.FC = () => {
  const {
    settings,
    themeMode,
    toggleThemeMode,
    activeCurrency,
    setActiveCurrency,
  } = useApp();

  if (settings.showHeaderAnnouncement === false) return null;

  const announcementText =
    settings.headerAnnouncement ||
    '📍 فرعنا في عدن - خور مكسر | توصيل فوري لجميع مديريات عدن وشحن لكل المحافظات اليمنية عبر الفرزات المعتمدة | الدفع عبر كافة المحافظ الرقمية (الكريمي، جوالي، ون كاش، فلوسك، القطيبي)';

  const cleanWhatsapp = (settings.whatsapp || '967777313313').replace(/\D/g, '');

  return (
    <div className="w-full bg-gradient-to-r from-pink-700 via-pink-600 to-rose-600 text-white text-xs font-bold py-1.5 px-3 sm:px-6 shadow-sm border-b border-pink-500/40 select-none">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* Left Side: Currency Switcher & Theme Mode */}
        <div className="flex items-center gap-2 sm:gap-3 order-2 sm:order-1">
          {/* Currency Switcher */}
          <div className="flex items-center gap-1 bg-white/15 hover:bg-white/25 rounded-lg px-2 py-0.5 transition">
            <Coins className="w-3.5 h-3.5" />
            <select
              value={activeCurrency}
              onChange={(e) => setActiveCurrency(e.target.value as CurrencyCode)}
              className="bg-transparent text-white font-extrabold focus:outline-none cursor-pointer text-[11px]"
            >
              <option value="YER" className="bg-zinc-900 text-white">ر.ي جديد (عدن)</option>
              <option value="YER_OLD" className="bg-zinc-900 text-white">ر.ي قديم</option>
              <option value="SAR" className="bg-zinc-900 text-white">ر.س (سعودي)</option>
              <option value="USD" className="bg-zinc-900 text-white">$ (دولار)</option>
            </select>
          </div>

          {/* Theme Toggle (Dark / Light) */}
          <button
            onClick={toggleThemeMode}
            className="flex items-center gap-1 bg-white/15 hover:bg-white/25 rounded-lg px-2 py-0.5 transition text-[11px]"
            title={themeMode === 'dark' ? 'التحويل للوضع الفاتح' : 'التحويل للوضع الداكن'}
          >
            {themeMode === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-pink-100" />
                <span className="hidden sm:inline">فاتح</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">داكن</span>
              </>
            )}
          </button>
        </div>

        {/* Center: Running Announcement / Branch Info */}
        <div className="flex-1 text-center order-1 sm:order-2 min-w-0">
          <p className="truncate text-[11px] sm:text-xs tracking-tight flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0 hidden sm:inline text-pink-100" />
            <span>{announcementText}</span>
          </p>
        </div>

        {/* Right Side: Quick Aden Branch Contact */}
        <div className="hidden lg:flex items-center gap-4 order-3 text-[11px]">
          <div className="flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-lg">
            <MapPin className="w-3.5 h-3.5" />
            <span>عدن - خور مكسر</span>
          </div>

          <a
            href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent('مرحبًا عالم الباشا - فرع خور مكسر، أود الاستفسار عن منتج في المتجر')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:underline"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>واتساب: <span dir="ltr" className="inline-block font-mono">{settings.whatsapp || '777313313'}</span></span>
          </a>
        </div>
      </div>
    </div>
  );
};
