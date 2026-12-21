/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Suppliers & Vendors Management
 */

import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Edit2,
  Trash2,
  X,
  MessageCircle,
  Receipt,
  DollarSign,
  Package,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Supplier, StoreId, PurchaseOrder } from '../../../types';

export const SuppliersTab: React.FC = () => {
  const { refreshCounter, refreshData, showToast, formatPrice, stores, confirmAction } = useApp();
  const { can } = useAuth();
  const suppliers = useMemo(() => StorageService.getSuppliers(), [refreshCounter]);
  const purchaseOrders = useMemo(() => StorageService.getPurchaseOrders(), [refreshCounter]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [form, setForm] = useState<Partial<Supplier>>({
    name: '',
    company: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: 'اليمن - عدن',
    categories: ['shisha', 'vape', 'perfume', 'boutique', 'pets'],
    paymentTerms: 'نقداً عند الاستلام',
    active: true,
    notes: '',
  });

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s: Supplier) => {
      return (
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.company && s.company.toLowerCase().includes(searchQuery.toLowerCase())) ||
        s.phone.includes(searchQuery) ||
        (s.email && s.email.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    });
  }, [suppliers, searchQuery]);

  if (!can('admin.access')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإدارة الموردين</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setForm({
      name: '',
      company: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: 'اليمن - عدن',
      categories: ['shisha', 'vape', 'perfume', 'boutique', 'pets'],
      paymentTerms: 'نقداً عند الاستلام',
      active: true,
      notes: '',
    });
    setSelectedSupplier(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (sup: Supplier) => {
    setForm({ ...sup });
    setSelectedSupplier(sup);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim() || !form.phone?.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم المورد ورقم الهاتف' });
      return;
    }

    const supToSave: Supplier = {
      id: selectedSupplier ? selectedSupplier.id : `sup-${Date.now()}`,
      name: form.name.trim(),
      company: form.company?.trim() || form.name.trim(),
      contactPerson: form.contactPerson?.trim() || form.name.trim(),
      phone: form.phone.trim(),
      email: form.email?.trim() || '',
      address: form.address?.trim() || '',
      categories: form.categories && form.categories.length > 0 ? form.categories : ['shisha', 'vape', 'perfume', 'boutique', 'pets'],
      paymentTerms: form.paymentTerms?.trim() || 'نقداً',
      active: form.active ?? true,
      notes: form.notes?.trim(),
    };

    StorageService.saveSupplier(supToSave);
    refreshData();
    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: selectedSupplier ? 'تم تحديث بيانات المورد' : 'تمت إضافة المورد بنجاح',
    });
  };

  const handleDelete = (id: string, name: string) => {
    confirmAction({
      title: 'حذف مورد',
      message: `هل أنت متأكد من حذف المورد "${name}"؟`,
      confirmLabel: 'حذف المورد',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteSupplier(id);
        refreshData();
        showToast({ type: 'info', title: `تم حذف المورد "${name}"` });
      },
    });
  };

  const toggleStoreCategory = (storeId: StoreId) => {
    const current = form.categories || [];
    if (current.includes(storeId)) {
      setForm({ ...form, categories: current.filter((s: string) => s !== storeId) });
    } else {
      setForm({ ...form, categories: [...current, storeId] });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-pink-400" />
            <span>إدارة الموردين والشركات (Suppliers)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            سجل الموردين المعتمدين، بيانات الاتصال، الأقسام المغذاة، والمستحقات
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مورد جديد</span>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي الموردين</span>
          <span className="text-xl font-black text-white font-mono">{suppliers.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">أوامر التوريد النشطة</span>
          <span className="text-xl font-black text-cyan-400 font-mono">
            {purchaseOrders.filter((p: PurchaseOrder) => p.status !== 'received').length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي المشتريات المنجزة</span>
          <span className="text-xl font-black text-emerald-400 font-mono">
            {formatPrice(
              purchaseOrders
                .filter((p: PurchaseOrder) => p.status === 'received')
                .reduce((sum: number, p: PurchaseOrder) => sum + (p.totalCost || 0), 0)
            )}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">عدد الأقسام المغذاة</span>
          <span className="text-xl font-black text-pink-400 font-mono">5 أقسام</span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative bg-zinc-900 p-3 rounded-2xl border border-zinc-800">
        <Search className="w-4 h-4 text-zinc-400 absolute right-6 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث باسم المورد، اسم الشركة، رقم الهاتف أو البريد..."
          className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
        />
      </div>

      {/* Suppliers Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSuppliers.length === 0 ? (
          <div className="col-span-full py-12 text-center text-zinc-500 bg-zinc-900 rounded-2xl border border-zinc-800">
            لا يوجد موردين مطابقين للبحث
          </div>
        ) : (
          filteredSuppliers.map((sup: Supplier) => {
            const cleanPhone = sup.phone.replace(/\D/g, '');
            const supOrders = purchaseOrders.filter((po: PurchaseOrder) => po.supplierId === sup.id);
            const totalSpentOnSup = supOrders.reduce((sum: number, po: PurchaseOrder) => sum + (po.totalCost || 0), 0);

            return (
              <div
                key={sup.id}
                className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-white text-base">{sup.name}</h3>
                      <p className="text-xs text-pink-400 font-semibold">{sup.company}</p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(sup)}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
                        title="تعديل المورد"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(sup.id, sup.name)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                        title="حذف المورد"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-1.5 text-xs text-zinc-300 bg-zinc-950 p-3 rounded-2xl border border-zinc-850">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-zinc-400">
                        <Phone className="w-3.5 h-3.5 text-pink-400" />
                        الهاتف:
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{sup.phone}</span>
                        <a
                          href={`https://wa.me/${cleanPhone.startsWith('967') ? cleanPhone : '967' + cleanPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 rounded-md bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/30"
                          title="واتساب مباشر"
                        >
                          <MessageCircle className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {sup.email && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-zinc-400">
                          <Mail className="w-3.5 h-3.5 text-pink-400" />
                          الإيميل:
                        </span>
                        <span className="font-mono text-zinc-300 text-[11px] truncate max-w-[150px]">
                          {sup.email}
                        </span>
                      </div>
                    )}

                    {sup.address && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-zinc-400">
                          <MapPin className="w-3.5 h-3.5 text-pink-400" />
                          العنوان:
                        </span>
                        <span className="text-zinc-300 text-[11px]">{sup.address}</span>
                      </div>
                    )}
                  </div>

                  {/* Supplied Departments */}
                  <div>
                    <span className="text-[10px] text-zinc-400 block mb-1.5 font-bold">الأقسام المغذاة:</span>
                    <div className="flex flex-wrap gap-1">
                      {sup.categories?.map((stId: string) => {
                        const storeObj = stores.find((s) => s.id === stId);
                        return (
                          <span
                            key={stId}
                            className="px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-300 text-[10px] font-bold border border-zinc-700"
                          >
                            {storeObj ? storeObj.nameAr : stId}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer stats */}
                <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-500 block">أوامر التوريد:</span>
                    <span className="font-bold text-white font-mono">{supOrders.length} أوامر</span>
                  </div>
                  <div className="text-left">
                    <span className="text-[10px] text-zinc-500 block">إجمالي المشتريات:</span>
                    <span className="font-bold text-pink-400 font-mono">{formatPrice(totalSpentOnSup)}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Supplier Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">
                  {selectedSupplier ? 'تعديل بيانات المورد' : 'إضافة مورد / شركة جديدة'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">اسم المورد / المسؤول *</label>
                  <input
                    type="text"
                    required
                    value={form.name || ''}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="اسم المورد أو مندوب المبيعات"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">اسم الشركة / المؤسسة</label>
                  <input
                    type="text"
                    value={form.company || ''}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="مثال: مؤسسة الدخان العربي، وكالة باريس..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">رقم الهاتف / واتساب *</label>
                  <input
                    type="tel"
                    required
                    value={form.phone || ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="777XXXXXX أو +967..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">البريد الإلكتروني (اختياري)</label>
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="supplier@company.com"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">عنوان المورد ومقره</label>
                <input
                  type="text"
                  value={form.address || ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="مثال: عدن - الشيخ عثمان، أو صنعاء، أو دبي..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              {/* Stores Category Checklist */}
              <div>
                <label className="block text-zinc-400 mb-1.5 font-bold">الأقسام التي يغذيها هذا المورد:</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {stores.map((s) => {
                    const isChecked = form.categories?.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleStoreCategory(s.id)}
                        className={`p-2 rounded-xl border text-right text-xs transition flex items-center justify-between ${
                          isChecked
                            ? 'bg-pink-500/15 border-pink-500 text-white font-bold'
                            : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        <span>{s.nameAr}</span>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          readOnly
                          className="rounded text-pink-500 focus:ring-0 w-3.5 h-3.5 bg-zinc-800 border-zinc-600 pointer-events-none"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات وشروط التوريد</label>
                <textarea
                  rows={2}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="شروط الدفع، فترات التوريد، التخفيضات الخاصة..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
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
                  {selectedSupplier ? 'حفظ التعديلات' : 'إضافة المورد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
