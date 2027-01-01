/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Vite-Bundled Hero & Store Banner Assets
 * Imports static storefront banners through ES modules so Vite emits hashed
 * URLs inside dist/assets/ that work reliably on every host, subpath, and PWA
 * cache without relying on unbundled /assets/images/* copies.
 *
 * NOTE: Never use these helpers to alter or replace real uploaded product photos.
 */

import type React from 'react';
import { StoreId } from '../types';

import heroWelcome from '../assets/images/hero_slide_welcome_1798544751667.jpg';
import heroShisha from '../assets/images/hero_slide_shisha_1798544754181.jpg';
import heroVape from '../assets/images/hero_slide_vape_1798544755817.jpg';
import heroPerfume from '../assets/images/hero_slide_perfume_1798544755555.jpg';
import heroFlowers from '../assets/images/hero_slide_flowers_1798544754104.jpg';
import heroOffers from '../assets/images/hero_slide_offers_1798544753905.jpg';

import storeShishaRoyal from '../assets/images/store_shisha_royal_1798399589922.jpg';
import storeVapeRoyal from '../assets/images/store_vape_royal_1798399592488.jpg';
import storePerfumeRoyal from '../assets/images/store_perfume_royal_1798399592026.jpg';
import storeBoutiqueRoyal from '../assets/images/store_boutique_royal_1798399592973.jpg';
import storePetsRoyal from '../assets/images/store_pets_royal_1798399593286.jpg';

export const BUNDLED_HERO_WELCOME = heroWelcome;
export const BUNDLED_HERO_OFFERS = heroOffers;

const BUNDLED_STORE_BANNERS: Record<StoreId, string> = {
  shisha: storeShishaRoyal,
  vape: storeVapeRoyal,
  perfume: storePerfumeRoyal,
  boutique: storeBoutiqueRoyal,
  pets: storePetsRoyal,
};

const BUNDLED_HERO_BY_SLIDE_ID: Record<string, string> = {
  'slide-welcome': heroWelcome,
  'slide-shisha': heroShisha,
  'slide-vape': heroVape,
  'slide-perfume': heroPerfume,
  'slide-boutique': heroFlowers,
  'slide-pets': storePetsRoyal,
  'slide-offers': heroOffers,
};

const BUNDLED_BY_EXACT_PATH: Record<string, string> = {
  // Hero slide paths (new + legacy)
  '/assets/images/hero_slide_welcome_1798544751667.jpg': heroWelcome,
  '/assets/images/hero_welcome_albasha_1797243673890.jpg': heroWelcome,
  '/assets/images/hero_slide_shisha_1798544754181.jpg': heroShisha,
  '/assets/images/hero_albasha_luxury_1790188129193.jpg': heroShisha,
  '/assets/images/hero_slide_vape_1798544755817.jpg': heroVape,
  '/assets/images/hero_slide_perfume_1798544755555.jpg': heroPerfume,
  '/assets/images/hero_slide_flowers_1798544754104.jpg': heroFlowers,
  '/assets/images/hero_slide_offers_1798544753905.jpg': heroOffers,
  '/assets/images/hero_offers_royal_1797243674864.jpg': heroOffers,
  'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=1600&q=80': heroFlowers,

  // Store royal banner paths (new + legacy)
  '/assets/images/store_shisha_royal_1798399589922.jpg': storeShishaRoyal,
  '/assets/images/store_shisha_luxury_1790188141619.jpg': storeShishaRoyal,
  '/assets/images/store_vape_royal_1798399592488.jpg': storeVapeRoyal,
  '/assets/images/store_vape_modern_1790188151910.jpg': storeVapeRoyal,
  '/assets/images/store_perfume_royal_1798399592026.jpg': storePerfumeRoyal,
  '/assets/images/store_perfume_oud_1790188162019.jpg': storePerfumeRoyal,
  '/assets/images/store_boutique_royal_1798399592973.jpg': storeBoutiqueRoyal,
  '/assets/images/store_boutique_gifts_1790188172111.jpg': storeBoutiqueRoyal,
  '/assets/images/store_pets_royal_1798399593286.jpg': storePetsRoyal,
  '/assets/images/store_pets_luxury_1790188182688.jpg': storePetsRoyal,
};

export function getBundledStoreBanner(storeId?: StoreId | 'all' | null): string {
  if (storeId && storeId !== 'all' && BUNDLED_STORE_BANNERS[storeId]) {
    return BUNDLED_STORE_BANNERS[storeId];
  }
  return heroWelcome;
}

export function getHeroSlideFallback(slideId?: string, targetStoreId?: StoreId | 'all'): string {
  if (slideId && BUNDLED_HERO_BY_SLIDE_ID[slideId]) {
    return BUNDLED_HERO_BY_SLIDE_ID[slideId];
  }
  return getBundledStoreBanner(targetStoreId);
}

/**
 * Resolves a hero slide image URL:
 * - Custom uploaded HTTPS/data URLs are preserved verbatim (except the banned Unsplash flowers URL).
 * - Built-in /assets/images/* paths map to Vite-bundled hashed ES-module assets.
 */
export function resolveHeroSlideImage(
  slideId?: string,
  url?: string | null,
  targetStoreId?: StoreId | 'all'
): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return getHeroSlideFallback(slideId, targetStoreId);
  if (BUNDLED_BY_EXACT_PATH[trimmed]) return BUNDLED_BY_EXACT_PATH[trimmed];
  if (trimmed.startsWith('/assets/images/')) {
    return getHeroSlideFallback(slideId, targetStoreId);
  }
  return trimmed;
}

/**
 * Resolves a store/category/offer banner image URL to a Vite-bundled asset
 * when it matches a built-in banner path, while leaving custom HTTPS/data URLs intact.
 */
export function resolveStoreBannerImage(
  storeId?: StoreId | 'all' | null,
  url?: string | null
): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return getBundledStoreBanner(storeId);
  if (BUNDLED_BY_EXACT_PATH[trimmed]) return BUNDLED_BY_EXACT_PATH[trimmed];
  if (trimmed.startsWith('/assets/images/store_') || trimmed.startsWith('/assets/images/hero_')) {
    return getBundledStoreBanner(storeId);
  }
  return trimmed;
}

/**
 * Prevents broken <img> icons by swapping to a guaranteed bundled fallback once.
 */
export function applyImgFallback(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackUrl: string
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  if (fallbackUrl && img.src !== fallbackUrl) {
    img.src = fallbackUrl;
  }
}
