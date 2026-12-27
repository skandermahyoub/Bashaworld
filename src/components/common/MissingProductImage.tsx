/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Luxury "Image Unavailable" Fallback & Resilient ProductImage Component
 * Renders crisp Arabic typography + the official AlBasha logo + subtle department tint
 * whenever a product lacks a real uploaded photo or an external image URL fails to load.
 */

import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { StoreId } from '../../types';
import { getStoreTheme } from '../../utils/storeThemes';
import { isMissingProductPhoto } from '../../utils/productImage';

interface MissingProductImageProps {
  storeId?: StoreId | string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const MissingProductImage: React.FC<MissingProductImageProps> = ({
  storeId,
  size = 'md',
  className = '',
}) => {
  const theme = getStoreTheme(storeId);
  const isCompact = size === 'sm';

  return (
    <div
      dir="rtl"
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none bg-gradient-to-br from-zinc-100 via-white to-zinc-200/80 dark:from-zinc-900 dark:via-zinc-950 dark:to-zinc-900 ${className}`}
    >
      {/* Subtle studio department accent glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.09] dark:opacity-[0.14]"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${theme.hex}, transparent 68%)`,
        }}
      />

      {/* Minimal hairline inner frame on larger cards */}
      {!isCompact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-xl border border-dashed border-zinc-300/75 dark:border-zinc-700/60"
        />
      )}

      {isCompact ? (
        <div className="relative z-[1] flex items-center justify-center w-full h-full p-1">
          <ImageOff className={`w-4 h-4 ${theme.iconText} opacity-80`} />
        </div>
      ) : (
        <div className="relative z-[1] flex flex-col items-center justify-center text-center px-3 gap-2 sm:gap-2.5">
          {/* Brand Logo */}
          <div className="flex items-center justify-center opacity-80">
            <img
              src="/assets/albasha-logo-light.png"
              alt=""
              className={`object-contain dark:hidden ${size === 'lg' ? 'h-9 sm:h-11' : 'h-6 sm:h-8'}`}
              draggable={false}
            />
            <img
              src="/assets/albasha-logo-dark.png"
              alt=""
              className={`object-contain hidden dark:block ${size === 'lg' ? 'h-9 sm:h-11' : 'h-6 sm:h-8'}`}
              draggable={false}
            />
          </div>

          {/* Crisp icon ring */}
          <div
            className={`rounded-2xl border flex items-center justify-center ${theme.iconBox} ${
              size === 'lg' ? 'w-12 h-12' : 'w-9 h-9 sm:w-10 sm:h-10'
            }`}
          >
            <ImageOff className={size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} />
          </div>

          {/* Crisp Arabic label */}
          <div className="space-y-0.5">
            <p
              className={`font-black text-zinc-700 dark:text-zinc-200 leading-snug ${
                size === 'lg' ? 'text-sm sm:text-base' : 'text-[11px] sm:text-xs'
              }`}
            >
              الصورة غير متوفرة حالياً
            </p>
            <p
              className={`font-medium text-zinc-400 dark:text-zinc-500 ${
                size === 'lg' ? 'text-xs' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              سيتم إضافتها قريباً
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

interface ProductImageProps {
  src?: string | null;
  alt: string;
  storeId?: StoreId | string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement | HTMLImageElement>;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  storeId,
  size = 'md',
  className = '',
  onClick,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || isMissingProductPhoto(src)) {
    return (
      <div
        onClick={onClick}
        className={`w-full h-full ${onClick ? 'cursor-pointer' : ''}`}
      >
        <MissingProductImage storeId={storeId} size={size} />
      </div>
    );
  }

  return (
    <img
      src={src!}
      alt={alt}
      loading="lazy"
      decoding="async"
      onClick={onClick}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
