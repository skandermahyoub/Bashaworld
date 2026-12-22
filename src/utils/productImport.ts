/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Bulk Excel / CSV Product Import Parser & Template Generator
 */

import * as XLSX from 'xlsx';
import { Category, Product, Store, StoreId } from '../types';
import { exportWorkbookToXlsx } from './excelExport';

export interface ProductImportRow {
  rowNumber: number;
  action: 'new' | 'update' | 'error';
  existingProductId?: string;
  product: Product | null;
  errors: string[];
  warnings: string[];
  rawName: string;
  rawStore: string;
  rawCategory: string;
  rawSku: string;
  rawBarcode: string;
  rawPrice: string;
}

export interface ProductImportSummary {
  total: number;
  newCount: number;
  updateCount: number;
  errorCount: number;
  warningCount: number;
  rows: ProductImportRow[];
  sheetName: string;
}

const STORE_FALLBACK_IMAGES: Record<StoreId, string> = {
  shisha: '/assets/images/store_shisha_luxury_1790188141619.jpg',
  vape: '/assets/images/store_vape_modern_1790188151910.jpg',
  perfume: '/assets/images/store_perfume_oud_1790188162019.jpg',
  boutique: '/assets/images/store_boutique_gifts_1790188172111.jpg',
  pets: '/assets/images/store_pets_luxury_1790188182688.jpg',
};

const STORE_CODE_PREFIX: Record<StoreId, string> = {
  shisha: 'SH',
  vape: 'VP',
  perfume: 'PF',
  boutique: 'BQ',
  pets: 'PT',
};

// Header aliases (normalized lowercase, trimmed, stripped punctuation/diacritics)
const FIELD_ALIASES: Record<string, string[]> = {
  nameAr: ['الاسم بالعربي', 'اسم المنتج', 'الاسم', 'المنتج', 'namear', 'name ar', 'name', 'product name', 'title'],
  nameEn: ['الاسم بالانجليزي', 'الاسم بالإنجليزي', 'اسم انجليزي', 'nameen', 'name en', 'english name'],
  store: ['القسم', 'المتجر', 'اسم القسم', 'معرف القسم', 'كود القسم', 'store', 'storeid', 'store id', 'store_id', 'department'],
  category: ['التصنيف الفرعي', 'التصنيف', 'الفئة', 'النوع', 'category', 'categoryid', 'category id', 'category_id', 'subcategory'],
  sellingPrice: ['سعر البيع', 'السعر', 'سعر المنتج', 'sellingprice', 'selling price', 'price'],
  costPrice: ['سعر التكلفة', 'التكلفة', 'سعر الشراء', 'costprice', 'cost price', 'cost'],
  comparePrice: ['سعر المقارنة', 'السعر قبل الخصم', 'السعر السابق', 'السعر القديم', 'compareprice', 'compare price', 'old price'],
  sku: ['sku', 'كود الصنف', 'الكود', 'رمز المنتج', 'رمز الصنف', 'كود المنتج'],
  barcode: ['الباركود', 'باركود', 'barcode', 'ean', 'upc'],
  brand: ['الماركة', 'العلامة التجارية', 'العلامة', 'البراند', 'brand'],
  stock: ['المخزون', 'الكمية', 'الرصيد', 'العدد', 'stock', 'qty', 'quantity'],
  minStockThreshold: ['حد التنبيه', 'الحد الادنى', 'الحد الأدنى', 'حد الطلب', 'minstock', 'min stock', 'minstockthreshold'],
  unit: ['الوحدة', 'unit'],
  shortDescription: ['الوصف المختصر', 'نبذة', 'وصف قصير', 'shortdescription', 'short description'],
  description: ['الوصف الكامل', 'الوصف', 'التفاصيل', 'description'],
  tags: ['الوسوم', 'الكلمات المفتاحية', 'tags', 'keywords'],
  status: ['الحالة', 'status'],
  featured: ['مميز', 'منتج مميز', 'featured'],
  bestseller: ['الاكثر مبيعا', 'الأكثر مبيعاً', 'اكثر مبيعا', 'bestseller', 'best seller'],
  isNew: ['جديد', 'منتج جديد', 'isnew', 'is new', 'new'],
  mainImage: ['رابط الصورة', 'الصورة', 'صورة المنتج', 'mainimage', 'image', 'image url', 'imageurl'],
};

function normalizeKey(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s_]/gu, '')
    .replace(/\s+/g, ' ');
}

function normalizeDigits(input: string): string {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  return input
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)));
}

function parseNumber(val: unknown): { value: number; valid: boolean; empty: boolean } {
  if (val === null || val === undefined) return { value: 0, valid: true, empty: true };
  if (typeof val === 'number') {
    return Number.isFinite(val) ? { value: val, valid: true, empty: false } : { value: 0, valid: false, empty: false };
  }
  const str = normalizeDigits(String(val))
    .replace(/[,٬\s]/g, '')
    .replace(/[^\d.-]/g, '')
    .trim();
  if (!str) return { value: 0, valid: true, empty: true };
  const num = Number(str);
  return Number.isFinite(num) ? { value: num, valid: true, empty: false } : { value: 0, valid: false, empty: false };
}

function parseBoolean(val: unknown, fallback: boolean): boolean {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = normalizeKey(String(val));
  if (['نعم', 'صح', 'مفعل', 'yes', 'true', '1', 'y', 'active'].includes(s)) return true;
  if (['لا', 'خطا', 'غير مفعل', 'no', 'false', '0', 'n'].includes(s)) return false;
  return fallback;
}

function parseStatus(val: unknown): 'active' | 'draft' | 'archived' {
  const s = normalizeKey(String(val || ''));
  if (!s) return 'active';
  if (['مسوده', 'مخفي', 'غير منشور', 'draft'].includes(s)) return 'draft';
  if (['مؤرشف', 'ارشفه', 'موقوف', 'archived', 'archive'].includes(s)) return 'archived';
  return 'active';
}

function parseTags(val: unknown): string[] {
  if (val === null || val === undefined) return [];
  return String(val)
    .split(/[,،;|]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function resolveStoreId(raw: string, stores: Store[]): StoreId | null {
  const norm = normalizeKey(raw);
  if (!norm) return null;

  // 1. Exact ID or exact name match
  for (const s of stores) {
    if (
      normalizeKey(s.id) === norm ||
      normalizeKey(s.nameAr) === norm ||
      normalizeKey(s.nameEn || '') === norm
    ) {
      return s.id;
    }
  }

  // 2. Partial match against store names
  for (const s of stores) {
    const ar = normalizeKey(s.nameAr);
    const en = normalizeKey(s.nameEn || '');
    if ((ar && (ar.includes(norm) || norm.includes(ar))) || (en && (en.includes(norm) || norm.includes(en)))) {
      return s.id;
    }
  }

  // 3. Common Arabic/English keywords
  if (norm.includes('شيش') || norm.includes('ارجيل') || norm.includes('معسل') || norm.includes('فحم') || norm.includes('hookah') || norm.includes('shisha')) {
    return 'shisha';
  }
  if (norm.includes('فيب') || norm.includes('بود') || norm.includes('سالت') || norm.includes('كويل') || norm.includes('vape') || norm.includes('pod')) {
    return 'vape';
  }
  if (norm.includes('عطر') || norm.includes('عطور') || norm.includes('عود') || norm.includes('بخور') || norm.includes('مسك') || norm.includes('perfume') || norm.includes('oud')) {
    return 'perfume';
  }
  if (norm.includes('ورد') || norm.includes('زهر') || norm.includes('زهور') || norm.includes('هدي') || norm.includes('هداي') || norm.includes('بوتيك') || norm.includes('تحف') || norm.includes('flower') || norm.includes('gift') || norm.includes('boutique')) {
    return 'boutique';
  }
  if (norm.includes('حيوان') || norm.includes('اليف') || norm.includes('قطط') || norm.includes('قط') || norm.includes('كلب') || norm.includes('كلاب') || norm.includes('بيتس') || norm.includes('pet')) {
    return 'pets';
  }

  return null;
}

function resolveCategory(
  raw: string,
  storeId: StoreId,
  categories: Category[]
): { categoryId: string; matched: boolean } {
  const storeCats = categories.filter((c) => c.storeId === storeId);
  const norm = normalizeKey(raw);
  if (norm) {
    const exact = storeCats.find(
      (c) =>
        normalizeKey(c.id) === norm ||
        normalizeKey(c.nameAr) === norm ||
        normalizeKey(c.nameEn || '') === norm ||
        normalizeKey(c.slug || '') === norm
    );
    if (exact) return { categoryId: exact.id, matched: true };

    const partial = storeCats.find((c) => {
      const ar = normalizeKey(c.nameAr);
      const en = normalizeKey(c.nameEn || '');
      return (ar && (ar.includes(norm) || norm.includes(ar))) || (en && (en.includes(norm) || norm.includes(en)));
    });
    if (partial) return { categoryId: partial.id, matched: true };
  }

  const fallback = storeCats[0]?.id || categories[0]?.id || `cat-${STORE_CODE_PREFIX[storeId].toLowerCase()}-1`;
  return { categoryId: fallback, matched: !norm };
}

function mapRowHeaders(row: Record<string, unknown>): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  const entries = Object.entries(row);

  for (const [rawHeader, value] of entries) {
    const normHeader = normalizeKey(rawHeader);
    if (!normHeader) continue;

    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (mapped[field] !== undefined) continue;
      if (aliases.some((a) => normalizeKey(a) === normHeader)) {
        mapped[field] = value;
        break;
      }
    }
  }

  return mapped;
}

function generateAutoSku(storeId: StoreId, index: number): string {
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `BSH-${STORE_CODE_PREFIX[storeId]}-${String(index).padStart(3, '0')}-${rand}`;
}

function generateAutoBarcode(index: number): string {
  const ts = String(Date.now()).slice(-6);
  const seq = String(index % 1000).padStart(3, '0');
  return `628${ts}${seq}`;
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

export async function parseProductImportFile(
  file: File,
  context: {
    stores: Store[];
    categories: Category[];
    existingProducts: Product[];
    defaultBranchId?: string;
  }
): Promise<ProductImportSummary> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('الملف لا يحتوي على أي ورقة بيانات (Sheet).');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  // Skip completely empty rows
  const nonEmptyRows = rawRows
    .map((r, idx) => ({ raw: r, rowNumber: idx + 2 }))
    .filter(({ raw }) => Object.values(raw).some((v) => String(v ?? '').trim() !== ''));

  if (nonEmptyRows.length === 0) {
    throw new Error('الملف فارغ أو لا يحتوي على صفوف منتجات بعد صف العناوين.');
  }

  const existingBySku = new Map<string, Product>();
  const existingByBarcode = new Map<string, Product>();
  for (const p of context.existingProducts) {
    if (p.sku?.trim()) existingBySku.set(p.sku.trim().toLowerCase(), p);
    if (p.barcode?.trim()) existingByBarcode.set(p.barcode.trim().toLowerCase(), p);
  }

  const seenSkusInFile = new Set<string>();
  const seenBarcodesInFile = new Set<string>();
  const nowIso = new Date().toISOString();

  const rows: ProductImportRow[] = nonEmptyRows.map(({ raw, rowNumber }, idx) => {
    const f = mapRowHeaders(raw);
    const errors: string[] = [];
    const warnings: string[] = [];

    const nameAr = String(f.nameAr ?? '').trim();
    const nameEn = String(f.nameEn ?? '').trim();
    const rawStore = String(f.store ?? '').trim();
    const rawCategory = String(f.category ?? '').trim();
    const rawSku = String(f.sku ?? '').trim();
    const rawBarcode = String(f.barcode ?? '').trim();
    const rawPrice = String(f.sellingPrice ?? '').trim();
    const brand = String(f.brand ?? '').trim() || 'عالم الباشا';
    const unit = String(f.unit ?? '').trim() || 'حبة';
    const shortDescription = String(f.shortDescription ?? '').trim();
    const description = String(f.description ?? '').trim();
    const mainImageInput = String(f.mainImage ?? '').trim();

    if (!nameAr) {
      errors.push('اسم المنتج بالعربي مطلوب');
    }

    const storeId = resolveStoreId(rawStore, context.stores);
    if (!storeId) {
      errors.push(rawStore ? `القسم غير معروف: "${rawStore}"` : 'القسم (المتجر) مطلوب');
    }

    const sellingPriceRes = parseNumber(f.sellingPrice);
    if (sellingPriceRes.empty) {
      errors.push('سعر البيع مطلوب');
    } else if (!sellingPriceRes.valid || sellingPriceRes.value < 0) {
      errors.push(`سعر البيع غير صالح: "${rawPrice}"`);
    }

    const costPriceRes = parseNumber(f.costPrice);
    if (!costPriceRes.valid || costPriceRes.value < 0) {
      warnings.push('سعر التكلفة غير صالح وتم ضبطه على 0');
    }

    const comparePriceRes = parseNumber(f.comparePrice);
    const stockRes = parseNumber(f.stock);
    if (!stockRes.valid || stockRes.value < 0) {
      warnings.push('المخزون غير صالح وتم ضبطه على 0');
    }

    const minStockRes = parseNumber(f.minStockThreshold);

    // Duplicate detection within same file
    const skuKey = rawSku.toLowerCase();
    const barcodeKey = rawBarcode.toLowerCase();
    if (skuKey) {
      if (seenSkusInFile.has(skuKey)) {
        errors.push(`كود SKU مكرر داخل الملف: ${rawSku}`);
      } else {
        seenSkusInFile.add(skuKey);
      }
    }
    if (barcodeKey) {
      if (seenBarcodesInFile.has(barcodeKey)) {
        errors.push(`الباركود مكرر داخل الملف: ${rawBarcode}`);
      } else {
        seenBarcodesInFile.add(barcodeKey);
      }
    }

    if (errors.length > 0 || !storeId) {
      return {
        rowNumber,
        action: 'error',
        product: null,
        errors,
        warnings,
        rawName: nameAr,
        rawStore,
        rawCategory,
        rawSku,
        rawBarcode,
        rawPrice,
      };
    }

    // Check existing product for update by SKU or Barcode
    const existing =
      (skuKey ? existingBySku.get(skuKey) : undefined) ||
      (barcodeKey ? existingByBarcode.get(barcodeKey) : undefined);

    const resolvedCat = resolveCategory(rawCategory, storeId, context.categories);
    if (rawCategory && !resolvedCat.matched) {
      warnings.push(`لم يُطابق التصنيف "${rawCategory}" — تم اختيار أول تصنيف في القسم تلقائياً`);
    }

    const safeImage = isSafeImageUrl(mainImageInput) ? mainImageInput : '';
    if (mainImageInput && !safeImage) {
      warnings.push('رابط الصورة غير صالح وتم تجاهله (يمكنك رفع الصورة يدوياً لاحقاً)');
    }

    const fallbackImage = STORE_FALLBACK_IMAGES[storeId] || '/assets/albasha-logo-dark.png';
    const finalMainImage = safeImage || existing?.mainImage || fallbackImage;
    const finalGallery = safeImage
      ? existing?.gallery?.includes(safeImage)
        ? existing.gallery
        : [safeImage, ...(existing?.gallery || []).filter((g) => g !== fallbackImage)]
      : existing?.gallery?.length
        ? existing.gallery
        : [finalMainImage];

    const finalSku = rawSku || existing?.sku || generateAutoSku(storeId, idx + 1);
    const finalBarcode = rawBarcode || existing?.barcode || generateAutoBarcode(idx + 1);
    const finalStock = stockRes.valid && !stockRes.empty ? Math.max(0, Math.round(stockRes.value)) : existing?.stock ?? 0;
    const finalCost = costPriceRes.valid && !costPriceRes.empty ? Math.max(0, costPriceRes.value) : existing?.costPrice ?? 0;
    const finalCompare =
      comparePriceRes.valid && !comparePriceRes.empty && comparePriceRes.value > sellingPriceRes.value
        ? comparePriceRes.value
        : existing?.comparePrice;
    const finalMinStock =
      minStockRes.valid && !minStockRes.empty ? Math.max(0, Math.round(minStockRes.value)) : existing?.minStockThreshold ?? 5;

    const tags = parseTags(f.tags);
    const finalShort = shortDescription || existing?.shortDescription || nameAr;
    const finalDesc = description || existing?.description || finalShort;

    const product: Product = {
      ...(existing || {}),
      id: existing?.id || `prod-imp-${Date.now().toString(36)}-${idx}-${Math.floor(Math.random() * 900 + 100)}`,
      nameAr,
      nameEn: nameEn || existing?.nameEn || '',
      description: finalDesc,
      shortDescription: finalShort,
      mainImage: finalMainImage,
      gallery: finalGallery,
      storeId,
      categoryId: resolvedCat.categoryId,
      brand: brand || existing?.brand || 'عالم الباشا',
      sku: finalSku,
      barcode: finalBarcode,
      sellingPrice: sellingPriceRes.value,
      costPrice: finalCost,
      comparePrice: finalCompare,
      stock: finalStock,
      branchStock: context.defaultBranchId
        ? { ...(existing?.branchStock || {}), [context.defaultBranchId]: finalStock }
        : existing?.branchStock,
      minStockThreshold: finalMinStock,
      unit: unit || existing?.unit || 'حبة',
      status: f.status !== undefined && String(f.status).trim() !== '' ? parseStatus(f.status) : existing?.status || 'active',
      featured: f.featured !== undefined && String(f.featured).trim() !== '' ? parseBoolean(f.featured, false) : existing?.featured ?? false,
      bestseller:
        f.bestseller !== undefined && String(f.bestseller).trim() !== ''
          ? parseBoolean(f.bestseller, false)
          : existing?.bestseller ?? false,
      isNew: f.isNew !== undefined && String(f.isNew).trim() !== '' ? parseBoolean(f.isNew, true) : existing?.isNew ?? true,
      tags: tags.length > 0 ? tags : existing?.tags || [],
      updatedAt: nowIso,
    };

    return {
      rowNumber,
      action: existing ? 'update' : 'new',
      existingProductId: existing?.id,
      product,
      errors,
      warnings,
      rawName: nameAr,
      rawStore,
      rawCategory,
      rawSku: finalSku,
      rawBarcode: finalBarcode,
      rawPrice: String(sellingPriceRes.value),
    };
  });

  return {
    total: rows.length,
    newCount: rows.filter((r) => r.action === 'new').length,
    updateCount: rows.filter((r) => r.action === 'update').length,
    errorCount: rows.filter((r) => r.action === 'error').length,
    warningCount: rows.filter((r) => r.warnings.length > 0 && r.action !== 'error').length,
    rows,
    sheetName,
  };
}

export function downloadProductImportTemplate(stores: Store[], categories: Category[]): void {
  const firstStore = stores[0];
  const firstCat = categories.find((c) => c.storeId === firstStore?.id);
  const perfumeStore = stores.find((s) => s.id === 'perfume') || stores[1] || firstStore;
  const perfumeCat = categories.find((c) => c.storeId === perfumeStore?.id);

  exportWorkbookToXlsx('albasha-products-import-template.xlsx', [
    {
      name: 'نموذج المنتجات',
      rows: [
        {
          'الاسم بالعربي': 'مثال: شيشة كريستال فاخرة',
          'القسم': firstStore?.id || 'shisha',
          'التصنيف الفرعي': firstCat?.nameAr || 'شيش كريستال فاخرة',
          'سعر البيع': 45000,
          'سعر التكلفة': 28000,
          'سعر المقارنة': 52000,
          'SKU': 'BSH-SH-101',
          'الباركود': '628100990101',
          'الماركة': 'Albasha Signature Imperial',
          'المخزون': 15,
          'حد التنبيه': 3,
          'الوحدة': 'حبة',
          'الاسم بالإنجليزي': 'Luxury Crystal Hookah',
          'الوصف المختصر': 'كريستال نقي مقاوم للحرارة مع ستانلس ستيل.',
          'الوصف الكامل': 'وصف تفصيلي للمنتج يظهر في صفحة المنتج للعميل.',
          'الوسوم': 'كريستال, فاخر, ملكي',
          'الحالة': 'نشط',
          'مميز': 'نعم',
          'الأكثر مبيعاً': 'لا',
          'جديد': 'نعم',
          'رابط الصورة': '',
        },
        {
          'الاسم بالعربي': 'مثال: عطر عود ملكي 100 مل',
          'القسم': perfumeStore?.id || 'perfume',
          'التصنيف الفرعي': perfumeCat?.nameAr || 'عطور باريسية شرقية',
          'سعر البيع': 32000,
          'سعر التكلفة': 18000,
          'سعر المقارنة': '',
          'SKU': 'BSH-PF-102',
          'الباركود': '628100990102',
          'الماركة': 'قصر الباشا للعطور',
          'المخزون': 25,
          'حد التنبيه': 5,
          'الوحدة': 'زجاجة',
          'الاسم بالإنجليزي': 'Royal Oud Perfume 100ml',
          'الوصف المختصر': 'عطر شرقي ثابت بتركيز عالٍ.',
          'الوصف الكامل': '',
          'الوسوم': 'عود, عطر, ثابت',
          'الحالة': 'نشط',
          'مميز': 'لا',
          'الأكثر مبيعاً': 'نعم',
          'جديد': 'نعم',
          'رابط الصورة': '',
        },
      ],
    },
    {
      name: 'دليل الأقسام والتصنيفات',
      rows: categories.map((c) => {
        const s = stores.find((st) => st.id === c.storeId);
        return {
          'كود القسم (الأفضل)': c.storeId,
          'اسم القسم': s?.nameAr || c.storeId,
          'التصنيف الفرعي': c.nameAr,
          'كود التصنيف': c.id,
        };
      }),
    },
    {
      name: 'تعليمات التعبئة',
      rows: [
        { 'العمود': 'الاسم بالعربي', 'الحالة': 'مطلوب', 'التوضيح': 'اسم المنتج كما سيظهر للعملاء في المتجر.' },
        { 'العمود': 'القسم', 'الحالة': 'مطلوب', 'التوضيح': 'اكتب كود القسم (shisha / vape / perfume / boutique / pets) أو اسمه العربي.' },
        { 'العمود': 'سعر البيع', 'الحالة': 'مطلوب', 'التوضيح': 'السعر بالعملة الأساسية للمتجر (ر.ي) كرقم فقط بدون نصوص.' },
        { 'العمود': 'التصنيف الفرعي', 'الحالة': 'اختياري', 'التوضيح': 'انقل الاسم من ورقة «دليل الأقسام والتصنيفات». إذا تُرك فارغاً سيُختار أول تصنيف في القسم.' },
        { 'العمود': 'سعر التكلفة', 'الحالة': 'اختياري', 'التوضيح': 'سعر شراء الصنف لحساب الأرباح والتقارير (الافتراضي: 0).' },
        { 'العمود': 'سعر المقارنة', 'الحالة': 'اختياري', 'التوضيح': 'السعر قبل الخصم لإظهار نسبة التخفيض (إن وجد).' },
        { 'العمود': 'SKU / الباركود', 'الحالة': 'اختياري', 'التوضيح': 'إذا تطابق مع منتج موجود مسبقاً يتم تحديثه بدلاً من تكراره. وإذا تُرك فارغاً يُولَّد تلقائياً.' },
        { 'العمود': 'المخزون / حد التنبيه / الوحدة', 'الحالة': 'اختياري', 'التوضيح': 'الافتراضي: المخزون 0، حد التنبيه 5، الوحدة «حبة».' },
        { 'العمود': 'الماركة / الوصف / الوسوم', 'الحالة': 'اختياري', 'التوضيح': 'الوسوم تُفصل بفاصلة (مثال: عود, فاخر, هدية).' },
        { 'العمود': 'الحالة', 'الحالة': 'اختياري', 'التوضيح': 'القيم المسموحة: نشط / مسودة / مؤرشف (الافتراضي: نشط).' },
        { 'العمود': 'مميز / الأكثر مبيعاً / جديد', 'الحالة': 'اختياري', 'التوضيح': 'اكتب: نعم أو لا.' },
        { 'العمود': 'رابط الصورة', 'الحالة': 'اختياري', 'التوضيح': 'اتركه فارغاً وارفع الصور لاحقاً يدوياً من لوحة التحكم — ستظهر صورة القسم مؤقتاً.' },
      ],
    },
  ]);
}
