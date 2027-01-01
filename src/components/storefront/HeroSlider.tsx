/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Cinema Vertical-Fit Hero Slider
 * Mobile: Fills cleanly from below sticky header down to above bottom navigation bar
 * Features: Royal Pink timed progress bar + below-stage arrows & numbered slide controls
 */

import React, { useState, useEffect, useRef } from 'react';
import { ChevronRight, ChevronLeft, Pause, Play, Sparkles, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { HeroSlide, StoreId } from '../../types';
import { getStoreTheme } from '../../utils/storeThemes';
import {
  applyImgFallback,
  getHeroSlideFallback,
  resolveHeroSlideImage,
} from '../../utils/bundledAssets';

interface HeroSliderProps {
  slides?: HeroSlide[];
}

const SLIDE_DURATION_MS = 5500;

export const HeroSlider: React.FC<HeroSliderProps> = ({ slides: propSlides }) => {
  const { settings, setSelectedStore, setSelectedCategory, setMainView } = useApp();
  const slides = (propSlides || settings.heroSlides || [])
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const total = slides.length;
  const safeIndex = total > 0 ? currentIndex % total : 0;

  useEffect(() => {
    if (!isPlaying || total <= 1) return;

    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % total);
    }, SLIDE_DURATION_MS);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, total, safeIndex]);

  if (total === 0) return null;

  const currentSlide = slides[safeIndex];
  const slideTheme = getStoreTheme(currentSlide.targetStoreId);

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const handleSlideAction = (slide: HeroSlide) => {
    if (slide.id === 'slide-offers' || slide.buttonLink === '#offers-section') {
      setSelectedStore('all');
      setSelectedCategory('all');
      setMainView('storefront');
      setTimeout(() => {
        const el = document.getElementById('offers-section');
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }

    if (slide.targetStoreId && slide.targetStoreId !== 'all') {
      setSelectedStore(slide.targetStoreId as StoreId);
      setMainView('storefront');
    } else {
      setSelectedStore('all');
      setSelectedCategory('all');
      setMainView('storefront');
      setTimeout(() => {
        const el = document.getElementById('department-carousels');
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  return (
    <section
      aria-label="العرض السينمائي الرئيسي"
      className="w-full max-w-7xl mx-auto px-2.5 sm:px-6 pt-2 sm:pt-4"
    >
      {/* Vertical Cinema Container:
          On mobile vertical viewports, fits snugly between the 64px sticky header and ~66px bottom nav */}
      <div className="flex flex-col h-[calc(100svh-142px)] min-h-[430px] max-h-[680px] md:h-[540px] rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800/90 bg-zinc-950 shadow-2xl shadow-pink-600/10">
        {/* Stage Viewport (Media + Editorial Text Overlay - NO arrows/dots covering media) */}
        <div className="relative flex-1 w-full overflow-hidden">
          {slides.map((slide, idx) => (
            <div
              key={slide.id || idx}
              className={`absolute inset-0 transition-all duration-1000 ease-out ${
                idx === safeIndex ? 'opacity-100 z-10 scale-100' : 'opacity-0 z-0 pointer-events-none scale-105'
              }`}
            >
              <img
                src={resolveHeroSlideImage(slide.id, slide.image, slide.targetStoreId)}
                alt={slide.title}
                onError={(e) =>
                  applyImgFallback(e, getHeroSlideFallback(slide.id, slide.targetStoreId))
                }
                className="w-full h-full object-cover object-center"
              />
              {/* Royal Cinema Vignette */}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/55 to-black/20" />
              <div className="absolute inset-0 bg-gradient-to-l from-zinc-950/85 via-zinc-950/35 to-transparent" />
              {/* Department / Master Ambient Glow */}
              <div className={`absolute inset-0 bg-gradient-to-tr ${slideTheme.heroAmbient} via-transparent to-transparent pointer-events-none transition-colors duration-700`} />
            </div>
          ))}

          {/* Editorial Content Overlay */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.id || safeIndex}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="absolute inset-0 z-20 flex flex-col justify-end p-5 sm:p-10 md:p-14 text-right max-w-2xl"
            >
              {currentSlide.badge && (
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] sm:text-xs font-extrabold w-fit mb-3 backdrop-blur-md ${slideTheme.heroBadge}`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{currentSlide.badge}</span>
                </div>
              )}

              <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white leading-[1.2] tracking-tight drop-shadow-lg">
                {currentSlide.title}
              </h1>

              <p className="text-xs sm:text-base text-zinc-200/90 mt-2.5 sm:mt-3.5 leading-relaxed drop-shadow line-clamp-3">
                {currentSlide.subtitle}
              </p>

              <div className="pt-4 sm:pt-6 flex items-center gap-3">
                <button
                  onClick={() => handleSlideAction(currentSlide)}
                  className={`px-5 sm:px-7 py-2.5 sm:py-3.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-xl transition-transform hover:scale-105 active:scale-95 ${slideTheme.btnSolid}`}
                >
                  <span>{currentSlide.buttonText || 'اكتشف الآن'}</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Colored Timed Progress Bar */}
        <div className="h-1 w-full bg-zinc-800 relative overflow-hidden shrink-0">
          {isPlaying && total > 1 ? (
            <motion.div
              key={`progress-${safeIndex}-${isPlaying}`}
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }}
              className={`h-full bg-gradient-to-l ${slideTheme.heroProgress}`}
            />
          ) : (
            <div
              className={`h-full transition-all duration-300 ${slideTheme.dotBg}`}
              style={{ width: `${((safeIndex + 1) / total) * 100}%` }}
            />
          )}
        </div>

        {/* Below-Stage Controls Bar: Arrows & Slide Numbers (NEVER overlapping images/text) */}
        <div className="bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0 transition-colors">
          {/* Play/Pause + Prev/Next Arrows */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrev}
              aria-label="الشريحة السابقة"
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 text-zinc-700 dark:text-zinc-200 flex items-center justify-center border border-zinc-200 dark:border-zinc-700 transition active:scale-90"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'إيقاف العرض التلقائي' : 'تشغيل العرض التلقائي'}
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 text-zinc-700 dark:text-zinc-200 flex items-center justify-center border border-zinc-200 dark:border-zinc-700 transition active:scale-90"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={handleNext}
              aria-label="الشريحة التالية"
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 text-zinc-700 dark:text-zinc-200 flex items-center justify-center border border-zinc-200 dark:border-zinc-700 transition active:scale-90"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Slide Numbers 01 .. 07 */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              const numLabel = String(idx + 1).padStart(2, '0');
              const btnTheme = getStoreTheme(slide.targetStoreId);
              return (
                <button
                  key={slide.id || idx}
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`الشريحة ${idx + 1}`}
                  className={`h-7 min-w-[30px] px-2 rounded-lg text-[11px] font-black font-mono transition-all flex items-center justify-center ${
                    active
                      ? `${btnTheme.btnSolid} shadow-md scale-105`
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-pink-600 dark:hover:text-pink-400'
                  }`}
                >
                  {numLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
