/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Admin Hero Slider & Banners Management
 */

import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  ExternalLink,
  Sparkles,
  Sliders,
  ShieldAlert,
  Upload,
  Ruler,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { uploadMediaFile } from '../../../services/mediaService';
import { HeroSlide, StoreId } from '../../../types';

export const HeroSlidesTab: React.FC = () => {
  const { settings, updateSettings, showToast, stores, confirmAction } = useApp();
  const { can } = useAuth();
  const slides = settings.heroSlides || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badge, setBadge] = useState('');
  const [image, setImage] = useState('');
  const [buttonText, setButtonText] = useState('تصفح الآن');
  const [targetStoreId, setTargetStoreId] = useState<StoreId | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  if (!can('settings.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بتعديل السلايدر والبنرات</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingSlide(null);
    setTitle('');
    setSubtitle('');
    setBadge('عرض خاص');
    setImage('/assets/images/hero_albasha_luxury_1790188129193.jpg');
    setButtonText('تصفح القسم');
    setTargetStoreId('all');
    setSortOrder(slides.length + 1);
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (slide: HeroSlide) => {
    setEditingSlide(slide);
    setTitle(slide.title);
    setSubtitle(slide.subtitle);
    setBadge(slide.badge || '');
    setImage(slide.image);
    setButtonText(slide.buttonText);
    setTargetStoreId(slide.targetStoreId || 'all');
    setSortOrder(slide.sortOrder || 1);
    setIsActive(slide.isActive);
    setIsModalOpen(true);
  };

  const handleUploadSlideImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const res = await uploadMediaFile(file, 'banners');
      setImage(res.url);
      showToast({ type: 'success', title: 'تم رفع صورة الشريحة بنجاح' });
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !image.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال العنوان ورابط الصورة' });
      return;
    }

    let updatedSlides: HeroSlide[];

    if (editingSlide) {
      updatedSlides = slides.map((s) =>
        s.id === editingSlide.id
          ? {
              ...s,
              title: title.trim(),
              subtitle: subtitle.trim(),
              badge: badge.trim() || undefined,
              image: image.trim(),
              buttonText: buttonText.trim() || 'اكتشف الآن',
              targetStoreId,
              sortOrder,
              isActive,
            }
          : s
      );
    } else {
      const newSlide: HeroSlide = {
        id: `slide-${Date.now()}`,
        title: title.trim(),
        subtitle: subtitle.trim(),
        badge: badge.trim() || undefined,
        image: image.trim(),
        buttonText: buttonText.trim() || 'اكتشف الآن',
        targetStoreId,
        sortOrder,
        isActive,
      };
      updatedSlides = [...slides, newSlide];
    }

    // Sort by sortOrder
    updatedSlides.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    updateSettings({
      ...settings,
      heroSlides: updatedSlides,
    });

    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: editingSlide ? 'تم تحديث الشريحة بنجاح' : 'تمت إضافة الشريحة بنجاح',
    });
  };

  const handleDelete = (slideId: string) => {
    confirmAction({
      title: 'حذف شريحة العرض',
      message: 'هل أنت متأكد من حذف هذه الشريحة من السلايدر؟',
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        const filtered = slides.filter((s) => s.id !== slideId);
        updateSettings({
          ...settings,
          heroSlides: filtered,
        });
        showToast({ type: 'info', title: 'تم حذف الشريحة' });
      },
    });
  };

  const handleToggleActive = (slideId: string) => {
    const updated = slides.map((s) =>
      s.id === slideId ? { ...s, isActive: !s.isActive } : s
    );
    updateSettings({
      ...settings,
      heroSlides: updated,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-pink-500" />
            <span>إدارة السلايدر والبنرات الرئيسية</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            التحكم في شرائح العرض الدوارة في واجهة المتجر وتخصيص البنرات لكل قسم
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة شريحة جديدة</span>
        </button>
      </div>

      {/* Slides Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {slides.map((slide) => (
          <div
            key={slide.id}
            className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col justify-between group shadow-lg"
          >
            {/* Slide Preview Image */}
            <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
              <img
                src={slide.image}
                alt={slide.title}
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />

              {/* Status Badge */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  onClick={() => handleToggleActive(slide.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                    slide.isActive
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  }`}
                >
                  {slide.isActive ? 'مفعّلة' : 'معطّلة'}
                </button>
              </div>

              {/* Department badge */}
              {slide.badge && (
                <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pink-500/20 border border-pink-500/40 text-pink-400 text-[10px] font-bold backdrop-blur-md">
                  <Sparkles className="w-3 h-3" />
                  <span>{slide.badge}</span>
                </div>
              )}
            </div>

            {/* Slide Content */}
            <div className="p-4 space-y-2 text-right flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-sm text-white line-clamp-1">{slide.title}</h3>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                  {slide.subtitle}
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                <span>
                  القسم المستهدف:{' '}
                  <strong className="text-pink-400 font-medium">
                    {slide.targetStoreId === 'all'
                      ? 'جميع الأقسام'
                      : stores.find((s) => s.id === slide.targetStoreId)?.nameAr || slide.targetStoreId}
                  </strong>
                </span>
                <span className="font-mono text-[11px] bg-zinc-800 px-2 py-0.5 rounded">
                  الترتيب: {slide.sortOrder || 1}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="p-3 bg-zinc-950/60 border-t border-zinc-800 flex items-center justify-between gap-2">
              <button
                onClick={() => handleOpenEdit(slide)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>

              <button
                onClick={() => handleDelete(slide.id)}
                className="p-1.5 rounded-lg bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border border-rose-500/20 transition"
                title="حذف الشريحة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Slide Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-pink-500" />
                <span>{editingSlide ? 'تعديل الشريحة' : 'إضافة شريحة جديدة للسلايدر'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">العنوان الرئيسي للشريحة *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: فخامة الشيش الملكية والكريستال"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">الوصف المختصر للشريحة</label>
                <textarea
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="مثال: أرقى المعسلات الألمانية، الفحم، ومستلزمات النخبة في عدن..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">الشارة الترويجية (Badge)</label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="مثال: الباشا شيشة أو عرض خاص"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">نص زر التوجيه</label>
                  <input
                    type="text"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    placeholder="مثال: تصفح القسم"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="space-y-2.5 p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-zinc-200 font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-pink-400" />
                    <span>صورة الشريحة *</span>
                  </label>
                  <label className="px-3 py-1.5 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-300 font-bold cursor-pointer flex items-center gap-1.5 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploading ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadSlideImage}
                      className="hidden"
                      disabled={isUploading}
                    />
                  </label>
                </div>

                {/* Designer Image Size Spec */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300">
                  <Ruler className="w-4 h-4 text-pink-400 shrink-0" />
                  <span>
                    المقاس المطلوب للتصميم:{' '}
                    <strong className="text-white font-mono">1600 × 700 بكسل</strong>{' '}
                    (نسبة عريضة <span className="font-mono">16:7</span> · يفضّل وضع العناصر المهمة بالمنتصف)
                  </span>
                </div>

                {image && (
                  <div className="aspect-[16/7] w-full rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900">
                    <img src={image} alt="معاينة الشريحة" className="w-full h-full object-cover object-center" />
                  </div>
                )}

                <div>
                  <span className="block text-[10px] text-zinc-400 mb-1">أو أدخل رابط الصورة مباشرة:</span>
                  <input
                    type="text"
                    required
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="/assets/images/... أو رابط إنترنت مباشر"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono text-left"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-zinc-400">صور سريعة جاهزة:</span>
                  {[
                    { label: 'شيشة', url: '/assets/images/hero_albasha_luxury_1790188129193.jpg' },
                    { label: 'فيب', url: '/assets/images/store_vape_modern_1790188151910.jpg' },
                    { label: 'عطور', url: '/assets/images/store_perfume_oud_1790188162019.jpg' },
                    { label: 'بوتيك', url: '/assets/images/store_boutique_gifts_1790188172111.jpg' },
                    { label: 'حيوانات', url: '/assets/images/store_pets_luxury_1790188182688.jpg' },
                  ].map((preset, pIdx) => (
                    <button
                      type="button"
                      key={pIdx}
                      onClick={() => setImage(preset.url)}
                      className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-pink-400 text-[10px] font-bold border border-zinc-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">القسم المستهدف</label>
                  <select
                    value={targetStoreId}
                    onChange={(e) => setTargetStoreId(e.target.value as StoreId | 'all')}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="all">الرئيسية (جميع الأقسام)</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">الترتيب في السلايدر</label>
                  <input
                    type="number"
                    min={1}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(parseInt(e.target.value) || 1)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="slide-active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-pink-500 focus:ring-pink-500 bg-zinc-800 border-zinc-700"
                />
                <label htmlFor="slide-active" className="text-zinc-300 font-medium">
                  تفعيل هذه الشريحة وظهورها للعملاء في السلايدر
                </label>
              </div>

              <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition"
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold shadow-lg shadow-pink-500/20 transition"
                >
                  حفظ الشريحة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
