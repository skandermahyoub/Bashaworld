/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Admin Horizontal Offers & Ad Banners Manager
 */

import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Plus,
  Edit2,
  Trash2,
  Upload,
  Check,
  X,
  Image as ImageIcon,
  ShieldAlert,
  Ruler,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { uploadMediaFile } from '../../../services/mediaService';
import { Offer, StoreId } from '../../../types';

const PRESET_BANNERS = [
  '/assets/images/hero_offers_royal_1797243674864.jpg',
  '/assets/images/hero_welcome_albasha_1797243673890.jpg',
  '/assets/images/store_perfume_oud_1790188162019.jpg',
  '/assets/images/store_vape_modern_1790188151910.jpg',
  '/assets/images/store_shisha_luxury_1790188141619.jpg',
  '/assets/images/store_boutique_gifts_1790188172111.jpg',
  '/assets/images/store_pets_luxury_1790188182688.jpg',
];

export const OffersTab: React.FC = () => {
  const { stores, refreshData, refreshCounter, showToast, confirmAction } = useApp();
  const { can } = useAuth();

  const offers = useMemo(() => StorageService.getOffers(), [refreshCounter]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [storeId, setStoreId] = useState<StoreId | ''>('perfume');
  const [bannerImage, setBannerImage] = useState(PRESET_BANNERS[0]);
  const [discountPercent, setDiscountPercent] = useState<number>(20);
  const [type, setType] = useState<Offer['type']>('flash_sale');
  const [badgeText, setBadgeText] = useState('عرض خاص');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('2026-12-31');
  const [active, setActive] = useState(true);

  if (!can('coupons.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإدارة العروض الإعلانية</p>
      </div>
    );
  }

  const openAdd = () => {
    setEditingOffer(null);
    setTitle('');
    setStoreId('perfume');
    setBannerImage(PRESET_BANNERS[0]);
    setDiscountPercent(20);
    setType('flash_sale');
    setBadgeText('عرض حصري');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('2026-12-31');
    setActive(true);
    setIsModalOpen(true);
  };

  const openEdit = (offer: Offer) => {
    setEditingOffer(offer);
    setTitle(offer.title);
    setStoreId(offer.storeId || '');
    setBannerImage(offer.bannerImage || PRESET_BANNERS[0]);
    setDiscountPercent(offer.discountPercent);
    setType(offer.type);
    setBadgeText(offer.badgeText);
    setStartDate(offer.startDate);
    setEndDate(offer.endDate);
    setActive(offer.active);
    setIsModalOpen(true);
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const res = await uploadMediaFile(file, 'banners');
      setBannerImage(res.url);
      showToast({ type: 'success', title: 'تم رفع صورة الإعلان بنجاح' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'فشل رفع الصورة',
        message: err instanceof Error ? err.message : 'حاول بصورة أخرى',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast({ type: 'warning', title: 'أدخل عنوان العرض الإعلاني' });
      return;
    }

    const offer: Offer = {
      id: editingOffer ? editingOffer.id : `off-${Date.now()}`,
      title: title.trim(),
      storeId: storeId || undefined,
      bannerImage: bannerImage.trim() || PRESET_BANNERS[0],
      discountPercent: Math.min(100, Math.max(0, Number(discountPercent) || 0)),
      type,
      badgeText: badgeText.trim() || 'عرض مميز',
      startDate,
      endDate,
      active,
    };

    StorageService.saveOffer(offer);
    refreshData();
    setIsModalOpen(false);
    showToast({ type: 'success', title: editingOffer ? 'تم تحديث العرض' : 'تم نشر العرض الإعلاني بنجاح' });
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'حذف العرض الإعلاني',
      message: 'هل أنت متأكد من حذف هذا العرض الإعلاني؟',
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteOffer(id);
        refreshData();
        showToast({ type: 'info', title: 'تم حذف العرض' });
      },
    });
  };

  const toggleActive = (offer: Offer) => {
    StorageService.saveOffer({ ...offer, active: !offer.active });
    refreshData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-pink-400" />
            <span>إدارة العروض المميزة والبنرات الأفقية</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            ارفع إعلانات البطاقات الأفقية التي تظهر في الصفحة الرئيسية واربطها بالأقسام ونسب الخصم
          </p>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg shadow-pink-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة إعلان عرض جديد</span>
        </button>
      </div>

      {/* Horizontal Ad Preview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {offers.map((offer) => {
          const store = stores.find((s) => s.id === offer.storeId);
          return (
            <div
              key={offer.id}
              className="rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800 flex flex-col justify-between shadow-lg"
            >
              <div className="relative h-44 bg-zinc-950">
                <img
                  src={offer.bannerImage || store?.coverImage || PRESET_BANNERS[0]}
                  alt={offer.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/45 to-transparent" />
                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-pink-600 text-white text-[10px] font-black">
                    {offer.badgeText}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/70 text-pink-300 text-[10px] font-black">
                    خصم {offer.discountPercent}%
                  </span>
                </div>
                <div className="absolute top-3 left-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                      offer.active ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {offer.active ? 'نشط' : 'متوقف'}
                  </span>
                </div>
                <div className="absolute bottom-3 right-4 left-4">
                  <span className="text-[10px] text-pink-300 font-bold">
                    {store ? store.nameAr : 'جميع الأقسام'}
                  </span>
                  <h3 className="text-sm font-black text-white mt-0.5">{offer.title}</h3>
                </div>
              </div>

              <div className="p-3.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-400 font-mono text-[11px]">
                  {offer.startDate} → {offer.endDate}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleActive(offer)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                      offer.active
                        ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                        : 'bg-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {offer.active ? 'تعطيل' : 'تفعيل'}
                  </button>
                  <button
                    onClick={() => openEdit(offer)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                    title="تعديل"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(offer.id)}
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

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl bg-zinc-900 border border-zinc-700 rounded-3xl p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white">
                {editingOffer ? 'تعديل إعلان العرض' : 'إضافة إعلان عرض أفقي جديد'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1 font-bold">عنوان العرض الإعلاني *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: تخفيضات نهاية الأسبوع على العطور والفيب"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">القسم المستهدف</label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value as StoreId | '')}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                >
                  <option value="">كل الأقسام</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">نوع العرض</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as Offer['type'])}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                >
                  <option value="flash_sale">عرض خاطف</option>
                  <option value="bundle">باقة توفير</option>
                  <option value="category">تخفيض تصنيف</option>
                  <option value="store">عرض قسم خاص</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">نسبة الخصم %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">نص الشارة</label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">تاريخ البداية</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1 font-bold">تاريخ الانتهاء</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white font-mono"
                />
              </div>
            </div>

            {/* Banner Image Upload + Presets */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-zinc-200 font-bold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-pink-400" />
                  <span>صورة بنر الإعلان (ترفع مباشرة أو اختر جاهزة)</span>
                </label>
                <label className="px-3 py-1.5 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-300 font-bold cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploading ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                  <input type="file" accept="image/*" onChange={handleUploadBanner} className="hidden" disabled={isUploading} />
                </label>
              </div>

              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300">
                <Ruler className="w-4 h-4 text-pink-400 shrink-0" />
                <span>
                  المقاس المطلوب للتصميم:{' '}
                  <strong className="text-white font-mono">1200 × 675 بكسل</strong>{' '}
                  (نسبة أفقية <span className="font-mono">16:9</span>)
                </span>
              </div>

              {bannerImage && (
                <div className="aspect-video max-h-40 w-full rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900">
                  <img src={bannerImage} alt="preview" className="w-full h-full object-cover" />
                </div>
              )}

              <input
                type="text"
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder="أو الصق رابط صورة البنر مباشرة..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono text-left text-[11px]"
              />

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {PRESET_BANNERS.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setBannerImage(url)}
                    className={`w-16 h-11 rounded-lg overflow-hidden border-2 shrink-0 ${
                      bannerImage === url ? 'border-pink-500' : 'border-zinc-800 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt={`preset-${idx}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-zinc-300 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-pink-500 w-4 h-4"
              />
              <span>إعلان نشط ومفعل بالصفحة الرئيسية</span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>حفظ العرض الإعلاني</span>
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
