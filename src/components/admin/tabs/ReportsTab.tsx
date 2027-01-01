/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Comprehensive Multi-Currency Financial & Operational Reports Center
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
  Clock,
  Search,
  Coins,
  Receipt,
  Truck,
  Users,
  Layers,
  CreditCard,
  RotateCcw,
  AlertTriangle,
  MapPin,
  Filter,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../../services/storage';
import { CurrencyCode, StoreId } from '../../../types';
import { exportWorkbookToXlsx, ExcelSheetData } from '../../../utils/excelExport';
import { getOrderStatusLabel, getPaymentMethodLabel } from '../../../utils/orderStatus';
import {
  CURRENCY_META,
  DELIVERY_STATUS_LABELS,
  EXPENSE_CATEGORY_LABELS,
  MOVEMENT_TYPE_LABELS,
  PO_STATUS_LABELS,
  RETURN_CONDITION_LABELS,
  RETURN_STATUS_LABELS,
  ReportPeriodPreset,
  computeDateWindow,
  convertFromYER,
  formatDatePart,
  formatFullDateTime,
  formatTimePart,
  getSafeRates,
  isWithinWindow,
  parseDateTimestamp,
  toLocalDateInputValue,
} from '../../../utils/reportHelpers';

type ReportSubTab = 'overview' | 'ledger' | 'products' | 'finance' | 'operations';
type ChannelFilter = 'all' | 'online' | 'pos';

interface UnifiedLedgerRow {
  id: string;
  refNumber: string;
  channel: 'online' | 'pos';
  storeId: StoreId;
  storeName: string;
  timestamp: number;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  location: string;
  staffName: string;
  itemsCount: number;
  itemsSummary: string;
  paymentMethod: string;
  paymentLabel: string;
  walletName: string;
  couponCode: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  cost: number;
  profit: number;
  statusRaw: string;
  statusLabel: string;
  isExcludedFromNet: boolean;
}

export const ReportsTab: React.FC = () => {
  const { stores, settings, activeCurrency, refreshCounter, formatPrice, showToast } = useApp();
  const { can, authUser } = useAuth();

  const orders = useMemo(() => StorageService.getOrders(), [refreshCounter]);
  const invoices = useMemo(() => StorageService.getInvoices(), [refreshCounter]);
  const products = useMemo(() => StorageService.getProducts(), [refreshCounter]);
  const returns = useMemo(() => StorageService.getReturns(), [refreshCounter]);
  const purchaseOrders = useMemo(() => StorageService.getPurchaseOrders(), [refreshCounter]);
  const expenses = useMemo(() => StorageService.getExpenses(), [refreshCounter]);
  const shifts = useMemo(() => StorageService.getShifts(), [refreshCounter]);
  const customers = useMemo(() => StorageService.getCustomers(), [refreshCounter]);
  const deliveries = useMemo(() => StorageService.getDeliveries(), [refreshCounter]);
  const movements = useMemo(() => StorageService.getInventoryMovements(), [refreshCounter]);

  const canViewFinancialReports = can('reports.financial');
  const todayStr = useMemo(() => toLocalDateInputValue(new Date()), []);
  const generatedAt = useMemo(() => new Date(), [refreshCounter]);

  // Filters & Display Controls
  const [activeSubTab, setActiveSubTab] = useState<ReportSubTab>('overview');
  const [periodFilter, setPeriodFilter] = useState<ReportPeriodPreset>('all');
  const [customStartDate, setCustomStartDate] = useState<string>(todayStr);
  const [customStartTime, setCustomStartTime] = useState<string>('00:00');
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);
  const [customEndTime, setCustomEndTime] = useState<string>('23:59');
  const [storeFilter, setStoreFilter] = useState<StoreId | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [reportCurrency, setReportCurrency] = useState<CurrencyCode>(activeCurrency);
  const [showAllCurrencies, setShowAllCurrencies] = useState<boolean>(true);
  const [includeCancelled, setIncludeCancelled] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const rates = useMemo(() => getSafeRates(settings.exchangeRates), [settings.exchangeRates]);

  const fmt = (amountYER: number, curr: CurrencyCode = reportCurrency) => formatPrice(amountYER, curr);

  const fmtCompactAll = (amountYER: number) => {
    const c = convertFromYER(amountYER, rates);
    return `${c.yerOld.toLocaleString('ar-YE')} قديم · ${c.sar.toLocaleString('ar-SA')} ر.س · $${c.usd.toLocaleString('en-US')}`;
  };

  const storeNameOf = (id?: string) => stores.find((s) => s.id === id)?.nameAr || id || 'عام';

  const dateWindow = useMemo(
    () => computeDateWindow(periodFilter, customStartDate, customStartTime, customEndDate, customEndTime),
    [periodFilter, customStartDate, customStartTime, customEndDate, customEndTime]
  );

  const productsById = useMemo(() => {
    const m = new Map<string, (typeof products)[number]>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const q = searchQuery.trim().toLowerCase();

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    if (channelFilter === 'pos') return [];
    return orders.filter((o) => {
      const isCancelled = o.status === 'cancelled' || o.status === 'refunded';
      if (!includeCancelled && isCancelled) return false;
      if (!isWithinWindow(o.createdAt, dateWindow.startMs, dateWindow.endMs)) return false;
      if (storeFilter !== 'all' && !o.items.some((it) => it.storeId === storeFilter)) return false;
      if (paymentFilter !== 'all' && o.paymentMethod !== paymentFilter) return false;
      if (q) {
        const hay = [
          o.orderNumber,
          o.customerName,
          o.customerPhone,
          o.customerCity,
          o.customerArea,
          o.walletName,
          o.couponCode,
          ...o.items.map((i) => i.nameAr),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, channelFilter, includeCancelled, dateWindow, storeFilter, paymentFilter, q]);

  // Filtered POS Invoices
  const filteredInvoices = useMemo(() => {
    if (channelFilter === 'online') return [];
    return invoices.filter((inv) => {
      const isVoid = inv.status !== 'completed';
      if (!includeCancelled && isVoid) return false;
      if (!isWithinWindow(inv.createdAt || inv.date, dateWindow.startMs, dateWindow.endMs, inv.time)) {
        return false;
      }
      if (
        storeFilter !== 'all' &&
        inv.storeId !== storeFilter &&
        !inv.items.some((it) => it.storeId === storeFilter)
      ) {
        return false;
      }
      if (paymentFilter !== 'all' && inv.paymentMethod !== paymentFilter) return false;
      if (q) {
        const hay = [
          inv.invoiceNumber,
          inv.customerName,
          inv.customerPhone,
          inv.cashierName,
          inv.walletName,
          inv.shiftId,
          ...inv.items.map((i) => i.nameAr),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, channelFilter, includeCancelled, dateWindow, storeFilter, paymentFilter, q]);

  // Active (non-cancelled/void) sets used for authoritative P&L sums
  const netOrders = useMemo(
    () => filteredOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded'),
    [filteredOrders]
  );
  const netInvoices = useMemo(
    () => filteredInvoices.filter((inv) => inv.status === 'completed'),
    [filteredInvoices]
  );

  // Filtered Returns
  const filteredReturns = useMemo(() => {
    return returns.filter((r) => {
      if (r.status === 'rejected') return false;
      if (!isWithinWindow(r.createdAt, dateWindow.startMs, dateWindow.endMs)) return false;
      if (storeFilter !== 'all' && r.storeId !== storeFilter) return false;
      if (q) {
        const hay = [r.returnNumber, r.productName, r.customerName, r.reason, r.referenceId]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [returns, dateWindow, storeFilter, q]);

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (!isWithinWindow(e.date, dateWindow.startMs, dateWindow.endMs)) return false;
      if (storeFilter !== 'all' && e.storeId !== storeFilter) return false;
      if (q) {
        const hay = [e.title, e.category, EXPENSE_CATEGORY_LABELS[e.category], e.createdBy, e.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, dateWindow, storeFilter, q]);

  // Filtered Purchase Orders
  const filteredPOs = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (!isWithinWindow(po.createdAt, dateWindow.startMs, dateWindow.endMs)) return false;
      if (storeFilter !== 'all' && po.storeId !== storeFilter) return false;
      if (q) {
        const hay = [po.poNumber, po.supplierName, po.notes].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [purchaseOrders, dateWindow, storeFilter, q]);

  // Filtered Shifts
  const filteredShifts = useMemo(() => {
    return shifts
      .filter((sh) => {
        if (!isWithinWindow(sh.startTime, dateWindow.startMs, dateWindow.endMs)) return false;
        if (storeFilter !== 'all' && sh.storeId !== storeFilter) return false;
        if (q) {
          const hay = [sh.cashierName, sh.id, sh.notes].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (parseDateTimestamp(b.startTime) || 0) - (parseDateTimestamp(a.startTime) || 0));
  }, [shifts, dateWindow, storeFilter, q]);

  // Filtered Deliveries
  const filteredDeliveries = useMemo(() => {
    return deliveries.filter((d) => {
      if (!isWithinWindow(d.updatedAt, dateWindow.startMs, dateWindow.endMs)) return false;
      if (q) {
        const hay = [d.orderNumber, d.driverName, d.customerName, d.customerPhone, d.address]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deliveries, dateWindow, q]);

  // Filtered Inventory Movements
  const filteredMovements = useMemo(() => {
    return movements
      .filter((m) => {
        if (!isWithinWindow(m.date, dateWindow.startMs, dateWindow.endMs)) return false;
        if (storeFilter !== 'all') {
          const p = productsById.get(m.productId);
          if (p && p.storeId !== storeFilter) return false;
        }
        if (q) {
          const hay = [m.productName, m.reason, m.userName, m.type].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (parseDateTimestamp(b.date) || 0) - (parseDateTimestamp(a.date) || 0));
  }, [movements, dateWindow, storeFilter, productsById, q]);

  // Unified Operations Ledger (Online Orders + POS Invoices)
  const unifiedLedger = useMemo<UnifiedLedgerRow[]>(() => {
    const rows: UnifiedLedgerRow[] = [];

    for (const o of filteredOrders) {
      const relevantItems =
        storeFilter === 'all' ? o.items : o.items.filter((it) => it.storeId === storeFilter);
      const itemsSubtotal = relevantItems.reduce(
        (s, it) => s + (it.totalPrice || it.unitPrice * it.quantity),
        0
      );
      const ratio = storeFilter === 'all' || o.subtotal <= 0 ? 1 : Math.min(1, itemsSubtotal / o.subtotal);
      const effectiveTotal = storeFilter === 'all' ? o.total || 0 : Math.round((o.total || 0) * ratio);
      const effectiveDiscount =
        storeFilter === 'all' ? (o.discount || 0) + (o.loyaltyDiscount || 0) : Math.round(((o.discount || 0) + (o.loyaltyDiscount || 0)) * ratio);
      const effectiveShipping = storeFilter === 'all' ? o.shippingFee || 0 : Math.round((o.shippingFee || 0) * ratio);
      const cost = relevantItems.reduce((sum, item) => {
        const unitCost =
          item.costPrice || productsById.get(item.productId)?.costPrice || Math.round(item.unitPrice * 0.7);
        return sum + unitCost * item.quantity;
      }, 0);
      const primaryStore = (relevantItems[0]?.storeId || o.items[0]?.storeId || 'perfume') as StoreId;
      const ts = parseDateTimestamp(o.createdAt) || 0;
      const excluded = o.status === 'cancelled' || o.status === 'refunded';

      rows.push({
        id: `ord-${o.id}`,
        refNumber: o.orderNumber,
        channel: 'online',
        storeId: primaryStore,
        storeName: storeNameOf(primaryStore),
        timestamp: ts,
        date: formatDatePart(o.createdAt),
        time: formatTimePart(o.createdAt),
        customerName: o.customerName || 'عميل أونلاين',
        customerPhone: o.customerPhone || '—',
        location: [o.customerCity, o.customerArea].filter(Boolean).join(' · ') || 'عدن',
        staffName: 'المتجر الإلكتروني',
        itemsCount: relevantItems.reduce((s, i) => s + i.quantity, 0),
        itemsSummary: relevantItems.map((i) => `${i.nameAr} ×${i.quantity}`).join(' | '),
        paymentMethod: o.paymentMethod,
        paymentLabel: getPaymentMethodLabel(o.paymentMethod),
        walletName: o.walletName || '',
        couponCode: o.couponCode || '',
        subtotal: storeFilter === 'all' ? o.subtotal || itemsSubtotal : itemsSubtotal,
        discount: effectiveDiscount,
        shippingFee: effectiveShipping,
        tax: 0,
        total: effectiveTotal,
        cost,
        profit: effectiveTotal - effectiveShipping - cost,
        statusRaw: o.status,
        statusLabel: getOrderStatusLabel(o.status),
        isExcludedFromNet: excluded,
      });
    }

    for (const inv of filteredInvoices) {
      const relevantItems =
        storeFilter === 'all'
          ? inv.items
          : inv.items.filter((it) => it.storeId === storeFilter || inv.storeId === storeFilter);
      const itemsSubtotal = relevantItems.reduce(
        (s, it) => s + (it.totalPrice || it.unitPrice * it.quantity),
        0
      );
      const ratio =
        storeFilter === 'all' || inv.subtotal <= 0 ? 1 : Math.min(1, itemsSubtotal / inv.subtotal);
      const effectiveTotal = storeFilter === 'all' ? inv.total || 0 : Math.round((inv.total || 0) * ratio);
      const effectiveDiscount = storeFilter === 'all' ? inv.discount || 0 : Math.round((inv.discount || 0) * ratio);
      const effectiveTax = storeFilter === 'all' ? inv.tax || 0 : Math.round((inv.tax || 0) * ratio);
      const effectiveShipping = storeFilter === 'all' ? inv.shippingFee || 0 : Math.round((inv.shippingFee || 0) * ratio);
      const cost = relevantItems.reduce((sum, item) => {
        const unitCost = productsById.get(item.productId)?.costPrice || Math.round(item.unitPrice * 0.7);
        return sum + unitCost * item.quantity;
      }, 0);
      const ts = parseDateTimestamp(inv.createdAt || inv.date, inv.time) || 0;
      const excluded = inv.status !== 'completed';

      rows.push({
        id: `inv-${inv.id}`,
        refNumber: inv.invoiceNumber,
        channel: 'pos',
        storeId: inv.storeId,
        storeName: storeNameOf(inv.storeId),
        timestamp: ts,
        date: inv.date || formatDatePart(inv.createdAt),
        time: formatTimePart(inv.createdAt, inv.time),
        customerName: inv.customerName || 'عميل نقدي (كاشير)',
        customerPhone: inv.customerPhone || '—',
        location: 'نقطة البيع (الفرع)',
        staffName: inv.cashierName || 'كاشير',
        itemsCount: relevantItems.reduce((s, i) => s + i.quantity, 0),
        itemsSummary: relevantItems.map((i) => `${i.nameAr} ×${i.quantity}`).join(' | '),
        paymentMethod: inv.paymentMethod,
        paymentLabel: getPaymentMethodLabel(inv.paymentMethod),
        walletName: inv.walletName || '',
        couponCode: '',
        subtotal: storeFilter === 'all' ? inv.subtotal || itemsSubtotal : itemsSubtotal,
        discount: effectiveDiscount,
        shippingFee: effectiveShipping,
        tax: effectiveTax,
        total: effectiveTotal,
        cost,
        profit: effectiveTotal - effectiveTax - effectiveShipping - cost,
        statusRaw: inv.status,
        statusLabel:
          inv.status === 'completed' ? 'مكتملة' : inv.status === 'refunded' ? 'مستردة' : 'ملغاة',
        isExcludedFromNet: excluded,
      });
    }

    return rows.sort((a, b) => b.timestamp - a.timestamp);
  }, [filteredOrders, filteredInvoices, storeFilter, productsById, stores]);

  // Core Financial KPIs
  const financials = useMemo(() => {
    const activeRows = unifiedLedger.filter((r) => !r.isExcludedFromNet);
    const onlineRows = activeRows.filter((r) => r.channel === 'online');
    const posRows = activeRows.filter((r) => r.channel === 'pos');

    const grossSubtotal = activeRows.reduce((s, r) => s + r.subtotal, 0);
    const totalDiscounts = activeRows.reduce((s, r) => s + r.discount, 0);
    const totalShipping = activeRows.reduce((s, r) => s + r.shippingFee, 0);
    const totalTax = activeRows.reduce((s, r) => s + r.tax, 0);
    const onlineRevenue = onlineRows.reduce((s, r) => s + r.total, 0);
    const posRevenue = posRows.reduce((s, r) => s + r.total, 0);
    const grossSales = onlineRevenue + posRevenue;
    const totalReturnsRefund = filteredReturns.reduce((s, r) => s + (r.refundAmount || 0), 0);
    const netRevenue = Math.max(0, grossSales - totalReturnsRefund);
    const totalCOGS = activeRows.reduce((s, r) => s + r.cost, 0);
    const grossProfit = netRevenue - totalCOGS;
    const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
    const totalExpenses = filteredExpenses.reduce((s, e) => s + (e.amount || 0), 0);
    const netProfit = grossProfit - totalExpenses;
    const netMargin = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
    const totalUnitsSold = activeRows.reduce((s, r) => s + r.itemsCount, 0);
    const avgTicket = activeRows.length > 0 ? grossSales / activeRows.length : 0;

    const poTotalCost = filteredPOs
      .filter((po) => po.status !== 'cancelled')
      .reduce((s, po) => s + (po.totalCost || 0), 0);
    const poPaid = filteredPOs
      .filter((po) => po.status !== 'cancelled')
      .reduce((s, po) => s + (po.paidAmount || 0), 0);
    const supplierPayables = purchaseOrders
      .filter((po) => po.status !== 'cancelled' && (storeFilter === 'all' || po.storeId === storeFilter))
      .reduce((s, po) => s + (po.remainingAmount || 0), 0);

    const scopedProducts = products.filter((p) => storeFilter === 'all' || p.storeId === storeFilter);
    const inventoryUnits = scopedProducts.reduce((s, p) => s + Math.max(0, p.stock || 0), 0);
    const inventoryCostValue = scopedProducts.reduce(
      (s, p) => s + Math.max(0, p.stock || 0) * (p.costPrice || 0),
      0
    );
    const inventoryRetailValue = scopedProducts.reduce(
      (s, p) => s + Math.max(0, p.stock || 0) * (p.sellingPrice || 0),
      0
    );
    const lowStockProducts = scopedProducts.filter((p) => p.stock <= (p.minStockThreshold || 5));

    return {
      activeCount: activeRows.length,
      onlineCount: onlineRows.length,
      posCount: posRows.length,
      grossSubtotal,
      totalDiscounts,
      totalShipping,
      totalTax,
      onlineRevenue,
      posRevenue,
      grossSales,
      totalReturnsRefund,
      netRevenue,
      totalCOGS,
      grossProfit,
      grossMargin,
      totalExpenses,
      netProfit,
      netMargin,
      totalUnitsSold,
      avgTicket,
      poTotalCost,
      poPaid,
      supplierPayables,
      inventoryCount: scopedProducts.length,
      inventoryUnits,
      inventoryCostValue,
      inventoryRetailValue,
      inventoryPotentialProfit: Math.max(0, inventoryRetailValue - inventoryCostValue),
      lowStockProducts,
    };
  }, [unifiedLedger, filteredReturns, filteredExpenses, filteredPOs, purchaseOrders, products, storeFilter]);

  // Store-by-Store Breakdown
  const storeBreakdown = useMemo(() => {
    const map = new Map<
      StoreId,
      {
        storeId: StoreId;
        nameAr: string;
        onlineCount: number;
        posCount: number;
        unitsSold: number;
        revenue: number;
        cost: number;
        returnsRefund: number;
        expenses: number;
        netProfit: number;
      }
    >();

    stores.forEach((s) => {
      map.set(s.id, {
        storeId: s.id,
        nameAr: s.nameAr,
        onlineCount: 0,
        posCount: 0,
        unitsSold: 0,
        revenue: 0,
        cost: 0,
        returnsRefund: 0,
        expenses: 0,
        netProfit: 0,
      });
    });

    netOrders.forEach((o) => {
      const seenStores = new Set<StoreId>();
      o.items.forEach((item) => {
        if (storeFilter !== 'all' && item.storeId !== storeFilter) return;
        const row = map.get(item.storeId);
        if (!row) return;
        seenStores.add(item.storeId);
        row.unitsSold += item.quantity;
        row.revenue += item.totalPrice || item.unitPrice * item.quantity;
        const unitCost =
          item.costPrice || productsById.get(item.productId)?.costPrice || Math.round(item.unitPrice * 0.7);
        row.cost += unitCost * item.quantity;
      });
      seenStores.forEach((sid) => {
        const row = map.get(sid);
        if (row) row.onlineCount += 1;
      });
    });

    netInvoices.forEach((inv) => {
      const seenStores = new Set<StoreId>();
      inv.items.forEach((item) => {
        const sid = item.storeId || inv.storeId;
        if (storeFilter !== 'all' && sid !== storeFilter) return;
        const row = map.get(sid);
        if (!row) return;
        seenStores.add(sid);
        row.unitsSold += item.quantity;
        row.revenue += item.totalPrice || item.unitPrice * item.quantity;
        const unitCost = productsById.get(item.productId)?.costPrice || Math.round(item.unitPrice * 0.7);
        row.cost += unitCost * item.quantity;
      });
      seenStores.forEach((sid) => {
        const row = map.get(sid);
        if (row) row.posCount += 1;
      });
    });

    filteredReturns.forEach((r) => {
      const row = map.get(r.storeId);
      if (row) row.returnsRefund += r.refundAmount || 0;
    });

    filteredExpenses.forEach((e) => {
      const row = map.get(e.storeId);
      if (row) row.expenses += e.amount || 0;
    });

    const list = Array.from(map.values()).map((row) => ({
      ...row,
      netProfit: row.revenue - row.returnsRefund - row.cost - row.expenses,
    }));

    return list.sort((a, b) => b.revenue - a.revenue);
  }, [stores, netOrders, netInvoices, filteredReturns, filteredExpenses, productsById, storeFilter]);

  // Payment Methods & Digital Wallets Breakdown
  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number; amount: number }>();
    const add = (key: string, label: string, amount: number) => {
      if (amount <= 0) return;
      const cur = map.get(key) || { key, label, count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += amount;
      map.set(key, cur);
    };

    netOrders.forEach((o) => {
      const label =
        o.paymentMethod === 'wallet' && o.walletName
          ? `محفظة: ${o.walletName}`
          : getPaymentMethodLabel(o.paymentMethod);
      add(`ord:${o.paymentMethod}:${o.walletName || ''}`, label, o.total || 0);
    });

    netInvoices.forEach((inv) => {
      if (inv.paymentMethod === 'split') {
        if ((inv.cashAmount || 0) > 0) add('pos:cash', 'نقدًا (كاش)', inv.cashAmount || 0);
        if ((inv.cardAmount || 0) > 0) add('pos:card', 'شبكة / بطاقة', inv.cardAmount || 0);
        if ((inv.walletAmount || 0) > 0) {
          add(
            `pos:wallet:${inv.walletName || ''}`,
            inv.walletName ? `محفظة: ${inv.walletName}` : 'محفظة / تحويل إلكتروني',
            inv.walletAmount || 0
          );
        }
      } else {
        const label =
          inv.paymentMethod === 'wallet' && inv.walletName
            ? `محفظة: ${inv.walletName}`
            : getPaymentMethodLabel(inv.paymentMethod);
        add(`pos:${inv.paymentMethod}:${inv.walletName || ''}`, label, inv.total || 0);
      }
    });

    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [netOrders, netInvoices]);

  // Daily Timeline Breakdown + Hourly Peak Analysis
  const { dailyBreakdown, hourlyBreakdown } = useMemo(() => {
    const dayMap = new Map<
      string,
      {
        date: string;
        count: number;
        online: number;
        pos: number;
        returns: number;
        expenses: number;
        net: number;
      }
    >();
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0, amount: 0 }));

    const ensureDay = (date: string) => {
      const cur = dayMap.get(date) || {
        date,
        count: 0,
        online: 0,
        pos: 0,
        returns: 0,
        expenses: 0,
        net: 0,
      };
      dayMap.set(date, cur);
      return cur;
    };

    unifiedLedger
      .filter((r) => !r.isExcludedFromNet)
      .forEach((row) => {
        const d = ensureDay(row.date);
        d.count += 1;
        if (row.channel === 'online') d.online += row.total;
        else d.pos += row.total;

        if (row.timestamp > 0) {
          const h = new Date(row.timestamp).getHours();
          if (hours[h]) {
            hours[h].count += 1;
            hours[h].amount += row.total;
          }
        }
      });

    filteredReturns.forEach((r) => {
      const d = ensureDay(formatDatePart(r.createdAt));
      d.returns += r.refundAmount || 0;
    });

    filteredExpenses.forEach((e) => {
      const d = ensureDay(formatDatePart(e.date));
      d.expenses += e.amount || 0;
    });

    const dailyList = Array.from(dayMap.values())
      .map((d) => ({ ...d, net: d.online + d.pos - d.returns - d.expenses }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return { dailyBreakdown: dailyList, hourlyBreakdown: hours };
  }, [unifiedLedger, filteredReturns, filteredExpenses]);

  // Governorate / Area Distribution (Online Orders)
  const regionBreakdown = useMemo(() => {
    const map = new Map<string, { region: string; ordersCount: number; sales: number; shippingFees: number }>();
    netOrders.forEach((o) => {
      const region = [o.customerCity, o.customerArea].filter(Boolean).join(' - ') || 'غير محدد';
      const cur = map.get(region) || { region, ordersCount: 0, sales: 0, shippingFees: 0 };
      cur.ordersCount += 1;
      cur.sales += o.total || 0;
      cur.shippingFees += o.shippingFee || 0;
      map.set(region, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.sales - a.sales);
  }, [netOrders]);

  // Complete Sold Products Profitability Table
  const productPerformance = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        sku: string;
        nameAr: string;
        storeId: StoreId;
        unitPrice: number;
        unitCost: number;
        qtySold: number;
        revenue: number;
        totalCost: number;
        profit: number;
        stockRemaining: number;
      }
    >();

    const collect = (item: {
      productId: string;
      nameAr: string;
      storeId: StoreId;
      unitPrice: number;
      costPrice?: number;
      quantity: number;
      totalPrice: number;
    }) => {
      if (storeFilter !== 'all' && item.storeId !== storeFilter) return;
      const prod = productsById.get(item.productId);
      const unitCost = item.costPrice || prod?.costPrice || Math.round(item.unitPrice * 0.7);
      const cur = map.get(item.productId) || {
        id: item.productId,
        sku: prod?.sku || '—',
        nameAr: item.nameAr,
        storeId: item.storeId,
        unitPrice: item.unitPrice,
        unitCost,
        qtySold: 0,
        revenue: 0,
        totalCost: 0,
        profit: 0,
        stockRemaining: prod?.stock ?? 0,
      };
      const lineRev = item.totalPrice || item.unitPrice * item.quantity;
      const lineCost = unitCost * item.quantity;
      cur.qtySold += item.quantity;
      cur.revenue += lineRev;
      cur.totalCost += lineCost;
      cur.profit = cur.revenue - cur.totalCost;
      map.set(item.productId, cur);
    };

    netOrders.forEach((o) => o.items.forEach(collect));
    netInvoices.forEach((inv) =>
      inv.items.forEach((it) => collect({ ...it, storeId: it.storeId || inv.storeId }))
    );

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [netOrders, netInvoices, storeFilter, productsById]);

  // Expense Category Breakdown
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, { category: string; label: string; count: number; amount: number }>();
    filteredExpenses.forEach((e) => {
      const label = EXPENSE_CATEGORY_LABELS[e.category] || e.category;
      const cur = map.get(e.category) || { category: e.category, label, count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += e.amount || 0;
      map.set(e.category, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  // Cashier Summary
  const cashierPerformance = useMemo(() => {
    const map = new Map<
      string,
      { cashierName: string; invoicesCount: number; unitsSold: number; sales: number; discounts: number }
    >();
    netInvoices.forEach((inv) => {
      const name = inv.cashierName || 'كاشير غير محدد';
      const cur = map.get(name) || { cashierName: name, invoicesCount: 0, unitsSold: 0, sales: 0, discounts: 0 };
      cur.invoicesCount += 1;
      cur.unitsSold += inv.items.reduce((s, i) => s + i.quantity, 0);
      cur.sales += inv.total || 0;
      cur.discounts += inv.discount || 0;
      map.set(name, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.sales - a.sales);
  }, [netInvoices]);

  // Top Customers
  const topCustomers = useMemo(() => {
    return [...customers]
      .sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0))
      .slice(0, 20);
  }, [customers]);

  // Delivery Summary
  const deliveryStats = useMemo(() => {
    const delivered = filteredDeliveries.filter((d) => d.status === 'delivered').length;
    const active = filteredDeliveries.filter((d) =>
      ['waiting', 'assigned', 'picked_up', 'on_the_way'].includes(d.status)
    ).length;
    const failed = filteredDeliveries.filter((d) => d.status === 'failed').length;
    const feesTotal = filteredDeliveries.reduce((s, d) => s + (d.deliveryFee || 0), 0);
    return { total: filteredDeliveries.length, delivered, active, failed, feesTotal };
  }, [filteredDeliveries]);

  if (!canViewFinancialReports) {
    return (
      <div className="py-16 text-center bg-zinc-900 border border-zinc-800 rounded-3xl space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
        <p className="text-white font-bold text-sm">غير مصرح لك بالوصول إلى التقارير المالية والأرباح</p>
      </div>
    );
  }

  // Comprehensive Multi-Sheet Excel Export (12 Detailed Sheets with All 4 Currencies + Exact Date/Time)
  const handleExportFullExcel = () => {
    const nowIso = new Date();
    const stamp = `${toLocalDateInputValue(nowIso)}_${String(nowIso.getHours()).padStart(2, '0')}-${String(
      nowIso.getMinutes()
    ).padStart(2, '0')}`;

    const currencyCols = (yerAmount: number) => {
      const c = convertFromYER(yerAmount, rates);
      return {
        'ر.ي جديد': c.yer,
        'ر.ي قديم': c.yerOld,
        'ريال سعودي': c.sar,
        'دولار أمريكي': c.usd,
      };
    };

    const sheets: ExcelSheetData[] = [
      {
        name: 'معلومات التقرير والعملات',
        rows: [
          { 'البيان': 'اسم المنصة', 'القيمة': settings.storeNameAr || 'عالم الباشا للتسوق' },
          { 'البيان': 'تاريخ إصدار التقرير', 'القيمة': formatDatePart(nowIso.toISOString()) },
          { 'البيان': 'وقت إصدار التقرير', 'القيمة': formatTimePart(nowIso.toISOString()) },
          { 'البيان': 'أُعد بواسطة', 'القيمة': authUser?.displayName || authUser?.email || 'الإدارة' },
          { 'البيان': 'النطاق الزمني', 'القيمة': dateWindow.labelAr },
          { 'البيان': 'المتجر / القسم', 'القيمة': storeFilter === 'all' ? 'جميع المتاجر الخمسة' : storeNameOf(storeFilter) },
          {
            'البيان': 'القناة',
            'القيمة':
              channelFilter === 'all'
                ? 'الكل (أونلاين + كاشير POS)'
                : channelFilter === 'online'
                ? 'المتجر الإلكتروني فقط'
                : 'نقطة البيع POS فقط',
          },
          {
            'البيان': 'طريقة الدفع',
            'القيمة': paymentFilter === 'all' ? 'جميع طرق الدفع' : getPaymentMethodLabel(paymentFilter),
          },
          { 'البيان': 'عملة العرض الأساسية', 'القيمة': CURRENCY_META[reportCurrency].labelAr },
          { 'البيان': 'سعر صرف 1 ريال قديم (باليمني الجديد)', 'القيمة': rates.YER_OLD },
          { 'البيان': 'سعر صرف 1 ريال سعودي (باليمني الجديد)', 'القيمة': rates.SAR },
          { 'البيان': 'سعر صرف 1 دولار أمريكي (باليمني الجديد)', 'القيمة': rates.USD },
          { 'البيان': 'عدد العمليات المعتمدة', 'القيمة': financials.activeCount },
          { 'البيان': 'إجمالي القطع المباعة', 'القيمة': financials.totalUnitsSold },
        ],
      },
      {
        name: 'قائمة الدخل بالعملات',
        rows: [
          { 'البند المالي': 'إجمالي المبيعات قبل الخصم (Subtotal)', ...currencyCols(financials.grossSubtotal) },
          { 'البند المالي': 'مبيعات المتجر الإلكتروني (أونلاين)', ...currencyCols(financials.onlineRevenue) },
          { 'البند المالي': 'مبيعات نقطة البيع (POS)', ...currencyCols(financials.posRevenue) },
          { 'البند المالي': 'إجمالي المبيعات المحصلة', ...currencyCols(financials.grossSales) },
          { 'البند المالي': 'إجمالي الخصومات والكوبونات والولاء', ...currencyCols(-financials.totalDiscounts) },
          { 'البند المالي': 'رسوم التوصيل والشحن المحصلة', ...currencyCols(financials.totalShipping) },
          { 'البند المالي': 'الضرائب المحصلة', ...currencyCols(financials.totalTax) },
          { 'البند المالي': 'المرتجعات والمبالغ المستردة', ...currencyCols(-financials.totalReturnsRefund) },
          { 'البند المالي': 'صافي الإيرادات الفعلية', ...currencyCols(financials.netRevenue) },
          { 'البند المالي': 'تكلفة البضاعة المباعة (COGS)', ...currencyCols(-financials.totalCOGS) },
          { 'البند المالي': 'مجمل الربح (Gross Profit)', ...currencyCols(financials.grossProfit) },
          { 'البند المالي': 'المصروفات التشغيلية', ...currencyCols(-financials.totalExpenses) },
          { 'البند المالي': 'صافي الربح الفعلي (Net Profit)', ...currencyCols(financials.netProfit) },
          { 'البند المالي': 'متوسط قيمة الطلب / الفاتورة (AOV)', ...currencyCols(financials.avgTicket) },
          { 'البند المالي': 'ذمم الموردين الآجلة (المتبقي)', ...currencyCols(financials.supplierPayables) },
          { 'البند المالي': 'قيمة المخزون الحالي بالتكلفة', ...currencyCols(financials.inventoryCostValue) },
          { 'البند المالي': 'قيمة المخزون الحالي بسعر البيع', ...currencyCols(financials.inventoryRetailValue) },
          { 'البند المالي': 'الربح المتوقع من المخزون', ...currencyCols(financials.inventoryPotentialProfit) },
        ],
      },
      {
        name: 'أداء المتاجر الخمسة',
        rows: storeBreakdown.map((st) => ({
          'المتجر / القسم': st.nameAr,
          'طلبات أونلاين': st.onlineCount,
          'فواتير كاشير': st.posCount,
          'القطع المباعة': st.unitsSold,
          'المبيعات (ر.ي جديد)': Math.round(st.revenue),
          'المبيعات (ر.ي قديم)': convertFromYER(st.revenue, rates).yerOld,
          'المبيعات (ر.س)': convertFromYER(st.revenue, rates).sar,
          'المبيعات (USD)': convertFromYER(st.revenue, rates).usd,
          'التكلفة (ر.ي جديد)': Math.round(st.cost),
          'المرتجعات (ر.ي جديد)': Math.round(st.returnsRefund),
          'المصروفات (ر.ي جديد)': Math.round(st.expenses),
          'صافي الربح (ر.ي جديد)': Math.round(st.netProfit),
          'صافي الربح (ر.ي قديم)': convertFromYER(st.netProfit, rates).yerOld,
          'صافي الربح (ر.س)': convertFromYER(st.netProfit, rates).sar,
          'هامش الربح %': st.revenue > 0 ? Number(((st.netProfit / st.revenue) * 100).toFixed(2)) : 0,
        })),
      },
      {
        name: 'طرق الدفع والمحافظ',
        rows: paymentBreakdown.map((pm) => ({
          'طريقة الدفع / المحفظة': pm.label,
          'عدد العمليات': pm.count,
          ...currencyCols(pm.amount),
          'النسبة %':
            financials.grossSales > 0 ? Number(((pm.amount / financials.grossSales) * 100).toFixed(2)) : 0,
        })),
      },
      {
        name: 'التحليل اليومي',
        rows: dailyBreakdown.map((d) => ({
          'التاريخ': d.date,
          'عدد العمليات': d.count,
          'مبيعات أونلاين (ر.ي)': Math.round(d.online),
          'مبيعات كاشير (ر.ي)': Math.round(d.pos),
          'المرتجعات (ر.ي)': Math.round(d.returns),
          'المصروفات (ر.ي)': Math.round(d.expenses),
          'صافي اليوم (ر.ي جديد)': Math.round(d.net),
          'صافي اليوم (ر.ي قديم)': convertFromYER(d.net, rates).yerOld,
          'صافي اليوم (ر.س)': convertFromYER(d.net, rates).sar,
          'صافي اليوم (USD)': convertFromYER(d.net, rates).usd,
        })),
      },
      {
        name: 'سجل العمليات الموحد',
        rows: unifiedLedger.map((r) => ({
          'التاريخ': r.date,
          'الوقت': r.time,
          'القناة': r.channel === 'online' ? 'أونلاين' : 'كاشير POS',
          'الرقم المرجعي': r.refNumber,
          'المتجر': r.storeName,
          'العميل': r.customerName,
          'الهاتف': r.customerPhone,
          'المنطقة / الفرع': r.location,
          'المسؤول / الكاشير': r.staffName,
          'عدد القطع': r.itemsCount,
          'تفاصيل الأصناف': r.itemsSummary,
          'طريقة الدفع': r.paymentLabel,
          'المحفظة': r.walletName,
          'الكوبون': r.couponCode,
          'المجموع الفرعي': Math.round(r.subtotal),
          'الخصم': Math.round(r.discount),
          'الشحن': Math.round(r.shippingFee),
          'الضريبة': Math.round(r.tax),
          'الإجمالي (ر.ي جديد)': Math.round(r.total),
          'الإجمالي (ر.ي قديم)': convertFromYER(r.total, rates).yerOld,
          'الإجمالي (ر.س)': convertFromYER(r.total, rates).sar,
          'الإجمالي (USD)': convertFromYER(r.total, rates).usd,
          'التكلفة (ر.ي)': Math.round(r.cost),
          'صافي الربح (ر.ي)': Math.round(r.profit),
          'الحالة': r.statusLabel,
        })),
      },
      {
        name: 'المنتجات والأرباح',
        rows: productPerformance.map((p, idx) => ({
          'الترتيب': idx + 1,
          'كود الصنف SKU': p.sku,
          'اسم المنتج': p.nameAr,
          'المتجر': storeNameOf(p.storeId),
          'الكمية المباعة': p.qtySold,
          'سعر البيع (ر.ي)': Math.round(p.unitPrice),
          'سعر التكلفة (ر.ي)': Math.round(p.unitCost),
          'إجمالي المبيعات (ر.ي جديد)': Math.round(p.revenue),
          'إجمالي المبيعات (ر.ي قديم)': convertFromYER(p.revenue, rates).yerOld,
          'إجمالي المبيعات (ر.س)': convertFromYER(p.revenue, rates).sar,
          'إجمالي التكلفة (ر.ي)': Math.round(p.totalCost),
          'صافي الربح (ر.ي)': Math.round(p.profit),
          'هامش الربح %': p.revenue > 0 ? Number(((p.profit / p.revenue) * 100).toFixed(2)) : 0,
          'المخزون المتبقي': p.stockRemaining,
        })),
      },
      {
        name: 'تقييم المخزون والنواقص',
        rows: products
          .filter((p) => storeFilter === 'all' || p.storeId === storeFilter)
          .map((p) => ({
            'SKU': p.sku,
            'اسم المنتج': p.nameAr,
            'المتجر': storeNameOf(p.storeId),
            'المخزون الحالي': p.stock,
            'حد التنبيه': p.minStockThreshold,
            'حالة المخزون':
              p.stock <= 0 ? 'نافد' : p.stock <= p.minStockThreshold ? 'منخفض' : 'متوفر',
            'سعر التكلفة (ر.ي)': Math.round(p.costPrice),
            'سعر البيع (ر.ي)': Math.round(p.sellingPrice),
            'قيمة المخزون بالتكلفة (ر.ي)': Math.round(p.stock * p.costPrice),
            'قيمة المخزون بالبيع (ر.ي)': Math.round(p.stock * p.sellingPrice),
            'قيمة المخزون بالبيع (ر.س)': convertFromYER(p.stock * p.sellingPrice, rates).sar,
          })),
      },
      {
        name: 'المصروفات التشغيلية',
        rows: filteredExpenses.map((e) => ({
          'التاريخ': formatDatePart(e.date),
          'العنوان': e.title,
          'الفئة': EXPENSE_CATEGORY_LABELS[e.category] || e.category,
          'المتجر': storeNameOf(e.storeId),
          ...currencyCols(e.amount || 0),
          'بواسطة': e.createdBy,
          'ملاحظات': e.notes || '',
        })),
      },
      {
        name: 'المرتجعات',
        rows: filteredReturns.map((r) => ({
          'التاريخ': formatDatePart(r.createdAt),
          'الوقت': formatTimePart(r.createdAt),
          'رقم المرتجع': r.returnNumber,
          'نوع المرجع': r.referenceType === 'order' ? 'طلب أونلاين' : 'فاتورة POS',
          'المرجع': r.referenceId,
          'المتجر': storeNameOf(r.storeId),
          'العميل': r.customerName,
          'المنتج': r.productName,
          'الكمية': r.quantity,
          'السبب': r.reason,
          'حالة المنتج': RETURN_CONDITION_LABELS[r.condition] || r.condition,
          'الحالة': RETURN_STATUS_LABELS[r.status] || r.status,
          'أعيد للمخزون': r.returnedToInventory ? 'نعم' : 'لا',
          ...currencyCols(r.refundAmount || 0),
        })),
      },
      {
        name: 'المشتريات وذمم الموردين',
        rows: filteredPOs.map((po) => ({
          'تاريخ الإنشاء': formatDatePart(po.createdAt),
          'الوقت': formatTimePart(po.createdAt),
          'رقم أمر الشراء': po.poNumber,
          'المورد': po.supplierName,
          'المتجر': storeNameOf(po.storeId),
          'الحالة': PO_STATUS_LABELS[po.status] || po.status,
          'عدد الأصناف': po.items.length,
          'إجمالي الأمر (ر.ي جديد)': Math.round(po.totalCost),
          'المدفوع (ر.ي جديد)': Math.round(po.paidAmount),
          'المتبقي آجل (ر.ي جديد)': Math.round(po.remainingAmount),
          'المتبقي آجل (ر.ي قديم)': convertFromYER(po.remainingAmount, rates).yerOld,
          'المتبقي آجل (ر.س)': convertFromYER(po.remainingAmount, rates).sar,
          'ملاحظات': po.notes || '',
        })),
      },
      {
        name: 'ورديات الكاشير والتوصيل',
        rows: filteredShifts.map((sh) => ({
          'رقم الوردية': sh.id,
          'الكاشير': sh.cashierName,
          'المتجر': storeNameOf(sh.storeId),
          'وقت الفتح': formatFullDateTime(sh.startTime),
          'وقت الإغلاق': sh.endTime ? formatFullDateTime(sh.endTime) : 'مفتوحة',
          'الحالة': sh.status === 'open' ? 'مفتوحة' : 'مغلقة',
          'العهدة الافتتاحية (ر.ي)': Math.round(sh.openingCash),
          'إجمالي المبيعات (ر.ي)': Math.round(sh.totalSales),
          'مبيعات الكاش (ر.ي)': Math.round(sh.cashSales),
          'مبيعات الشبكة (ر.ي)': Math.round(sh.cardSales),
          'مبيعات المحفظة (ر.ي)': Math.round(sh.walletSales || 0),
          'المصروفات (ر.ي)': Math.round(sh.expensesTotal),
          'المرتجعات (ر.ي)': Math.round(sh.returnsTotal),
          'النقد المتوقع (ر.ي)': Math.round(sh.expectedCash),
          'النقد الفعلي (ر.ي)': sh.actualCash !== undefined ? Math.round(sh.actualCash) : '',
          'الفارق عجز/فائض (ر.ي)': sh.difference !== undefined ? Math.round(sh.difference) : '',
          'ملاحظات': sh.notes || '',
        })),
      },
      {
        name: 'المناطق والمحافظات',
        rows: regionBreakdown.map((reg) => ({
          'المحافظة / المنطقة': reg.region,
          'عدد الطلبات': reg.ordersCount,
          'إجمالي المبيعات (ر.ي جديد)': Math.round(reg.sales),
          'إجمالي المبيعات (ر.ي قديم)': convertFromYER(reg.sales, rates).yerOld,
          'إجمالي المبيعات (ر.س)': convertFromYER(reg.sales, rates).sar,
          'رسوم التوصيل المحصلة (ر.ي)': Math.round(reg.shippingFees),
        })),
      },
    ];

    exportWorkbookToXlsx(`albasha-comprehensive-report-${stamp}.xlsx`, sheets);
    showToast({
      type: 'success',
      title: 'تم تصدير التقرير الشامل إلى Excel (13 ورقة عمل)',
      message: 'يشمل جميع العملات والتواريخ والأوقات والتفاصيل المحاسبية.',
    });
  };

  const resetAllFilters = () => {
    setPeriodFilter('all');
    setCustomStartDate(todayStr);
    setCustomStartTime('00:00');
    setCustomEndDate(todayStr);
    setCustomEndTime('23:59');
    setStoreFilter('all');
    setChannelFilter('all');
    setPaymentFilter('all');
    setSearchQuery('');
    setIncludeCancelled(false);
  };

  const maxHourAmount = Math.max(...hourlyBreakdown.map((h) => h.amount), 1);

  return (
    <div className="space-y-5">
      {/* Executive Header & Primary Export Actions */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <FileBarChart className="w-6 h-6 text-pink-400 shrink-0" />
            <span>مركز التقارير المالية والتشغيلية الشامل</span>
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
            <span>تاريخ الإصدار:</span>
            <span className="font-mono tabular-nums text-zinc-200">
              {formatFullDateTime(generatedAt.toISOString())}
            </span>
            <span aria-hidden="true">·</span>
            <span>النطاق:</span>
            <span className="text-zinc-200 font-bold">{dateWindow.labelAr}</span>
            <span aria-hidden="true">·</span>
            <span>العملة:</span>
            <span className="text-pink-400 font-bold">{CURRENCY_META[reportCurrency].labelAr}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportFullExcel}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-2 transition whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>تصدير التقرير الشامل (Excel · 13 ورقة)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center gap-2 border border-zinc-700 transition whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-pink-400" />
            <span>طباعة التقرير</span>
          </button>
        </div>
      </div>

      {/* Exchange Rate Reference Strip */}
      <div className="px-4 py-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-300">
          <span className="flex items-center gap-1.5 text-pink-400 font-bold">
            <Coins className="w-4 h-4" />
            <span>أسعار الصرف المعتمدة في التقرير:</span>
          </span>
          <span className="font-mono tabular-nums">
            1 ر.ي قديم = <strong className="text-white">{rates.YER_OLD}</strong> ر.ي جديد
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            1 ر.س = <strong className="text-white">{rates.SAR}</strong> ر.ي جديد
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            1 USD = <strong className="text-white">{rates.USD}</strong> ر.ي جديد
          </span>
        </div>

        <label className="flex items-center gap-2 text-zinc-300 cursor-pointer select-none print:hidden">
          <input
            type="checkbox"
            checked={showAllCurrencies}
            onChange={(e) => setShowAllCurrencies(e.target.checked)}
            className="rounded accent-pink-600"
          />
          <span className="font-bold">إظهار المعادل بالعملات الأربع</span>
        </label>
      </div>

      {/* Comprehensive Multi-Dimension Filter Bar */}
      <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3 text-xs print:hidden">
        {/* Row 1: Period Presets + Currency Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
            <span className="text-zinc-400 font-bold ml-1 flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-pink-400" />
              الفترة:
            </span>
            {(
              [
                { id: 'today', label: 'اليوم' },
                { id: 'yesterday', label: 'أمس' },
                { id: '7days', label: '7 أيام' },
                { id: 'month', label: 'هذا الشهر' },
                { id: 'last_month', label: 'الشهر الماضي' },
                { id: 'year', label: 'هذا العام' },
                { id: 'all', label: 'كل الفترات' },
                { id: 'custom', label: 'تاريخ ووقت مخصص' },
              ] as Array<{ id: ReportPeriodPreset; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodFilter(p.id)}
                className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap shrink-0 ${
                  periodFilter === p.id
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-zinc-400 font-bold ml-1 shrink-0">عملة التقرير:</span>
            {(['YER', 'YER_OLD', 'SAR', 'USD'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setReportCurrency(code)}
                className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap shrink-0 ${
                  reportCurrency === code
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {CURRENCY_META[code].shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Exact Custom Date & Time Inputs */}
        {periodFilter === 'custom' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-zinc-800">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">من تاريخ</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">من وقت (الساعة:الدقيقة)</label>
              <input
                type="time"
                value={customStartTime}
                onChange={(e) => setCustomStartTime(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">إلى تاريخ</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">إلى وقت (الساعة:الدقيقة)</label>
              <input
                type="time"
                value={customEndTime}
                onChange={(e) => setCustomEndTime(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
          </div>
        )}

        {/* Row 3: Store, Channel, Payment, Search & Reset */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-zinc-800">
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value as StoreId | 'all')}
            className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="all">جميع المتاجر الخمسة</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameAr}
              </option>
            ))}
          </select>

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as ChannelFilter)}
            className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="all">جميع القنوات (أونلاين + POS)</option>
            <option value="online">المتجر الإلكتروني فقط</option>
            <option value="pos">نقطة البيع (POS) فقط</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="all">جميع طرق الدفع</option>
            <option value="cash">نقدًا (كاش)</option>
            <option value="card">شبكة / بطاقة</option>
            <option value="wallet">محفظة / تحويل إلكتروني</option>
            <option value="bank_transfer">تحويل بنكي</option>
            <option value="cash_on_delivery">الدفع عند الاستلام</option>
            <option value="branch_pickup">الاستلام من الفرع</option>
            <option value="split">دفع مقسم</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث برقم، عميل، هاتف، صنف، كاشير..."
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl pr-8 pl-3 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(e) => setIncludeCancelled(e.target.checked)}
                className="rounded accent-pink-600"
              />
              <span>إظهار الملغاة</span>
            </label>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold flex items-center gap-1 shrink-0"
              title="إعادة ضبط جميع الفلاتر"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>تصفير</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6 Primary Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bold">صافي المبيعات</span>
            <ShoppingBag className="w-4 h-4 text-pink-400" />
          </div>
          <p className="text-lg font-black text-white font-mono tabular-nums">
            {fmt(financials.netRevenue)}
          </p>
          <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
            {financials.activeCount} عملية · {financials.totalUnitsSold} قطعة
          </p>
          {showAllCurrencies && (
            <p className="text-[10px] text-zinc-500 font-mono tabular-nums leading-relaxed">
              {fmtCompactAll(financials.netRevenue)}
            </p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bold">تكلفة البضاعة ومجمل الربح</span>
            <Package className="w-4 h-4 text-zinc-300" />
          </div>
          <p className="text-lg font-black text-zinc-100 font-mono tabular-nums">
            {fmt(financials.totalCOGS)}
          </p>
          <p className="text-[11px] text-emerald-400 font-mono tabular-nums font-bold">
            مجمل: {fmt(financials.grossProfit)} ({financials.grossMargin.toFixed(1)}%)
          </p>
          {showAllCurrencies && (
            <p className="text-[10px] text-zinc-500 font-mono tabular-nums leading-relaxed">
              {fmtCompactAll(financials.grossProfit)}
            </p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bold">الخصومات والشحن والضريبة</span>
            <Receipt className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-lg font-black text-amber-300 font-mono tabular-nums">
            {fmt(financials.totalDiscounts)}
          </p>
          <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
            شحن: {fmt(financials.totalShipping)} · ضريبة: {fmt(financials.totalTax)}
          </p>
          <p className="text-[10px] text-zinc-500 font-mono tabular-nums">
            متوسط الفاتورة: {fmt(financials.avgTicket)}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bold">المصروفات والمرتجعات</span>
            <TrendingDown className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-lg font-black text-rose-400 font-mono tabular-nums">
            {fmt(financials.totalExpenses + financials.totalReturnsRefund)}
          </p>
          <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
            صرف: {fmt(financials.totalExpenses)} ({filteredExpenses.length})
          </p>
          <p className="text-[10px] text-zinc-500 font-mono tabular-nums">
            مرتجع: {fmt(financials.totalReturnsRefund)} ({filteredReturns.length})
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-bold">المخزون وذمم الموردين</span>
            <Building2 className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-lg font-black text-sky-400 font-mono tabular-nums">
            {fmt(financials.inventoryRetailValue)}
          </p>
          <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
            تكلفة المخزون: {fmt(financials.inventoryCostValue)}
          </p>
          <p className="text-[10px] text-amber-400 font-mono tabular-nums">
            آجل الموردين: {fmt(financials.supplierPayables)}
          </p>
        </div>

        <div
          className={`p-4 rounded-2xl border space-y-1.5 ${
            financials.netProfit >= 0
              ? 'bg-emerald-950/25 border-emerald-500/40'
              : 'bg-rose-950/25 border-rose-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span className="font-bold">صافي الربح الفعلي</span>
            <TrendingUp
              className={`w-4 h-4 ${financials.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}
            />
          </div>
          <p
            className={`text-lg font-black font-mono tabular-nums ${
              financials.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {fmt(financials.netProfit)}
          </p>
          <p className="text-[11px] text-zinc-300 font-mono tabular-nums font-bold">
            هامش صافي: {financials.netMargin.toFixed(1)}%
          </p>
          {showAllCurrencies && (
            <p className="text-[10px] text-zinc-400 font-mono tabular-nums leading-relaxed">
              {fmtCompactAll(financials.netProfit)}
            </p>
          )}
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-zinc-800 text-xs print:hidden">
        {(
          [
            { id: 'overview', label: 'الملخص المالي والأقسام', icon: FileBarChart },
            {
              id: 'ledger',
              label: `سجل العمليات بالتاريخ والوقت (${unifiedLedger.length})`,
              icon: Clock,
            },
            {
              id: 'products',
              label: `المنتجات والمخزون (${productPerformance.length})`,
              icon: Package,
            },
            {
              id: 'finance',
              label: `المصروفات والمرتجعات والمشتريات`,
              icon: RotateCcw,
            },
            {
              id: 'operations',
              label: `الورديات والكاشير والعملاء والتوصيل`,
              icon: Users,
            },
          ] as Array<{ id: ReportSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id)}
              className={`px-3.5 py-2.5 rounded-t-xl font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border-b-2 ${
                activeSubTab === t.id
                  ? 'bg-zinc-900 text-pink-400 border-pink-500'
                  : 'text-zinc-400 border-transparent hover:text-white hover:bg-zinc-900/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: FINANCIAL OVERVIEW & STORES ================= */}
      {activeSubTab === 'overview' && (
        <div className="space-y-5">
          {/* Detailed Multi-Currency Income Statement (P&L) */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-white">قائمة الدخل الشاملة (معادلة بالعملات الأربع)</h2>
              <span className="text-xs text-zinc-400">
                أونلاين ({financials.onlineCount}) · كاشير POS ({financials.posCount})
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">البند المحاسبي</th>
                    <th className="p-3 text-left">ريال يمني جديد</th>
                    <th className="p-3 text-left">ريال يمني قديم</th>
                    <th className="p-3 text-left">ريال سعودي</th>
                    <th className="p-3 text-left">دولار أمريكي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {[
                    { label: 'إجمالي المبيعات قبل الخصم (Subtotal)', val: financials.grossSubtotal, tone: 'text-zinc-200' },
                    { label: 'مبيعات المتجر الإلكتروني (أونلاين)', val: financials.onlineRevenue, tone: 'text-zinc-200' },
                    { label: 'مبيعات نقطة البيع (POS)', val: financials.posRevenue, tone: 'text-zinc-200' },
                    { label: 'رسوم التوصيل والشحن المحصلة', val: financials.totalShipping, tone: 'text-sky-300' },
                    { label: 'الضرائب المحصلة', val: financials.totalTax, tone: 'text-zinc-300' },
                    { label: 'إجمالي الخصومات والكوبونات ونقاط الولاء', val: -financials.totalDiscounts, tone: 'text-amber-300' },
                    { label: 'المرتجعات والمبالغ المستردة', val: -financials.totalReturnsRefund, tone: 'text-rose-400' },
                    { label: 'صافي الإيرادات الفعلية (Net Revenue)', val: financials.netRevenue, tone: 'text-white font-black', highlight: true },
                    { label: 'تكلفة البضاعة المباعة (COGS)', val: -financials.totalCOGS, tone: 'text-zinc-300' },
                    { label: 'مجمل الربح (Gross Profit)', val: financials.grossProfit, tone: 'text-emerald-300 font-bold' },
                    { label: 'المصروفات التشغيلية', val: -financials.totalExpenses, tone: 'text-rose-400' },
                    {
                      label: `صافي الربح الفعلي (هامش ${financials.netMargin.toFixed(1)}%)`,
                      val: financials.netProfit,
                      tone: financials.netProfit >= 0 ? 'text-emerald-400 font-black' : 'text-rose-400 font-black',
                      highlight: true,
                    },
                  ].map((row) => {
                    const conv = convertFromYER(row.val, rates);
                    return (
                      <tr key={row.label} className={row.highlight ? 'bg-zinc-950/70' : 'hover:bg-zinc-800/30'}>
                        <td className={`p-3 font-sans ${row.highlight ? 'font-black text-white' : 'text-zinc-300'}`}>
                          {row.label}
                        </td>
                        <td className={`p-3 text-left ${row.tone}`}>{conv.yer.toLocaleString('ar-YE')} ر.ي</td>
                        <td className={`p-3 text-left ${row.tone}`}>{conv.yerOld.toLocaleString('ar-YE')} قديم</td>
                        <td className={`p-3 text-left ${row.tone}`}>{conv.sar.toLocaleString('ar-SA')} ر.س</td>
                        <td className={`p-3 text-left ${row.tone}`}>${conv.usd.toLocaleString('en-US')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Store-by-Store Performance */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-pink-400" />
                <span>تحليل أداء المتاجر الخمسة</span>
              </h2>
              <span className="text-xs text-zinc-400">مرتبة حسب أعلى مبيعات</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">المتجر / القسم</th>
                    <th className="p-3 text-center">أونلاين</th>
                    <th className="p-3 text-center">POS</th>
                    <th className="p-3 text-center">القطع</th>
                    <th className="p-3 text-left">المبيعات</th>
                    <th className="p-3 text-left">التكلفة</th>
                    <th className="p-3 text-left">المصروفات والمرتجع</th>
                    <th className="p-3 text-left">صافي الربح</th>
                    <th className="p-3 text-left">الهامش %</th>
                    <th className="p-3 text-left">المساهمة %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {storeBreakdown.map((st) => {
                    const totalStoreRev = storeBreakdown.reduce((s, x) => s + x.revenue, 0);
                    const share = totalStoreRev > 0 ? (st.revenue / totalStoreRev) * 100 : 0;
                    const margin = st.revenue > 0 ? (st.netProfit / st.revenue) * 100 : 0;
                    return (
                      <tr key={st.storeId} className="hover:bg-zinc-800/30">
                        <td className="p-3 font-sans font-bold text-white">{st.nameAr}</td>
                        <td className="p-3 text-center text-zinc-300">{st.onlineCount}</td>
                        <td className="p-3 text-center text-zinc-300">{st.posCount}</td>
                        <td className="p-3 text-center text-pink-400 font-bold">{st.unitsSold}</td>
                        <td className="p-3 text-left font-bold text-white">{fmt(st.revenue)}</td>
                        <td className="p-3 text-left text-zinc-400">{fmt(st.cost)}</td>
                        <td className="p-3 text-left text-rose-400">
                          {fmt(st.expenses + st.returnsRefund)}
                        </td>
                        <td
                          className={`p-3 text-left font-black ${
                            st.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {fmt(st.netProfit)}
                        </td>
                        <td className="p-3 text-left text-zinc-300">{margin.toFixed(1)}%</td>
                        <td className="p-3 text-left text-zinc-400">{share.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment Methods + Regional Breakdown Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-pink-400" />
                  <span>طرق الدفع والمحافظ الرقمية</span>
                </h3>
                <span className="text-xs text-zinc-400">{paymentBreakdown.length} قناة دفع</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="p-3">طريقة الدفع / المحفظة</th>
                      <th className="p-3 text-center">العمليات</th>
                      <th className="p-3 text-left">المبلغ ({CURRENCY_META[reportCurrency].shortLabel})</th>
                      <th className="p-3 text-left">النسبة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {paymentBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center font-sans text-zinc-500">
                          لا توجد عمليات دفع ضمن النطاق المختار
                        </td>
                      </tr>
                    ) : (
                      paymentBreakdown.map((pm) => {
                        const pct = financials.grossSales > 0 ? (pm.amount / financials.grossSales) * 100 : 0;
                        return (
                          <tr key={pm.key} className="hover:bg-zinc-800/30">
                            <td className="p-3 font-sans font-bold text-white">{pm.label}</td>
                            <td className="p-3 text-center text-zinc-300">{pm.count}</td>
                            <td className="p-3 text-left">
                              <span className="font-bold text-emerald-400 block">{fmt(pm.amount)}</span>
                              {showAllCurrencies && (
                                <span className="text-[10px] text-zinc-500">{fmtCompactAll(pm.amount)}</span>
                              )}
                            </td>
                            <td className="p-3 text-left text-zinc-300">{pct.toFixed(1)}%</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-pink-400" />
                  <span>التوزيع الجغرافي (عدن والمحافظات والفرزات)</span>
                </h3>
                <span className="text-xs text-zinc-400">{regionBreakdown.length} منطقة</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="p-3">المحافظة / المنطقة</th>
                      <th className="p-3 text-center">الطلبات</th>
                      <th className="p-3 text-left">رسوم التوصيل</th>
                      <th className="p-3 text-left">إجمالي المبيعات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {regionBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center font-sans text-zinc-500">
                          لا توجد طلبات توصيل في هذه الفترة
                        </td>
                      </tr>
                    ) : (
                      regionBreakdown.map((reg) => (
                        <tr key={reg.region} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-sans font-bold text-white">{reg.region}</td>
                          <td className="p-3 text-center text-zinc-300">{reg.ordersCount}</td>
                          <td className="p-3 text-left text-sky-400">{fmt(reg.shippingFees)}</td>
                          <td className="p-3 text-left font-bold text-white">{fmt(reg.sales)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Daily Breakdown & Hourly Peak */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">الملخص المالي اليومي (حسب التاريخ)</h3>
                <span className="text-xs text-zinc-400">{dailyBreakdown.length} يوم مسجل</span>
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                    <tr>
                      <th className="p-3">التاريخ</th>
                      <th className="p-3 text-center">العمليات</th>
                      <th className="p-3 text-left">أونلاين</th>
                      <th className="p-3 text-left">كاشير POS</th>
                      <th className="p-3 text-left">مرتجع ومصروف</th>
                      <th className="p-3 text-left">صافي اليوم</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {dailyBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center font-sans text-zinc-500">
                          لا توجد حركة مالية في النطاق الزمني المختار
                        </td>
                      </tr>
                    ) : (
                      dailyBreakdown.map((d) => (
                        <tr key={d.date} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-bold text-white">{d.date}</td>
                          <td className="p-3 text-center text-zinc-300">{d.count}</td>
                          <td className="p-3 text-left text-zinc-200">{fmt(d.online)}</td>
                          <td className="p-3 text-left text-zinc-200">{fmt(d.pos)}</td>
                          <td className="p-3 text-left text-rose-400">{fmt(d.returns + d.expenses)}</td>
                          <td
                            className={`p-3 text-left font-bold ${
                              d.net >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {fmt(d.net)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-pink-400" />
                  <span>توزيع المبيعات حسب ساعات اليوم</span>
                </h3>
                <span className="text-[11px] text-zinc-400">24 ساعة</span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 text-[11px] font-mono tabular-nums">
                {hourlyBreakdown
                  .filter((h) => h.count > 0)
                  .sort((a, b) => b.amount - a.amount)
                  .map((h) => {
                    const pct = Math.max(6, Math.round((h.amount / maxHourAmount) * 100));
                    const hourLabel = `${String(h.hour).padStart(2, '0')}:00 - ${String(h.hour).padStart(2, '0')}:59`;
                    return (
                      <div key={h.hour} className="space-y-1">
                        <div className="flex items-center justify-between text-zinc-300">
                          <span>{hourLabel}</span>
                          <span>
                            {h.count} عملية · <strong className="text-white">{fmt(h.amount)}</strong>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-pink-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                {hourlyBreakdown.every((h) => h.count === 0) && (
                  <p className="py-10 text-center font-sans text-zinc-500 text-xs">
                    لا توجد بيانات زمنية بالساعة في هذه الفترة
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: UNIFIED OPERATIONS LEDGER ================= */}
      {activeSubTab === 'ledger' && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-white">سجل المبيعات والعمليات الموحد (بالتاريخ والوقت الدقيق)</h2>
              <p className="text-[11px] text-zinc-400">
                يعرض كل طلب إلكتروني وفاتورة كاشير مع الأصناف والخصم والشحن والتكلفة والربح الصافي
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-zinc-300">
              {unifiedLedger.length} سجل
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="p-3">التاريخ والوقت</th>
                  <th className="p-3">المرجع والقناة</th>
                  <th className="p-3">المتجر</th>
                  <th className="p-3">العميل والمنطقة</th>
                  <th className="p-3">الأصناف</th>
                  <th className="p-3">الدفع والمحفظة</th>
                  <th className="p-3 text-left">الخصم / الشحن</th>
                  <th className="p-3 text-left">الإجمالي</th>
                  <th className="p-3 text-left">التكلفة</th>
                  <th className="p-3 text-left">الربح</th>
                  <th className="p-3">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {unifiedLedger.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-10 text-center text-zinc-500">
                      لا توجد عمليات مطابقة للفلاتر المختارة
                    </td>
                  </tr>
                ) : (
                  unifiedLedger.map((r) => (
                    <tr
                      key={r.id}
                      className={`hover:bg-zinc-800/30 ${r.isExcludedFromNet ? 'opacity-60' : ''}`}
                    >
                      <td className="p-3 font-mono tabular-nums whitespace-nowrap">
                        <div className="text-white font-bold">{r.date}</div>
                        <div className="text-[11px] text-zinc-400">{r.time}</div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-pink-400">{r.refNumber}</div>
                        <div className="text-[11px] text-zinc-400">
                          {r.channel === 'online' ? 'أونلاين' : `POS · ${r.staffName}`}
                        </div>
                      </td>
                      <td className="p-3 text-zinc-300 whitespace-nowrap">{r.storeName}</td>
                      <td className="p-3">
                        <div className="font-bold text-white">{r.customerName}</div>
                        <div className="text-[11px] text-zinc-400 font-mono">
                          {r.customerPhone} · <span className="font-sans">{r.location}</span>
                        </div>
                      </td>
                      <td className="p-3 max-w-xs">
                        <div className="text-zinc-200 line-clamp-2" title={r.itemsSummary}>
                          {r.itemsSummary || '—'}
                        </div>
                        <div className="text-[10px] text-zinc-500 font-mono">{r.itemsCount} قطعة</div>
                      </td>
                      <td className="p-3">
                        <div className="text-zinc-200">{r.paymentLabel}</div>
                        {(r.walletName || r.couponCode) && (
                          <div className="text-[10px] text-zinc-400">
                            {r.walletName ? `محفظة: ${r.walletName}` : ''}
                            {r.walletName && r.couponCode ? ' · ' : ''}
                            {r.couponCode ? `كوبون: ${r.couponCode}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-left font-mono tabular-nums whitespace-nowrap">
                        <div className="text-amber-300">-{fmt(r.discount)}</div>
                        <div className="text-[10px] text-sky-400">+{fmt(r.shippingFee)} شحن</div>
                      </td>
                      <td className="p-3 text-left font-mono tabular-nums whitespace-nowrap">
                        <div className="font-black text-white">{fmt(r.total)}</div>
                        {showAllCurrencies && (
                          <div className="text-[10px] text-zinc-500">{fmtCompactAll(r.total)}</div>
                        )}
                      </td>
                      <td className="p-3 text-left font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                        {fmt(r.cost)}
                      </td>
                      <td
                        className={`p-3 text-left font-mono tabular-nums font-bold whitespace-nowrap ${
                          r.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {fmt(r.profit)}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold ${
                            r.isExcludedFromNet
                              ? 'text-rose-400'
                              : r.statusRaw === 'delivered' || r.statusRaw === 'completed'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {r.statusLabel}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {unifiedLedger.length > 0 && (
                <tfoot className="bg-zinc-950 border-t border-zinc-700 font-mono tabular-nums font-black text-white">
                  <tr>
                    <td colSpan={6} className="p-3 font-sans">
                      الإجماليات (للعمليات المعتمدة فقط: {financials.activeCount} عملية)
                    </td>
                    <td className="p-3 text-left text-amber-300">-{fmt(financials.totalDiscounts)}</td>
                    <td className="p-3 text-left text-white">{fmt(financials.grossSales)}</td>
                    <td className="p-3 text-left text-zinc-300">{fmt(financials.totalCOGS)}</td>
                    <td className="p-3 text-left text-emerald-400">{fmt(financials.grossProfit)}</td>
                    <td className="p-3"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 3: PRODUCTS & INVENTORY VALUATION ================= */}
      {activeSubTab === 'products' && (
        <div className="space-y-5">
          {/* Inventory Valuation Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-[11px] text-zinc-400 font-bold block">إجمالي الأصناف والكميات بالمخزون</span>
              <span className="text-lg font-black text-white font-mono tabular-nums">
                {financials.inventoryCount.toLocaleString('ar-YE')} صنف ·{' '}
                {financials.inventoryUnits.toLocaleString('ar-YE')} قطعة
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-[11px] text-zinc-400 font-bold block">قيمة المخزون بالتكلفة</span>
              <span className="text-lg font-black text-zinc-200 font-mono tabular-nums">
                {fmt(financials.inventoryCostValue)}
              </span>
              {showAllCurrencies && (
                <span className="text-[10px] text-zinc-500 font-mono block">
                  {fmtCompactAll(financials.inventoryCostValue)}
                </span>
              )}
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-[11px] text-zinc-400 font-bold block">قيمة المخزون بسعر البيع</span>
              <span className="text-lg font-black text-emerald-400 font-mono tabular-nums">
                {fmt(financials.inventoryRetailValue)}
              </span>
              {showAllCurrencies && (
                <span className="text-[10px] text-zinc-500 font-mono block">
                  {fmtCompactAll(financials.inventoryRetailValue)}
                </span>
              )}
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-[11px] text-zinc-400 font-bold block">الربح المتوقع / تنبيهات النواقص</span>
              <span className="text-lg font-black text-pink-400 font-mono tabular-nums">
                {fmt(financials.inventoryPotentialProfit)}
              </span>
              <span className="text-[11px] text-amber-400 font-bold block">
                {financials.lowStockProducts.length} صنف وصل لحد إعادة الطلب أو نافد
              </span>
            </div>
          </div>

          {/* Complete Sold Products Table */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-pink-400" />
                <span>تقرير مبيعات وربحية جميع الأصناف (أونلاين + POS)</span>
              </h2>
              <span className="text-xs text-zinc-400 font-mono">{productPerformance.length} منتج</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3">المنتج</th>
                    <th className="p-3">المتجر</th>
                    <th className="p-3 text-center">المباع</th>
                    <th className="p-3 text-left">سعر البيع</th>
                    <th className="p-3 text-left">إجمالي المبيعات</th>
                    <th className="p-3 text-left">إجمالي التكلفة</th>
                    <th className="p-3 text-left">صافي الربح</th>
                    <th className="p-3 text-left">الهامش %</th>
                    <th className="p-3 text-center">المتبقي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {productPerformance.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center font-sans text-zinc-500">
                        لا توجد أصناف مباعة في الفترة المختارة
                      </td>
                    </tr>
                  ) : (
                    productPerformance.map((item, idx) => {
                      const margin = item.revenue > 0 ? (item.profit / item.revenue) * 100 : 0;
                      return (
                        <tr key={item.id} className="hover:bg-zinc-800/30">
                          <td className="p-3 text-zinc-500">{idx + 1}</td>
                          <td className="p-3 text-zinc-400">{item.sku}</td>
                          <td className="p-3 font-sans font-bold text-white">{item.nameAr}</td>
                          <td className="p-3 font-sans text-zinc-400">{storeNameOf(item.storeId)}</td>
                          <td className="p-3 text-center font-bold text-pink-400">{item.qtySold}</td>
                          <td className="p-3 text-left text-zinc-300">{fmt(item.unitPrice)}</td>
                          <td className="p-3 text-left font-bold text-white">{fmt(item.revenue)}</td>
                          <td className="p-3 text-left text-zinc-400">{fmt(item.totalCost)}</td>
                          <td
                            className={`p-3 text-left font-black ${
                              item.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {fmt(item.profit)}
                          </td>
                          <td className="p-3 text-left text-zinc-300">{margin.toFixed(1)}%</td>
                          <td
                            className={`p-3 text-center font-bold ${
                              item.stockRemaining <= 0
                                ? 'text-rose-400'
                                : item.stockRemaining <= 5
                                ? 'text-amber-400'
                                : 'text-zinc-300'
                            }`}
                          >
                            {item.stockRemaining}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low / Out of Stock Report */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>تقرير النواقص والأصناف النافدة</span>
              </h3>
              <span className="text-xs text-amber-400 font-mono">
                {financials.lowStockProducts.length} صنف
              </span>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">المنتج</th>
                    <th className="p-3">المتجر</th>
                    <th className="p-3 text-center">المخزون الحالي</th>
                    <th className="p-3 text-center">حد التنبيه</th>
                    <th className="p-3 text-left">تكلفة التوريد</th>
                    <th className="p-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {financials.lowStockProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center font-sans text-zinc-500">
                        جميع الأصناف بمخزون آمن حالياً
                      </td>
                    </tr>
                  ) : (
                    financials.lowStockProducts.slice(0, 50).map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 text-zinc-400">{p.sku}</td>
                        <td className="p-3 font-sans font-bold text-white">{p.nameAr}</td>
                        <td className="p-3 font-sans text-zinc-400">{storeNameOf(p.storeId)}</td>
                        <td
                          className={`p-3 text-center font-black ${
                            p.stock <= 0 ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          {p.stock}
                        </td>
                        <td className="p-3 text-center text-zinc-400">{p.minStockThreshold}</td>
                        <td className="p-3 text-left text-zinc-300">{fmt(p.costPrice)}</td>
                        <td className="p-3 font-sans font-bold">
                          <span className={p.stock <= 0 ? 'text-rose-400' : 'text-amber-400'}>
                            {p.stock <= 0 ? 'نافد تماماً' : 'منخفض — يحتاج توريد'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 4: EXPENSES, RETURNS & PURCHASING ================= */}
      {activeSubTab === 'finance' && (
        <div className="space-y-5">
          {/* Expense Category Breakdown + Detailed Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-800">
                <h3 className="text-sm font-black text-white">المصروفات حسب البند</h3>
              </div>
              <div className="divide-y divide-zinc-800/60 text-xs">
                {expenseByCategory.length === 0 ? (
                  <p className="p-6 text-center text-zinc-500">لا توجد مصروفات في الفترة المختارة</p>
                ) : (
                  expenseByCategory.map((c) => {
                    const pct = financials.totalExpenses > 0 ? (c.amount / financials.totalExpenses) * 100 : 0;
                    return (
                      <div key={c.category} className="p-3.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-white">{c.label}</div>
                          <div className="text-[11px] text-zinc-400 font-mono">
                            {c.count} سند · {pct.toFixed(1)}%
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-black text-rose-400">
                          {fmt(c.amount)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-2 rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">سجل سندات المصروفات التفصيلي</h3>
                <span className="text-xs font-mono text-rose-400 font-bold">
                  الإجمالي: {fmt(financials.totalExpenses)}
                </span>
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                    <tr>
                      <th className="p-3">التاريخ</th>
                      <th className="p-3">البيان</th>
                      <th className="p-3">البند</th>
                      <th className="p-3">المتجر</th>
                      <th className="p-3">بواسطة</th>
                      <th className="p-3 text-left">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {filteredExpenses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-zinc-500">
                          لا توجد سندات صرف
                        </td>
                      </tr>
                    ) : (
                      filteredExpenses.map((e) => (
                        <tr key={e.id} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-mono text-zinc-300">{formatDatePart(e.date)}</td>
                          <td className="p-3">
                            <div className="font-bold text-white">{e.title}</div>
                            {e.notes && <div className="text-[10px] text-zinc-400">{e.notes}</div>}
                          </td>
                          <td className="p-3 text-zinc-300">
                            {EXPENSE_CATEGORY_LABELS[e.category] || e.category}
                          </td>
                          <td className="p-3 text-zinc-400">{storeNameOf(e.storeId)}</td>
                          <td className="p-3 text-zinc-400">{e.createdBy}</td>
                          <td className="p-3 text-left font-mono tabular-nums font-bold text-rose-400">
                            {fmt(e.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Returns Table */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">سجل المرتجعات والاستردادات</h3>
              <span className="text-xs font-mono text-rose-400 font-bold">
                {filteredReturns.length} مرتجع · {fmt(financials.totalReturnsRefund)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">التاريخ والوقت</th>
                    <th className="p-3">رقم المرتجع</th>
                    <th className="p-3">العميل</th>
                    <th className="p-3">المنتج</th>
                    <th className="p-3 text-center">الكمية</th>
                    <th className="p-3">السبب والحالة</th>
                    <th className="p-3 text-center">أعيد للمخزون</th>
                    <th className="p-3 text-left">المسترد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredReturns.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-zinc-500">
                        لا توجد مرتجعات في الفترة المختارة
                      </td>
                    </tr>
                  ) : (
                    filteredReturns.map((r) => (
                      <tr key={r.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 font-mono tabular-nums text-zinc-300">
                          {formatFullDateTime(r.createdAt)}
                        </td>
                        <td className="p-3 font-mono font-bold text-pink-400">{r.returnNumber}</td>
                        <td className="p-3 font-bold text-white">{r.customerName}</td>
                        <td className="p-3 text-zinc-200">{r.productName}</td>
                        <td className="p-3 text-center font-mono text-zinc-300">{r.quantity}</td>
                        <td className="p-3 text-zinc-400">
                          {r.reason} · {RETURN_CONDITION_LABELS[r.condition] || r.condition} ·{' '}
                          {RETURN_STATUS_LABELS[r.status] || r.status}
                        </td>
                        <td className="p-3 text-center">
                          <span className={r.returnedToInventory ? 'text-emerald-400' : 'text-zinc-500'}>
                            {r.returnedToInventory ? 'نعم' : 'لا'}
                          </span>
                        </td>
                        <td className="p-3 text-left font-mono tabular-nums font-bold text-rose-400">
                          {fmt(r.refundAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Purchase Orders & Supplier Payables */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white">أوامر الشراء وذمم الموردين</h3>
              <div className="text-xs font-mono tabular-nums text-zinc-300">
                إجمالي المشتريات: <strong className="text-white">{fmt(financials.poTotalCost)}</strong> ·
                المدفوع: <strong className="text-emerald-400">{fmt(financials.poPaid)}</strong> ·
                الآجل المتبقي: <strong className="text-amber-400">{fmt(financials.supplierPayables)}</strong>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">التاريخ والوقت</th>
                    <th className="p-3">رقم الأمر</th>
                    <th className="p-3">المورد</th>
                    <th className="p-3">المتجر</th>
                    <th className="p-3">الحالة</th>
                    <th className="p-3 text-left">الإجمالي</th>
                    <th className="p-3 text-left">المدفوع</th>
                    <th className="p-3 text-left">المتبقي (آجل)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {filteredPOs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center font-sans text-zinc-500">
                        لا توجد أوامر شراء في الفترة المختارة
                      </td>
                    </tr>
                  ) : (
                    filteredPOs.map((po) => (
                      <tr key={po.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 text-zinc-300">{formatFullDateTime(po.createdAt)}</td>
                        <td className="p-3 font-bold text-sky-400">{po.poNumber}</td>
                        <td className="p-3 font-sans font-bold text-white">{po.supplierName}</td>
                        <td className="p-3 font-sans text-zinc-400">{storeNameOf(po.storeId)}</td>
                        <td className="p-3 font-sans text-zinc-300">
                          {PO_STATUS_LABELS[po.status] || po.status}
                        </td>
                        <td className="p-3 text-left text-white font-bold">{fmt(po.totalCost)}</td>
                        <td className="p-3 text-left text-emerald-400">{fmt(po.paidAmount)}</td>
                        <td className="p-3 text-left text-amber-400 font-bold">{fmt(po.remainingAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 5: SHIFTS, CASHIERS, CUSTOMERS & DELIVERY ================= */}
      {activeSubTab === 'operations' && (
        <div className="space-y-5">
          {/* Cashier Shifts */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">تقرير ورديات الكاشير والعُهد والفروقات</h3>
              <span className="text-xs font-mono text-zinc-400">{filteredShifts.length} وردية</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="p-3">الكاشير والمتجر</th>
                    <th className="p-3">وقت الفتح</th>
                    <th className="p-3">وقت الإغلاق</th>
                    <th className="p-3 text-left">العهدة</th>
                    <th className="p-3 text-left">مبيعات الكاش</th>
                    <th className="p-3 text-left">شبكة ومحفظة</th>
                    <th className="p-3 text-left">المتوقع</th>
                    <th className="p-3 text-left">الفعلي</th>
                    <th className="p-3 text-left">الفارق</th>
                    <th className="p-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                  {filteredShifts.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center font-sans text-zinc-500">
                        لا توجد ورديات مسجلة في هذه الفترة
                      </td>
                    </tr>
                  ) : (
                    filteredShifts.map((sh) => (
                      <tr key={sh.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 font-sans">
                          <div className="font-bold text-white">{sh.cashierName}</div>
                          <div className="text-[11px] text-zinc-400">{storeNameOf(sh.storeId)}</div>
                        </td>
                        <td className="p-3 text-zinc-300">{formatFullDateTime(sh.startTime)}</td>
                        <td className="p-3 text-zinc-400">
                          {sh.endTime ? formatFullDateTime(sh.endTime) : 'مفتوحة الآن'}
                        </td>
                        <td className="p-3 text-left text-zinc-300">{fmt(sh.openingCash)}</td>
                        <td className="p-3 text-left text-white">{fmt(sh.cashSales)}</td>
                        <td className="p-3 text-left text-sky-400">
                          {fmt((sh.cardSales || 0) + (sh.walletSales || 0))}
                        </td>
                        <td className="p-3 text-left text-zinc-200">{fmt(sh.expectedCash)}</td>
                        <td className="p-3 text-left text-white">
                          {sh.actualCash !== undefined ? fmt(sh.actualCash) : '—'}
                        </td>
                        <td
                          className={`p-3 text-left font-black ${
                            sh.difference === undefined
                              ? 'text-zinc-500'
                              : sh.difference < 0
                              ? 'text-rose-400'
                              : sh.difference > 0
                              ? 'text-emerald-400'
                              : 'text-zinc-300'
                          }`}
                        >
                          {sh.difference !== undefined ? fmt(sh.difference) : '—'}
                        </td>
                        <td className="p-3 font-sans font-bold">
                          <span className={sh.status === 'open' ? 'text-emerald-400' : 'text-zinc-400'}>
                            {sh.status === 'open' ? 'مفتوحة' : 'مغلقة'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cashiers Performance & Delivery Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">أداء موظفي الكاشير (POS)</h3>
                <span className="text-xs text-zinc-400">{cashierPerformance.length} موظف</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="p-3">الكاشير</th>
                      <th className="p-3 text-center">الفواتير</th>
                      <th className="p-3 text-center">القطع</th>
                      <th className="p-3 text-left">الخصومات</th>
                      <th className="p-3 text-left">إجمالي المبيعات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {cashierPerformance.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center font-sans text-zinc-500">
                          لا توجد فواتير POS في الفترة المختارة
                        </td>
                      </tr>
                    ) : (
                      cashierPerformance.map((cp) => (
                        <tr key={cp.cashierName} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-sans font-bold text-white">{cp.cashierName}</td>
                          <td className="p-3 text-center text-zinc-300">{cp.invoicesCount}</td>
                          <td className="p-3 text-center text-zinc-300">{cp.unitsSold}</td>
                          <td className="p-3 text-left text-amber-300">{fmt(cp.discounts)}</td>
                          <td className="p-3 text-left font-bold text-emerald-400">{fmt(cp.sales)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-pink-400" />
                  <span>ملخص الشحنات والتوصيل</span>
                </h3>
                <span className="text-xs font-mono text-zinc-400">
                  رسوم التوصيل: {fmt(deliveryStats.feesTotal)}
                </span>
              </div>
              <div className="p-4 grid grid-cols-4 gap-2 border-b border-zinc-800 text-center font-mono tabular-nums">
                <div className="p-2.5 rounded-xl bg-zinc-950">
                  <span className="text-[10px] font-sans text-zinc-400 block">الإجمالي</span>
                  <strong className="text-base text-white">{deliveryStats.total}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950">
                  <span className="text-[10px] font-sans text-zinc-400 block">تم التسليم</span>
                  <strong className="text-base text-emerald-400">{deliveryStats.delivered}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950">
                  <span className="text-[10px] font-sans text-zinc-400 block">قيد التوصيل</span>
                  <strong className="text-base text-amber-400">{deliveryStats.active}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950">
                  <span className="text-[10px] font-sans text-zinc-400 block">فشل</span>
                  <strong className="text-base text-rose-400">{deliveryStats.failed}</strong>
                </div>
              </div>
              <div className="overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                    <tr>
                      <th className="p-2.5">الطلب</th>
                      <th className="p-2.5">المندوب</th>
                      <th className="p-2.5">العميل</th>
                      <th className="p-2.5">الحالة</th>
                      <th className="p-2.5 text-left">آخر تحديث</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {filteredDeliveries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-zinc-500">
                          لا توجد شحنات توصيل في الفترة المختارة
                        </td>
                      </tr>
                    ) : (
                      filteredDeliveries.slice(0, 25).map((d) => (
                        <tr key={d.id} className="hover:bg-zinc-800/30">
                          <td className="p-2.5 font-mono font-bold text-pink-400">{d.orderNumber}</td>
                          <td className="p-2.5 text-white">{d.driverName}</td>
                          <td className="p-2.5 text-zinc-300">{d.customerName}</td>
                          <td className="p-2.5 text-zinc-300">
                            {DELIVERY_STATUS_LABELS[d.status] || d.status}
                          </td>
                          <td className="p-2.5 text-left font-mono text-[11px] text-zinc-400">
                            {formatFullDateTime(d.updatedAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Top Customers & Recent Stock Movements */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">أفضل العملاء حسب حجم المشتريات</h3>
                <span className="text-xs text-zinc-400">أعلى {topCustomers.length} عميل</span>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                    <tr>
                      <th className="p-3">العميل</th>
                      <th className="p-3">الهاتف والمدينة</th>
                      <th className="p-3 text-center">الطلبات</th>
                      <th className="p-3 text-center">النقاط</th>
                      <th className="p-3 text-left">إجمالي الإنفاق</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {topCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center font-sans text-zinc-500">
                          لا يوجد عملاء مسجلون بعد
                        </td>
                      </tr>
                    ) : (
                      topCustomers.map((c) => (
                        <tr key={c.id} className="hover:bg-zinc-800/30">
                          <td className="p-3 font-sans font-bold text-white">{c.name}</td>
                          <td className="p-3 text-zinc-400">
                            {c.phone} · <span className="font-sans">{c.city || 'عدن'}</span>
                          </td>
                          <td className="p-3 text-center text-zinc-200">{c.ordersCount || 0}</td>
                          <td className="p-3 text-center text-purple-400">{c.loyaltyPoints || 0}</td>
                          <td className="p-3 text-left font-bold text-pink-400">
                            {fmt(c.totalSpent || 0)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">حركات المخزون (بالتاريخ والوقت)</h3>
                <span className="text-xs font-mono text-zinc-400">{filteredMovements.length} حركة</span>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 sticky top-0">
                    <tr>
                      <th className="p-3">التاريخ والوقت</th>
                      <th className="p-3">المنتج</th>
                      <th className="p-3">النوع</th>
                      <th className="p-3 text-center">الكمية</th>
                      <th className="p-3 text-center">قبل ← بعد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono tabular-nums">
                    {filteredMovements.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center font-sans text-zinc-500">
                          لا توجد حركات مخزنية في الفترة المختارة
                        </td>
                      </tr>
                    ) : (
                      filteredMovements.slice(0, 40).map((m) => (
                        <tr key={m.id} className="hover:bg-zinc-800/30">
                          <td className="p-3 text-zinc-400 text-[11px]">
                            {formatFullDateTime(m.date)}
                          </td>
                          <td className="p-3 font-sans font-bold text-white">{m.productName}</td>
                          <td className="p-3 font-sans text-zinc-300">
                            {MOVEMENT_TYPE_LABELS[m.type] || m.type}
                          </td>
                          <td
                            className={`p-3 text-center font-black ${
                              m.quantity >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                          </td>
                          <td className="p-3 text-center text-zinc-400">
                            {m.beforeStock} ← {m.afterStock}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
