/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Admin Albasha Magazine / Blog CMS
 * Supports cover image upload, department categorization, rich content, and linked "You may like" products.
 */

import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Upload,
  Check,
  X,
  Sparkles,
  ShieldAlert,
  Link2,
  Ruler,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { uploadMediaFile } from '../../../services/mediaService';
import { MagazineArticle, StoreId } from '../../../types';

const PRESET_COVERS = [
  '/assets/images/magazine_editorial_cover_1797243674812.jpg',
  '/assets/images/store_perfume_oud_1790188162019.jpg',
  '/assets/images/store_vape_modern_1790188151910.jpg',
  '/assets/images/store_shisha_luxury_1790188141619.jpg',
  '/assets/images/store_boutique_gifts_1790188172111.jpg',
  '/assets/images/store_pets_luxury_1790188182688.jpg',
];

export const MagazineTab: React.FC = () => {
  const { stores, refreshData, refreshCounter, showToast, formatPrice, confirmAction } = useApp();
  const { can } = useAuth();

  const articles = useMemo(() => StorageService.getArticles(), [refreshCounter]);
  const allProducts = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<MagazineArticle | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [storeId, setStoreId] = useState<StoreId>('perfume');
  const [coverImage, setCoverImage] = useState(PRESET_COVERS[0]);
  const [content, setContent] = useState('');
  const [authorName, setAuthorName] = useState('هيئة تحرير مجلة الباشا');
  const [readTimeMinutes, setReadTimeMinutes] = useState(3);
  const [featured, setFeatured] = useState(true);
  const [active, setActive] = useState(true);
  const [tagsText, setTagsText] = useState('عالم الباشا, عدن');
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState('');

  if (!can('settings.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بتحرير مجلة عالم الباشا</p>
      </div>
    );
  }

  const openAdd = () => {
    setEditingArticle(null);
    setTitle('');
    setSubtitle('');
    setStoreId('perfume');
    setCoverImage(PRESET_COVERS[0]);
    setContent('');
    setAuthorName('هيئة تحرير مجلة الباشا');
    setReadTimeMinutes(3);
    setFeatured(true);
    setActive(true);
    setTagsText('عطور فاخرة, عالم الباشا');
    setRelatedProductIds([]);
    setProductSearch('');
    setIsModalOpen(true);
  };

  const openEdit = (article: MagazineArticle) => {
    setEditingArticle(article);
    setTitle(article.title);
    setSubtitle(article.subtitle);
    setStoreId(article.storeId);
    setCoverImage(article.coverImage);
    setContent(article.content);
    setAuthorName(article.authorName);
    setReadTimeMinutes(article.readTimeMinutes || 3);
    setFeatured(article.featured);
    setActive(article.active);
    setTagsText((article.tags || []).join(', '));
    setRelatedProductIds(article.relatedProductIds || []);
    setProductSearch('');
    setIsModalOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const res = await uploadMediaFile(file, 'banners');
      setCoverImage(res.url);
      showToast({ type: 'success', title: 'تم رفع صورة غلاف المقال' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'تعذر رفع الصورة',
        message: err instanceof Error ? err.message : 'حاول بصورة أخرى',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const toggleProductLink = (productId: string) => {
    setRelatedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showToast({ type: 'warning', title: 'أدخل عنوان المقال والمحتوى' });
      return;
    }

    const article: MagazineArticle = {
      id: editingArticle ? editingArticle.id : `art-${Date.now()}`,
      title: title.trim(),
      subtitle: subtitle.trim(),
      storeId,
      coverImage: coverImage.trim() || PRESET_COVERS[0],
      content: content.trim(),
      authorName: authorName.trim() || 'هيئة تحرير مجلة الباشا',
      readTimeMinutes: Math.max(1, Number(readTimeMinutes) || 3),
      publishedAt: editingArticle ? editingArticle.publishedAt : new Date().toISOString().split('T')[0],
      featured,
      active,
      relatedProductIds,
      tags: tagsText
        .split(/[,،]/)
        .map((t) => t.trim())
        .filter(Boolean),
    };

    StorageService.saveArticle(article);
    refreshData();
    setIsModalOpen(false);
    showToast({ type: 'success', title: editingArticle ? 'تم تحديث المقال' : 'تم نشر المقال في مجلة الباشا' });
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'حذف المقال',
      message: 'هل تريد حذف هذا المقال نهائياً من مجلة الباشا؟',
      confirmLabel: 'حذف نهائي',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteArticle(id);
        refreshData();
        showToast({ type: 'info', title: 'تم حذف المقال' });
      },
    });
  };

  const filteredProductsForPicker = allProducts.filter((p) => {
    const matchesStore = !productSearch.trim() ? p.storeId === storeId || relatedProductIds.includes(p.id) : true;
    const matchesQuery =
      !productSearch.trim() ||
      p.nameAr.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.brand.toLowerCase().includes(productSearch.toLowerCase());
    return matchesStore && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-pink-400" />
            <span>إدارة مجلة عالم الباشا (المدونة المصورة)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            حرر مقالات إعلانية وتثقيفية لكل قسم، وارفع صور الغلاف، واربط المنتجات المقترحة "قد تعجبك" داخل المقال
          </p>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg shadow-pink-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>نشر مقال جديد</span>
        </button>
      </div>

      {/* Articles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {articles.map((article) => {
          const dept = stores.find((s) => s.id === article.storeId);
          return (
            <div
              key={article.id}
              className="rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800 flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 bg-zinc-950">
                  <img src={article.coverImage} alt={article.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
                  <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-lg bg-pink-600 text-white text-[10px] font-black">
                    {dept?.nameAr || article.storeId}
                  </span>
                  <span
                    className={`absolute top-3 left-3 px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      article.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {article.active ? 'منشور' : 'مسودة'}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="text-sm font-black text-white line-clamp-2">{article.title}</h3>
                  <p className="text-[11px] text-zinc-400 line-clamp-2">{article.subtitle}</p>
                  <div className="flex items-center gap-2 text-[10px] text-pink-400 font-bold">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>مربوط بـ {(article.relatedProductIds || []).length} منتجات</span>
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-zinc-800 flex items-center justify-between text-xs">
                <span className="text-[11px] text-zinc-500 font-mono">{article.publishedAt}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(article)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                    title="تعديل"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(article.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Article Editor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-3xl bg-zinc-900 border border-zinc-700 rounded-3xl p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white">
                {editingArticle ? 'تعديل مقال مجلة الباشا' : 'إصدار مقال إعلاني جديد'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-zinc-400 mb-1 font-bold">عنوان المقال *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">القسم التابع له</label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value as StoreId)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-bold">ملخص / عنوان فرعي</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
              />
            </div>

            {/* Cover Upload */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-zinc-200 font-bold">صورة الغلاف</label>
                <label className="px-3 py-1.5 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-300 font-bold cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploading ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                  <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" disabled={isUploading} />
                </label>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300">
                <Ruler className="w-4 h-4 text-pink-400 shrink-0" />
                <span>
                  المقاس المطلوب للتصميم:{' '}
                  <strong className="text-white font-mono">1200 × 800 بكسل</strong>{' '}
                  (نسبة أفقية <span className="font-mono">3:2</span>)
                </span>
              </div>
              {coverImage && (
                <div className="aspect-[3/2] max-h-44 w-full rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900">
                  <img src={coverImage} alt="cover" className="w-full h-full object-cover" />
                </div>
              )}
              <input
                type="text"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="أو الصق رابط صورة الغلاف مباشرة..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono text-left text-[11px]"
              />
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {PRESET_COVERS.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCoverImage(url)}
                    className={`w-16 h-11 rounded-lg overflow-hidden border-2 shrink-0 ${
                      coverImage === url ? 'border-pink-500' : 'border-zinc-800 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt={`cover-${idx}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-bold">نص المقال الكامل *</label>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="اكتب محتوى المقال، النصائح، ومميزات المنتجات المذكورة..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white leading-relaxed"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">اسم الكاتب</label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">وقت القراءة (دقائق)</label>
                <input
                  type="number"
                  min={1}
                  value={readTimeMinutes}
                  onChange={(e) => setReadTimeMinutes(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">الوسوم (مفصولة بفاصلة)</label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Linked Products Picker ("منتجات قد تعجبك") */}
            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="font-black text-pink-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>ربط منتجات قد تعجب القارئ ({relatedProductIds.length} محدد)</span>
                </label>
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="ابحث لربط أي منتج..."
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white w-full sm:w-52"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {filteredProductsForPicker.map((prod) => {
                  const selected = relatedProductIds.includes(prod.id);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => toggleProductLink(prod.id)}
                      className={`p-2 rounded-xl border text-right flex items-center justify-between gap-2 transition ${
                        selected
                          ? 'bg-pink-600/20 border-pink-500 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={prod.mainImage} alt={prod.nameAr} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                        <div className="min-w-0">
                          <span className="block font-bold truncate text-[11px]">{prod.nameAr}</span>
                          <span className="text-[10px] text-pink-400">{formatPrice(prod.sellingPrice)}</span>
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-pink-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-zinc-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="accent-pink-500 w-4 h-4"
                />
                <span>مقال مميز</span>
              </label>
              <label className="flex items-center gap-2 text-zinc-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-pink-500 w-4 h-4"
                />
                <span>منشور بالواجهة</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>حفظ ونشر المقال</span>
              </button>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
