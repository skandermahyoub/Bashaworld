/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Multi-Branch Warehouses & Inter-Branch Stock Transfers
 */

import React, { useState, useMemo } from 'react';
import {
  Building2,
  ArrowLeftRight,
  Plus,
  CheckCircle2,
  Package,
  MapPin,
  Phone,
  X,
  ShieldAlert,
  Clock,
  Trash2,
  Power,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Branch } from '../../../types';

export const BranchesTab: React.FC = () => {
  const { refreshCounter, refreshData, showToast, currentUser, confirmAction } = useApp();
  const { can, userProfile } = useAuth();

  const branches = useMemo(() => StorageService.getBranches(), [refreshCounter]);
  const transfers = useMemo(() => StorageService.getStockTransfers(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const canManageBranches = can('inventory.adjust') || can('settings.manage');

  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchCity, setBranchCity] = useState('عدن');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [fromBranchId, setFromBranchId] = useState(branches[0]?.id || 'branch-khor');
  const [toBranchId, setToBranchId] = useState(branches[1]?.id || branches[0]?.id || '');
  const [transferProductId, setTransferProductId] = useState(products[0]?.id || '');
  const [transferQty, setTransferQty] = useState(5);
  const [transferNotes, setTransferNotes] = useState('');

  if (!can('inventory.view')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بالوصول إلى إدارة الفروع والتحويلات المخزنية</p>
      </div>
    );
  }

  const openAddBranch = () => {
    setEditingBranch(null);
    setBranchName('');
    setBranchCode('');
    setBranchCity('عدن');
    setBranchAddress('');
    setBranchPhone('');
    setIsBranchModalOpen(true);
  };

  const openEditBranch = (b: Branch) => {
    setEditingBranch(b);
    setBranchName(b.nameAr);
    setBranchCode(b.code);
    setBranchCity(b.city);
    setBranchAddress(b.address);
    setBranchPhone(b.phone);
    setIsBranchModalOpen(true);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim() || !branchCode.trim()) return;
    const saved: Branch = {
      id: editingBranch?.id || `branch-${Date.now()}`,
      nameAr: branchName.trim(),
      code: branchCode.trim().toUpperCase(),
      city: branchCity.trim() || 'عدن',
      address: branchAddress.trim(),
      phone: branchPhone.trim(),
      isDefault: editingBranch?.isDefault ?? branches.length === 0,
      active: editingBranch?.active ?? true,
      createdAt: editingBranch?.createdAt || new Date().toISOString(),
    };
    StorageService.saveBranch(saved);
    refreshData();
    setIsBranchModalOpen(false);
    showToast({ type: 'success', title: editingBranch ? 'تم تحديث بيانات الفرع' : 'تمت إضافة الفرع الجديد' });
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromBranchId === toBranchId) {
      showToast({ type: 'warning', title: 'يجب اختيار فرع مختلف للوجهة عن فرع المصدر' });
      return;
    }
    const fromB = branches.find((b) => b.id === fromBranchId);
    const toB = branches.find((b) => b.id === toBranchId);
    const prod = products.find((p) => p.id === transferProductId);
    if (!fromB || !toB || !prod || transferQty <= 0) {
      showToast({ type: 'warning', title: 'يرجى التحقق من بيانات التحويل والكمية' });
      return;
    }
    const availableInSource = prod.branchStock?.[fromB.id] ?? prod.stock;
    if (transferQty > availableInSource) {
      showToast({
        type: 'error',
        title: 'الكمية أكبر من المتاح في الفرع المصدر',
        message: `المتاح في ${fromB.nameAr}: ${availableInSource} وحدة`,
      });
      return;
    }

    StorageService.createStockTransfer({
      fromBranchId: fromB.id,
      fromBranchName: fromB.nameAr,
      toBranchId: toB.id,
      toBranchName: toB.nameAr,
      items: [
        {
          productId: prod.id,
          productName: prod.nameAr,
          sku: prod.sku,
          quantity: transferQty,
        },
      ],
      notes: transferNotes.trim() || undefined,
      createdBy: userProfile?.displayName || currentUser.name,
    });

    refreshData();
    setIsTransferModalOpen(false);
    setTransferNotes('');
    showToast({ type: 'success', title: `تم إنشاء أمر التحويل من ${fromB.nameAr} إلى ${toB.nameAr}` });
  };

  const handleReceiveTransfer = (transferId: string) => {
    try {
      StorageService.receiveStockTransfer(transferId, userProfile?.displayName || currentUser.name);
      refreshData();
      showToast({ type: 'success', title: 'تم اعتماد استلام التحويل وتحديث أرصدة الفروع' });
    } catch (err) {
      showToast({ type: 'error', title: 'تعذر الاستلام', message: (err as Error).message });
    }
  };

  const handleToggleBranchActive = (branch: Branch) => {
    StorageService.saveBranch({ ...branch, active: !branch.active });
    refreshData();
    showToast({
      type: 'info',
      title: branch.active ? `تم تعطيل فرع "${branch.nameAr}"` : `تم تفعيل فرع "${branch.nameAr}"`,
    });
  };

  const handleDeleteBranch = (branch: Branch) => {
    if (branch.isDefault || branches.length <= 1) {
      showToast({ type: 'warning', title: 'لا يمكن حذف الفرع الرئيسي أو الوحيد' });
      return;
    }
    confirmAction({
      title: 'حذف فرع / مستودع',
      message: `هل أنت متأكد من حذف "${branch.nameAr}"؟`,
      confirmLabel: 'حذف الفرع',
      variant: 'danger',
      onConfirm: () => {
        try {
          StorageService.deleteBranch(branch.id);
          refreshData();
          showToast({ type: 'info', title: `تم حذف الفرع "${branch.nameAr}"` });
        } catch (err) {
          showToast({ type: 'error', title: 'تعذر الحذف', message: (err as Error).message });
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-pink-400" />
            <span>الفروع والمستودعات والتحويلات المخزنية</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إدارة فروع ومخازن عالم الباشا ومتابعة حركة نقل البضائع بينها لحظياً
          </p>
        </div>

        {canManageBranches && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={openAddBranch}
              className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-pink-400" />
              <span>إضافة فرع / مستودع</span>
            </button>
            <button
              onClick={() => {
                setFromBranchId(branches[0]?.id || '');
                setToBranchId(branches[1]?.id || branches[0]?.id || '');
                setTransferProductId(products[0]?.id || '');
                setTransferQty(5);
                setIsTransferModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-pink-500/20"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>تحويل مخزون بين الفروع</span>
            </button>
          </div>
        )}
      </div>

      {/* Branches Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {branches.map((branch) => (
          <div
            key={branch.id}
            className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white">{branch.nameAr}</h3>
                  {branch.isDefault && (
                    <span className="px-2 py-0.5 rounded bg-pink-500/15 text-pink-400 border border-pink-500/30 text-[10px] font-bold">
                      الفرع الرئيسي
                    </span>
                  )}
                  {!branch.active && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                      معطل
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-zinc-500">كود: {branch.code}</span>
              </div>
              {canManageBranches && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditBranch(branch)}
                    className="text-[11px] text-pink-400 hover:underline font-bold"
                  >
                    تعديل
                  </button>
                  <button
                    onClick={() => handleToggleBranchActive(branch)}
                    title={branch.active ? 'تعطيل الفرع' : 'تفعيل الفرع'}
                    className={`p-1 rounded-lg border transition ${
                      branch.active
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-amber-400'
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                  </button>
                  {!branch.isDefault && branches.length > 1 && (
                    <button
                      onClick={() => handleDeleteBranch(branch)}
                      title="حذف الفرع"
                      className="p-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1 text-xs text-zinc-400">
              <p className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                <span>{branch.city} — {branch.address || 'غير محدد'}</span>
              </p>
              {branch.phone && (
                <p className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{branch.phone}</span>
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Inter-Branch Transfers */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <h3 className="text-sm font-black text-white flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-pink-400" />
          <span>سجل أوامر التحويل بين الفروع ({transfers.length})</span>
        </h3>

        {transfers.length === 0 ? (
          <div className="py-10 text-center text-zinc-500 text-xs">
            لا توجد أوامر تحويل مسجلة بين الفروع بعد
          </div>
        ) : (
          <div className="space-y-2.5">
            {transfers.map((trf) => (
              <div
                key={trf.id}
                className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-cyan-400">{trf.transferNumber}</span>
                    <span className="text-white font-bold">
                      {trf.fromBranchName} ← {trf.toBranchName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        trf.status === 'received'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                      }`}
                    >
                      {trf.status === 'received' ? 'تم الاستلام' : 'قيد النقل'}
                    </span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">
                    {trf.items.map((i) => `${i.productName} (${i.quantity})`).join(' · ')}
                  </p>
                  <p className="text-[10px] text-zinc-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>أنشئ بواسطة {trf.createdBy} · {new Date(trf.createdAt).toLocaleString('ar-YE')}</span>
                  </p>
                </div>

                {trf.status !== 'received' && canManageBranches && (
                  <button
                    onClick={() => handleReceiveTransfer(trf.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد الاستلام بالمخزن</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Multi-Branch Stock Overview */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <h3 className="text-sm font-black text-white flex items-center gap-2">
          <Package className="w-4 h-4 text-pink-400" />
          <span>توزيع الأرصدة المخزنية حسب الفروع (أول 15 صنف)</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-3">المنتج</th>
                <th className="p-3">الرصيد الموحد</th>
                {branches.map((b) => (
                  <th key={b.id} className="p-3">{b.nameAr}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {products.slice(0, 15).map((p) => (
                <tr key={p.id} className="hover:bg-zinc-800/30">
                  <td className="p-3 font-bold text-white">{p.nameAr}</td>
                  <td className="p-3 font-mono font-black text-pink-400">{p.stock}</td>
                  {branches.map((b) => {
                    const qty =
                      p.branchStock && p.branchStock[b.id] !== undefined
                        ? p.branchStock[b.id]
                        : b.isDefault
                        ? p.stock
                        : 0;
                    return (
                      <td key={b.id} className="p-3 font-mono text-zinc-300">
                        {qty}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Branch Modal */}
      {isBranchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleSaveBranch}
            className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white">
                {editingBranch ? 'تعديل بيانات الفرع' : 'إضافة فرع / مستودع جديد'}
              </h3>
              <button type="button" onClick={() => setIsBranchModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">اسم الفرع *</label>
              <input
                type="text"
                required
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="مثال: فرع المنصورة / مستودع المعلا"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">كود الفرع *</label>
                <input
                  type="text"
                  required
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  placeholder="MAN-02"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">المدينة</label>
                <input
                  type="text"
                  value={branchCity}
                  onChange={(e) => setBranchCity(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">العنوان</label>
              <input
                type="text"
                value={branchAddress}
                onChange={(e) => setBranchAddress(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">رقم الهاتف</label>
              <input
                type="tel"
                value={branchPhone}
                onChange={(e) => setBranchPhone(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBranchModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
              >
                إلغاء
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-pink-600 text-white font-extrabold">
                حفظ الفرع
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Transfer Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleCreateTransfer}
            className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white">إنشاء تحويل مخزني بين الفروع</h3>
              <button type="button" onClick={() => setIsTransferModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">من فرع *</label>
                <select
                  value={fromBranchId}
                  onChange={(e) => setFromBranchId(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.nameAr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">إلى فرع *</label>
                <select
                  value={toBranchId}
                  onChange={(e) => setToBranchId(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.nameAr}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">المنتج *</label>
              <select
                value={transferProductId}
                onChange={(e) => setTransferProductId(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              >
                {products.map((p) => {
                  const avail = p.branchStock?.[fromBranchId] ?? p.stock;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} (المتاح بالفرع المصدر: {avail})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">الكمية المحولة *</label>
              <input
                type="number"
                min={1}
                required
                value={transferQty}
                onChange={(e) => setTransferQty(parseInt(e.target.value) || 1)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
              {(() => {
                const selectedProd = products.find((p) => p.id === transferProductId);
                if (!selectedProd) return null;
                const avail = selectedProd.branchStock?.[fromBranchId] ?? selectedProd.stock;
                if (transferQty > avail) {
                  return (
                    <p className="text-[11px] text-rose-400 font-bold mt-1">
                      الكمية المطلوبة أكبر من المتاح في الفرع المصدر ({avail} وحدة)
                    </p>
                  );
                }
                return null;
              })()}
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">ملاحظات النقل</label>
              <textarea
                rows={2}
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsTransferModalOpen(false)} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold">
                إلغاء
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-pink-600 text-white font-extrabold">
                إصدار أمر التحويل
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
