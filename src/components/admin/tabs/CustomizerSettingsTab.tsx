/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Unified Store Customizer & Settings
 */

import React, { useState } from 'react';
import {
  Settings,
  Store,
  Phone,
  MessageCircle,
  Share2,
  FileText,
  Sparkles,
  Sun,
  Moon,
  Coins,
  RefreshCcw,
  Check,
  MapPin,
  Save,
  BellRing,
  Layers,
  Palette,
  Tag,
  Flame,
  Zap,
  Gift,
  Heart,
  ShieldAlert,
  Upload,
  Image as ImageIcon,
  Ruler,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { uploadMediaFile } from '../../../services/mediaService';
import { Store as StoreType, StoreId } from '../../../types';

export const CustomizerSettingsTab: React.FC = () => {
  const {
    settings,
    updateSettings,
    stores,
    updateStore,
    showToast,
    refreshData,
    themeMode,
    toggleThemeMode,
    activeCurrency,
    setActiveCurrency,
    confirmAction,
  } = useApp();
  const { can, realRole } = useAuth();

  const [form, setForm] = useState({ ...settings });
  const [activeSection, setActiveSection] = useState<'identity' | 'announcements' | 'popup' | 'footer' | 'departments' | 'theme' | 'currency'>('identity');
  const [selectedDeptId, setSelectedDeptId] = useState<StoreId>('shisha');
  const [isUploadingDeptCover, setIsUploadingDeptCover] = useState(false);
  const [deptForm, setDeptForm] = useState<Record<StoreId, StoreType>>(() => {
    const map: any = {};
    stores.forEach((s) => {
      map[s.id] = { ...s };
    });
    return map;
  });

  const handleDeptChange = (storeId: StoreId, key: keyof StoreType, value: any) => {
    setDeptForm((prev) => ({
      ...prev,
      [storeId]: {
        ...prev[storeId],
        [key]: value,
      },
    }));
  };

  const handleSaveDepartment = (storeId: StoreId) => {
    const target = deptForm[storeId];
    if (target) {
      updateStore(target);
      showToast({ type: 'success', title: `تم حفظ تعديلات قسم "${target.nameAr}" بنجاح` });
    }
  };

  const handleUploadDeptCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingDeptCover(true);
      const res = await uploadMediaFile(file, 'banners');
      handleDeptChange(selectedDeptId, 'coverImage', res.url);
      showToast({ type: 'success', title: 'تم رفع صورة غلاف القسم بنجاح' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'تعذر رفع الصورة',
        message: err instanceof Error ? err.message : 'حاول بصورة أخرى',
      });
    } finally {
      setIsUploadingDeptCover(false);
    }
  };

  const handleChange = (key: string, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleNestedSocialChange = (key: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: {
        ...(prev.socialLinks || {}),
        [key]: value,
      },
    }));
  };

  const handleNestedPopupChange = (key: string, value: any) => {
    setForm((prev) => ({
      ...prev,
      popupConfig: {
        ...(prev.popupConfig || {
          enabled: true,
          type: 'promo',
          title: '',
          message: '',
        }),
        [key]: value,
      },
    }));
  };

  const handleNestedRateChange = (currency: 'YER' | 'YER_OLD' | 'SAR' | 'USD', rate: number) => {
    setForm((prev) => ({
      ...prev,
      exchangeRates: {
        ...(prev.exchangeRates || { YER: 1, YER_OLD: 3.07, SAR: 430, USD: 1630 }),
        [currency]: rate,
      },
    }));
  };

  if (!can('settings.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بتعديل إعدادات وهوية المتجر</p>
      </div>
    );
  }

  const handleSaveAll = () => {
    if (!can('settings.manage')) return;
    updateSettings(form);
    showToast({ type: 'success', title: 'تم حفظ وتطبيق كافة الإعدادات على المنصة والمتجر' });
  };

  const handleResetDemoData = () => {
    if (realRole !== 'owner') {
      showToast({ type: 'error', title: 'غير مصرح', message: 'استعادة البيانات متاحة لمالك النظام فقط.' });
      return;
    }
    confirmAction({
      title: 'إعادة ضبط البيانات التجريبية',
      message: 'هل أنت متأكد من رغبتك في إعادة ضبط كامل البيانات وحذف العمليات التجريبية؟',
      confirmLabel: 'إعادة الضبط',
      variant: 'danger',
      onConfirm: () => {
        StorageService.resetDemoData();
        refreshData();
        showToast({ type: 'info', title: 'تمت استعادة البيانات الافتراضية بنجاح' });
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-pink-500" />
            <span>تخصيص وإعدادات عالم الباشا (عدن خور مكسر)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            التحكم في الهوية، الهيدر والفوتر، المحافظ الرقمية، البوب أب، الداكن والفاتح، والعملات
          </p>
        </div>

        <button
          onClick={handleSaveAll}
          className="px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/25 transition hover:scale-105 active:scale-95"
        >
          <Save className="w-4 h-4" />
          <span>حفظ وتطبيق التعديلات</span>
        </button>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-zinc-800 text-xs">
        {[
          { id: 'identity', label: 'الهوية والفرع', icon: Store },
          { id: 'announcements', label: 'شريط الإعلانات والهيدر', icon: BellRing },
          { id: 'popup', label: 'البوب أب الترويجي (Pop-up)', icon: Sparkles },
          { id: 'footer', label: 'الفوتر وروابط التواصل', icon: FileText },
          { id: 'departments', label: 'تخصيص الأقسام الـ 5', icon: Layers },
          { id: 'theme', label: 'المظهر والداكن/الفاتح', icon: Sun },
          { id: 'currency', label: 'العملات وأسعار الصرف', icon: Coins },
        ].map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-2 shrink-0 transition ${
                isCurrent
                  ? 'bg-pink-600 text-white shadow-md'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. IDENTITY & CONTACTS */}
      {activeSection === 'identity' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <Store className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">هوية المتجر وبيانات فرع خور مكسر - عدن</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">اسم العلامة التجارية (بالعربي) *</label>
              <input
                type="text"
                value={form.storeNameAr}
                onChange={(e) => handleChange('storeNameAr', e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-bold"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">اسم العلامة التجارية (بالإنجليزية)</label>
              <input
                type="text"
                value={form.storeNameEn}
                onChange={(e) => handleChange('storeNameEn', e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">الشعار النصي (Slogan)</label>
            <input
              type="text"
              value={form.sloganAr || ''}
              onChange={(e) => handleChange('sloganAr', e.target.value)}
              placeholder="مثال: عالمك المتكامل للشيشة الملكية والفيب والعطور والبوتيك والحيوانات"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">المدينة والمديرية</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.city || 'عدن'}
                  onChange={(e) => handleChange('city', e.target.value)}
                  placeholder="المدينة (عدن)"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={form.district || 'خور مكسر'}
                  onChange={(e) => handleChange('district', e.target.value)}
                  placeholder="المديرية (خور مكسر)"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">العنوان التفصيلي للفرع</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="اليمن - عدن - مديرية خور مكسر - بالقرب من..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">رقم خدمة العملاء (واتساب مباشر)</label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => handleChange('whatsapp', e.target.value)}
                placeholder="967777313313"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">رقم هاتف المحل / الاتصال</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+967 777 313 313"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">البريد الإلكتروني للفرع</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="care@albashaworld.com"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300">
            <Ruler className="w-4 h-4 text-pink-400 shrink-0" />
            <span>
              مقاس الشعار الرسمي للمصمم: <strong className="text-white font-mono">660 × 660 بكسل</strong> (نسبة 1:1 مربعة · صيغة PNG بخلفية شفافة بنسختين فاتحة وداكنة).
            </span>
          </div>
        </div>
      )}

      {/* 2. ANNOUNCEMENTS & HEADER */}
      {activeSection === 'announcements' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">إعدادات شريط الإعلانات العلوي (Marquee Bar)</h3>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-800/60 border border-zinc-700">
            <div>
              <span className="font-bold text-white block">إظهار شريط الإعلانات أعلى الصفحة</span>
              <span className="text-[11px] text-zinc-400">يعرض نص الإعلان ومحول العملات والتبديل بين الداكن والفاتح</span>
            </div>
            <input
              type="checkbox"
              checked={form.showHeaderAnnouncement !== false}
              onChange={(e) => handleChange('showHeaderAnnouncement', e.target.checked)}
              className="rounded text-pink-500 focus:ring-pink-500 w-4 h-4 bg-zinc-800 border-zinc-700"
            />
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">نص الإعلان العلوي المتحرك / الثابت</label>
            <textarea
              rows={3}
              value={form.headerAnnouncement || ''}
              onChange={(e) => handleChange('headerAnnouncement', e.target.value)}
              placeholder="مثال: 📍 فرعنا في عدن - خور مكسر | خدمة التوصيل متوفرة لجميع مديريات عدن | الدفع عبر كافة المحافظ الرقمية..."
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* 3. POPUP MODAL CONFIG */}
      {activeSection === 'popup' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">إعدادات البوب أب الترويجي وإعلانات الافتتاح (Pop-up Modal)</h3>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-800/60 border border-zinc-700">
            <div>
              <span className="font-bold text-white block">تفعيل البوب أب الترويجي لزوار المتجر</span>
              <span className="text-[11px] text-zinc-400">يظهر تلقائياً للزائر عند فتح المتجر لمرة واحدة في الجلسة</span>
            </div>
            <input
              type="checkbox"
              checked={form.popupConfig?.enabled !== false}
              onChange={(e) => handleNestedPopupChange('enabled', e.target.checked)}
              className="rounded text-pink-500 focus:ring-pink-500 w-4 h-4 bg-zinc-800 border-zinc-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">عنوان البوب أب الترويجي</label>
              <input
                type="text"
                value={form.popupConfig?.title || ''}
                onChange={(e) => handleNestedPopupChange('title', e.target.value)}
                placeholder="مثال: مرحبًا بكم في عالم الباشا - عدن خور مكسر"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-bold"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">الشارة الترويجية (Badge)</label>
              <input
                type="text"
                value={form.popupConfig?.badge || ''}
                onChange={(e) => handleNestedPopupChange('badge', e.target.value)}
                placeholder="مثال: فرع عدن - خور مكسر"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">نص الرسالة الترحيبية / العرض</label>
            <textarea
              rows={3}
              value={form.popupConfig?.message || ''}
              onChange={(e) => handleNestedPopupChange('message', e.target.value)}
              placeholder="يسرنا استقبال طلباتكم عبر المتجر الإلكتروني مع توصيل فوري لكافة مديريات عدن..."
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">كود الخصم الحصري المرفق</label>
              <input
                type="text"
                value={form.popupConfig?.discountCode || ''}
                onChange={(e) => handleNestedPopupChange('discountCode', e.target.value.toUpperCase())}
                placeholder="مثال: BASHA_ADEN"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-bold tracking-wider uppercase focus:outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">نص زر الإجراء</label>
              <input
                type="text"
                value={form.popupConfig?.actionText || ''}
                onChange={(e) => handleNestedPopupChange('actionText', e.target.value)}
                placeholder="مثال: ابدأ التسوق الفوري"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* 4. FOOTER & SOCIAL LINKS */}
      {activeSection === 'footer' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">إعدادات الفوتر وروابط التواصل الاجتماعي</h3>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">نبذة عن المتجر في الفوتر (About Us)</label>
            <textarea
              rows={3}
              value={form.footerAbout || ''}
              onChange={(e) => handleChange('footerAbout', e.target.value)}
              placeholder="منظومة تجارية متكاملة ورائدة في عدن..."
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">نص حقوق الملكية (Copyright)</label>
            <input
              type="text"
              value={form.footerCopyright || ''}
              onChange={(e) => handleChange('footerCopyright', e.target.value)}
              placeholder="© 2026 عالم الباشا (ALBASHA WORLD) - فرع عدن خور مكسر. جميع الحقوق محفوظة."
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <h4 className="font-bold text-white pt-2 border-t border-zinc-800 flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5 text-pink-400" />
            <span>روابط التواصل الاجتماعي الرسمية</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 mb-1">رابط فيسبوك (Facebook)</label>
              <input
                type="text"
                value={form.socialLinks?.facebook || ''}
                onChange={(e) => handleNestedSocialChange('facebook', e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">رابط انستقرام (Instagram)</label>
              <input
                type="text"
                value={form.socialLinks?.instagram || ''}
                onChange={(e) => handleNestedSocialChange('instagram', e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">رابط تيك توك (TikTok)</label>
              <input
                type="text"
                value={form.socialLinks?.tiktok || ''}
                onChange={(e) => handleNestedSocialChange('tiktok', e.target.value)}
                placeholder="https://tiktok.com/@..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">رابط تيليجرام (Telegram)</label>
              <input
                type="text"
                value={form.socialLinks?.telegram || ''}
                onChange={(e) => handleNestedSocialChange('telegram', e.target.value)}
                placeholder="https://t.me/..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
              />
            </div>
          </div>
        </div>
      )}

      {/* 5. DEPARTMENTS & STORES */}
      {activeSection === 'departments' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-6 text-xs max-w-4xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-pink-400" />
              <div>
                <h3 className="font-bold text-sm text-white">تخصيص الأقسام التجارية الخمسة (عالم الباشا)</h3>
                <p className="text-[11px] text-zinc-400">تخصيص الأسماء، الشارات الترويجية، الألوان، الصور والوصف لكل متجر متخصص</p>
              </div>
            </div>
          </div>

          {/* Department Selector Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {stores.map((s) => {
              const isSelected = selectedDeptId === s.id;
              const Icon = s.id === 'shisha' ? Flame : s.id === 'vape' ? Zap : s.id === 'perfume' ? Sparkles : s.id === 'boutique' ? Gift : Heart;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedDeptId(s.id)}
                  className={`p-3 rounded-2xl border text-right transition flex flex-col gap-1.5 ${
                    isSelected
                      ? 'border-pink-500 bg-pink-500/15 shadow-md shadow-pink-500/10'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-4 h-4" style={{ color: s.accentColor }} />
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: s.accentColor }}
                    />
                  </div>
                  <span className="font-bold text-white text-xs">{s.nameAr}</span>
                  <span className="text-[10px] text-zinc-400 truncate">{s.badge}</span>
                </button>
              );
            })}
          </div>

          {/* Form for Currently Selected Department */}
          {deptForm[selectedDeptId] && (() => {
            const currentDept = deptForm[selectedDeptId];
            return (
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-850 pb-3">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-pink-400" />
                    <span className="font-bold text-white text-sm">
                      تعديل بيانات: <span style={{ color: currentDept.accentColor }}>{currentDept.nameAr}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentDept.active !== false}
                        onChange={(e) => handleDeptChange(selectedDeptId, 'active', e.target.checked)}
                        className="rounded text-pink-500 focus:ring-pink-500 w-4 h-4 bg-zinc-800 border-zinc-700"
                      />
                      <span>القسم نشط</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => handleSaveDepartment(selectedDeptId)}
                      className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow transition flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>حفظ القسم</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-zinc-400 mb-1">اسم القسم (عربي) *</label>
                    <input
                      type="text"
                      value={currentDept.nameAr}
                      onChange={(e) => handleDeptChange(selectedDeptId, 'nameAr', e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1">اسم القسم (إنجليزي)</label>
                    <input
                      type="text"
                      value={currentDept.nameEn}
                      onChange={(e) => handleDeptChange(selectedDeptId, 'nameEn', e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-zinc-400 mb-1">الشارة الترويجية (Badge)</label>
                    <input
                      type="text"
                      value={currentDept.badge}
                      onChange={(e) => handleDeptChange(selectedDeptId, 'badge', e.target.value)}
                      placeholder="مثال: فخامة ملكية"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1">اللون الرئيسي المميز (Hex Code)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={currentDept.accentColor || '#d97706'}
                        onChange={(e) => handleDeptChange(selectedDeptId, 'accentColor', e.target.value)}
                        className="w-9 h-9 rounded-lg bg-transparent cursor-pointer border border-zinc-700 p-0.5"
                      />
                      <input
                        type="text"
                        value={currentDept.accentColor}
                        onChange={(e) => handleDeptChange(selectedDeptId, 'accentColor', e.target.value)}
                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">الشعار القصير (Tagline)</label>
                  <input
                    type="text"
                    value={currentDept.tagline}
                    onChange={(e) => handleDeptChange(selectedDeptId, 'tagline', e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">الوصف التفصيلي للقسم</label>
                  <textarea
                    rows={2}
                    value={currentDept.description}
                    onChange={(e) => handleDeptChange(selectedDeptId, 'description', e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white leading-relaxed"
                  />
                </div>

                <div className="space-y-2.5 p-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-zinc-200 font-bold flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-pink-400" />
                      <span>صورة غلاف القسم (Cover Image)</span>
                    </label>
                    <label className="px-3 py-1.5 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-300 font-bold cursor-pointer flex items-center gap-1.5 transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isUploadingDeptCover ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadDeptCover}
                        className="hidden"
                        disabled={isUploadingDeptCover}
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300">
                    <Ruler className="w-4 h-4 text-pink-400 shrink-0" />
                    <span>
                      المقاس المطلوب للتصميم:{' '}
                      <strong className="text-white font-mono">1200 × 900 بكسل</strong>{' '}
                      (نسبة أفقية <span className="font-mono">4:3</span>)
                    </span>
                  </div>

                  {currentDept.coverImage && (
                    <div className="aspect-[4/3] max-h-40 w-full rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950">
                      <img
                        src={currentDept.coverImage}
                        alt={currentDept.nameAr}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <input
                    type="text"
                    value={currentDept.coverImage}
                    onChange={(e) => handleDeptChange(selectedDeptId, 'coverImage', e.target.value)}
                    placeholder="أو الصق رابط صورة الغلاف مباشرة..."
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left text-[11px]"
                  />
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 6. THEME & MODE */}
      {activeSection === 'theme' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <Sun className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">المظهر العام: الوضع الداكن والفاتح (Dark / Light Theme)</h3>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
                {themeMode === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </div>
              <div>
                <span className="font-bold text-sm text-white block">
                  الوضع الحالي للمنصة: {themeMode === 'dark' ? 'الوضع الداكن الفاخر (Dark)' : 'الوضع الفاتح المشرق (Light)'}
                </span>
                <span className="text-[11px] text-zinc-400">
                  يمكن التبديل الفوري بنقرة واحدة، كما يمكن للعملاء التبديل من شريط الهيدر
                </span>
              </div>
            </div>

            <button
              onClick={toggleThemeMode}
              className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow transition flex items-center gap-1.5"
            >
              {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>تبديل إلى {themeMode === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. CURRENCIES & EXCHANGE RATES */}
      {activeSection === 'currency' && (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 text-xs max-w-3xl">
          <div className="border-b border-zinc-800 pb-3 flex items-center gap-2">
            <Coins className="w-4 h-4 text-pink-400" />
            <h3 className="font-bold text-sm text-white">العملات وأسعار الصرف (عدن)</h3>
          </div>

          <p className="text-zinc-400 leading-relaxed">
            العملة الأساسية لمتجر خور مكسر هي <strong>الريال اليمني الجديد (عدن)</strong>، مع تحويل فوري ودقيق للريال اليمني القديم والريال السعودي والدولار الأمريكي حسب أسعار الصرف المحددة هنا:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="font-bold text-white block">الريال اليمني الجديد (YER — عدن):</span>
              <input
                type="number"
                disabled
                value={1}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-zinc-400 font-mono"
              />
              <span className="text-[10px] text-emerald-400">العملة الأساسية (المرجع)</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="font-bold text-white block">سعر صرف الريال اليمني القديم (YER_OLD):</span>
              <input
                type="number"
                step="0.01"
                min="0.1"
                value={form.exchangeRates?.YER_OLD ?? 3.07}
                onChange={(e) => handleNestedRateChange('YER_OLD', parseFloat(e.target.value) || 3.07)}
                placeholder="3.07"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-amber-400 font-mono font-bold focus:outline-none focus:border-pink-500"
              />
              <span className="text-[10px] text-zinc-400 block">
                1 ريال قديم = {form.exchangeRates?.YER_OLD ?? 3.07} ريال جديد
                {` · يعادل تقريباً ${Math.round((form.exchangeRates?.SAR || 430) / (form.exchangeRates?.YER_OLD || 3.07))} ر.ي قديم / ر.س`}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="font-bold text-white block">سعر صرف الريال السعودي (SAR):</span>
              <input
                type="number"
                value={form.exchangeRates?.SAR || 430}
                onChange={(e) => handleNestedRateChange('SAR', parseFloat(e.target.value) || 430)}
                placeholder="430"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-bold focus:outline-none focus:border-pink-500"
              />
              <span className="text-[10px] text-zinc-400">1 ريال سعودي = {form.exchangeRates?.SAR || 430} ريال يمني جديد</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="font-bold text-white block">سعر صرف الدولار (USD):</span>
              <input
                type="number"
                value={form.exchangeRates?.USD || 1630}
                onChange={(e) => handleNestedRateChange('USD', parseFloat(e.target.value) || 1630)}
                placeholder="1630"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-bold focus:outline-none focus:border-pink-500"
              />
              <span className="text-[10px] text-zinc-400">1 دولار = {form.exchangeRates?.USD || 1630} ريال يمني جديد</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="font-bold text-zinc-300">العملة الافتراضية لعرض الأسعار للعملاء:</span>
            <div className="flex flex-wrap items-center gap-2">
              {(['YER', 'YER_OLD', 'SAR', 'USD'] as const).map((curr) => {
                const isSelected = (form.activeCurrency || activeCurrency) === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, activeCurrency: curr }));
                      setActiveCurrency(curr);
                    }}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      isSelected
                        ? 'bg-pink-600 text-white shadow'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {curr === 'YER'
                      ? 'ريال يمني جديد (ر.ي)'
                      : curr === 'YER_OLD'
                      ? 'ريال يمني قديم'
                      : curr === 'SAR'
                      ? 'الريال السعودي (ر.س)'
                      : 'الدولار ($)'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Reset Operations Button (Owner only) */}
      {realRole === 'owner' && (
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-zinc-300 block">إعادة ضبط واستعادة البيانات:</span>
            <span className="text-[11px] text-zinc-500">استعادة الإعدادات والمنتجات الافتراضية وحذف العمليات التجريبية</span>
          </div>
          <button
            onClick={handleResetDemoData}
            className="px-3.5 py-2 rounded-xl bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 border border-rose-500/40 font-bold transition flex items-center gap-1.5"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            <span>استعادة الحالة الافتراضية</span>
          </button>
        </div>
      )}
    </div>
  );
};
