/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Physical Stock Count, Auditing & Inventory Reconciliation
 */

import React, { useState, useMemo } from 'react';
import {
  ClipboardCheck,
  Plus,
  CheckCircle,
  Layers,
  ShieldAlert,
  Download,
  Search,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { StoreId, Product } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';

export const StockCountTab: React.FC = () => {
  const { stores, currentUser, refreshCounter, refreshData, showToast, confirmAction } = useApp();
  const { can } = useAuth();
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const canStockCount = can('inventory.stock_count');

  const [selectedStoreId, setSelectedStoreId] = useState<StoreId>('shisha');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [isStartingNew, setIsStartingNew] = useState(false);
  const [itemSearch, setItemSearch] = useState('');

  const stockSessions = StorageService.getStockCounts();
  const activeSession = stockSessions.find((s) => s.id === selectedSessionId) || stockSessions[0];

  if (!canStockCount) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإجراء الجرد الدوري والتسوية المخزنية</p>
      </div>
    );
  }

  const handleStartSession = () => {
    if (!canStockCount) return;
    const session = StorageService.startStockCount(selectedStoreId, currentUser.name);
    refreshData();
    setIsStartingNew(false);
    setSelectedSessionId(session.id);
    showToast({
      type: 'success',
      title: `تم بدء جلسة جرد جديدة (${session.sessionNumber})`,
      message: 'يمكنك الآن إدخال الكميات الفعلية المحصورة يدوياً أو عبر الباركود',
    });
  };

  const handleUpdateItemCount = (productId: string, qty: number) => {
    if (!canStockCount || !activeSession || activeSession.status === 'approved') return;
    StorageService.updateStockCountItem(activeSession.id, productId, Math.max(0, qty));
    refreshData();
  };

  const handleReconcile = () => {
    if (!canStockCount || !activeSession) return;
    confirmAction({
      title: 'اعتماد وتسوية جلسة الجرد',
      message: `هل تؤكد اعتماد وتسوية جلسة الجرد ${activeSession.sessionNumber}؟ سيتم تحديث أرصدة المستودع آلياً.`,
      confirmLabel: 'اعتماد وتسوية',
      variant: 'warning',
      onConfirm: () => {
        StorageService.reconcileStockCount(activeSession.id, currentUser.name);
        refreshData();
        showToast({
          type: 'success',
          title: 'تم اعتماد وتسوية الجرد بنجاح',
          message: 'تم تحديث أرصدة المنتجات في المستودع وقيد الفروقات في سجل الحركات المخزنية',
        });
      },
    });
  };

  const handleExportStockCountExcel = () => {
    if (!activeSession) return;
    exportWorkbookToXlsx(`albasha-stock-count-${activeSession.sessionNumber}.xlsx`, [
      {
        name: 'جلسة الجرد',
        rows: activeSession.items.map((item) => ({
          'الصنف': item.productName,
          'الباركود': item.barcode || item.sku,
          'رصيد النظام': item.systemStock,
          'الرصيد الفعلي': item.countedStock,
          'الفارق': item.difference,
          'الحالة': item.difference === 0 ? 'مطابق' : item.adjusted ? 'تمت التسوية' : 'يوجد فارق',
        })),
      },
    ]);
  };

  const filteredItems = activeSession
    ? activeSession.items.filter((item) => {
        const q = itemSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          item.productName.toLowerCase().includes(q) ||
          (item.barcode && item.barcode.toLowerCase().includes(q)) ||
          (item.sku && item.sku.toLowerCase().includes(q))
        );
      })
    : [];

  const totalVarianceUnits = activeSession
    ? activeSession.items.reduce((sum, it) => sum + (it.difference || 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-pink-400" />
            <span>الجرد الدوري والتسوية المخزنية (Stock Count & Reconciliation)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إجراء الجرد الفعلي للمستودع، حصر الفروقات بين النظام والواقع، وتسوية الأرصدة بنقرة واحدة
          </p>
        </div>

        <button
          onClick={() => setIsStartingNew(true)}
          className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>بدء جلسة جرد جديدة</span>
        </button>
      </div>

      {/* Start New Session Form */}
      {isStartingNew && (
        <div className="p-5 rounded-3xl bg-zinc-900 border border-pink-500/50 shadow-xl space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-pink-400" />
              <span>تحديد القسم المراد جرده</span>
            </h3>
            <button
              onClick={() => setIsStartingNew(false)}
              className="text-xs text-zinc-400 hover:text-white"
            >
              إلغاء
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <label className="block text-xs text-zinc-400 mb-1">اختر المتجر / القسم المستهدف:</label>
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value as StoreId)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-xs font-bold"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameAr} ({products.filter((p: Product) => p.storeId === s.id).length} أصناف مسجلة)
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleStartSession}
              className="mt-auto py-2.5 px-6 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow transition"
            >
              بدء الحصر الفعلي الآن
            </button>
          </div>
        </div>
      )}

      {/* Existing Sessions Selector */}
      {stockSessions.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-zinc-400 font-bold shrink-0">جلسات الجرد:</span>
          {stockSessions.map((s) => {
            const isSelected = activeSession?.id === s.id;
            const isApproved = s.status === 'approved';
            return (
              <button
                key={s.id}
                onClick={() => setSelectedSessionId(s.id)}
                className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-2 shrink-0 transition ${
                  isSelected
                    ? 'bg-pink-600 text-white shadow'
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <span className="font-mono">{s.sessionNumber}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                    isApproved ? 'bg-emerald-500/20 text-emerald-300' : 'bg-pink-500/20 text-pink-300'
                  }`}
                >
                  {isApproved ? 'معتمد' : 'قيد الجرد'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Session Content */}
      {activeSession ? (
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-pink-400 text-base">
                  {activeSession.sessionNumber}
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                    activeSession.status === 'approved'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-pink-500/20 text-pink-400 border border-pink-500/30'
                  }`}
                >
                  {activeSession.status === 'approved' ? 'تمت التسوية والاعتماد' : 'جلسة قيد الحصر'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                القائم بالجرد: <strong>{activeSession.conductedBy}</strong> | القسم:{' '}
                <strong>{stores.find((s) => s.id === activeSession.storeId)?.nameAr}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportStockCountExcel}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>تصدير Excel</span>
              </button>

              {activeSession.status !== 'approved' ? (
                <button
                  onClick={handleReconcile}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/20 transition flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>اعتماد وتسوية الفروقات آلياً</span>
                </button>
              ) : (
                <div className="text-left text-xs font-mono text-emerald-400 font-bold">
                  تم الاعتماد بواسطة: {activeSession.approvedBy}
                </div>
              )}
            </div>
          </div>

          {/* Search / Barcode filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="ابحث بالاسم أو امسح باركود الصنف لتسهيل الجرد..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>

          {/* Items Count Table */}
          <div className="overflow-x-auto rounded-2xl border border-zinc-800">
            <table className="w-full text-right text-xs">
              <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="p-3">الصنف</th>
                  <th className="p-3 font-mono">الباركود / SKU</th>
                  <th className="p-3 text-center">رصيد النظام (الحالي)</th>
                  <th className="p-3 text-center">الرصيد الفعلي (المحصور)</th>
                  <th className="p-3 text-center">الفارق (عجز / زيادة)</th>
                  <th className="p-3 text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredItems.map((item) => {
                  return (
                    <tr key={item.productId} className="hover:bg-zinc-800/30">
                      <td className="p-3 font-bold text-white text-sm">{item.productName}</td>
                      <td className="p-3 font-mono text-zinc-400 text-[11px]">{item.barcode || item.sku}</td>
                      <td className="p-3 text-center font-mono font-bold text-zinc-200">
                        {item.systemStock}
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          min="0"
                          disabled={activeSession.status === 'approved'}
                          value={item.countedStock}
                          onChange={(e) =>
                            handleUpdateItemCount(item.productId, parseInt(e.target.value) || 0)
                          }
                          className="w-20 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-center font-mono font-bold text-white focus:outline-none focus:border-pink-500"
                        />
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-sm">
                        <span
                          className={
                            item.difference > 0
                              ? 'text-emerald-400'
                              : item.difference < 0
                              ? 'text-rose-400'
                              : 'text-zinc-500'
                          }
                        >
                          {item.difference > 0 ? `+${item.difference}` : item.difference}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {item.difference === 0 ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-400 font-bold">
                            مطابق 100%
                          </span>
                        ) : item.adjusted ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/15 text-cyan-400 font-bold">
                            تمت التسوية
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-400 font-bold">
                            يوجد فارق
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary Box */}
          <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between text-xs">
            <div>
              <span className="text-zinc-400 block">إجمالي الفارق الصافي:</span>
              <span
                className={`font-mono font-black text-base ${
                  totalVarianceUnits >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {totalVarianceUnits > 0 ? `+${totalVarianceUnits}` : totalVarianceUnits} قطعة
              </span>
            </div>
            <span className="text-zinc-400 text-[11px]">
              عدد الأصناف في الجلسة: {activeSession.items.length} صنف
            </span>
          </div>
        </div>
      ) : (
        <div className="py-16 text-center text-zinc-500 bg-zinc-900 rounded-3xl border border-zinc-800 space-y-3">
          <ClipboardCheck className="w-12 h-12 mx-auto text-zinc-700" />
          <p className="text-sm font-bold">لا توجد جلسات جرد سابقة</p>
          <button
            onClick={() => setIsStartingNew(true)}
            className="px-4 py-2 rounded-xl bg-pink-600 text-white font-extrabold text-xs shadow"
          >
            بدء أول جلسة جرد
          </button>
        </div>
      )}
    </div>
  );
};
