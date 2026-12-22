/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Returns, Refunds & Replacements Management
 */

import React, { useState, useMemo } from 'react';
import {
  RotateCcw,
  Plus,
  Search,
  CheckCircle,
  Package,
  FileText,
  DollarSign,
  AlertTriangle,
  X,
  Printer,
  Calendar,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { ReturnRecord, Product } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';

const REFUND_METHOD_LABELS: Record<ReturnRecord['refundMethod'], string> = {
  cash: 'نقداً (كاش)',
  card: 'شبكة / بطاقة',
  wallet: 'محفظة رقمية',
  exchange: 'استبدال بمنتج',
};

export const ReturnsTab: React.FC = () => {
  const { refreshCounter, stores, refreshData, showToast, formatPrice, currentUser } = useApp();
  const { can } = useAuth();
  const returns = useMemo(() => StorageService.getReturns(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'all' | 'like_new' | 'opened' | 'damaged'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Return Form State
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [referenceType, setReferenceType] = useState<'invoice' | 'order'>('invoice');
  const [refundMethod, setRefundMethod] = useState<ReturnRecord['refundMethod']>('cash');
  const [returnQty, setReturnQty] = useState<number>(1);
  const [returnCondition, setReturnCondition] = useState<'like_new' | 'opened' | 'damaged'>('like_new');
  const [returnReason, setReturnReason] = useState<string>('رغبة العميل في الاستبدال');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [returnToInventory, setReturnToInventory] = useState<boolean>(true);
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');

  const filteredReturns = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return returns.filter((r: ReturnRecord) => {
      const matchesCond = conditionFilter === 'all' || r.condition === conditionFilter;
      const matchesQ =
        !q ||
        r.returnNumber.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.referenceId || '').toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q);
      return matchesCond && matchesQ;
    });
  }, [returns, searchQuery, conditionFilter]);

  const handleExportReturnsExcel = () => {
    const today = new Date().toISOString().split('T')[0];
    exportWorkbookToXlsx(`albasha-returns-${today}.xlsx`, [
      {
        name: 'سجل المرتجعات',
        rows: filteredReturns.map((r) => ({
          'رقم المرتجع': r.returnNumber,
          'نوع المرجع': r.referenceType === 'order' ? 'طلب إلكتروني' : 'فاتورة كاشير',
          'رقم المرجع': r.referenceId || '',
          'المنتج': r.productName,
          'العميل': r.customerName || '',
          'الكمية': r.quantity,
          'الحالة': r.condition === 'like_new' ? 'كالجديد' : r.condition === 'opened' ? 'مفتوح' : 'تالف',
          'طريقة الاسترداد': REFUND_METHOD_LABELS[r.refundMethod] || r.refundMethod,
          'المبلغ المسترد': r.refundAmount,
          'معاد للمخزون': r.returnedToInventory ? 'نعم' : 'لا',
          'السبب': r.reason,
          'التاريخ': new Date(r.createdAt).toLocaleDateString('ar-YE'),
        })),
      },
    ]);
    showToast({ type: 'success', title: 'تم تصدير سجل المرتجعات إلى Excel' });
  };

  if (!can('orders.manage')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بإدارة المرتجعات والاسترداد</p>
      </div>
    );
  }

  const handleOpenNewReturn = () => {
    if (products.length === 0) return;
    const p = products[0];
    setSelectedProductId(p.id);
    setReferenceType('invoice');
    setRefundMethod('cash');
    setReturnQty(1);
    setReturnCondition('like_new');
    setReturnReason('رغبة العميل في التبديل');
    setRefundAmount(p.sellingPrice);
    setReturnToInventory(true);
    setInvoiceNumber('');
    setCustomerName('');
    setIsModalOpen(true);
  };

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const p = products.find((prod: Product) => prod.id === productId);
    if (p) {
      setRefundAmount(p.sellingPrice * returnQty);
    }
  };

  const handleQtyChange = (qty: number) => {
    const val = Math.max(1, qty);
    setReturnQty(val);
    const p = products.find((prod: Product) => prod.id === selectedProductId);
    if (p) {
      setRefundAmount(p.sellingPrice * val);
    }
  };

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p: Product) => p.id === selectedProductId);
    if (!prod) return;

    StorageService.processReturn(
      {
        referenceType,
        referenceId:
          invoiceNumber.trim() ||
          `${referenceType === 'order' ? 'ORD' : 'INV'}-${Date.now().toString().slice(-5)}`,
        storeId: prod.storeId,
        productId: prod.id,
        productName: prod.nameAr,
        quantity: returnQty,
        reason: returnReason.trim() || 'مرتجع عادي',
        condition: returnCondition,
        refundAmount: Number(refundAmount) || 0,
        refundMethod,
        returnedToInventory: returnToInventory && returnCondition !== 'damaged',
        status: 'approved',
        customerName: customerName.trim() || 'عميل المحل',
      },
      currentUser.name
    );

    refreshData();
    setIsModalOpen(false);
    showToast({
      type: 'success',
      title: 'تم تسجيل المرتجع بنجاح',
      message: returnToInventory
        ? 'تمت إعادة الكمية للمخزون وتسجيل حركة المخزن'
        : 'تم قيد الصنف كتالف ولم تتم إعادته للمخزون النشط',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <RotateCcw className="w-6 h-6 text-pink-400" />
            <span>سجل المرتجعات والاستبدال (Returns & Refunds)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            تسجيل وإدارة مرتجعات العملاء، فحص حالة البضاعة، وإعادة التخزين الآلي
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportReturnsExcel}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير Excel</span>
          </button>
          <button
            onClick={handleOpenNewReturn}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل مرتجع جديد</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي عمليات المرتجعات</span>
          <span className="text-xl font-black text-white font-mono">{returns.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي المبالغ المستردة</span>
          <span className="text-xl font-black text-rose-400 font-mono">
            {formatPrice(returns.reduce((sum: number, r: ReturnRecord) => sum + (r.refundAmount || 0), 0))}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">القطع المعادة للمخزون</span>
          <span className="text-xl font-black text-emerald-400 font-mono">
            {returns.filter((r: ReturnRecord) => r.returnedToInventory).reduce((sum: number, r: ReturnRecord) => sum + (r.quantity || 0), 0)} قطعة
          </span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900 p-3 rounded-2xl border border-zinc-800">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم المرتجع، المرجع، العميل، الصنف، أو سبب الإرجاع..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 sm:pb-0">
          {([
            ['all', 'الكل'],
            ['like_new', 'كالجديد'],
            ['opened', 'مفتوح'],
            ['damaged', 'تالف'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setConditionFilter(key)}
              className={`px-3 py-1.5 rounded-xl font-bold transition shrink-0 ${
                conditionFilter === key
                  ? 'bg-pink-600 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Returns List */}
      <div className="space-y-3">
        {filteredReturns.length === 0 ? (
          <div className="py-14 text-center text-zinc-500 bg-zinc-900 rounded-3xl border border-zinc-800">
            <RotateCcw className="w-10 h-10 mx-auto text-zinc-700 mb-2" />
            <p className="font-bold text-sm">لا توجد سجلات مرتجعات حالية</p>
          </div>
        ) : (
          filteredReturns.map((r: ReturnRecord) => {
            const storeObj = stores.find((s) => s.id === r.storeId);
            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-rose-400 bg-zinc-950 px-2.5 py-0.5 rounded-lg border border-zinc-800">
                      {r.returnNumber}
                    </span>
                    <span className="font-bold text-white text-sm">{r.productName}</span>
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                      {r.quantity} قطعة
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                    <span>السبب: <strong className="text-zinc-200">{r.reason}</strong></span>
                    <span>الحالة: <strong className="text-pink-300">{r.condition === 'like_new' ? 'كالجديد' : r.condition === 'opened' ? 'مفتوح' : 'تالف'}</strong></span>
                    <span>الاسترداد: <strong className="text-cyan-300">{REFUND_METHOD_LABELS[r.refundMethod] || r.refundMethod}</strong></span>
                    <span>المرجع: <strong className="font-mono text-zinc-300">{r.referenceId}</strong> ({r.referenceType === 'order' ? 'طلب' : 'فاتورة'})</span>
                    {r.customerName && <span>العميل: {r.customerName}</span>}
                    {r.returnedToInventory && (
                      <span className="text-emerald-400 flex items-center gap-1 font-bold">
                        <CheckCircle className="w-3 h-3" /> تم الاسترجاع للمخزن
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-zinc-800">
                  <div className="text-right sm:text-left font-mono">
                    <span className="text-[10px] text-zinc-500 block">المبلغ المسترد:</span>
                    <span className="font-black text-base text-rose-400">
                      {formatPrice(r.refundAmount)}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                    معتمد ومكتمل
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Return Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">تسجيل مرتجع واسترداد مالي</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProcessReturn} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">اختر الصنف المرتجع *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                >
                  {products.map((p: Product) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} — ({formatPrice(p.sellingPrice)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">الكمية المرتجعة *</label>
                  <input
                    type="number"
                    min="1"
                    value={returnQty}
                    onChange={(e) => handleQtyChange(parseInt(e.target.value) || 1)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">حالة الصنف عند الاستلام</label>
                  <select
                    value={returnCondition}
                    onChange={(e) => setReturnCondition(e.target.value as any)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="like_new">سليم تماماً (كالجديد - بتغليف المصنع)</option>
                    <option value="opened">مفتوح التغليف (صالح للاستخدام)</option>
                    <option value="damaged">تالف أو معيب (غير صالح للبيع)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">نوع المرجع</label>
                  <select
                    value={referenceType}
                    onChange={(e) => setReferenceType(e.target.value as 'invoice' | 'order')}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="invoice">فاتورة كاشير (POS)</option>
                    <option value="order">طلب إلكتروني (Storefront)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">رقم الفاتورة / الطلب</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder={referenceType === 'order' ? 'ORD-...' : 'INV-...'}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">المبلغ المسترد *</label>
                  <input
                    type="number"
                    min="0"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-rose-400 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">طريقة الاسترداد</label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as ReturnRecord['refundMethod'])}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="cash">نقداً (كاش)</option>
                    <option value="card">شبكة / بطاقة</option>
                    <option value="wallet">محفظة رقمية</option>
                    <option value="exchange">استبدال بمنتج</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">اسم العميل</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اسم العميل"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">سبب الإرجاع أو الاستبدال *</label>
                <input
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="مثال: تغيير النكهة، عيب مصنعي، إلغاء الطلب..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="font-bold text-white block">إعادة الكمية للمخزون آلياً:</span>
                  <span className="text-[11px] text-zinc-400">
                    زيادة رصيد المستودع وتسجيل حركة مخزنية مرتجعة
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={returnToInventory && returnCondition !== 'damaged'}
                  disabled={returnCondition === 'damaged'}
                  onChange={(e) => setReturnToInventory(e.target.checked)}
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
                  اعتماد المرتجع والاسترداد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
