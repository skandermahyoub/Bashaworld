/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Coupons, Discounts & Promotional Offers Management
 */

import React, { useState, useMemo } from 'react';
import {
  Tag,
  Plus,
  Search,
  Copy,
  Check,
  Edit2,
  Trash2,
  X,
  Calendar,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Coupon } from '../../../types';

export const CouponsTab: React.FC = () => {
  const { refreshCounter, refreshData, showToast, formatPrice, confirmAction } = useApp();
  const { can } = useAuth();
  const coupons = useMemo(() => StorageService.getCoupons(), [refreshCounter]);

  const canManageCoupons = can('coupons.manage');

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);

  const [form, setForm] = useState<Partial<Coupon>>({
    code: '',
    discountType: 'percentage',
    discountValue: 10,
    minOrder: 0,
    maxDiscount: 10000,
    active: true,
    applicableStores: [],
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
  });

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => c.code.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [coupons, searchQuery]);

  if (!can('coupons.view') && !canManageCoupons) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بعرض الكوبونات والعروض</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    if (!canManageCoupons) return;
    setForm({
      code: '',
      discountType: 'percentage',
      discountValue: 15,
      minOrder: 5000,
      maxDiscount: 20000,
      active: true,
      applicableStores: [],
      endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    });
    setSelectedCoupon(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (c: Coupon) => {
    if (!canManageCoupons) return;
    setForm({ ...c });
    setSelectedCoupon(c);
    setIsModalOpen(true);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    showToast({ type: 'info', title: `تم نسخ كود الخصم: ${code}` });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCoupons) return;
    if (!form.code?.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال كود الكوبون' });
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const defaultEnd = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

    const couponToSave: Coupon = {
      id: selectedCoupon ? selectedCoupon.id : `cp-${Date.now()}`,
      code: form.code.trim().toUpperCase(),
      discountType: form.discountType || 'percentage',
      discountValue: Number(form.discountValue) || 10,
      minOrder: Number(form.minOrder) || 0,
      maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
      startDate: selectedCoupon?.startDate || todayStr,
      endDate: form.endDate || defaultEnd,
      usageLimit: selectedCoupon?.usageLimit || 500,
      timesUsed: selectedCoupon ? selectedCoupon.timesUsed : 0,
      active: form.active !== false,
      applicableStores: form.applicableStores || [],
    };

    StorageService.saveCoupon(couponToSave);
    refreshData();
    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: selectedCoupon ? 'تم تحديث الكوبون بنجاح' : 'تم إنشاء كوبون الخصم بنجاح',
    });
  };

  const handleDelete = (id: string, code: string) => {
    if (!canManageCoupons) return;
    confirmAction({
      title: 'حذف كوبون الخصم',
      message: `هل أنت متأكد من حذف كوبون الخصم "${code}"؟`,
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteCoupon(id);
        refreshData();
        showToast({ type: 'info', title: `تم حذف الكوبون "${code}"` });
      },
    });
  };

  const handleToggleActive = (c: Coupon) => {
    if (!canManageCoupons) return;
    const updated = { ...c, active: !c.active };
    StorageService.saveCoupon(updated);
    refreshData();
    showToast({
      type: 'info',
      title: updated.active ? `تم تفعيل الكوبون "${c.code}"` : `تم تعطيل الكوبون "${c.code}"`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Tag className="w-6 h-6 text-pink-400" />
            <span>إدارة الكوبونات والخصومات (Coupons & Offers)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إنشاء وتعديل أكواد الخصم الترويجية، تحديد الحد الأدنى للطلب، وربطها بالأقسام
          </p>
        </div>

        {canManageCoupons && (
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء كوبون خصم جديد</span>
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي الكوبونات</span>
          <span className="text-xl font-black text-white font-mono">{coupons.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">الكوبونات النشطة</span>
          <span className="text-xl font-black text-emerald-400 font-mono">
            {coupons.filter((c) => c.active).length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">مرات الاستخدام الإجمالية</span>
          <span className="text-xl font-black text-pink-400 font-mono">
            {coupons.reduce((sum, c) => sum + (c.timesUsed || 0), 0)}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">أعلى نسبة خصم</span>
          <span className="text-xl font-black text-purple-400 font-mono">
            {Math.max(...coupons.filter(c => c.discountType === 'percentage').map(c => c.discountValue), 0)}%
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative bg-zinc-900 p-3 rounded-2xl border border-zinc-800">
        <Search className="w-4 h-4 text-zinc-400 absolute right-6 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث بكود الكوبون..."
          className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500 font-mono uppercase"
        />
      </div>

      {/* Coupons Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCoupons.length === 0 ? (
          <div className="col-span-full py-12 text-center text-zinc-500 bg-zinc-900 rounded-2xl border border-zinc-800">
            لا توجد كوبونات مطابقة
          </div>
        ) : (
          filteredCoupons.map((c) => {
            const isPercent = c.discountType === 'percentage';

            return (
              <div
                key={c.id}
                className={`p-5 rounded-3xl bg-zinc-900 border transition flex flex-col justify-between space-y-4 ${
                  c.active ? 'border-zinc-800 hover:border-pink-500/40' : 'border-zinc-850 opacity-60'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-pink-400 text-sm tracking-wider bg-zinc-950 px-3 py-1 rounded-xl border border-zinc-800">
                        {c.code}
                      </span>
                      <button
                        onClick={() => handleCopy(c.code)}
                        className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                        title="نسخ الكود"
                      >
                        {copiedCode === c.code ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {canManageCoupons && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id, c.code)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Value badge */}
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">قيمة الخصم الممنوح:</span>
                      <span className="text-xl font-black text-white font-mono">
                        {isPercent ? `${c.discountValue}%` : c.discountType === 'free_shipping' ? 'توصيل مجاني' : formatPrice(c.discountValue)}
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        c.active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {c.active ? 'نشط وفعال' : 'معطل مؤقتاً'}
                    </span>
                  </div>

                  {/* Conditions */}
                  <div className="text-xs space-y-1 text-zinc-400">
                    {c.minOrder > 0 && (
                      <p>
                        الحد الأدنى للطلب: <strong className="text-zinc-200">{formatPrice(c.minOrder)}</strong>
                      </p>
                    )}
                    {c.maxDiscount && (
                      <p>
                        سقف الخصم الأقصى: <strong className="text-zinc-200">{formatPrice(c.maxDiscount)}</strong>
                      </p>
                    )}
                    {c.endDate && (
                      <p className="flex items-center gap-1 text-[11px]">
                        <Calendar className="w-3 h-3 text-pink-400" />
                        <span>ينتهي في: {c.endDate}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer Switch */}
                <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-zinc-500">استخدم: {c.timesUsed || 0} مرات</span>
                  {canManageCoupons && (
                    <button
                      onClick={() => handleToggleActive(c)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold transition ${
                        c.active
                          ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                      }`}
                    >
                      {c.active ? 'تعطيل الكوبون' : 'تفعيل الكوبون'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Coupon Modal */}
      {isModalOpen && canManageCoupons && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">
                  {selectedCoupon ? 'تعديل كوبون الخصم' : 'إنشاء كوبون خصم جديد'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">كود الكوبون (بالإنجليزية) *</label>
                <input
                  type="text"
                  required
                  value={form.code || ''}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="مثال: BASHA20 أو ADEN10"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-pink-400 font-mono font-black text-sm uppercase tracking-wider focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">نوع الخصم</label>
                  <select
                    value={form.discountType || 'percentage'}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value as Coupon['discountType'] })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    <option value="percentage">نسبة مئوية (%)</option>
                    <option value="fixed">مبلغ مالي ثابت (ر.ي)</option>
                    <option value="free_shipping">توصيل مجاني</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">
                    قيمة الخصم {form.discountType === 'percentage' ? '(%)' : '(ر.ي)'} *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.discountValue || 10}
                    onChange={(e) => setForm({ ...form, discountValue: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">الحد الأدنى للطلب (ر.ي)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.minOrder || 0}
                    onChange={(e) => setForm({ ...form, minOrder: parseFloat(e.target.value) || 0 })}
                    placeholder="0 = بدون حد"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">الحد الأقصى للخصم (ر.ي)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.maxDiscount || ''}
                    onChange={(e) =>
                      setForm({ ...form, maxDiscount: e.target.value ? parseFloat(e.target.value) : undefined })
                    }
                    placeholder="سقف الخصم"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">تاريخ انتهاء الصلاحية</label>
                <input
                  type="date"
                  value={form.endDate || ''}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="font-bold text-white">تفعيل الكوبون فور الحفظ:</span>
                <input
                  type="checkbox"
                  checked={form.active !== false}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded text-pink-500 focus:ring-pink-500 w-4 h-4 bg-zinc-800 border-zinc-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold shadow-lg shadow-pink-500/20"
                >
                  {selectedCoupon ? 'حفظ التعديلات' : 'إنشاء الكوبون'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
