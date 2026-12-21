/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Admin Yemeni Digital Wallets Management
 */

import React, { useState } from 'react';
import {
  Wallet,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Check,
  X,
  CreditCard,
  Building2,
  Store,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { PaymentWallet } from '../../../types';

export const WalletsTab: React.FC = () => {
  const { settings, updateSettings, showToast, confirmAction } = useApp();
  const { can } = useAuth();
  const wallets = settings.paymentWallets || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<PaymentWallet | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState<boolean>(true);

  if (!can('reports.financial')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإدارة حسابات الدفع والمحافظ الرقمية</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingWallet(null);
    setName('');
    setAccountNumber('');
    setAccountName('عالم الباشا للتسوق - فرع خور مكسر');
    setInstructions('التحويل المباشر وتزويدنا برقم الإشعار عبر واتساب');
    setSortOrder(wallets.length + 1);
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (wallet: PaymentWallet) => {
    setEditingWallet(wallet);
    setName(wallet.name);
    setAccountNumber(wallet.accountNumber);
    setAccountName(wallet.accountName);
    setInstructions(wallet.instructions || '');
    setSortOrder(wallet.sortOrder || 1);
    setIsActive(wallet.isActive);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !accountNumber.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم المحفظة ورقم الحساب' });
      return;
    }

    let updatedWallets: PaymentWallet[];

    if (editingWallet) {
      updatedWallets = wallets.map((w) =>
        w.id === editingWallet.id
          ? {
              ...w,
              name: name.trim(),
              accountNumber: accountNumber.trim(),
              accountName: accountName.trim(),
              instructions: instructions.trim() || undefined,
              sortOrder,
              isActive,
            }
          : w
      );
    } else {
      const newWallet: PaymentWallet = {
        id: `wallet-${Date.now()}`,
        name: name.trim(),
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
        instructions: instructions.trim() || undefined,
        sortOrder,
        isActive,
      };
      updatedWallets = [...wallets, newWallet];
    }

    updatedWallets.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    updateSettings({
      ...settings,
      paymentWallets: updatedWallets,
    });

    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: editingWallet ? 'تم تحديث المحفظة بنجاح' : 'تمت إضافة المحفظة بنجاح',
    });
  };

  const handleDelete = (walletId: string) => {
    confirmAction({
      title: 'حذف وسيلة الدفع',
      message: 'هل أنت متأكد من حذف وسيلة الدفع هذه؟',
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        const filtered = wallets.filter((w) => w.id !== walletId);
        updateSettings({
          ...settings,
          paymentWallets: filtered,
        });
        showToast({ type: 'info', title: 'تم حذف وسيلة الدفع' });
      },
    });
  };

  const handleToggleActive = (walletId: string) => {
    const updated = wallets.map((w) =>
      w.id === walletId ? { ...w, isActive: !w.isActive } : w
    );
    updateSettings({
      ...settings,
      paymentWallets: updated,
    });
  };

  const handleCopy = (num: string, id: string) => {
    navigator.clipboard.writeText(num);
    setCopiedId(id);
    showToast({ type: 'success', title: 'تم نسخ رقم الحساب' });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Wallet className="w-6 h-6 text-pink-500" />
            <span>المحافظ الرقمية وحسابات الدفع (اليمن - عدن)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إدارة وتخصيص محافظ وبنوك الدفع الإلكتروني المعتمدة لعملاء فرع خور مكسر وعدن
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة محفظة أو بنك جديد</span>
        </button>
      </div>

      {/* Info Card */}
      <div className="p-4 rounded-2xl bg-pink-500/10 border border-pink-500/25 flex items-start gap-3 text-xs text-pink-300">
        <Store className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
        <div>
          <strong className="block text-sm text-white mb-0.5">آلية الدفع المعتمدة في عدن:</strong>
          تظهر هذه الحسابات للعملاء في واجهة إتمام الطلب في السلة الموحدة، مع إمكانية نسخ رقم الحساب فوراً بنقرة واحدة وتأكيد الإيداع عبر واتساب.
        </div>
      </div>

      {/* Wallets List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {wallets.map((wallet) => (
          <div
            key={wallet.id}
            className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 transition ${
              wallet.isActive
                ? 'bg-zinc-900 border-zinc-800'
                : 'bg-zinc-900/40 border-zinc-800/50 opacity-60'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white">{wallet.name}</h3>
                    <span className="text-[10px] text-zinc-400">ترتيب العرض: {wallet.sortOrder || 1}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleActive(wallet.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                    wallet.isActive
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  }`}
                >
                  {wallet.isActive ? 'مفعّلة' : 'معطّلة'}
                </button>
              </div>

              {/* Account Details Box */}
              <div className="mt-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400 text-[11px]">رقم الحساب / المحفظة:</span>
                  <button
                    onClick={() => handleCopy(wallet.accountNumber, wallet.id)}
                    className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition flex items-center gap-1 text-[10px]"
                    title="نسخ رقم الحساب"
                  >
                    {copiedId === wallet.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400 font-bold">تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="font-mono text-sm font-black text-pink-400 tracking-wider">
                  {wallet.accountNumber}
                </div>

                {wallet.accountName && (
                  <p className="text-[11px] text-zinc-300">
                    الاسم: <strong>{wallet.accountName}</strong>
                  </p>
                )}
              </div>

              {wallet.instructions && (
                <p className="text-[11px] text-zinc-400 mt-2 leading-relaxed">
                  ℹ️ {wallet.instructions}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <button
                onClick={() => handleOpenEdit(wallet)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>تعديل</span>
              </button>

              <button
                onClick={() => handleDelete(wallet.id)}
                className="p-1.5 rounded-lg bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border border-rose-500/20 transition"
                title="حذف المحفظة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Wallet Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-pink-500" />
                <span>{editingWallet ? 'تعديل بيانات المحفظة' : 'إضافة محفظة أو بنك جديد'}</span>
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
                <label className="block text-zinc-400 mb-1">اسم البنك أو المحفظة *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: بنك الكريمي (حاسب) أو محفظة جوالي"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">رقم الحساب أو رقم المحفظة *</label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="مثال: 120034567 أو 777313313"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono text-left"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">اسم صاحب الحساب أو المستفيد</label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="مثال: عالم الباشا للتسوق - فرع خور مكسر"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">تعليمات التحويل للعميل (اختياري)</label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="مثال: يرجى إرسال إشعار الإيداع أو رقم الحوالة عبر واتساب..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ترتيب الظهور في القائمة</label>
                <input
                  type="number"
                  min={1}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(parseInt(e.target.value) || 1)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-mono"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="wallet-active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-pink-500 focus:ring-pink-500 bg-zinc-800 border-zinc-700"
                />
                <label htmlFor="wallet-active" className="text-zinc-300 font-medium">
                  تفعيل هذه المحفظة للعملاء عند إتمام الطلب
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
                  حفظ المحفظة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
