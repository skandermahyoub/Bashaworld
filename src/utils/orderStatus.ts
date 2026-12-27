/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Shared Arabic Labels & Badges for Order / Payment Statuses
 */

import { OrderStatus } from '../types';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  confirmed: {
    label: 'تم التأكيد',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  preparing: {
    label: 'جاري التجهيز',
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
  ready: {
    label: 'جاهز للتسليم',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  },
  assigned: {
    label: 'مع المندوب',
    badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  },
  out_for_delivery: {
    label: 'في الطريق إليك',
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
  },
  delivered: {
    label: 'تم التسليم',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  cancelled: {
    label: 'ملغي',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  returned: {
    label: 'مرتجع بالكامل',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  partially_returned: {
    label: 'مرتجع جزئي',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  refunded: {
    label: 'تم استرداد المبلغ',
    badgeClass: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30',
  },
};

export function getOrderStatusLabel(status: string): string {
  const meta = ORDER_STATUS_META[status as OrderStatus];
  return meta ? meta.label : status;
}

export function getOrderStatusBadgeClass(status: string): string {
  const meta = ORDER_STATUS_META[status as OrderStatus];
  return (
    meta?.badgeClass ||
    'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
  );
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'نقدًا (كاش)',
  card: 'شبكة / بطاقة',
  wallet: 'محفظة / تحويل إلكتروني',
  bank_transfer: 'تحويل بنكي',
  cash_on_delivery: 'الدفع نقدًا عند الاستلام',
  branch_pickup: 'الاستلام والدفع من الفرع',
  split: 'دفع مقسم (كاش + شبكة)',
};

export function getPaymentMethodLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method] || method;
}

export const CURRENT_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'assigned',
  'out_for_delivery',
]);

export const PAST_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  'delivered',
  'cancelled',
  'returned',
  'partially_returned',
  'refunded',
]);

export function isPastOrderStatus(status: string): boolean {
  return PAST_ORDER_STATUSES.has(status as OrderStatus);
}

export function isCurrentOrderStatus(status: string): boolean {
  return !isPastOrderStatus(status);
}

