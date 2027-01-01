/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Admin Aden Shipping Zones & Delivery Rates
 */

import React, { useState } from 'react';
import {
  MapPin,
  Truck,
  Plus,
  Edit2,
  Trash2,
  Store,
  Clock,
  Gift,
  X,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { ShippingZone } from '../../../types';

export const ShippingTab: React.FC = () => {
  const { settings, updateSettings, showToast, formatPrice, confirmAction } = useApp();
  const { can } = useAuth();
  const zones = settings.shippingZones || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<ShippingZone | null>(null);

  const [zoneName, setZoneName] = useState('');
  const [deliveryFee, setDeliveryFee] = useState<number>(2000);
  const [estimatedHours, setEstimatedHours] = useState('60 - 90 دقيقة');
  const [estimatedTimeText, setEstimatedTimeText] = useState('توصيل سريع بنفس اليوم');
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [zoneGroup, setZoneGroup] = useState<'aden' | 'governorate'>('aden');
  const [farzaName, setFarzaName] = useState('');
  const [filterGroup, setFilterGroup] = useState<'all' | 'aden' | 'governorate'>('all');

  // Global shipping settings states
  const [freeThreshold, setFreeThreshold] = useState<number>(settings.freeShippingThreshold || 50000);
  const [branchOrigin, setBranchOrigin] = useState<string>(settings.branchOrigin || 'اليمن - عدن - خور مكسر');

  if (!can('settings.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بتعديل مناطق ورسوم التوصيل</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingZone(null);
    setZoneName('');
    setDeliveryFee(filterGroup === 'governorate' ? 7000 : 2000);
    setEstimatedHours(filterGroup === 'governorate' ? '1 - 2 يوم عمل' : '60 - 90 دقيقة');
    setEstimatedTimeText(filterGroup === 'governorate' ? 'شحن عبر الفرزة المعتمدة' : 'توصيل سريع مباشر');
    setSortOrder(zones.length + 1);
    setIsActive(true);
    setNotes('');
    setZoneGroup(filterGroup === 'governorate' ? 'governorate' : 'aden');
    setFarzaName('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (zone: ShippingZone) => {
    setEditingZone(zone);
    setZoneName(zone.zoneName);
    setDeliveryFee(zone.deliveryFee);
    setEstimatedHours(zone.estimatedHours);
    setEstimatedTimeText(zone.estimatedTimeText || '');
    setSortOrder(zone.sortOrder || 1);
    setIsActive(zone.isActive);
    setNotes(zone.notes || '');
    setZoneGroup(zone.zoneGroup === 'governorate' ? 'governorate' : 'aden');
    setFarzaName(zone.farzaName || '');
    setIsModalOpen(true);
  };

  const handleSaveZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم المنطقة' });
      return;
    }

    let updatedZones: ShippingZone[];

    if (editingZone) {
      updatedZones = zones.map((z) =>
        z.id === editingZone.id
          ? {
              ...z,
              zoneName: zoneName.trim(),
              deliveryFee: Number(deliveryFee) || 0,
              estimatedHours: estimatedHours.trim(),
              estimatedTimeText: estimatedTimeText.trim() || undefined,
              sortOrder,
              isActive,
              notes: notes.trim() || undefined,
              zoneGroup,
              farzaName: farzaName.trim() || undefined,
            }
          : z
      );
    } else {
      const newZone: ShippingZone = {
        id: `sz-${Date.now()}`,
        zoneName: zoneName.trim(),
        deliveryFee: Number(deliveryFee) || 0,
        currency: 'ر.ي',
        estimatedHours: estimatedHours.trim(),
        estimatedTimeText: estimatedTimeText.trim() || undefined,
        sortOrder,
        isActive,
        notes: notes.trim() || undefined,
        zoneGroup,
        farzaName: farzaName.trim() || undefined,
      };
      updatedZones = [...zones, newZone];
    }

    updatedZones.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    updateSettings({
      ...settings,
      shippingZones: updatedZones,
    });

    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: editingZone ? 'تم تحديث منطقة التوصيل' : 'تمت إضافة منطقة التوصيل',
    });
  };

  const handleDeleteZone = (zoneId: string) => {
    confirmAction({
      title: 'حذف منطقة توصيل',
      message: 'هل أنت متأكد من حذف هذه المنطقة؟',
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        const filtered = zones.filter((z) => z.id !== zoneId);
        updateSettings({
          ...settings,
          shippingZones: filtered,
        });
        showToast({ type: 'info', title: 'تم حذف منطقة التوصيل' });
      },
    });
  };

  const handleToggleActive = (zoneId: string) => {
    const updated = zones.map((z) =>
      z.id === zoneId ? { ...z, isActive: !z.isActive } : z
    );
    updateSettings({
      ...settings,
      shippingZones: updated,
    });
  };

  const handleSaveGlobalShipping = () => {
    updateSettings({
      ...settings,
      freeShippingThreshold: Number(freeThreshold) || 50000,
      branchOrigin: branchOrigin.trim() || 'اليمن - عدن - خور مكسر',
    });
    showToast({ type: 'success', title: 'تم حفظ إعدادات الشحن العامة' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-pink-500" />
            <span>مناطق ورسوم التوصيل (عدن والمحافظات اليمنية)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إدارة توصيل مديريات عدن والشحن لجميع المحافظات اليمنية برسوم الفرزات المعتمدة
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة منطقة شحن جديدة</span>
        </button>
      </div>

      {/* Global Shipping Settings Card */}
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-5 space-y-4">
        <h3 className="font-bold text-sm text-white flex items-center gap-2">
          <Store className="w-4 h-4 text-pink-400" />
          <span>إعدادات الشحن ونقطة الانطلاق</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">نقطة انطلاق الشحنات:</label>
            <input
              type="text"
              value={branchOrigin}
              onChange={(e) => setBranchOrigin(e.target.value)}
              placeholder="اليمن - عدن - خور مكسر"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label className="block text-zinc-400 mb-1 flex items-center justify-between">
              <span>حد التوصيل المجاني (ريال يمني):</span>
              <span className="text-pink-400 font-bold">{formatPrice(freeThreshold)}</span>
            </label>
            <input
              type="number"
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(parseFloat(e.target.value) || 0)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
            />
            <p className="text-[10px] text-zinc-500 mt-1">الطلبات التي تتجاوز هذا المبلغ تحصل على توصيل مجاني تلقائيًا</p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleSaveGlobalShipping}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-pink-400 font-bold text-xs border border-zinc-700 transition"
          >
            حفظ إعدادات نقطة الانطلاق
          </button>
        </div>
      </div>

      {/* Filter Tabs: All / Aden / Yemeni Governorates */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all' as const, label: `الكل (${zones.length})` },
          {
            id: 'aden' as const,
            label: `مديريات عدن (${zones.filter((z) => z.zoneGroup !== 'governorate').length})`,
          },
          {
            id: 'governorate' as const,
            label: `المحافظات والفرزات (${zones.filter((z) => z.zoneGroup === 'governorate').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterGroup(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              filterGroup === tab.id
                ? 'bg-pink-600 text-white border-pink-500 shadow'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-pink-500/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Zones Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {zones
          .filter((z) =>
            filterGroup === 'all'
              ? true
              : filterGroup === 'governorate'
              ? z.zoneGroup === 'governorate'
              : z.zoneGroup !== 'governorate'
          )
          .map((zone) => (
          <div
            key={zone.id}
            className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 transition ${
              zone.isActive
                ? 'bg-zinc-900 border-zinc-800'
                : 'bg-zinc-900/40 border-zinc-800/50 opacity-60'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white">{zone.zoneName}</h3>
                    <span className="text-[10px] text-zinc-400">الترتيب: {zone.sortOrder || 0}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleActive(zone.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                    zone.isActive
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  }`}
                >
                  {zone.isActive ? 'مفعّلة' : 'معطّلة'}
                </button>
              </div>

              {/* Fee & Timing */}
              <div className="mt-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 block">رسوم التوصيل:</span>
                  <span className="text-base font-black text-pink-400 tabular-nums">
                    {zone.deliveryFee === 0 ? 'مجاناً' : `${zone.deliveryFee.toLocaleString('ar-YE')} ر.ي`}
                  </span>
                </div>

                <div className="text-left">
                  <span className="text-[10px] text-zinc-400 block">الوقت المتوقع:</span>
                  <span className="text-xs font-bold text-zinc-300 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-pink-400" />
                    <span>{zone.estimatedHours}</span>
                  </span>
                </div>
              </div>

              {zone.farzaName && (
                <p className="text-[11px] font-bold text-amber-300 mt-2">
                  الفرزة / النقل: {zone.farzaName}
                </p>
              )}

              {zone.estimatedTimeText && (
                <p className="text-[11px] text-zinc-400 mt-1.5">
                  ⏱ {zone.estimatedTimeText}
                </p>
              )}

              {zone.notes && (
                <p className="text-[10px] text-zinc-500 mt-1">
                  ملاحظة: {zone.notes}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <button
                onClick={() => handleOpenEdit(zone)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>

              <button
                onClick={() => handleDeleteZone(zone.id)}
                className="p-1.5 rounded-lg bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border border-rose-500/20 transition"
                title="حذف المنطقة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Zone Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MapPin className="w-5 h-5 text-pink-500" />
                <span>{editingZone ? 'تعديل منطقة التوصيل' : 'إضافة منطقة توصيل جديدة في عدن'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveZone} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">تصنيف المنطقة</label>
                  <select
                    value={zoneGroup}
                    onChange={(e) => setZoneGroup(e.target.value as 'aden' | 'governorate')}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="aden">داخل عدن (مندوب / فرع)</option>
                    <option value="governorate">محافظة (فرزة معتمدة)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">اسم الفرزة / النقل (اختياري)</label>
                  <input
                    type="text"
                    value={farzaName}
                    onChange={(e) => setFarzaName(e.target.value)}
                    placeholder="مثال: فرزة حضرموت — النقل الجماعي"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">اسم المنطقة / المديرية / المحافظة *</label>
                <input
                  type="text"
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="مثال: خور مكسر، تعز، صنعاء، المكلا..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">رسوم التوصيل (ريال يمني)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(parseFloat(e.target.value) || 0)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
                  />
                  <span className="text-[10px] text-zinc-500">أدخل 0 للتوصيل المجاني</span>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">المدة المتوقعة</label>
                  <input
                    type="text"
                    value={estimatedHours}
                    onChange={(e) => setEstimatedHours(e.target.value)}
                    placeholder="مثال: 30 - 45 دقيقة"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">وصف وقت الوصول (اختياري)</label>
                <input
                  type="text"
                  value={estimatedTimeText}
                  onChange={(e) => setEstimatedTimeText(e.target.value)}
                  placeholder="مثال: توصيل فوري مباشر من فرع خور مكسر"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ترتيب الظهور في القائمة</label>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات إضافية (اختياري)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: التوصيل متوفر طوال أيام الأسبوع..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="zone-active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-pink-500 focus:ring-pink-500 bg-zinc-800 border-zinc-700"
                />
                <label htmlFor="zone-active" className="text-zinc-300 font-medium">
                  تفعيل هذه المنطقة للعملاء في السلة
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
                  حفظ المنطقة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
