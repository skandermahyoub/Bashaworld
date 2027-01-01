/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Comprehensive CRM & Customers Management
 */

import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  MapPin,
  Edit2,
  Trash2,
  X,
  MessageCircle,
  Filter,
  ShieldAlert,
  Download,
  Eye,
  Package,
  Receipt,
  Clock,
  CheckCircle2,
  Phone,
  Mail,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { Customer, Invoice, Order } from '../../../types';
import { exportWorkbookToXlsx } from '../../../utils/excelExport';
import {
  getOrderStatusBadgeClass,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  isCurrentOrderStatus,
  isPastOrderStatus,
} from '../../../utils/orderStatus';

function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

function matchesCustomer(
  customer: Customer,
  record: { customerId?: string; customerPhone?: string }
): boolean {
  if (record.customerId && record.customerId === customer.id) return true;
  const custDigits = normalizePhoneDigits(customer.phone);
  const recDigits = normalizePhoneDigits(record.customerPhone);
  if (custDigits.length >= 6 && recDigits.length >= 6) {
    const suffixLen = Math.min(7, custDigits.length, recDigits.length);
    return recDigits.endsWith(custDigits.slice(-suffixLen));
  }
  return false;
}

export const CustomersTab: React.FC = () => {
  const { refreshCounter, refreshData, showToast, formatPrice, confirmAction } = useApp();
  const { can } = useAuth();
  const customers = useMemo(() => StorageService.getCustomers(), [refreshCounter]);
  const allOrders = useMemo(() => StorageService.getOrders(), [refreshCounter]);
  const allInvoices = useMemo(() => StorageService.getInvoices(), [refreshCounter]);

  const canManageCustomers = can('customers.manage');

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'bronze' | 'silver' | 'gold' | 'vip'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [profileCustomer, setProfileCustomer] = useState<Customer | null>(null);
  const [profileTab, setProfileTab] = useState<'current' | 'past' | 'invoices'>('current');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdjustPointsModalOpen, setIsAdjustPointsModalOpen] = useState(false);
  const [pointsAdjustment, setPointsAdjustment] = useState<number>(0);

  const customerActivityMap = useMemo(() => {
    const map = new Map<string, { orders: Order[]; invoices: Invoice[] }>();
    for (const c of customers) {
      const orders = allOrders
        .filter((o) => matchesCustomer(c, o))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const invoices = allInvoices
        .filter((inv) => matchesCustomer(c, inv))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      map.set(c.id, { orders, invoices });
    }
    return map;
  }, [customers, allOrders, allInvoices]);

  const profileActivity = useMemo(() => {
    if (!profileCustomer) {
      return { orders: [] as Order[], currentOrders: [] as Order[], pastOrders: [] as Order[], invoices: [] as Invoice[], computedTotal: 0 };
    }
    const entry = customerActivityMap.get(profileCustomer.id) || { orders: [], invoices: [] };
    const currentOrders = entry.orders.filter((o) => isCurrentOrderStatus(o.status));
    const pastOrders = entry.orders.filter((o) => isPastOrderStatus(o.status));
    const validOrdersSum = entry.orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const validInvoicesSum = entry.invoices
      .filter((inv) => inv.status === 'completed')
      .reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
    const computedTotal = Math.max(profileCustomer.totalSpent || 0, validOrdersSum + validInvoicesSum);
    return {
      orders: entry.orders,
      currentOrders,
      pastOrders,
      invoices: entry.invoices,
      computedTotal,
    };
  }, [profileCustomer, customerActivityMap]);

  const handleOpenProfile = (customer: Customer) => {
    const entry = customerActivityMap.get(customer.id);
    const hasCurrent = entry?.orders.some((o) => isCurrentOrderStatus(o.status));
    const hasPast = entry?.orders.some((o) => isPastOrderStatus(o.status));
    const hasInvoices = (entry?.invoices.length || 0) > 0;
    setProfileTab(hasCurrent ? 'current' : hasPast ? 'past' : hasInvoices ? 'invoices' : 'current');
    setProfileCustomer(customer);
  };

  // Form State for Add / Edit Customer
  const [formCustomer, setFormCustomer] = useState<Partial<Customer>>({
    name: '',
    phone: '',
    email: '',
    city: 'عدن',
    tier: 'bronze',
    loyaltyPoints: 0,
    notes: '',
  });

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.city && c.city.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchTier = tierFilter === 'all' || c.tier === tierFilter;
      return matchSearch && matchTier;
    });
  }, [customers, searchQuery, tierFilter]);

  if (!can('customers.view')) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بعرض سجلات العملاء</p>
      </div>
    );
  }

  const handleOpenAddModal = () => {
    if (!canManageCustomers) return;
    setFormCustomer({
      name: '',
      phone: '',
      email: '',
      city: 'عدن',
      tier: 'bronze',
      loyaltyPoints: 0,
      notes: '',
    });
    setSelectedCustomer(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (customer: Customer) => {
    if (!canManageCustomers) return;
    setFormCustomer({ ...customer });
    setSelectedCustomer(customer);
    setIsModalOpen(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCustomers) return;
    if (!formCustomer.name?.trim() || !formCustomer.phone?.trim()) {
      showToast({ type: 'warning', title: 'يرجى إدخال اسم العميل ورقم الهاتف' });
      return;
    }

    const totalSpent = selectedCustomer ? selectedCustomer.totalSpent : 0;
    const ordersCount = selectedCustomer ? selectedCustomer.ordersCount : 0;

    const customerToSave: Customer = {
      id: selectedCustomer ? selectedCustomer.id : `cust-${Date.now()}`,
      name: formCustomer.name.trim(),
      phone: formCustomer.phone.trim(),
      email: formCustomer.email?.trim() || '',
      city: formCustomer.city?.trim() || 'عدن',
      address: formCustomer.address?.trim() || 'عدن - خور مكسر',
      tier: formCustomer.tier || 'bronze',
      loyaltyPoints: Number(formCustomer.loyaltyPoints) || 0,
      totalSpent,
      ordersCount,
      averageOrderValue: selectedCustomer ? selectedCustomer.averageOrderValue : 0,
      walletBalance: selectedCustomer ? selectedCustomer.walletBalance : 0,
      tags: selectedCustomer ? selectedCustomer.tags : ['عميل جديد'],
      lastOrderDate: selectedCustomer?.lastOrderDate,
      createdAt: selectedCustomer ? selectedCustomer.createdAt : new Date().toISOString().split('T')[0],
      notes: formCustomer.notes?.trim(),
    };

    try {
      StorageService.saveCustomer(customerToSave);
      refreshData();
      setIsModalOpen(false);
      showToast({
        type: 'success',
        title: selectedCustomer ? 'تم تحديث بيانات العميل بنجاح' : 'تمت إضافة العميل الجديد بنجاح',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ العميل';
      showToast({ type: 'error', title: msg });
    }
  };

  const handleDeleteCustomer = (id: string, name: string) => {
    if (!canManageCustomers) return;
    confirmAction({
      title: 'حذف عميل',
      message: `هل أنت متأكد من رغبتك في حذف العميل "${name}"؟`,
      confirmLabel: 'حذف العميل',
      variant: 'danger',
      onConfirm: () => {
        StorageService.deleteCustomer(id);
        refreshData();
        showToast({ type: 'info', title: `تم حذف العميل "${name}"` });
      },
    });
  };

  const handleSaveAdjustPoints = () => {
    if (!canManageCustomers || !selectedCustomer) return;
    const newPoints = Math.max(0, selectedCustomer.loyaltyPoints + pointsAdjustment);
    const updated: Customer = { ...selectedCustomer, loyaltyPoints: newPoints };
    StorageService.saveCustomer(updated);
    refreshData();
    setIsAdjustPointsModalOpen(false);
    setSelectedCustomer(updated);
    showToast({
      type: 'success',
      title: 'تم تعديل رصيد نقاط الولاء',
      message: `الرصيد الجديد: ${newPoints} نقطة`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-pink-400" />
            <span>إدارة علاقات العملاء (CRM & Loyalty)</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            سجل العملاء، فئات العضوية، برامج المكافآت والنقاط، والتواصل المباشر
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const today = new Date().toISOString().split('T')[0];
              exportWorkbookToXlsx(`albasha-customers-${today}.xlsx`, [
                {
                  name: 'العملاء',
                  rows: filteredCustomers.map((c) => ({
                    'الاسم': c.name,
                    'الهاتف': c.phone,
                    'البريد': c.email || '',
                    'المدينة': c.city || '',
                    'الفئة': c.tier,
                    'عدد الطلبات': c.ordersCount || 0,
                    'إجمالي المشتريات': c.totalSpent || 0,
                    'نقاط الولاء': c.loyaltyPoints || 0,
                    'تاريخ التسجيل': c.createdAt ? new Date(c.createdAt).toLocaleDateString('ar-YE') : '',
                  })),
                },
              ]);
              showToast({ type: 'success', title: 'تم تصدير قائمة العملاء إلى Excel' });
            }}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير Excel</span>
          </button>
          {canManageCustomers && (
            <button
              onClick={handleOpenAddModal}
              className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-pink-500/20 transition hover:scale-105 active:scale-95"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة عميل جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي العملاء المسجلين</span>
          <span className="text-xl font-black text-white font-mono">{customers.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">عملاء VIP والمتميزين</span>
          <span className="text-xl font-black text-pink-400 font-mono">
            {customers.filter((c) => c.tier === 'vip' || c.tier === 'gold').length}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">إجمالي مشتريات العملاء</span>
          <span className="text-xl font-black text-emerald-400 font-mono">
            {formatPrice(customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0))}
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
          <span className="text-[11px] text-zinc-400 font-bold block">مجموع نقاط الولاء النشطة</span>
          <span className="text-xl font-black text-purple-400 font-mono">
            {customers.reduce((sum, c) => sum + (c.loyaltyPoints || 0), 0).toLocaleString()}
          </span>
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
            placeholder="بحث بالاسم، رقم الهاتف، الإيميل أو المدينة..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 sm:pb-0">
          <span className="text-zinc-400 text-[11px] ml-1 shrink-0 font-bold flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-pink-400" />
            الفئة:
          </span>
          {(['all', 'bronze', 'silver', 'gold', 'vip'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              className={`px-3 py-1.5 rounded-xl font-bold transition shrink-0 ${
                tierFilter === t
                  ? 'bg-pink-600 text-white shadow'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
              }`}
            >
              {t === 'all'
                ? 'الكل'
                : t === 'bronze'
                ? 'برونزي'
                : t === 'silver'
                ? 'فضي'
                : t === 'gold'
                ? 'ذهبي'
                : 'VIP ملكي'}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="p-3.5">العميل</th>
                <th className="p-3.5">رقم الهاتف / واتساب</th>
                <th className="p-3.5">المدينة والمنطقة</th>
                <th className="p-3.5 text-center">الطلبات</th>
                <th className="p-3.5">إجمالي المشتريات</th>
                <th className="p-3.5">نقاط الولاء</th>
                <th className="p-3.5">الفئة</th>
                <th className="p-3.5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-zinc-500">
                    لا يوجد عملاء يطابقون خيارات البحث
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => {
                  const cleanPhone = c.phone.replace(/\D/g, '');
                  const activity = customerActivityMap.get(c.id);
                  const liveOrdersCount = activity?.orders.length || 0;
                  const liveInvoicesCount = activity?.invoices.length || 0;
                  const displayedOrdersCount = Math.max(c.ordersCount || 0, liveOrdersCount);
                  return (
                    <tr key={c.id} className="hover:bg-zinc-800/40 transition">
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(c)}
                          className="text-right group"
                          title="عرض ملف العميل وسجل طلباته"
                        >
                          <div className="font-bold text-white text-sm group-hover:text-pink-400 transition">
                            {c.name}
                          </div>
                          {c.email && <div className="text-[11px] text-zinc-500 font-mono">{c.email}</div>}
                        </button>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-zinc-300 font-bold">{c.phone}</span>
                          <a
                            href={`https://wa.me/${cleanPhone.startsWith('967') ? cleanPhone : '967' + cleanPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition"
                            title="محادثة واتساب مباشرة"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                      <td className="p-3.5 text-zinc-300">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-pink-400" />
                          {c.city || 'عدن'} {c.address ? `(${c.address})` : ''}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(c)}
                          className="inline-flex flex-col items-center justify-center px-2.5 py-1 rounded-xl bg-zinc-800/80 hover:bg-pink-500/20 border border-zinc-700/70 hover:border-pink-500/40 transition"
                          title="فتح سجل طلبات وفواتير العميل"
                        >
                          <span className="font-mono font-bold text-zinc-100">{displayedOrdersCount}</span>
                          {liveInvoicesCount > 0 && (
                            <span className="text-[10px] text-sky-400 font-bold">+{liveInvoicesCount} فاتورة</span>
                          )}
                        </button>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-pink-400">
                        {formatPrice(c.totalSpent || 0)}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-purple-400">
                            {(c.loyaltyPoints || 0).toLocaleString()}
                          </span>
                          {canManageCustomers && (
                            <button
                              onClick={() => {
                                setSelectedCustomer(c);
                                setPointsAdjustment(0);
                                setIsAdjustPointsModalOpen(true);
                              }}
                              className="text-[10px] text-zinc-400 hover:text-purple-300 underline"
                            >
                              تعديل
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            c.tier === 'vip'
                              ? 'bg-pink-500/20 text-pink-400 border border-pink-500/40'
                              : c.tier === 'gold'
                              ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
                              : c.tier === 'silver'
                              ? 'bg-slate-400/20 text-slate-300 border border-slate-400/30'
                              : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                          }`}
                        >
                          {c.tier === 'vip'
                            ? 'VIP ملكي'
                            : c.tier === 'gold'
                            ? 'ذهبي'
                            : c.tier === 'silver'
                            ? 'فضي'
                            : 'برونزي'}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenProfile(c)}
                            className="p-1.5 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 text-pink-400 border border-pink-500/30 transition"
                            title="ملف العميل وسجل الطلبات"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canManageCustomers && (
                            <>
                              <button
                                onClick={() => handleOpenEditModal(c)}
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition"
                                title="تعديل العميل"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCustomer(c.id, c.name)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition"
                                title="حذف العميل"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {isModalOpen && canManageCustomers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-bold text-white">
                  {selectedCustomer ? 'تعديل بيانات العميل' : 'إضافة عميل جديد للـ CRM'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">اسم العميل *</label>
                  <input
                    type="text"
                    required
                    value={formCustomer.name || ''}
                    onChange={(e) => setFormCustomer({ ...formCustomer, name: e.target.value })}
                    placeholder="الاسم الثلاثي للعميل"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-pink-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">رقم الهاتف / الجوال *</label>
                  <input
                    type="tel"
                    required
                    value={formCustomer.phone || ''}
                    onChange={(e) => setFormCustomer({ ...formCustomer, phone: e.target.value })}
                    placeholder="777XXXXXX أو 73XXXXXXX"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">البريد الإلكتروني (اختياري)</label>
                  <input
                    type="email"
                    value={formCustomer.email || ''}
                    onChange={(e) => setFormCustomer({ ...formCustomer, email: e.target.value })}
                    placeholder="customer@example.com"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">فئة العضوية والولاء</label>
                  <select
                    value={formCustomer.tier || 'bronze'}
                    onChange={(e) => setFormCustomer({ ...formCustomer, tier: e.target.value as Customer['tier'] })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="bronze">عضو برونزي (أساسي)</option>
                    <option value="silver">عضو فضي (Silver)</option>
                    <option value="gold">عضو ذهبي (Gold)</option>
                    <option value="vip">عضو VIP ملكي</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">المدينة / المديرية</label>
                  <input
                    type="text"
                    value={formCustomer.city || 'عدن'}
                    onChange={(e) => setFormCustomer({ ...formCustomer, city: e.target.value })}
                    placeholder="عدن - خور مكسر"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">رصيد نقاط الولاء الأولي</label>
                  <input
                    type="number"
                    min="0"
                    value={formCustomer.loyaltyPoints || 0}
                    onChange={(e) =>
                      setFormCustomer({ ...formCustomer, loyaltyPoints: parseInt(e.target.value) || 0 })
                    }
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-purple-400 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">العنوان التفصيلي</label>
                <input
                  type="text"
                  value={formCustomer.address || ''}
                  onChange={(e) => setFormCustomer({ ...formCustomer, address: e.target.value })}
                  placeholder="الشارع، المعلم البارز، رقم المنزل..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">ملاحظات داخلية حول العميل</label>
                <textarea
                  rows={2}
                  value={formCustomer.notes || ''}
                  onChange={(e) => setFormCustomer({ ...formCustomer, notes: e.target.value })}
                  placeholder="تفضيلات العميل، المنتجات المفضلة..."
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
                  {selectedCustomer ? 'حفظ التعديلات' : 'إضافة العميل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Loyalty Points Modal */}
      {isAdjustPointsModalOpen && selectedCustomer && canManageCustomers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl text-right text-zinc-100 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold text-white">تعديل نقاط الولاء للعميل</h3>
              <button
                onClick={() => setIsAdjustPointsModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs space-y-1">
              <span className="text-zinc-400 block">العميل:</span>
              <span className="font-bold text-white text-sm">{selectedCustomer.name}</span>
              <span className="text-purple-400 block font-mono font-bold">
                الرصيد الحالي: {selectedCustomer.loyaltyPoints} نقطة
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-zinc-400">إضافة أو خصم نقاط (استخدم - للخصم):</label>
              <input
                type="number"
                value={pointsAdjustment}
                onChange={(e) => setPointsAdjustment(parseInt(e.target.value) || 0)}
                placeholder="مثال: 50 أو -20"
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-center text-lg"
              />
              <p className="text-[11px] text-zinc-400 text-center">
                الرصيد بعد التعديل:{' '}
                <strong className="text-pink-400 font-mono">
                  {Math.max(0, selectedCustomer.loyaltyPoints + pointsAdjustment)} نقطة
                </strong>
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800 text-xs">
              <button
                type="button"
                onClick={() => setIsAdjustPointsModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveAdjustPoints}
                className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold"
              >
                تطبيق التعديل
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Customer Full Profile & Operations History Modal */}
      {profileCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] bg-zinc-900 border border-zinc-700 rounded-3xl shadow-2xl text-right text-zinc-100 flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-zinc-800 flex flex-wrap items-start justify-between gap-3 bg-zinc-950/60">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-black text-white">{profileCustomer.name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      profileCustomer.tier === 'vip'
                        ? 'bg-pink-500/20 text-pink-400 border border-pink-500/40'
                        : profileCustomer.tier === 'gold'
                        ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
                        : profileCustomer.tier === 'silver'
                        ? 'bg-slate-400/20 text-slate-300 border border-slate-400/30'
                        : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                    }`}
                  >
                    {profileCustomer.tier === 'vip'
                      ? 'VIP ملكي'
                      : profileCustomer.tier === 'gold'
                      ? 'ذهبي'
                      : profileCustomer.tier === 'silver'
                      ? 'فضي'
                      : 'برونزي'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                  <span className="flex items-center gap-1 font-mono text-zinc-200">
                    <Phone className="w-3.5 h-3.5 text-pink-400" />
                    {profileCustomer.phone}
                  </span>
                  {profileCustomer.email && (
                    <span className="flex items-center gap-1 font-mono">
                      <Mail className="w-3.5 h-3.5 text-pink-400" />
                      {profileCustomer.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-pink-400" />
                    {profileCustomer.city || 'عدن'}
                    {profileCustomer.address ? ` - ${profileCustomer.address}` : ''}
                  </span>
                </div>
                {profileCustomer.notes && (
                  <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-1.5 inline-block mt-1">
                    ملاحظات الإدارة: {profileCustomer.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`https://wa.me/${(() => {
                    const digits = normalizePhoneDigits(profileCustomer.phone);
                    return digits.startsWith('967') ? digits : `967${digits}`;
                  })()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date().toISOString().split('T')[0];
                    exportWorkbookToXlsx(`customer-${profileCustomer.phone}-${today}.xlsx`, [
                      {
                        name: 'الطلبات الإلكترونية',
                        rows: profileActivity.orders.map((o) => ({
                          'رقم الطلب': o.orderNumber,
                          'الحالة': getOrderStatusLabel(o.status),
                          'التاريخ': o.createdAt ? new Date(o.createdAt).toLocaleString('ar-YE') : '',
                          'طريقة الدفع': getPaymentMethodLabel(o.paymentMethod),
                          'الأصناف': o.items.map((i) => `${i.nameAr} (${i.quantity})`).join(' | '),
                          'الإجمالي': o.total,
                          'المدينة': o.customerCity,
                          'العنوان': o.customerAddress,
                        })),
                      },
                      {
                        name: 'فواتير نقطة البيع',
                        rows: profileActivity.invoices.map((inv) => ({
                          'رقم الفاتورة': inv.invoiceNumber,
                          'الحالة':
                            inv.status === 'completed'
                              ? 'مكتملة'
                              : inv.status === 'refunded'
                              ? 'مستردة'
                              : 'ملغاة',
                          'التاريخ': `${inv.date} ${inv.time}`,
                          'الكاشير': inv.cashierName,
                          'طريقة الدفع': getPaymentMethodLabel(inv.paymentMethod),
                          'الأصناف': inv.items.map((i) => `${i.nameAr} (${i.quantity})`).join(' | '),
                          'الإجمالي': inv.total,
                        })),
                      },
                    ]);
                    showToast({ type: 'success', title: `تم تصدير كشف العميل "${profileCustomer.name}"` });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>تصدير</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileCustomer(null)}
                  className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* KPI Summary */}
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-b border-zinc-800">
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 font-bold block">الطلبات الحالية</span>
                <span className="text-lg font-black font-mono text-amber-400">
                  {profileActivity.currentOrders.length}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 font-bold block">الطلبات السابقة</span>
                <span className="text-lg font-black font-mono text-emerald-400">
                  {profileActivity.pastOrders.length}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 font-bold block">فواتير POS</span>
                <span className="text-lg font-black font-mono text-sky-400">
                  {profileActivity.invoices.length}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 font-bold block">إجمالي المشتريات / النقاط</span>
                <span className="text-sm font-black font-mono text-pink-400 block">
                  {formatPrice(profileActivity.computedTotal)}
                </span>
                <span className="text-[10px] font-bold text-purple-400 font-mono">
                  {(profileCustomer.loyaltyPoints || 0).toLocaleString()} نقطة
                </span>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-4 pt-3 pb-2 flex items-center gap-2 border-b border-zinc-800 overflow-x-auto text-xs">
              <button
                type="button"
                onClick={() => setProfileTab('current')}
                className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shrink-0 transition ${
                  profileTab === 'current'
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>الطلبات الحالية ({profileActivity.currentOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('past')}
                className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shrink-0 transition ${
                  profileTab === 'past'
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>الطلبات السابقة ({profileActivity.pastOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('invoices')}
                className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shrink-0 transition ${
                  profileTab === 'invoices'
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>فواتير الكاشير ({profileActivity.invoices.length})</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {profileTab === 'current' || profileTab === 'past' ? (
                (() => {
                  const list =
                    profileTab === 'current'
                      ? profileActivity.currentOrders
                      : profileActivity.pastOrders;
                  if (list.length === 0) {
                    return (
                      <div className="py-12 text-center text-zinc-500 space-y-2">
                        <Package className="w-10 h-10 mx-auto text-zinc-700" />
                        <p>
                          {profileTab === 'current'
                            ? 'لا توجد طلبات حالية قيد التنفيذ لهذا العميل.'
                            : 'لا توجد طلبات سابقة مكتملة أو ملغاة لهذا العميل.'}
                        </p>
                      </div>
                    );
                  }
                  return list.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-pink-400 text-sm">
                            {ord.orderNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getOrderStatusBadgeClass(
                              ord.status
                            )}`}
                          >
                            {getOrderStatusLabel(ord.status)}
                          </span>
                        </div>
                        <span className="font-mono font-black text-white text-sm">
                          {formatPrice(ord.total)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                        <span>
                          التاريخ:{' '}
                          <strong className="text-zinc-200 font-mono">
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleString('ar-YE') : '-'}
                          </strong>
                        </span>
                        <span>
                          الدفع:{' '}
                          <strong className="text-zinc-200">
                            {getPaymentMethodLabel(ord.paymentMethod)}
                            {ord.walletName ? ` (${ord.walletName})` : ''}
                          </strong>
                        </span>
                        <span>
                          العنوان:{' '}
                          <strong className="text-zinc-200">
                            {ord.customerCity}
                            {ord.customerAddress ? ` - ${ord.customerAddress}` : ''}
                          </strong>
                        </span>
                      </div>

                      <div className="pt-2 border-t border-zinc-800/80 space-y-1">
                        {ord.items.map((item, idx) => (
                          <div
                            key={`${ord.id}-item-${idx}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-zinc-200">
                              {item.nameAr}{' '}
                              <span className="text-zinc-400 font-mono">× {item.quantity}</span>
                            </span>
                            <span className="font-mono text-zinc-300">
                              {formatPrice(item.totalPrice || item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                        {(ord.discount > 0 || ord.shippingFee > 0) && (
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-zinc-400">
                            {ord.shippingFee > 0 && (
                              <span>التوصيل: {formatPrice(ord.shippingFee)}</span>
                            )}
                            {ord.discount > 0 && (
                              <span className="text-emerald-400">
                                الخصم: -{formatPrice(ord.discount)}
                                {ord.couponCode ? ` (${ord.couponCode})` : ''}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ));
                })()
              ) : profileActivity.invoices.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 space-y-2">
                  <Receipt className="w-10 h-10 mx-auto text-zinc-700" />
                  <p>لا توجد فواتير نقطة بيع (POS) مسجلة لهذا العميل.</p>
                </div>
              ) : (
                profileActivity.invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-sky-400 text-sm">
                          {inv.invoiceNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            inv.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : inv.status === 'refunded'
                              ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {inv.status === 'completed'
                            ? 'مكتملة'
                            : inv.status === 'refunded'
                            ? 'مستردة'
                            : 'ملغاة'}
                        </span>
                      </div>
                      <span className="font-mono font-black text-white text-sm">
                        {formatPrice(inv.total)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                      <span>
                        التاريخ:{' '}
                        <strong className="text-zinc-200 font-mono">
                          {inv.date} {inv.time}
                        </strong>
                      </span>
                      <span>
                        الكاشير: <strong className="text-zinc-200">{inv.cashierName}</strong>
                      </span>
                      <span>
                        الدفع:{' '}
                        <strong className="text-zinc-200">
                          {getPaymentMethodLabel(inv.paymentMethod)}
                        </strong>
                      </span>
                    </div>

                    <div className="pt-2 border-t border-zinc-800/80 space-y-1">
                      {inv.items.map((item, idx) => (
                        <div
                          key={`${inv.id}-item-${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-zinc-200">
                            {item.nameAr}{' '}
                            <span className="text-zinc-400 font-mono">× {item.quantity}</span>
                          </span>
                          <span className="font-mono text-zinc-300">
                            {formatPrice(item.totalPrice || item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-2 text-xs">
              {canManageCustomers ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = profileCustomer;
                    setProfileCustomer(null);
                    handleOpenEditModal(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>تعديل بيانات العميل</span>
                </button>
              ) : (
                <span className="text-zinc-500 text-[11px]">وضع العرض فقط</span>
              )}
              <button
                type="button"
                onClick={() => setProfileCustomer(null)}
                className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold"
              >
                إغلاق الملف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
