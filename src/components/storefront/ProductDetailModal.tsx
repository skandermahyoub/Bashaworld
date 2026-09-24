/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  Share2,
  Check,
  Star,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Product, ProductVariant } from '../../types';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';

export const ProductDetailModal: React.FC = () => {
  const {
    selectedProductForModal,
    setSelectedProductForModal,
    addToCart,
    setIsCartDrawerOpen,
    showToast,
  } = useApp();

  const product = selectedProductForModal;

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(
    product?.variants && product.variants.length > 0 ? product.variants[0] : undefined
  );
  const [selectedImage, setSelectedImage] = useState<string>(
    product ? product.mainImage : ''
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [copiedShare, setCopiedShare] = useState(false);

  if (!product) return null;

  const currentPrice = selectedVariant ? selectedVariant.price : product.sellingPrice;
  const comparePrice = product.comparePrice;
  const discountPercent = comparePrice && comparePrice > currentPrice
    ? Math.round(((comparePrice - currentPrice) / comparePrice) * 100)
    : 0;
  const currentStock = selectedVariant ? selectedVariant.stock : product.stock;

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: product.nameAr,
        text: `تسوق ${product.nameAr} من عالم الباشا بسعر ${currentPrice} ر.س`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      showToast({ type: 'success', title: 'تم نسخ رابط المنتج للمشاركة' });
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const handleAddToCart = () => {
    addToCart(product, selectedVariant, quantity);
  };

  const handleBuyNow = () => {
    addToCart(product, selectedVariant, quantity);
    setSelectedProductForModal(null);
    setIsCartDrawerOpen(true);
  };

  // Related products from same store
  const relatedProducts = StorageService.getProducts({ storeId: product.storeId })
    .filter(p => p.id !== product.id)
    .slice(0, 3);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-zinc-900 border border-zinc-700 rounded-3xl shadow-2xl overflow-hidden text-right text-zinc-100 my-auto animate-fadeIn max-h-[92vh] flex flex-col">
        {/* Close Button */}
        <button
          onClick={() => setSelectedProductForModal(null)}
          className="absolute top-4 left-4 z-10 p-2 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white transition"
          title="إغلاق النافذة"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto p-4 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Gallery Column */}
            <div className="space-y-4">
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800">
                <img
                  src={selectedImage || product.mainImage}
                  alt={product.nameAr}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                {discountPercent > 0 && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-xs shadow-lg">
                    خصم {discountPercent}%
                  </span>
                )}
                <button
                  onClick={handleShare}
                  className="absolute bottom-3 right-3 p-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-900 text-zinc-300 hover:text-amber-400 border border-zinc-700/60 shadow backdrop-blur transition"
                  title="مشاركة المنتج"
                >
                  {copiedShare ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>

              {/* Thumbnails */}
              {product.gallery && product.gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {product.gallery.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                        selectedImage === img ? 'border-amber-500 scale-95' : 'border-zinc-800 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`صورة ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Trust Badges */}
              <div className="grid grid-cols-3 gap-2 pt-2 text-center text-zinc-400 text-[11px]">
                <div className="p-2.5 rounded-xl bg-zinc-800/40 border border-zinc-800 flex flex-col items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>أصلي 100% مضمون</span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-800/40 border border-zinc-800 flex flex-col items-center gap-1">
                  <Truck className="w-4 h-4 text-amber-400" />
                  <span>توصيل سريع وآمن</span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-800/40 border border-zinc-800 flex flex-col items-center gap-1">
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                  <span>استرجاع واستبدال</span>
                </div>
              </div>
            </div>

            {/* Purchase & Details Column */}
            <div className="flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                {/* Brand & Category */}
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="font-semibold text-amber-400">{product.brand}</span>
                  <span>·</span>
                  <span>{product.sku}</span>
                  <span>·</span>
                  <span className="font-mono text-zinc-500">{product.barcode}</span>
                </div>

                {/* Title */}
                <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
                  {product.nameAr}
                </h1>
                {product.nameEn && (
                  <p className="text-xs font-medium text-zinc-400 -mt-2 tracking-wide font-sans">
                    {product.nameEn}
                  </p>
                )}

                {/* Pricing & Stock */}
                <div className="flex items-baseline gap-3 pt-1">
                  <span className="text-2xl sm:text-3xl font-black text-amber-400 tabular-nums">
                    {currentPrice} <span className="text-base font-bold">ر.س</span>
                  </span>
                  {comparePrice && comparePrice > currentPrice && (
                    <span className="text-sm text-zinc-500 line-through tabular-nums">
                      {comparePrice} ر.س
                    </span>
                  )}

                  <div className="mr-auto">
                    {currentStock > 5 ? (
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        متوفر في المستودع ({currentStock} {product.unit})
                      </span>
                    ) : currentStock > 0 ? (
                      <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                        متبقي كمية محدودة ({currentStock} {product.unit})
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-rose-500">
                        نافد من المخزون حاليًا
                      </span>
                    )}
                  </div>
                </div>

                {/* Short Description */}
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed bg-zinc-800/30 p-3.5 rounded-xl border border-zinc-800">
                  {product.description}
                </p>

                {/* Dynamic Attributes based on Store */}
                {product.dynamicAttributes && Object.keys(product.dynamicAttributes).length > 0 && (
                  <div className="p-3.5 rounded-xl bg-zinc-800/50 border border-zinc-800 space-y-2">
                    <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>المواصفات الفنية الحصرية:</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {product.dynamicAttributes.volume && (
                        <div><span className="text-zinc-400">الحجم:</span> <strong className="text-zinc-200">{product.dynamicAttributes.volume}</strong></div>
                      )}
                      {product.dynamicAttributes.concentration && (
                        <div><span className="text-zinc-400">التركيز:</span> <strong className="text-zinc-200">{product.dynamicAttributes.concentration}</strong></div>
                      )}
                      {product.dynamicAttributes.scentFamily && (
                        <div><span className="text-zinc-400">العائلة العطرية:</span> <strong className="text-zinc-200">{product.dynamicAttributes.scentFamily}</strong></div>
                      )}
                      {product.dynamicAttributes.wattage && (
                        <div><span className="text-zinc-400">القدرة الكهربائية:</span> <strong className="text-zinc-200">{product.dynamicAttributes.wattage}</strong></div>
                      )}
                      {product.dynamicAttributes.batteryCapacity && (
                        <div><span className="text-zinc-400">البطارية:</span> <strong className="text-zinc-200">{product.dynamicAttributes.batteryCapacity}</strong></div>
                      )}
                      {product.dynamicAttributes.coilResistance && (
                        <div><span className="text-zinc-400">المقاومة:</span> <strong className="text-zinc-200">{product.dynamicAttributes.coilResistance}</strong></div>
                      )}
                      {product.dynamicAttributes.nicotineStrength && (
                        <div><span className="text-zinc-400">النيكوتين:</span> <strong className="text-zinc-200">{product.dynamicAttributes.nicotineStrength}</strong></div>
                      )}
                      {product.dynamicAttributes.shishaHeight && (
                        <div><span className="text-zinc-400">الارتفاع:</span> <strong className="text-zinc-200">{product.dynamicAttributes.shishaHeight}</strong></div>
                      )}
                      {product.dynamicAttributes.shishaMaterial && (
                        <div><span className="text-zinc-400">المادة:</span> <strong className="text-zinc-200">{product.dynamicAttributes.shishaMaterial}</strong></div>
                      )}
                      {product.dynamicAttributes.boutiqueMaterial && (
                        <div><span className="text-zinc-400">الخامة:</span> <strong className="text-zinc-200">{product.dynamicAttributes.boutiqueMaterial}</strong></div>
                      )}
                      {product.dynamicAttributes.animalType && (
                        <div><span className="text-zinc-400">الفصيلة:</span> <strong className="text-zinc-200">{product.dynamicAttributes.animalType}</strong></div>
                      )}
                      {product.dynamicAttributes.petWeight && (
                        <div><span className="text-zinc-400">الوزن:</span> <strong className="text-zinc-200">{product.dynamicAttributes.petWeight}</strong></div>
                      )}
                    </div>
                  </div>
                )}

                {/* Variants Selection */}
                {product.variants && product.variants.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-300">اختر الخيار المناسب:</label>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVariant(v)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                            selectedVariant?.id === v.id
                              ? 'bg-amber-500 text-black border-amber-500 shadow'
                              : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:border-zinc-500'
                          }`}
                        >
                          {v.title} ({v.price} ر.س)
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quantity Selector */}
                <div className="flex items-center gap-4 pt-2">
                  <span className="text-xs font-bold text-zinc-300">الكمية:</span>
                  <div className="flex items-center rounded-xl bg-zinc-800 border border-zinc-700 overflow-hidden">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-3 py-2 text-zinc-300 hover:text-white hover:bg-zinc-700 transition"
                      disabled={quantity <= 1}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-4 py-1 text-sm font-bold text-white tabular-nums">
                      {quantity}
                    </span>
                    <button
                      onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                      className="px-3 py-2 text-zinc-300 hover:text-white hover:bg-zinc-700 transition"
                      disabled={quantity >= currentStock}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-4 border-t border-zinc-800">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleAddToCart}
                    disabled={currentStock <= 0}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs sm:text-sm border border-zinc-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-4 h-4 text-amber-400" />
                    <span>إضافة للسلة</span>
                  </button>

                  <button
                    onClick={handleBuyNow}
                    disabled={currentStock <= 0}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>شراء فوري الآن</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Related Products from same store */}
          {relatedProducts.length > 0 && (
            <div className="mt-12 pt-6 border-t border-zinc-800">
              <h3 className="text-sm font-bold text-white mb-4">منتجات مقترحة من نفس القسم:</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {relatedProducts.map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => {
                      setSelectedProductForModal(rel);
                      setSelectedImage(rel.mainImage);
                    }}
                    className="p-2.5 rounded-2xl bg-zinc-800/40 hover:bg-zinc-800 border border-zinc-800 flex items-center gap-3 cursor-pointer transition group"
                  >
                    <img
                      src={rel.mainImage}
                      alt={rel.nameAr}
                      className="w-12 h-12 rounded-xl object-cover bg-zinc-950 shrink-0"
                    />
                    <div className="truncate">
                      <p className="text-xs font-bold text-zinc-200 group-hover:text-amber-400 truncate">
                        {rel.nameAr}
                      </p>
                      <p className="text-xs font-bold text-amber-400 mt-0.5">{rel.sellingPrice} ر.س</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
