/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Operating Expenses & Cash Outflow Management
 */

import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  Plus,
  Search,
  Trash2,
  X,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Expense, StoreId } from '../../../types';

const EXPENSE_CATEGORIES: Array<{ id: Expense['category']; label: string }> = [
  { id: 'rent', label: 'إيجار المحل والمستودع' },
  { id: 'utilities', label: 'كهرباء، ماء وإنترنت' },
  { id: 'salaries', label: 'رواتب وعمولات الموظفين' },
  { id: 'packaging', label: 'مطبوعات، أكياس وتغليف' },
  { id: 'maintenance', label: 'صيانة وديكورات وأدوات' },
  { id: 'hospitality', label: 'ضيافة وبوفيه واستقبال' },
  { id: 'other', label: 'مصروفات نثرية أخرى' },
];

export const ExpensesTab: React.FC = () => {
  const { stores, refreshCounter, refreshData, showToast, formatPrice, currentUser, confirmAction } = useApp();
  const { can } = useAuth();
  const expenses = useMemo(() => StorageService.getExpenses(), [refreshCounter]);

  const canManageExpenses = can('reports.financial');

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Expense Form State
  const [formTitle, setFormTitle] = useState('');
  const [formAmount, setFormAmount] = useState<number>(0);
  const [formCategory, setFormCategory] = useState<Expense['category']>('utilities');
  const [formStoreId, setFormStoreId] = useState<StoreId>('shisha');
  const [formPaymentMethod, setFormPaymentMethod] = useState<string>('درج الكاشير (نقدًا)');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const matchSearch =
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (e.notes && e.notes.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchCat = categoryFilter === 'all' || e.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [expenses, searchQuery, categoryFilter]);

  const totalExpensesAmount = useMemo(() => {
    return expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  }, [expenses]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    return map;
  }, [expenses]);

  if (!canManageExpenses) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بعرض أو تسجيل المصروفات المالية</p>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setFormTitle('');
    setFormAmount(0);
    setFormCategory('utilities');
    setFormStoreId('shisha');
    setFormPaymentMethod('درج الكاشير (نقدًا)');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormNotes('');
    setIsModalOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageExpenses) return;
    if (!formTitle.trim() || !formAmount || formAmount <= 0) {
      showToast({ type: 'warning', title: 'يرجى إدخال عنوان المصروف والمبلغ بشكل صحيح' });
      return;
    }

    const combinedNotes = [
      formPaymentMethod ? `مصدر الصرف: ${formPaymentMethod}` : '',
      formNotes.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    StorageService.addExpense({
      storeId: formStoreId,
      title: formTitle.trim(),
      amount: Number(formAmount),
      category: formCategory,
      date: formDate || new Date().toISOString().split('T')[0],
      createdBy: currentUser.name,
      notes: combinedNotes || undefined,
    });

    refreshData();
    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: 'تم تسجيل المصروف بنجاح',
      message: `المبلغ: ${formatPrice(formAmount)}`,
    });
  };

  const handleDeleteExpense = (id: string, title: string) => {
    if (!canManageExpenses) return;
    confirmAction({
      title: 'حذف مصروف',
      message: `هل أنت متأكد من حذف المصروف "${title}"؟`,
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteExpense(id);
        refreshData();
        showToast({ type: 'info', title: `تم حذف المصروف "${title}"` });
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-pink-400" />
            <span>إدارة المصروفات والنفقات التشغيلية (Expenses)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            تسجيل كافة المصروفات اليومية والشهرية، الإيجارات، الفواتير، وحساب الأرباح الصافية
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>تسجيل مصروف جديد</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي المصروفات المسجلة</span>
          <span className="text-xl font-black text-rose-400 font-mono">
            {formatPrice(totalExpensesAmount)}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">عدد سندات الصرف</span>
          <span className="text-xl font-black text-white font-mono">{expenses.length} سند</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">أعلى بند إنفاق</span>
          <span className="text-sm font-bold text-pink-400 truncate block">
            {(() => {
              let maxCat = '';
              let maxVal = 0;
              Object.entries(categoryBreakdown).forEach(([k, v]) => {
                if (v > maxVal) {
                  maxVal = v;
                  maxCat = k;
                }
              });
              return EXPENSE_CATEGORIES.find((c) => c.id === maxCat)?.label || 'متنوع';
            })()}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">الفرع الرئيسي</span>
          <span className="text-sm font-bold text-white block">عدن - خور مكسر</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900 p-3 rounded-2xl border border-zinc-800">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بوصف المصروف أو الملاحظات..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="all">جميع بنود المصروفات</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Expenses Table */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-3.5">بند المصروف / البيان</th>
                <th className="p-3.5">التصنيف</th>
                <th className="p-3.5">القسم</th>
                <th className="p-3.5">التاريخ</th>
                <th className="p-3.5">المسؤول</th>
                <th className="p-3.5">المبلغ</th>
                <th className="p-3.5 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-zinc-500">
                    لا توجد مصروفات مسجلة
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => {
                  const catObj = EXPENSE_CATEGORIES.find((c) => c.id === exp.category);
                  const storeObj = stores.find((s) => s.id === exp.storeId);
                  return (
                    <tr key={exp.id} className="hover:bg-zinc-800/30 transition">
                      <td className="p-3.5">
                        <div className="font-bold text-white text-sm">{exp.title}</div>
                        {exp.notes && <div className="text-[11px] text-zinc-500">{exp.notes}</div>}
                      </td>
                      <td className="p-3.5 text-zinc-300">
                        <span className="px-2 py-0.5 rounded-lg bg-zinc-800 border border-zinc-700 text-[11px]">
                          {catObj ? catObj.label : exp.category}
                        </span>
                      </td>
                      <td className="p-3.5 text-zinc-300 font-bold">{storeObj ? storeObj.nameAr : 'عام'}</td>
                      <td className="p-3.5 font-mono text-zinc-400">{exp.date}</td>
                      <td className="p-3.5 text-zinc-400">{exp.createdBy || 'المدير'}</td>
                      <td className="p-3.5 font-mono font-black text-rose-400 text-sm">
                        {formatPrice(exp.amount)}
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={() => handleDeleteExpense(exp.id, exp.title)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                          title="حذف المصروف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">تسجيل سند صرف / مصروف جديد</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">بيان المصروف / العنوان *</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="مثال: فاتورة كهرباء شهر سبتمبر، شراء أكياس تغليف، صيانة مكيفات..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">المبلغ المالي المصروف (ر.ي) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formAmount || ''}
                    onChange={(e) => setFormAmount(parseFloat(e.target.value) || 0)}
                    placeholder="المبلغ بالريال اليمني"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-rose-400 font-mono font-black text-sm focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">بند وتصنيف المصروف</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as Expense['category'])}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">القسم المحمل عليه</label>
                  <select
                    value={formStoreId}
                    onChange={(e) => setFormStoreId(e.target.value as StoreId)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    {stores.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">مصدر السحب والدفع</label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="درج الكاشير (نقدًا)">درج الكاشير (نقدًا)</option>
                    <option value="حساب الكريمي">حساب الكريمي</option>
                    <option value="محفظة جوالي">محفظة جوالي</option>
                    <option value="بنك القطيبي">بنك القطيبي</option>
                    <option value="بنك البسيري">بنك البسيري</option>
                    <option value="حوالة بنكية أخرى">حوالة بنكية أخرى</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">تاريخ الصرف</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات أو رقم السند / الفاتورة</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="اسم المستلم، تفاصيل إضافية..."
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
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold shadow-lg shadow-rose-600/20"
                >
                  تسجيل وسحب المصروف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
