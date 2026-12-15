/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - 5-Department Brand Color Identity System
 * Master Brand: Royal Pink (#DB2777) + Neutral Gray Canvas
 * Department Accents:
 * - Shisha:   Royal Crimson (#DC2626)
 * - Vape:     Electric Violet (#7C3AED)
 * - Boutique: Royal Pink (#DB2777)
 * - Pets:     Fresh Emerald (#10B981)
 * - Perfume:  Amber Gold (#D97706)
 */

import { StoreId } from '../types';

export interface StoreTheme {
  id: StoreId | 'master';
  nameAr: string;
  colorNameAr: string;
  hex: string;
  hexLight: string;
  hexDark: string;
  text: string;
  iconText: string;
  dotBg: string;
  iconBox: string;
  badgeSoft: string;
  badgeSolid: string;
  btnSolid: string;
  hoverSolidBtn: string;
  borderHover: string;
  activeNavCard: string;
  activeChip: string;
  cardShadowHover: string;
  heroBadge: string;
  heroAmbient: string;
  heroProgress: string;
  ringAccent: string;
  brandBadge: string;
}

export const MASTER_ROYAL_THEME: StoreTheme = {
  id: 'master',
  nameAr: 'عالم الباشا',
  colorNameAr: 'وردي ملكي',
  hex: '#DB2777',
  hexLight: '#EC4899',
  hexDark: '#9D174D',
  text: 'text-pink-600 dark:text-pink-400',
  iconText: 'text-pink-500',
  dotBg: 'bg-pink-600',
  iconBox: 'bg-pink-500/12 border-pink-500/25 text-pink-600 dark:text-pink-400',
  badgeSoft: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/25',
  badgeSolid: 'bg-pink-600 text-white',
  btnSolid: 'bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white shadow-pink-600/25',
  hoverSolidBtn: 'hover:bg-pink-600 hover:text-white dark:hover:bg-pink-600',
  borderHover: 'hover:border-pink-500/70 dark:hover:border-pink-500/60',
  activeNavCard: 'bg-pink-500/12 border-pink-500/50 text-pink-700 dark:text-pink-300 font-bold',
  activeChip: 'bg-pink-600 text-white border-pink-500 shadow',
  cardShadowHover: 'hover:shadow-pink-600/15',
  heroBadge: 'bg-pink-600/25 border-pink-400/50 text-pink-200',
  heroAmbient: 'from-pink-700/25',
  heroProgress: 'from-pink-400 via-pink-500 to-rose-600',
  ringAccent: 'border-t-4 border-t-pink-600',
  brandBadge: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 group-hover:bg-pink-600 group-hover:text-white',
};

export const STORE_THEMES: Record<StoreId, StoreTheme> = {
  shisha: {
    id: 'shisha',
    nameAr: 'الباشا شيشة',
    colorNameAr: 'أحمر قرمزي',
    hex: '#DC2626',
    hexLight: '#EF4444',
    hexDark: '#991B1B',
    text: 'text-red-600 dark:text-red-400',
    iconText: 'text-red-500',
    dotBg: 'bg-red-600',
    iconBox: 'bg-red-500/12 border-red-500/25 text-red-600 dark:text-red-400',
    badgeSoft: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25',
    badgeSolid: 'bg-red-600 text-white',
    btnSolid: 'bg-gradient-to-l from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white shadow-red-600/25',
    hoverSolidBtn: 'hover:bg-red-600 hover:text-white dark:hover:bg-red-600',
    borderHover: 'hover:border-red-500/70 dark:hover:border-red-500/60',
    activeNavCard: 'bg-red-500/12 border-red-500/50 text-red-700 dark:text-red-300 font-bold',
    activeChip: 'bg-red-600 text-white border-red-500 shadow',
    cardShadowHover: 'hover:shadow-red-600/15',
    heroBadge: 'bg-red-600/25 border-red-400/50 text-red-200',
    heroAmbient: 'from-red-700/25',
    heroProgress: 'from-red-400 via-red-500 to-rose-600',
    ringAccent: 'border-t-4 border-t-red-600',
    brandBadge: 'bg-red-500/10 text-red-600 dark:text-red-400 group-hover:bg-red-600 group-hover:text-white',
  },
  vape: {
    id: 'vape',
    nameAr: 'الباشا فيب',
    colorNameAr: 'بنفسجي عصري',
    hex: '#7C3AED',
    hexLight: '#8B5CF6',
    hexDark: '#5B21B6',
    text: 'text-violet-600 dark:text-violet-400',
    iconText: 'text-violet-500',
    dotBg: 'bg-violet-600',
    iconBox: 'bg-violet-500/12 border-violet-500/25 text-violet-600 dark:text-violet-400',
    badgeSoft: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25',
    badgeSolid: 'bg-violet-600 text-white',
    btnSolid: 'bg-gradient-to-l from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-violet-600/25',
    hoverSolidBtn: 'hover:bg-violet-600 hover:text-white dark:hover:bg-violet-600',
    borderHover: 'hover:border-violet-500/70 dark:hover:border-violet-500/60',
    activeNavCard: 'bg-violet-500/12 border-violet-500/50 text-violet-700 dark:text-violet-300 font-bold',
    activeChip: 'bg-violet-600 text-white border-violet-500 shadow',
    cardShadowHover: 'hover:shadow-violet-600/15',
    heroBadge: 'bg-violet-600/25 border-violet-400/50 text-violet-200',
    heroAmbient: 'from-violet-700/25',
    heroProgress: 'from-violet-400 via-violet-500 to-purple-600',
    ringAccent: 'border-t-4 border-t-violet-600',
    brandBadge: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 group-hover:bg-violet-600 group-hover:text-white',
  },
  boutique: {
    ...MASTER_ROYAL_THEME,
    id: 'boutique',
    nameAr: 'الباشا للزهور والهدايا',
    colorNameAr: 'وردي ملكي',
  },
  pets: {
    id: 'pets',
    nameAr: 'الباشا بيتس للحيوانات الأليفة',
    colorNameAr: 'أخضر فاتح منعش',
    hex: '#10B981',
    hexLight: '#34D399',
    hexDark: '#047857',
    text: 'text-emerald-600 dark:text-emerald-400',
    iconText: 'text-emerald-500',
    dotBg: 'bg-emerald-500',
    iconBox: 'bg-emerald-500/12 border-emerald-500/25 text-emerald-600 dark:text-emerald-400',
    badgeSoft: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    badgeSolid: 'bg-emerald-600 text-white',
    btnSolid: 'bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-emerald-500/25',
    hoverSolidBtn: 'hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600',
    borderHover: 'hover:border-emerald-500/70 dark:hover:border-emerald-500/60',
    activeNavCard: 'bg-emerald-500/12 border-emerald-500/50 text-emerald-700 dark:text-emerald-300 font-bold',
    activeChip: 'bg-emerald-600 text-white border-emerald-500 shadow',
    cardShadowHover: 'hover:shadow-emerald-500/15',
    heroBadge: 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200',
    heroAmbient: 'from-emerald-600/25',
    heroProgress: 'from-emerald-300 via-emerald-400 to-teal-500',
    ringAccent: 'border-t-4 border-t-emerald-500',
    brandBadge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white',
  },
  perfume: {
    id: 'perfume',
    nameAr: 'الباشا بيرفيوم للعطور',
    colorNameAr: 'برتقالي ذهبي',
    hex: '#D97706',
    hexLight: '#F59E0B',
    hexDark: '#92400E',
    text: 'text-amber-600 dark:text-amber-400',
    iconText: 'text-amber-500',
    dotBg: 'bg-amber-500',
    iconBox: 'bg-amber-500/12 border-amber-500/25 text-amber-600 dark:text-amber-400',
    badgeSoft: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
    badgeSolid: 'bg-amber-600 text-white',
    btnSolid: 'bg-gradient-to-l from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-amber-500/25',
    hoverSolidBtn: 'hover:bg-amber-600 hover:text-white dark:hover:bg-amber-600',
    borderHover: 'hover:border-amber-500/70 dark:hover:border-amber-500/60',
    activeNavCard: 'bg-amber-500/12 border-amber-500/50 text-amber-700 dark:text-amber-300 font-bold',
    activeChip: 'bg-amber-600 text-white border-amber-500 shadow',
    cardShadowHover: 'hover:shadow-amber-500/15',
    heroBadge: 'bg-amber-500/25 border-amber-400/50 text-amber-200',
    heroAmbient: 'from-amber-600/25',
    heroProgress: 'from-amber-300 via-amber-500 to-orange-600',
    ringAccent: 'border-t-4 border-t-amber-500',
    brandBadge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:bg-amber-600 group-hover:text-white',
  },
};

export function getStoreTheme(storeId?: StoreId | 'all' | string): StoreTheme {
  if (storeId && storeId !== 'all' && storeId in STORE_THEMES) {
    return STORE_THEMES[storeId as StoreId];
  }
  return MASTER_ROYAL_THEME;
}

export const BRAND_SPECTRUM_DOTS: Array<{ id: StoreId; hex: string; label: string }> = [
  { id: 'shisha', hex: '#DC2626', label: 'الشيشة' },
  { id: 'vape', hex: '#7C3AED', label: 'الفيب' },
  { id: 'boutique', hex: '#DB2777', label: 'البوتيك والزهور' },
  { id: 'pets', hex: '#10B981', label: 'الحيوانات الأليفة' },
  { id: 'perfume', hex: '#D97706', label: 'العطور والعود' },
];
