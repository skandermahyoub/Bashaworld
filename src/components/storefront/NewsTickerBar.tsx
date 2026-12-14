/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Animated Promotional & Category News Ticker Bar
 */

import React from 'react';
import { Sparkles, Flame, Tag, Zap, Gift, Heart, Truck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_NEWS_TICKER_ITEMS } from '../../data/initialData';
import { NewsTickerItem, StoreId } from '../../types';

interface NewsTickerBarProps {
  onSelectFilter?: (filterKey?: NewsTickerItem['filterKey']) => void;
}

export const NewsTickerBar: React.FC<NewsTickerBarProps> = ({ onSelectFilter }) => {
  const { settings, setSelectedStore, setSelectedCategory } = useApp();

  const items = (
    settings.newsTickerItems && settings.newsTickerItems.length > 0
      ? settings.newsTickerItems
      : DEFAULT_NEWS_TICKER_ITEMS
  ).filter((item) => item.active);

  if (items.length === 0) return null;

  const handleItemClick = (item: NewsTickerItem) => {
    if (onSelectFilter) {
      onSelectFilter(item.filterKey);
      return;
    }

    const storeIds: StoreId[] = ['shisha', 'vape', 'perfume', 'boutique', 'pets'];
    if (item.filterKey && storeIds.includes(item.filterKey as StoreId)) {
      setSelectedStore(item.filterKey as StoreId);
      setSelectedCategory('all');
      return;
    }

    if (item.filterKey === 'offers') {
      document.getElementById('offers-section')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('popular-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const getTagIcon = (tag: string) => {
    if (tag.includes('عرض')) return <Tag className="w-3 h-3" />;
    if (tag.includes('خصم')) return <Flame className="w-3 h-3" />;
    if (tag.includes('جديد')) return <Sparkles className="w-3 h-3" />;
    if (tag.includes('فيب')) return <Zap className="w-3 h-3" />;
    if (tag.includes('بوتيك')) return <Gift className="w-3 h-3" />;
    if (tag.includes('أليف')) return <Heart className="w-3 h-3" />;
    return <Truck className="w-3 h-3" />;
  };

  // Duplicate list twice for seamless continuous RTL marquee
  const repeated = [...items, ...items];

  return (
    <div className="w-full max-w-7xl mx-auto px-2.5 sm:px-6 pt-3">
      <div className="relative rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center">
        {/* Sticky Lead Label */}
        <div className="z-10 shrink-0 px-3 sm:px-4 py-2.5 bg-gradient-to-l from-pink-600 to-rose-600 text-white text-[11px] sm:text-xs font-black flex items-center gap-1.5 shadow-lg">
          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          <span className="hidden sm:inline">أخبار وعروض الباشا</span>
          <span className="sm:hidden">مباشر</span>
        </div>

        {/* Animated Marquee Track */}
        <div className="flex-1 overflow-hidden py-2">
          <div className="animate-ticker-rtl items-center gap-4 px-4">
            {repeated.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                onClick={() => handleItemClick(item)}
                className="inline-flex items-center gap-2 shrink-0 px-3 py-1 rounded-xl bg-zinc-100 hover:bg-pink-50 dark:bg-zinc-800/80 dark:hover:bg-pink-950/50 border border-zinc-200 dark:border-zinc-700/60 hover:border-pink-400 transition group"
              >
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-pink-600 text-white text-[10px] font-black">
                  {getTagIcon(item.tag)}
                  <span>{item.tag}</span>
                </span>
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200 group-hover:text-pink-600 dark:group-hover:text-pink-400 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
