/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Purchase Orders & Inbound Shipments
 */

import React, { useState, useMemo } from 'react';
import {
  Receipt,
  Plus,
  Search,
  CheckCircle,
  Truck,
  Trash2,
  X,
  PlusCircle,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { PurchaseOrder, StoreId } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';

export const PurchasingTab: React.FC = () => {
  const { stores, refreshCounter, refreshData, showToast, formatPrice, currentUser, confirmAction } = useApp();
  const { can } = useAuth();

  const purchaseOrders = useMemo(() => StorageService.getPurchaseOrders(), [refreshCounter]);
  const suppliers = useMemo(() => StorageService.getSuppliers(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);

  const canAccessPurchasing = can('admin.access');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ordered' | 'received'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New PO Form State
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [targetStoreId, setTargetStoreId] = useState<StoreId>('shisha');
  const [expectedDelivery, setExpectedDelivery] = useState<string>('');
  const [poNotes, setPoNotes] = useState<string>('');
  const [lineItems, setLineItems] = useState<
    Array<{ productId: string; productName: string; quantity: number; cost: number }>
  >([]);

  const filteredPOs = useMemo(() => {
    return purchaseOrders.filter((po) => {
      const matchSearch =
        po.poNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        po.supplierName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'all' || po.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [purchaseOrders, searchQuery, statusFilter]);

  const calculatedTotalCost = useMemo(() => {
    return lineItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.cost) || 0), 0);
  }, [lineItems]);

  if (!canAccessPurchasing) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بالوصول إلى أوامر الشراء والتوريد</p>
      </div>
    );
  }

  const handleOpenNewPO = () => {
    if (suppliers.length === 0) {
      showToast({ type: 'warning', title: 'يرجى إضافة مورد أولاً قبل إنشاء أمر شراء' });
      return;
    }
    setSelectedSupplierId(suppliers[0]?.id || '');
    setTargetStoreId('shisha');
    setExpectedDelivery(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
    setPoNotes('');
    const storeProducts = products.filter((p) => p.storeId === 'shisha');
    if (storeProducts.length > 0) {
      setLineItems([
        {
          productId: storeProducts[0].id,
          productName: storeProducts[0].nameAr,
          quantity: 10,
          cost: storeProducts[0].costPrice || Math.round(storeProducts[0].sellingPrice * 0.7),
        },
      ]);
    } else {
      setLineItems([]);
    }
    setIsModalOpen(true);
  };

  const handleAddLineItem = () => {
    const storeProducts = products.filter((p) => p.storeId === targetStoreId);
    const p = storeProducts[0] || products[0];
    if (!p) return;
    setLineItems((prev) => [
      ...prev,
      {
        productId: p.id,
        productName: p.nameAr,
        quantity: 1,
        cost: p.costPrice || Math.round(p.sellingPrice * 0.7),
      },
    ]);
  };

  const handleUpdateLineItem = (index: number, key: string, value: string | number) => {
    setLineItems((prev) => {
      const next = [...prev];
      if (key === 'productId') {
        const prod = products.find((p) => p.id === value);
        if (prod) {
          next[index] = {
            ...next[index],
            productId: prod.id,
            productName: prod.nameAr,
            cost: prod.costPrice || Math.round(prod.sellingPrice * 0.7),
          };
        }
      } else {
        next[index] = {
          ...next[index],
          [key]: value,
        };
      }
      return next;
    });
  };

  const handleRemoveLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    if (lineItems.length === 0) {
      showToast({ type: 'warning', title: 'يرجى إضافة صنف واحد على الأقل لأمر الشراء' });
      return;
    }
    const sup = suppliers.find((s) => s.id === selectedSupplierId);
    if (!sup) return;

    StorageService.createPurchaseOrder({
      storeId: targetStoreId,
      supplierId: sup.id,
      supplierName: sup.name,
      items: lineItems.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        quantity: Number(it.quantity) || 1,
        cost: Number(it.cost) || 0,
        receivedQty: 0,
      })),
      totalCost: calculatedTotalCost,
      paidAmount: 0,
      remainingAmount: calculatedTotalCost,
      status: 'ordered',
      expectedDelivery: expectedDelivery || undefined,
      notes: poNotes.trim() || undefined,
    });

    refreshData();
    setIsModalOpen(false);
    showToast({ type: 'success', title: 'تم إصدار أمر الشراء والتوريد بنجاح' });
  };

  const handleReceivePO = (po: PurchaseOrder) => {
    confirmAction({
      title: 'استلام أمر التوريد',
      message: `هل تؤكد استلام كامل شحنة أمر التوريد ${po.poNumber} وإضافتها للمخزون آلياً؟`,
      confirmLabel: 'تأكيد الاستلام',
      variant: 'default',
      onConfirm: () => {
        StorageService.receivePurchaseOrder(po.id, currentUser.name);
        refreshData();
        showToast({
          type: 'success',
          title: 'تم استلام الشحنة بنجاح',
          message: 'تمت زيادة كميات المنتجات في المخزون وتسجيل الحركات المخزنية',
        });
      },
    });
  };

  const handleDeletePO = (id: string, poNumber: string) => {
    confirmAction({
      title: 'حذف أمر الشراء',
      message: `هل أنت متأكد من حذف أمر الشراء ${poNumber}؟`,
      confirmLabel: 'حذف',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deletePurchaseOrder(id);
        refreshData();
        showToast({ type: 'info', title: `تم حذف أمر الشراء ${poNumber}` });
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Receipt className="w-6 h-6 text-pink-400" />
            <span>أوامر الشراء والتوريد (Purchase Orders)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            إصدار ومتابعة أوامر الشراء من الموردين، وإدخال الشحنات الواردة للمستودع آلياً
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const today = new Date().toISOString().split('T')[0];
              exportWorkbookToXlsx(`albasha-purchase-orders-${today}.xlsx`, [
                {
                  name: 'أوامر الشراء',
                  rows: filteredPOs.map((po) => ({
                    'رقم الأمر': po.poNumber,
                    'المورد': po.supplierName,
                    'الحالة': po.status === 'received' ? 'تم الاستلام' : po.status === 'cancelled' ? 'ملغي' : 'قيد التوريد',
                    'عدد الأصناف': po.items.length,
                    'الإجمالي': po.totalCost,
                    'التسليم المتوقع': po.expectedDelivery || '',
                    'تاريخ الإنشاء': po.createdAt ? new Date(po.createdAt).toLocaleDateString('ar-YE') : '',
                    'ملاحظات': po.notes || '',
                  })),
                },
              ]);
              showToast({ type: 'success', title: 'تم تصدير أوامر الشراء إلى Excel' });
            }}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير Excel</span>
          </button>
          <button
            onClick={handleOpenNewPO}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إصدار أمر شراء (PO)</span>
          </button>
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
            placeholder="بحث برقم أمر الشراء أو اسم المورد..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 sm:pb-0">
          {(['all', 'ordered', 'received'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition shrink-0 ${
                statusFilter === st
                  ? 'bg-pink-600 text-white shadow'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
              }`}
            >
              {st === 'all' ? 'جميع الأوامر' : st === 'ordered' ? 'قيد الشحن / معلق' : 'تم الاستلام والتخزين'}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {filteredPOs.length === 0 ? (
          <div className="py-12 text-center text-zinc-500 bg-zinc-900 rounded-3xl border border-zinc-800">
            لا توجد أوامر شراء مطابقة
          </div>
        ) : (
          filteredPOs.map((po) => {
            const isReceived = po.status === 'received';
            const storeObj = stores.find((s) => s.id === po.storeId);

            return (
              <div
                key={po.id}
                className={`p-5 rounded-3xl bg-zinc-900 border transition space-y-4 ${
                  isReceived ? 'border-zinc-800' : 'border-cyan-500/40 bg-zinc-900/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-black text-pink-400 text-sm bg-zinc-950 px-3 py-1 rounded-xl border border-zinc-800">
                      {po.poNumber}
                    </span>
                    <div>
                      <h3 className="font-bold text-white text-sm flex items-center gap-2">
                        <span>{po.supplierName}</span>
                        {storeObj && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-normal">
                            قسم: {storeObj.nameAr}
                          </span>
                        )}
                      </h3>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        تاريخ الإصدار: {new Date(po.createdAt).toLocaleDateString('ar-YE')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1 ${
                        isReceived
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                      }`}
                    >
                      {isReceived ? <CheckCircle className="w-3.5 h-3.5" /> : <Truck className="w-3.5 h-3.5" />}
                      <span>{isReceived ? 'تم الاستلام والتخزين' : 'طلب قيد الشحن'}</span>
                    </span>

                    {!isReceived && (
                      <button
                        onClick={() => handleReceivePO(po)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition flex items-center gap-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>تأكيد الاستلام بالمستودع</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleDeletePO(po.id, po.poNumber)}
                      className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                      title="حذف أمر الشراء"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Items Breakdown Table */}
                <div className="bg-zinc-950 rounded-2xl border border-zinc-850 overflow-hidden">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-zinc-900/60 border-b border-zinc-800 text-zinc-400">
                      <tr>
                        <th className="p-2.5">الصنف</th>
                        <th className="p-2.5 text-center">الكمية المطلوبة</th>
                        <th className="p-2.5">سعر التكلفة الفردي</th>
                        <th className="p-2.5 text-left">إجمالي التكلفة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-850">
                      {po.items.map((it, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5 font-bold text-white">{it.productName}</td>
                          <td className="p-2.5 text-center font-mono font-bold text-zinc-200">
                            {it.quantity} قطعة
                          </td>
                          <td className="p-2.5 font-mono text-zinc-300">{formatPrice(it.cost)}</td>
                          <td className="p-2.5 font-mono font-bold text-pink-400 text-left">
                            {formatPrice(it.quantity * it.cost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary & Notes */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs gap-2 pt-1">
                  <div className="text-zinc-400">
                    {po.notes && <p>ملاحظات: {po.notes}</p>}
                    {po.expectedDelivery && <p>الموعد المتوقع للتسليم: {po.expectedDelivery}</p>}
                  </div>
                  <div className="text-left">
                    <span className="text-zinc-400 ml-2">الإجمالي الكلي لأمر التوريد:</span>
                    <span className="text-base font-black text-pink-400 font-mono">
                      {formatPrice(po.totalCost)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Purchase Order Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">إصدار أمر شراء وتوريد جديد (PO)</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePO} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">المورد المستهدف *</label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.company || 'مؤسسة'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">القسم المستفيد *</label>
                  <select
                    value={targetStoreId}
                    onChange={(e) => setTargetStoreId(e.target.value as StoreId)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    {stores.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">تاريخ التسليم المتوقع</label>
                  <input
                    type="date"
                    value={expectedDelivery}
                    onChange={(e) => setExpectedDelivery(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              {/* Dynamic Line Items Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-zinc-300 font-bold">أصناف أمر الشراء:</label>
                  <button
                    type="button"
                    onClick={handleAddLineItem}
                    className="px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 text-pink-400 font-bold text-xs flex items-center gap-1 transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>إضافة صنف</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {lineItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 items-center"
                    >
                      <div className="col-span-6">
                        <select
                          value={item.productId}
                          onChange={(e) => handleUpdateLineItem(idx, 'productId', e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-white text-xs font-bold"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nameAr} (المخزون الحالي: {p.stock})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleUpdateLineItem(idx, 'quantity', parseInt(e.target.value) || 1)
                          }
                          placeholder="الكمية"
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-white text-center font-mono"
                        />
                      </div>

                      <div className="col-span-3">
                        <input
                          type="number"
                          min="0"
                          value={item.cost}
                          onChange={(e) =>
                            handleUpdateLineItem(idx, 'cost', parseFloat(e.target.value) || 0)
                          }
                          placeholder="التكلفة"
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-pink-400 font-mono font-bold text-left"
                        />
                      </div>

                      <div className="col-span-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLineItem(idx)}
                          className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="أي شروط توريد، مواعيد تسليم أو تعليمات شحن خاصة..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              {/* Total Cost Display & Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
                <div>
                  <span className="text-zinc-400 block text-[11px]">إجمالي تكلفة أمر التوريد:</span>
                  <span className="text-lg font-black text-pink-400 font-mono">
                    {formatPrice(calculatedTotalCost)}
                  </span>
                </div>

                <div className="flex gap-2">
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
                    إصدار أمر الشراء
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
