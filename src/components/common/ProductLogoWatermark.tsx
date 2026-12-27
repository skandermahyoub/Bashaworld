/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Subtle Automatic Brand Logo Watermark Overlay
 * Renders the app logo neatly on the top-right corner of storefront images
 * without modifying original uploaded image files.
 */

import React from 'react';

interface ProductLogoWatermarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-7 h-7 p-0.5',
  md: 'w-8 h-8 sm:w-9 sm:h-9 p-0.5',
  lg: 'w-10 h-10 sm:w-12 sm:h-12 p-1',
};

export const ProductLogoWatermark: React.FC<ProductLogoWatermarkProps> = ({
  size = 'md',
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none rounded-full bg-white/85 dark:bg-zinc-950/75 backdrop-blur-sm border border-white/70 dark:border-white/15 shadow-sm flex items-center justify-center opacity-90 shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/assets/albasha-logo-light.png"
        alt=""
        className="w-full h-full object-contain dark:hidden"
        draggable={false}
      />
      <img
        src="/assets/albasha-logo-dark.png"
        alt=""
        className="w-full h-full object-contain hidden dark:block"
        draggable={false}
      />
    </div>
  );
};
