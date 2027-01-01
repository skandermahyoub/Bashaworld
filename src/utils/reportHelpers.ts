/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Comprehensive Report Date/Time, Multi-Currency & Label Utilities
 */

import { CurrencyCode } from '../types';

export interface ReportExchangeRates {
  YER: number;
  YER_OLD: number;
  SAR: number;
  USD: number;
}

export type ReportPeriodPreset =
  | 'today'
  | 'yesterday'
  | '7days'
  | 'month'
  | 'last_month'
  | 'year'
  | 'all'
  | 'custom';

export interface CurrencyConversionSet {
  yer: number;
  yerOld: number;
  sar: number;
  usd: number;
}

export const CURRENCY_META: Record<
  CurrencyCode,
  { code: CurrencyCode; labelAr: string; shortLabel: string }
> = {
  YER: { code: 'YER', labelAr: 'ريال يمني جديد (عدن)', shortLabel: 'ر.ي جديد' },
  YER_OLD: { code: 'YER_OLD', labelAr: 'ريال يمني قديم', shortLabel: 'ر.ي قديم' },
  SAR: { code: 'SAR', labelAr: 'ريال سعودي', shortLabel: 'ر.س' },
  USD: { code: 'USD', labelAr: 'دولار أمريكي', shortLabel: 'USD' },
};

export function getSafeRates(rates?: Partial<ReportExchangeRates>): ReportExchangeRates {
  return {
    YER: 1,
    YER_OLD: rates?.YER_OLD && rates.YER_OLD > 0 ? rates.YER_OLD : 3.07,
    SAR: rates?.SAR && rates.SAR > 0 ? rates.SAR : 430,
    USD: rates?.USD && rates.USD > 0 ? rates.USD : 1630,
  };
}

export function convertFromYER(amountInYER: number, rates?: Partial<ReportExchangeRates>): CurrencyConversionSet {
  const safe = getSafeRates(rates);
  const val = Number.isFinite(amountInYER) ? amountInYER : 0;
  return {
    yer: Math.round(val),
    yerOld: Math.round(val / safe.YER_OLD),
    sar: Math.round((val / safe.SAR) * 100) / 100,
    usd: Math.round((val / safe.USD) * 100) / 100,
  };
}

export function convertSingleCurrency(
  amountInYER: number,
  currency: CurrencyCode,
  rates?: Partial<ReportExchangeRates>
): number {
  const conv = convertFromYER(amountInYER, rates);
  if (currency === 'YER_OLD') return conv.yerOld;
  if (currency === 'SAR') return conv.sar;
  if (currency === 'USD') return conv.usd;
  return conv.yer;
}

export function toLocalDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateTimestamp(raw?: string, fallbackTime?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Date-only string like YYYY-MM-DD -> attach local time or midday/start
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const timePart = fallbackTime && /^\d{1,2}:\d{2}/.test(fallbackTime.trim()) ? fallbackTime.trim() : '12:00:00';
    const d = new Date(`${trimmed}T${timePart}`);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  const parsed = new Date(trimmed).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatDatePart(raw?: string): string {
  const ts = parseDateTimestamp(raw);
  if (ts === null) return raw || '-';
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimePart(raw?: string, fallbackTime?: string): string {
  if (fallbackTime && fallbackTime.trim()) return fallbackTime.trim();
  if (!raw || /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return '—';
  const ts = parseDateTimestamp(raw);
  if (ts === null) return '—';
  return new Date(ts).toLocaleTimeString('ar-YE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatFullDateTime(raw?: string, fallbackTime?: string): string {
  const datePart = formatDatePart(raw);
  const timePart = formatTimePart(raw, fallbackTime);
  if (timePart === '—') return datePart;
  return `${datePart} · ${timePart}`;
}

export function computeDateWindow(
  preset: ReportPeriodPreset,
  customStartDate: string,
  customStartTime: string,
  customEndDate: string,
  customEndTime: string
): { startMs: number | null; endMs: number | null; labelAr: string } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (preset === 'all') {
    return { startMs: null, endMs: null, labelAr: 'كافة الفترات (منذ البداية)' };
  }
  if (preset === 'today') {
    return {
      startMs: startOfToday.getTime(),
      endMs: endOfToday.getTime(),
      labelAr: `اليوم (${toLocalDateInputValue(now)})`,
    };
  }
  if (preset === 'yesterday') {
    const yStart = new Date(startOfToday.getTime() - 86400000);
    const yEnd = new Date(endOfToday.getTime() - 86400000);
    return {
      startMs: yStart.getTime(),
      endMs: yEnd.getTime(),
      labelAr: `أمس (${toLocalDateInputValue(yStart)})`,
    };
  }
  if (preset === '7days') {
    const s = new Date(startOfToday.getTime() - 6 * 86400000);
    return {
      startMs: s.getTime(),
      endMs: endOfToday.getTime(),
      labelAr: `آخر 7 أيام (${toLocalDateInputValue(s)} إلى ${toLocalDateInputValue(now)})`,
    };
  }
  if (preset === 'month') {
    const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return {
      startMs: s.getTime(),
      endMs: endOfToday.getTime(),
      labelAr: `هذا الشهر (${toLocalDateInputValue(s)} إلى ${toLocalDateInputValue(now)})`,
    };
  }
  if (preset === 'last_month') {
    const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return {
      startMs: s.getTime(),
      endMs: e.getTime(),
      labelAr: `الشهر الماضي (${toLocalDateInputValue(s)} إلى ${toLocalDateInputValue(e)})`,
    };
  }
  if (preset === 'year') {
    const s = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    return {
      startMs: s.getTime(),
      endMs: endOfToday.getTime(),
      labelAr: `هذا العام (${now.getFullYear()})`,
    };
  }

  // Custom date + exact time window
  const sTime = customStartTime || '00:00';
  const eTime = customEndTime || '23:59';
  const startMs = customStartDate ? new Date(`${customStartDate}T${sTime}:00`).getTime() : null;
  const endMs = customEndDate ? new Date(`${customEndDate}T${eTime}:59.999`).getTime() : null;

  const validStart = startMs !== null && !Number.isNaN(startMs) ? startMs : null;
  const validEnd = endMs !== null && !Number.isNaN(endMs) ? endMs : null;

  return {
    startMs: validStart,
    endMs: validEnd,
    labelAr: `من ${customStartDate || 'البداية'} (${sTime}) إلى ${customEndDate || 'الآن'} (${eTime})`,
  };
}

export function isWithinWindow(
  rawDate: string | undefined,
  startMs: number | null,
  endMs: number | null,
  fallbackTime?: string
): boolean {
  if (startMs === null && endMs === null) return true;
  const ts = parseDateTimestamp(rawDate, fallbackTime);
  if (ts === null) return false;
  if (startMs !== null && ts < startMs) return false;
  if (endMs !== null && ts > endMs) return false;
  return true;
}

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  rent: 'إيجار المحل',
  utilities: 'كهرباء وماء وإنترنت',
  packaging: 'تغليف وأكياس وبوكسات',
  salaries: 'رواتب وأجور موظفين',
  maintenance: 'صيانة وتجهيزات',
  hospitality: 'ضيافة ونثريات',
  other: 'مصروفات أخرى',
};

export const RETURN_CONDITION_LABELS: Record<string, string> = {
  like_new: 'سليم كالجديد',
  opened: 'مفتوح',
  damaged: 'تالف',
};

export const RETURN_STATUS_LABELS: Record<string, string> = {
  requested: 'قيد الطلب',
  approved: 'تمت الموافقة',
  rejected: 'مرفوض',
  received: 'تم الاستلام',
  refunded: 'تم الاسترداد',
  completed: 'مكتمل',
};

export const PO_STATUS_LABELS: Record<string, string> = {
  draft: 'مسودة',
  approved: 'معتمد',
  ordered: 'تم الطلب',
  partially_received: 'مستلم جزئياً',
  received: 'مستلم بالكامل',
  cancelled: 'ملغي',
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  waiting: 'بانتظار المندوب',
  assigned: 'مسند لمندوب',
  picked_up: 'تم الاستلام من المتجر',
  on_the_way: 'في الطريق للعميل',
  delivered: 'تم التسليم',
  failed: 'فشل التوصيل',
};

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  pos_sale: 'بيع كاشير POS',
  online_order: 'طلب إلكتروني',
  return: 'مرتجع مبيعات',
  manual_add: 'توريد / إضافة يدوية',
  manual_remove: 'سحب / خصم يدوي',
  purchase: 'أمر شراء وتوريد',
  damage: 'تالف / فاقد',
  transfer: 'تحويل بين الفروع',
  stock_count: 'تسوية جرد مخزني',
};
