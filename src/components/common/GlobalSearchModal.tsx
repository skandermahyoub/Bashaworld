/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Search, X, Package, ShoppingCart, Receipt, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { useAuth } from '../../context/AuthContext';
import { isPriceOnRequest } from '../../utils/productPricing';
import { ProductImage } from './MissingProductImage';

export const GlobalSearchModal: React.FC = () => {
  const {
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    setSelectedProductForModal,
    setMainView,
    setAdminTab,
    formatPrice,
  } = useApp();
  const { can } = useAuth();

  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.trim().toLowerCase();

    const products = StorageService.getProducts().filter(
      (p) =>
        p.status === 'active' &&
        (p.nameAr.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q))
    );

    const canSearchAdminOrders = can('admin.access') && can('orders.view');
    const canSearchAdminCustomers = can('admin.access') && can('customers.view');

    const orders = canSearchAdminOrders
      ? StorageService.getOrders().filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.customerPhone.includes(q)
        )
      : [];

    const invoices = canSearchAdminOrders
      ? StorageService.getInvoices().filter(
          (i) =>
            i.invoiceNumber.toLowerCase().includes(q) ||
            i.customerName.toLowerCase().includes(q) ||
            (i.customerPhone && i.customerPhone.includes(q))
        )
      : [];

    const customers = canSearchAdminCustomers
      ? StorageService.getCustomers().filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.phone.includes(q) ||
            (c.email && c.email.toLowerCase().includes(q))
        )
      : [];

    return { products, orders, invoices, customers };
  }, [query, can]);

  if (!isGlobalSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-3xl shadow-2xl overflow-hidden text-right text-zinc-900 dark:text-zinc-100 flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-pink-600 dark:text-pink-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن منتج، ماركة، نكهة، عطر، باركود أو SKU..."
            className="w-full bg-transparent text-sm sm:text-base text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setIsGlobalSearchOpen(false)}
            className="px-3 py-1 text-xs font-bold rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-pink-600 dark:hover:text-pink-400"
          >
            إغلاق
          </button>
        </div>

        {/* Results Body */}
        <div className="overflow-y-auto p-4 space-y-5">
          {!query.trim() ? (
            <div className="py-10 text-center text-zinc-500 dark:text-zinc-400 space-y-3">
              <p className="text-sm font-bold">بحث سريع ومباشر — جرّب مثلاً:</p>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                {['عود', 'كاليبرن', 'شيشة', 'ساعة', 'قطط'].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setQuery(chip)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 font-bold transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            searchResults && (
              <>
                {searchResults.products.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-black text-pink-600 dark:text-pink-400 mb-2">
                      <Package className="w-4 h-4" />
                      <span>المنتجات ({searchResults.products.length})</span>
                    </div>
                    <div className="space-y-1.5">
                      {searchResults.products.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedProductForModal(p);
                            setIsGlobalSearchOpen(false);
                          }}
                          className="p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 hover:bg-pink-50/70 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/50 flex items-center justify-between cursor-pointer transition"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-950 shrink-0">
                              <ProductImage
                                src={p.mainImage}
                                alt={p.nameAr}
                                storeId={p.storeId}
                                size="sm"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-zinc-900 dark:text-white">{p.nameAr}</p>
                              <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                                <span>{p.brand}</span>
                                <span>·</span>
                                <span>{p.sku}</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-left">
                            {isPriceOnRequest(p.sellingPrice) ? (
                              <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                                عند الاستفسار
                              </p>
                            ) : (
                              <p className="text-sm font-black text-pink-600 dark:text-pink-400">
                                {formatPrice(p.sellingPrice)}
                              </p>
                            )}
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {p.stock > 0 ? `متوفر: ${p.stock}` : p.allowBackorder ? 'حسب الطلب' : 'نفدت الكمية'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.orders.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-cyan-500 mb-2">
                      <ShoppingCart className="w-4 h-4" />
                      <span>الطلبات ({searchResults.orders.length})</span>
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
                          className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/50 flex items-center justify-between cursor-pointer"
                        >
                          <div>
                            <p className="text-sm font-bold">{o.orderNumber}</p>
                            <p className="text-xs text-zinc-500">{o.customerName}</p>
                          </div>
                          <p className="text-sm font-bold text-cyan-500">{formatPrice(o.total)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.invoices.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-500 mb-2">
                      <Receipt className="w-4 h-4" />
                      <span>فواتير POS ({searchResults.invoices.length})</span>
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
                          className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/50 flex items-center justify-between cursor-pointer"
                        >
                          <div>
                            <p className="text-sm font-bold">{inv.invoiceNumber}</p>
                            <p className="text-xs text-zinc-500">{inv.cashierName}</p>
                          </div>
                          <p className="text-sm font-bold text-emerald-500">{formatPrice(inv.total)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.customers.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-pink-500 mb-2">
                      <User className="w-4 h-4" />
                      <span>العملاء ({searchResults.customers.length})</span>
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
                          className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/50 flex items-center justify-between cursor-pointer"
                        >
                          <div>
                            <p className="text-sm font-bold">{c.name}</p>
                            <p className="text-xs text-zinc-500 font-mono">{c.phone}</p>
                          </div>
                          <p className="text-xs font-bold text-pink-500">{formatPrice(c.totalSpent)}</p>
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
            )
          )}
        </div>
      </div>
    </div>
  );
};
