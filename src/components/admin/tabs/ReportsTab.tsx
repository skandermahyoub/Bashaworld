/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Omnichannel Financial Analytics, P&L & CSV Export Reports
 */

import React, { useState, useMemo } from 'react';
import {
  FileBarChart,
  TrendingUp,
  TrendingDown,
  Package,
  Calendar,
  Printer,
  ShoppingBag,
  Award,
  ShieldAlert,
  Download,
  Building2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { StoreId } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';
import { getOrderStatusLabel, getPaymentMethodLabel } from '../../../utils/orderStatus';

function matchesPeriod(isoDate: string, period: 'today' | '7days' | 'month' | 'year' | 'all'): boolean {
  if (period === 'all') return true;
  if (period === 'today') {
    const todayStr = new Date().toISOString().split('T')[0];
    return isoDate.startsWith(todayStr);
  }
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return false;
  const now = Date.now();
  if (period === '7days') return now - time <= 7 * 86400000;
  if (period === 'month') return now - time <= 30 * 86400000;
  if (period === 'year') return now - time <= 365 * 86400000;
  return true;
}

export const ReportsTab: React.FC = () => {
  const { stores, refreshCounter, formatPrice } = useApp();
  const { can } = useAuth();

  const orders = useMemo(() => StorageService.getOrders(), [refreshCounter]);
  const invoices = useMemo(() => StorageService.getInvoices(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);
  const returns = useMemo(() => StorageService.getReturns(), [refreshCounter]);
  const purchaseOrders = useMemo(() => StorageService.getPurchaseOrders(), [refreshCounter]);
  const expenses = useMemo(() => StorageService.getExpenses(), [refreshCounter]);

  const canViewFinancialReports = can('reports.financial');

  const [periodFilter, setPeriodFilter] = useState<'today' | '7days' | 'month' | 'year' | 'all'>('all');
  const [storeFilter, setStoreFilter] = useState<StoreId | 'all'>('all');

  const productsMap = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => m.set(p.id, p.costPrice));
    return m;
  }, [products]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === 'cancelled' || o.status === 'refunded') return false;
      const matchPeriod = matchesPeriod(o.createdAt, periodFilter);
      const matchStore = storeFilter === 'all' || o.items.some((it) => it.storeId === storeFilter);
      return matchPeriod && matchStore;
    });
  }, [orders, periodFilter, storeFilter]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (inv.status !== 'completed') return false;
      const matchPeriod = matchesPeriod(inv.createdAt, periodFilter);
      const matchStore = storeFilter === 'all' || inv.storeId === storeFilter || inv.items.some((it) => it.storeId === storeFilter);
      return matchPeriod && matchStore;
    });
  }, [invoices, periodFilter, storeFilter]);

  const filteredReturns = useMemo(() => {
    return returns.filter((r) => {
      if (r.status === 'rejected') return false;
      const matchPeriod = matchesPeriod(r.createdAt, periodFilter);
      const matchStore = storeFilter === 'all' || r.storeId === storeFilter;
      return matchPeriod && matchStore;
    });
  }, [returns, periodFilter, storeFilter]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const matchPeriod = matchesPeriod(e.date, periodFilter);
      const matchStore = storeFilter === 'all' || e.storeId === storeFilter;
      return matchPeriod && matchStore;
    });
  }, [expenses, periodFilter, storeFilter]);

  // Omnichannel Financial Calculations (Online Orders + POS Invoices - Returns)
  const onlineRevenue = useMemo(() => filteredOrders.reduce((s, o) => s + (o.total || 0), 0), [filteredOrders]);
  const posRevenue = useMemo(() => filteredInvoices.reduce((s, i) => s + (i.total || 0), 0), [filteredInvoices]);
  const totalReturnsRefund = useMemo(() => filteredReturns.reduce((s, r) => s + (r.refundAmount || 0), 0), [filteredReturns]);
  const totalRevenue = Math.max(0, onlineRevenue + posRevenue - totalReturnsRefund);

  const totalCOGS = useMemo(() => {
    const onlineCost = filteredOrders.reduce((sum, o) => {
      return (
        sum +
        o.items.reduce((iSum, item) => {
          const unitCost = item.costPrice || productsMap.get(item.productId) || Math.round(item.unitPrice * 0.7);
          return iSum + unitCost * item.quantity;
        }, 0)
      );
    }, 0);

    const posCost = filteredInvoices.reduce((sum, inv) => {
      return (
        sum +
        inv.items.reduce((iSum, item) => {
          const unitCost = productsMap.get(item.productId) || Math.round(item.unitPrice * 0.7);
          return iSum + unitCost * item.quantity;
        }, 0)
      );
    }, 0);

    return onlineCost + posCost;
  }, [filteredOrders, filteredInvoices, productsMap]);

  const grossProfit = totalRevenue - totalCOGS;
  const totalExpenses = useMemo(() => filteredExpenses.reduce((s, e) => s + (e.amount || 0), 0), [filteredExpenses]);
  const netProfit = grossProfit - totalExpenses;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  // Supplier Payables (Remaining unpaid PO amounts)
  const supplierPayables = useMemo(() => {
    return purchaseOrders
      .filter((po) => po.status !== 'cancelled' && (po.remainingAmount || 0) > 0)
      .reduce((sum, po) => sum + (po.remainingAmount || 0), 0);
  }, [purchaseOrders]);

  // Top Selling Products (POS + Online combined)
  const topProducts = useMemo(() => {
    const map: Record<
      string,
      { id: string; nameAr: string; storeId: StoreId; unitPrice: number; count: number; totalSales: number }
    > = {};

    const collectItem = (item: { productId: string; nameAr: string; storeId: StoreId; unitPrice: number; quantity: number; totalPrice: number }) => {
      if (storeFilter !== 'all' && item.storeId !== storeFilter) return;
      const pId = item.productId;
      if (!map[pId]) {
        map[pId] = {
          id: pId,
          nameAr: item.nameAr,
          storeId: item.storeId,
          unitPrice: item.unitPrice,
          count: 0,
          totalSales: 0,
        };
      }
      map[pId].count += item.quantity;
      map[pId].totalSales += item.totalPrice;
    };

    filteredOrders.forEach((o) => o.items.forEach(collectItem));
    filteredInvoices.forEach((inv) => inv.items.forEach(collectItem));

    return Object.values(map).sort((a, b) => b.totalSales - a.totalSales).slice(0, 10);
  }, [filteredOrders, filteredInvoices, storeFilter]);

  if (!canViewFinancialReports) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بالوصول إلى التقارير المالية والأرباح</p>
      </div>
    );
  }

  const handlePrintReport = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const today = new Date().toISOString().split('T')[0];
    exportWorkbookToXlsx(`albasha-financial-report-${today}.xlsx`, [
      {
        name: 'ملخص الأرباح والخسائر',
        rows: [
          { 'البند': 'مبيعات المتجر الإلكتروني', 'القيمة': onlineRevenue },
          { 'البند': 'مبيعات نقطة البيع (POS)', 'القيمة': posRevenue },
          { 'البند': 'إجمالي المرتجعات', 'القيمة': -totalReturnsRefund },
          { 'البند': 'صافي الإيرادات', 'القيمة': totalRevenue },
          { 'البند': 'تكلفة البضاعة المباعة (COGS)', 'القيمة': -totalCOGS },
          { 'البند': 'مجمل الربح', 'القيمة': grossProfit },
          { 'البند': 'المصروفات التشغيلية', 'القيمة': -totalExpenses },
          { 'البند': 'صافي الربح الفعلي', 'القيمة': netProfit },
          { 'البند': 'هامش الربح %', 'القيمة': Number(profitMargin.toFixed(2)) },
          { 'البند': 'ذمم الموردين الآجلة', 'القيمة': supplierPayables },
        ],
      },
      {
        name: 'الطلبات الإلكترونية',
        rows: filteredOrders.map((o) => ({
          'رقم الطلب': o.orderNumber,
          'التاريخ': o.createdAt.split('T')[0],
          'العميل': o.customerName,
          'الهاتف': o.customerPhone,
          'المنطقة': o.customerArea || o.customerCity,
          'الحالة': getOrderStatusLabel(o.status),
          'طريقة الدفع': getPaymentMethodLabel(o.paymentMethod),
          'الخصم': o.discount,
          'التوصيل': o.shippingFee,
          'الإجمالي': o.total,
        })),
      },
      {
        name: 'فواتير الكاشير POS',
        rows: filteredInvoices.map((i) => ({
          'رقم الفاتورة': i.invoiceNumber,
          'التاريخ': i.date,
          'الوقت': i.time,
          'الكاشير': i.cashierName,
          'العميل': i.customerName,
          'طريقة الدفع': getPaymentMethodLabel(i.paymentMethod),
          'كاش': i.cashAmount ?? (i.paymentMethod === 'cash' ? i.total : 0),
          'شبكة': i.cardAmount ?? (i.paymentMethod === 'card' ? i.total : 0),
          'محفظة': i.walletAmount ?? (i.paymentMethod === 'wallet' ? i.total : 0),
          'الخصم': i.discount,
          'الإجمالي': i.total,
        })),
      },
      {
        name: 'المصروفات',
        rows: filteredExpenses.map((e) => ({
          'العنوان': e.title,
          'الفئة': e.category,
          'التاريخ': e.date,
          'المبلغ': e.amount,
          'بواسطة': e.createdBy,
          'ملاحظات': e.notes || '',
        })),
      },
      {
        name: 'المرتجعات',
        rows: filteredReturns.map((r) => ({
          'رقم المرتجع': r.returnNumber,
          'المنتج': r.productName,
          'الكمية': r.quantity,
          'السبب': r.reason,
          'الحالة': r.condition,
          'المبلغ المسترد': r.refundAmount,
          'أعيد للمخزون': r.returnedToInventory ? 'نعم' : 'لا',
        })),
      },
      {
        name: 'الأكثر مبيعاً',
        rows: topProducts.map((tp, idx) => ({
          'الترتيب': idx + 1,
          'المنتج': tp.nameAr,
          'القسم': stores.find((s) => s.id === tp.storeId)?.nameAr || tp.storeId,
          'الكمية المباعة': tp.count,
          'سعر الوحدة': tp.unitPrice,
          'إجمالي الإيراد': tp.totalSales,
        })),
      },
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <FileBarChart className="w-6 h-6 text-pink-400" />
            <span>التقارير المالية والأرباح الموحدة (POS + الأونلاين)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            قائمة الدخل الشاملة (إيرادات الكاشير والمتجر - المرتجعات - التكلفة - المصروفات) وذمم الموردين
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-600/20"
          >
            <Download className="w-4 h-4" />
            <span>تصدير Excel (.xlsx)</span>
          </button>
          <button
            onClick={handlePrintReport}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center gap-2 border border-zinc-700 transition"
          >
            <Printer className="w-4 h-4 text-pink-400" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900 p-3 rounded-2xl border border-zinc-800 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-zinc-400 font-bold ml-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-pink-400" />
            الفترة:
          </span>
          {[
            { id: 'today', label: 'اليوم' },
            { id: '7days', label: 'آخر 7 أيام' },
            { id: 'month', label: 'هذا الشهر' },
            { id: 'year', label: 'هذا العام' },
            { id: 'all', label: 'كل الفترات' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriodFilter(p.id as typeof periodFilter)}
              className={`px-3 py-1.5 rounded-xl font-bold transition shrink-0 ${
                periodFilter === p.id
                  ? 'bg-pink-600 text-white shadow'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <select
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value as StoreId | 'all')}
          className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
        >
          <option value="all">جميع الأقسام التجارية الخمسة</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nameAr}
            </option>
          ))}
        </select>
      </div>

      {/* Financial Statement (P&L Key Metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* 1. Net Omnichannel Revenue */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-bold">صافي المبيعات (POS + أونلاين)</span>
            <div className="p-2 rounded-xl bg-pink-500/15 text-pink-400">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <span className="text-xl font-black text-white font-mono block">
            {formatPrice(totalRevenue)}
          </span>
          <span className="text-[10px] text-zinc-500 block">
            {filteredInvoices.length} كاشير · {filteredOrders.length} أونلاين · مرتجع: -{formatPrice(totalReturnsRefund)}
          </span>
        </div>

        {/* 2. COGS */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-bold">تكلفة البضاعة المباعة</span>
            <div className="p-2 rounded-xl bg-zinc-800 text-zinc-300">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <span className="text-xl font-black text-zinc-300 font-mono block">
            {formatPrice(totalCOGS)}
          </span>
          <span className="text-[10px] text-zinc-500 block">
            مجمل الربح: <strong className="text-emerald-400">{formatPrice(grossProfit)}</strong>
          </span>
        </div>

        {/* 3. Operating Expenses */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-bold">المصروفات التشغيلية</span>
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <span className="text-xl font-black text-rose-400 font-mono block">
            {formatPrice(totalExpenses)}
          </span>
          <span className="text-[10px] text-zinc-500 block">
            سندات الصرف: {filteredExpenses.length}
          </span>
        </div>

        {/* 4. Supplier Payables */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400 font-bold">ذمم الموردين الآجلة</span>
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <span className="text-xl font-black text-cyan-400 font-mono block">
            {formatPrice(supplierPayables)}
          </span>
          <span className="text-[10px] text-zinc-500 block">
            مستحقات أوامر الشراء غير المسددة
          </span>
        </div>

        {/* 5. Net Profit */}
        <div
          className={`p-5 rounded-3xl border space-y-2 ${
            netProfit >= 0
              ? 'bg-gradient-to-br from-emerald-950/40 via-zinc-900 to-zinc-900 border-emerald-500/40'
              : 'bg-gradient-to-br from-rose-950/40 via-zinc-900 to-zinc-900 border-rose-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-300 font-bold">صافي الربح الفعلي</span>
            <div
              className={`p-2 rounded-xl ${
                netProfit >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <span
            className={`text-xl font-black font-mono block ${
              netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatPrice(netProfit)}
          </span>
          <span className="text-[10px] text-zinc-400 block font-bold">
            هامش الربح: <strong className="text-pink-400">{profitMargin.toFixed(1)}%</strong>
          </span>
        </div>
      </div>

      {/* Top Selling Products Breakdown */}
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-pink-400" />
            <h3 className="font-bold text-sm text-white">الأصناف الأكثر مبيعاً (كاشير POS + المتجر الإلكتروني)</h3>
          </div>
          <span className="text-xs text-zinc-500">أفضل {topProducts.length} أصناف</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">المنتج</th>
                <th className="p-3">القسم</th>
                <th className="p-3 text-center">الكمية المباعة</th>
                <th className="p-3">سعر الوحدة</th>
                <th className="p-3 text-left">إجمالي الإيراد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {topProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-zinc-500">
                    لا توجد بيانات مبيعات في الفترة المختارة
                  </td>
                </tr>
              ) : (
                topProducts.map((item, idx) => {
                  const st = stores.find((s) => s.id === item.storeId);
                  return (
                    <tr key={item.id} className="hover:bg-zinc-800/30">
                      <td className="p-3 font-mono text-zinc-500 font-bold">{idx + 1}</td>
                      <td className="p-3 font-bold text-white text-sm">{item.nameAr}</td>
                      <td className="p-3 text-zinc-400">{st ? st.nameAr : item.storeId}</td>
                      <td className="p-3 text-center font-mono font-bold text-pink-400">
                        {item.count} قطعة
                      </td>
                      <td className="p-3 font-mono text-zinc-300">{formatPrice(item.unitPrice)}</td>
                      <td className="p-3 font-mono font-black text-emerald-400 text-left text-sm">
                        {formatPrice(item.totalSales)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
