/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Product Side-by-Side Comparison View
 */

import React from 'react';
import {
  GitCompareArrows,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Star,
  CheckCircle2,
  XCircle,
  Sparkles,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { buildPriceInquiryWhatsAppUrl, isPriceOnRequest } from '../../utils/productPricing';
import { ProductLogoWatermark } from '../common/ProductLogoWatermark';
import { ProductImage } from '../common/MissingProductImage';
import { isMissingProductPhoto } from '../../utils/productImage';

export const ComparePage: React.FC = () => {
  const {
    compareIds,
    toggleCompare,
    clearCompare,
    setMainView,
    addToCart,
    setSelectedProductForModal,
    formatPrice,
    stores,
    settings,
  } = useApp();

  const allProducts = StorageService.getProducts();
  const categories = StorageService.getCategories();

  const comparedProducts = compareIds
    .map((id) => allProducts.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 pb-28 space-y-6 text-right">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-600 dark:text-pink-400">
            <GitCompareArrows className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
              مقارنة المنتجات الذكية
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              قارن بين حتى 4 منتجات جنباً إلى جنب لاختيار الأنسب لذوقك وميزانيتك
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {comparedProducts.length > 0 && (
            <button
              onClick={clearCompare}
              className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح الكل</span>
            </button>
          )}
          <button
            onClick={() => setMainView('storefront')}
            className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-pink-600/20 transition"
          >
            <ArrowRight className="w-4 h-4" />
            <span>متابعة التسوق</span>
          </button>
        </div>
      </div>

      {comparedProducts.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-500">
            <GitCompareArrows className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            قائمة المقارنة فارغة حالياً
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            أثناء تصفحك لأي منتج في عالم الباشا، اضغط على أيقونة المقارنة لإضافته هنا ومقارنة الأسعار والمواصفات والتقييمات بدقة.
          </p>
          <button
            onClick={() => setMainView('storefront')}
            className="px-6 py-3 rounded-2xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-xs shadow-lg shadow-pink-600/20 transition"
          >
            استكشف منتجات المتجر
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 shadow-xl">
          <table className="w-full min-w-[680px] text-right border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="p-4 w-44 text-xs font-black text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 align-top">
                  المنتج والمقارنة
                </th>
                {comparedProducts.map((p) => (
                  <th key={p.id} className="p-4 w-60 align-top border-r border-zinc-200 dark:border-zinc-800">
                    <div className="space-y-3">
                      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                        <ProductImage
                          src={p.mainImage}
                          alt={p.nameAr}
                          storeId={p.storeId}
                          size="md"
                          onClick={() => setSelectedProductForModal(p)}
                          className="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-300"
                        />
                        {!isMissingProductPhoto(p.mainImage) && (
                          <ProductLogoWatermark size="sm" className="absolute top-2 right-2 z-[1]" />
                        )}
                        <button
                          onClick={() => toggleCompare(p.id)}
                          title="إزالة من المقارنة"
                          className="absolute top-2 left-2 p-1.5 rounded-lg bg-black/70 hover:bg-rose-600 text-white transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <h3
                        onClick={() => setSelectedProductForModal(p)}
                        className="text-sm font-black text-zinc-900 dark:text-white hover:text-pink-600 dark:hover:text-pink-400 cursor-pointer line-clamp-2"
                      >
                        {p.nameAr}
                      </h3>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  السعر الحالي
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800">
                    {isPriceOnRequest(p.sellingPrice) ? (
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        السعر عند الاستفسار
                      </span>
                    ) : (
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-black text-pink-600 dark:text-pink-400">
                          {formatPrice(p.sellingPrice)}
                        </span>
                        {p.comparePrice && p.comparePrice > p.sellingPrice && (
                          <span className="text-[11px] text-zinc-400 line-through">
                            {formatPrice(p.comparePrice)}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  القسم والتصنيف
                </td>
                {comparedProducts.map((p) => {
                  const st = stores.find((s) => s.id === p.storeId);
                  const cat = categories.find((c) => c.id === p.categoryId);
                  return (
                    <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200">
                      <span className="font-bold block">{st?.nameAr}</span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{cat?.nameAr || 'تصنيف عام'}</span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  العلامة التجارية
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800 font-bold text-zinc-800 dark:text-zinc-100">
                    {p.brand}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  التقييم العام
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800">
                    {p.averageRating ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-600 dark:text-pink-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {p.averageRating}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[11px] font-bold">
                        جديد
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  التوفر في المخزون
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800">
                    {p.stock > 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        متوفر ({p.stock} {p.unit})
                      </span>
                    ) : p.allowBackorder ? (
                      <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        متوفر حسب الطلب
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-500 font-bold">
                        <XCircle className="w-3.5 h-3.5" />
                        غير متوفر مؤقتاً
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  الوصف والمواصفات
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    <p className="mb-2">{p.shortDescription}</p>
                    {p.dynamicAttributes && (
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(p.dynamicAttributes)
                          .slice(0, 4)
                          .map(([k, v]) =>
                            v ? (
                              <span
                                key={k}
                                className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] text-zinc-700 dark:text-zinc-300"
                              >
                                {String(v)}
                              </span>
                            ) : null
                          )}
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60">
                  الإجراء السريع
                </td>
                {comparedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-r border-zinc-200 dark:border-zinc-800">
                    <div className="flex flex-col gap-2">
                      {isPriceOnRequest(p.sellingPrice) ? (
                        <a
                          href={buildPriceInquiryWhatsAppUrl(settings.whatsapp, {
                            nameAr: p.nameAr,
                            sku: p.sku,
                            storeName: stores.find((s) => s.id === p.storeId)?.nameAr,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-l from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/15 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>اسأل عن السعر</span>
                        </a>
                      ) : (
                        <button
                          onClick={() => addToCart(p, p.variants?.[0], 1)}
                          disabled={p.stock <= 0 && !p.allowBackorder}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-50 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-pink-600/15 transition"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>أضف للسلة</span>
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedProductForModal(p)}
                        className="w-full py-2 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-bold text-[11px] flex items-center justify-center gap-1 transition"
                      >
                        <Sparkles className="w-3 h-3 text-pink-500" />
                        <span>عرض التفاصيل</span>
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
