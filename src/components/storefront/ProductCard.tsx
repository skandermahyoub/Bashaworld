/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Reusable Luxury Product Card (Dual Theme + Compare + Wishlist + Quick Add)
 */

import React from 'react';
import { Heart, GitCompareArrows, ShoppingBag, Star, MessageCircle } from 'lucide-react';
import { Product } from '../../types';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { getStoreTheme } from '../../utils/storeThemes';
import { buildPriceInquiryWhatsAppUrl, isPriceOnRequest } from '../../utils/productPricing';
import { ProductLogoWatermark } from '../common/ProductLogoWatermark';
import { ProductImage } from '../common/MissingProductImage';
import { isMissingProductPhoto } from '../../utils/productImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    stores,
    settings,
    setSelectedProductForModal,
    addToCart,
    formatPrice,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
  } = useApp();

  const priceOnRequest = isPriceOnRequest(product.sellingPrice);
  const discount =
    !priceOnRequest && product.comparePrice && product.comparePrice > product.sellingPrice
      ? Math.round(((product.comparePrice - product.sellingPrice) / product.comparePrice) * 100)
      : 0;

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const deptTheme = getStoreTheme(product.storeId);
  const storeName = stores.find((s) => s.id === product.storeId)?.nameAr;
  const whatsappUrl = buildPriceInquiryWhatsAppUrl(settings.whatsapp, {
    nameAr: product.nameAr,
    sku: product.sku,
    storeName,
  });

  const prodReviews = StorageService.getProductReviews(product.id);
  const avgRating =
    prodReviews.length > 0
      ? (prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length).toFixed(1)
      : product.averageRating
      ? product.averageRating.toFixed(1)
      : null;

  return (
    <div className={`group rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800/90 ${deptTheme.borderHover} overflow-hidden flex flex-col justify-between transition-all duration-300 shadow-sm hover:shadow-xl ${deptTheme.cardShadowHover}`}>
      {/* Image Frame */}
      <div
        onClick={() => setSelectedProductForModal(product)}
        className="relative aspect-square overflow-hidden bg-zinc-100 dark:bg-zinc-950 cursor-pointer"
      >
        <ProductImage
          src={product.mainImage}
          alt={product.nameAr}
          storeId={product.storeId}
          size="md"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Top-Right Brand Logo Watermark + Status Badges */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 items-end z-[1]">
          {!isMissingProductPhoto(product.mainImage) && <ProductLogoWatermark size="md" />}
          {discount > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-black text-[10px] shadow">
              -{discount}%
            </span>
          )}
          {product.bestseller && (
            <span className="px-2 py-0.5 rounded-lg bg-pink-600 text-white font-black text-[10px] shadow">
              الأكثر مبيعاً
            </span>
          )}
          {product.isNew && (
            <span className="px-2 py-0.5 rounded-lg bg-zinc-900/85 text-pink-300 border border-pink-400/40 font-extrabold text-[10px] shadow">
              جديدنا
            </span>
          )}
          {product.stock <= 0 && product.allowBackorder && (
            <span className="px-2 py-0.5 rounded-lg bg-sky-600/90 text-white font-extrabold text-[10px] shadow">
              حسب الطلب
            </span>
          )}
          {product.stock <= 0 && !product.allowBackorder && (
            <span className="px-2 py-0.5 rounded-lg bg-zinc-900/90 text-rose-400 border border-rose-500/40 font-extrabold text-[10px] shadow">
              نفدت الكمية
            </span>
          )}
        </div>

        {/* Top-Left Quick Actions: Wishlist + Compare */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label="إضافة للمفضلة"
            title="المفضلة"
            className={`w-8 h-8 rounded-xl backdrop-blur-md flex items-center justify-center transition shadow ${
              isWishlisted
                ? 'bg-pink-600 text-white'
                : 'bg-black/50 text-zinc-200 hover:bg-pink-600 hover:text-white'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleCompare(product.id);
            }}
            aria-label="إضافة للمقارنة"
            title="مقارنة المنتج"
            className={`w-8 h-8 rounded-xl backdrop-blur-md flex items-center justify-center transition shadow ${
              isCompared
                ? 'bg-pink-600 text-white'
                : 'bg-black/50 text-zinc-200 hover:bg-pink-600 hover:text-white'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom Store + Rating Overlay */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-lg bg-black/75 backdrop-blur-md text-zinc-100 text-[9px] font-bold inline-flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${deptTheme.dotBg}`} />
            <span>{storeName}</span>
          </span>
          {avgRating && (
            <span className="px-1.5 py-0.5 rounded-lg bg-black/75 backdrop-blur-md text-pink-300 text-[10px] font-bold flex items-center gap-0.5">
              <Star className="w-2.5 h-2.5 fill-pink-400 text-pink-400" />
              {avgRating}
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between text-right">
        <div>
          <span className={`text-[10px] font-extrabold uppercase tracking-wider ${deptTheme.text}`}>
            {product.brand}
          </span>
          <h3
            onClick={() => setSelectedProductForModal(product)}
            className="text-xs sm:text-sm font-black text-zinc-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400 transition line-clamp-2 mt-1 cursor-pointer"
          >
            {product.nameAr}
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-1 hidden sm:block">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="text-right min-w-0">
            {priceOnRequest ? (
              <span className="text-[11px] sm:text-xs font-extrabold text-emerald-600 dark:text-emerald-400 block">
                السعر عند الاستفسار
              </span>
            ) : (
              <>
                <span className="text-xs sm:text-base font-black text-pink-600 dark:text-pink-400 tabular-nums">
                  {formatPrice(product.sellingPrice)}
                </span>
                {product.comparePrice && product.comparePrice > product.sellingPrice && (
                  <span className="block text-[10px] text-zinc-400 line-through tabular-nums">
                    {formatPrice(product.comparePrice)}
                  </span>
                )}
              </>
            )}
          </div>

          {priceOnRequest ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-l from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-[11px] sm:text-xs flex items-center gap-1 transition shadow-md shadow-emerald-600/20 active:scale-95 shrink-0"
              title="اسأل عن السعر عبر واتساب"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </a>
          ) : (
            <button
              onClick={() => addToCart(product, product.variants?.[0], 1)}
              disabled={product.stock <= 0 && !product.allowBackorder}
              className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-[11px] sm:text-xs flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-pink-600/20 active:scale-95 shrink-0"
              title="إضافة سريعة للسلة"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>أضف</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
