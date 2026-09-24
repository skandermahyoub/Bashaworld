/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Search, X, Package, ShoppingCart, Receipt, User, ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';

export const GlobalSearchModal: React.FC = () => {
  const {
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    setSelectedProductForModal,
    setMainView,
    setAdminTab,
  } = useApp();

  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.trim().toLowerCase();

    // 1. Search products
    const products = StorageService.getProducts().filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
    );

    // 2. Search orders
    const orders = StorageService.getOrders().filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q)
    );

    // 3. Search invoices
    const invoices = StorageService.getInvoices().filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.customerName.toLowerCase().includes(q) ||
        (i.customerPhone && i.customerPhone.includes(q))
    );

    // 4. Search customers
    const customers = StorageService.getCustomers().filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.email && c.email.toLowerCase().includes(q))
    );

    return { products, orders, invoices, customers };
  }, [query]);

  if (!isGlobalSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden text-right text-zinc-100 flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-zinc-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-amber-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن منتج، باركود، SKU، رقم طلب، رقم فاتورة، أو اسم وهاتف عميل..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-none"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-zinc-400 hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setIsGlobalSearchOpen(false)}
            className="px-2.5 py-1 text-xs rounded bg-zinc-800 text-zinc-400 hover:text-white"
          >
            إغلاق (Esc)
          </button>
        </div>

        {/* Results Body */}
        <div className="overflow-y-auto p-4 space-y-5">
          {!query.trim() ? (
            <div className="py-12 text-center text-zinc-500 space-y-2">
              <p className="text-sm font-medium">جرّب البحث عن:</p>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
                <button
                  onClick={() => setQuery('عود')}
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  دهن عود
                </button>
                <button
                  onClick={() => setQuery('كاليبرن')}
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  كاليبرن
                </button>
                <button
                  onClick={() => setQuery('شيشة')}
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
                >
                  شيشة كريستال
                </button>
                <button
                  onClick={() => setQuery('628100')}
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 font-mono"
                >
                  باركود 628100...
                </button>
              </div>
            </div>
          ) : searchResults && (
            <>
              {/* Products Section */}
              {searchResults.products.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-400 mb-2">
                    <Package className="w-4 h-4" />
                    <span>المنتجات والمخزون ({searchResults.products.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {searchResults.products.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedProductForModal(p);
                          setIsGlobalSearchOpen(false);
                        }}
                        className="p-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={p.mainImage}
                            alt={p.nameAr}
                            className="w-10 h-10 rounded-lg object-cover bg-zinc-950"
                          />
                          <div>
                            <p className="text-sm font-bold text-white">{p.nameAr}</p>
                            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
                              <span>SKU: {p.sku}</span>
                              <span>·</span>
                              <span>باركود: {p.barcode}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-amber-400">{p.sellingPrice} ر.س</p>
                          <p className="text-xs text-zinc-400">مخزون: {p.stock}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orders Section */}
              {searchResults.orders.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 mb-2">
                    <ShoppingCart className="w-4 h-4" />
                    <span>الطلبات الإلكترونية ({searchResults.orders.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {searchResults.orders.map((o) => (
                      <div
                        key={o.id}
                        onClick={() => {
                          setMainView('admin');
                          setAdminTab('orders');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="p-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div>
                          <p className="text-sm font-bold text-white">{o.orderNumber}</p>
                          <p className="text-xs text-zinc-400">{o.customerName} ({o.customerPhone})</p>
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-cyan-400">{o.total} ر.س</p>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-700 text-zinc-300">
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Invoices Section */}
              {searchResults.invoices.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 mb-2">
                    <Receipt className="w-4 h-4" />
                    <span>فواتير الكاشير والـ POS ({searchResults.invoices.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {searchResults.invoices.map((inv) => (
                      <div
                        key={inv.id}
                        onClick={() => {
                          setMainView('admin');
                          setAdminTab('orders');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="p-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div>
                          <p className="text-sm font-bold text-white">{inv.invoiceNumber}</p>
                          <p className="text-xs text-zinc-400">كاشير: {inv.cashierName} · {inv.time}</p>
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-emerald-400">{inv.total} ر.س</p>
                          <span className="text-[10px] text-zinc-400">{inv.paymentMethod}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Customers Section */}
              {searchResults.customers.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-400 mb-2">
                    <User className="w-4 h-4" />
                    <span>العملاء CRM ({searchResults.customers.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {searchResults.customers.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => {
                          setMainView('admin');
                          setAdminTab('customers');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="p-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div>
                          <p className="text-sm font-bold text-white">{c.name}</p>
                          <p className="text-xs text-zinc-400 font-mono">{c.phone}</p>
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-bold text-purple-400">إجمالي المشتريات: {c.totalSpent} ر.س</p>
                          <span className="text-[10px] text-zinc-400">فئة {c.tier.toUpperCase()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.products.length === 0 &&
                searchResults.orders.length === 0 &&
                searchResults.invoices.length === 0 &&
                searchResults.customers.length === 0 && (
                  <div className="py-12 text-center text-zinc-500">
                    <p>لا توجد نتائج مطابقة لـ "{query}"</p>
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
