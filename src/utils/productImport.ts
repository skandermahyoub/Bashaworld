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
  store: ['القسم', 'المتجر', 'اسم القسم', 'معرف القسم', 'كود القسم', 'باي فلتر', 'الفلتر', 'فلتر', 'store', 'storeid', 'store id', 'store_id', 'department'],
  category: ['التصنيف الفرعي', 'التصنيف', 'الفئة', 'النوع', 'category', 'categoryid', 'category id', 'category_id', 'subcategory'],
  sellingPrice: ['سعر البيع', 'السعر', 'سعر المنتج', 'sellingprice', 'selling price', 'price'],
  costPrice: ['سعر التكلفة', 'التكلفة', 'سعر الشراء', 'costprice', 'cost price', 'cost'],
  comparePrice: ['سعر المقارنة', 'السعر قبل الخصم', 'السعر السابق', 'السعر القديم', 'compareprice', 'compare price', 'old price'],
  sku: ['sku', 'رقم المنتج', 'رقم الصنف', 'كود الصنف', 'الكود', 'رمز المنتج', 'رمز الصنف', 'كود المنتج'],
  barcode: ['الباركود', 'باركود', 'barcode', 'ean', 'upc'],
  brand: ['الماركة', 'العلامة التجارية', 'العلامة', 'البراند', 'brand'],
  stock: ['المخزون', 'الكمية', 'الكميه', 'الرصيد', 'العدد', 'stock', 'qty', 'quantity'],
  minStockThreshold: ['حد التنبيه', 'الحد الادنى', 'الحد الأدنى', 'حد الطلب', 'minstock', 'min stock', 'minstockthreshold'],
  unit: ['الوحدة', 'الوحده', 'unit'],
  shortDescription: ['الوصف المختصر', 'نبذة', 'نبذه', 'وصف قصير', 'shortdescription', 'short description'],
  description: ['الوصف الكامل', 'وصف المنتج', 'الوصف', 'التفاصيل', 'description'],
  tags: ['الوسوم', 'الكلمات المفتاحية', 'tags', 'keywords'],
  status: ['الحالة', 'الحاله', 'status'],
  featured: ['مميز', 'منتج مميز', 'featured'],
  bestseller: ['الاكثر مبيعا', 'الأكثر مبيعاً', 'اكثر مبيعا', 'bestseller', 'best seller'],
  isNew: ['جديد', 'منتج جديد', 'isnew', 'is new', 'new'],
  mainImage: ['رابط الصورة', 'الصورة', 'الصوره', 'صورة المنتج', 'mainimage', 'image', 'image url', 'imageurl'],
};

function cleanCellText(input: unknown): string {
  return String(input ?? '')
    .replace(/^['"`\s]+|['"`\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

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

function resolveStoreId(raw: string, stores: Store[], fallbackName = ''): StoreId | null {
  const norm = normalizeKey(raw);
  const nameNorm = normalizeKey(fallbackName);

  const matchByKeywords = (text: string): StoreId | null => {
    if (!text) return null;
    // Electronic shisha / vape must be checked BEFORE coal shisha!
    if (
      text.includes('الكتروني') ||
      text.includes('فيب') ||
      text.includes('بود') ||
      text.includes('سالت') ||
      text.includes('سولت') ||
      text.includes('كويل') ||
      text.includes('سحبات') ||
      text.includes('بف') ||
      text.includes('دراج') ||
      text.includes('اكسليم') ||
      text.includes('كالبرن') ||
      text.includes('vape') ||
      text.includes('pod')
    ) {
      return 'vape';
    }
    if (
      text.includes('شيش') ||
      text.includes('ارجيل') ||
      text.includes('معسل') ||
      text.includes('فحم') ||
      text.includes('سجائر') ||
      text.includes('مدواخ') ||
      text.includes('دوخ') ||
      text.includes('بيبات') ||
      text.includes('بواري') ||
      text.includes('hookah') ||
      text.includes('shisha')
    ) {
      return 'shisha';
    }
    if (
      text.includes('عطر') ||
      text.includes('عطور') ||
      text.includes('عود') ||
      text.includes('بخور') ||
      text.includes('مسك') ||
      text.includes('دخون') ||
      text.includes('perfume') ||
      text.includes('oud')
    ) {
      return 'perfume';
    }
    if (
      text.includes('ورد') ||
      text.includes('زهر') ||
      text.includes('زهور') ||
      text.includes('مزهري') ||
      text.includes('هدي') ||
      text.includes('هداي') ||
      text.includes('بوتيك') ||
      text.includes('تحف') ||
      text.includes('دبدوب') ||
      text.includes('دباديب') ||
      text.includes('ديكور') ||
      text.includes('بكس') ||
      text.includes('بوكس') ||
      text.includes('اكواب') ||
      text.includes('تنسيق') ||
      text.includes('شمعدان') ||
      text.includes('بلور') ||
      text.includes('سلل') ||
      text.includes('اغصان') ||
      text.includes('رينج') ||
      text.includes('flower') ||
      text.includes('gift') ||
      text.includes('boutique')
    ) {
      return 'boutique';
    }
    if (
      text.includes('حيوان') ||
      text.includes('اليف') ||
      text.includes('قطط') ||
      text.includes('قط') ||
      text.includes('كلب') ||
      text.includes('كلاب') ||
      text.includes('بيتس') ||
      text.includes('pet')
    ) {
      return 'pets';
    }
    return null;
  };

  if (norm) {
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

    // 2. Keyword match on filter/store text (prioritizes electronic shisha -> vape before shisha!)
    const kw = matchByKeywords(norm);
    if (kw) return kw;

    // 3. Partial match against store names
    for (const s of stores) {
      const ar = normalizeKey(s.nameAr);
      const en = normalizeKey(s.nameEn || '');
      if ((ar && (ar.includes(norm) || norm.includes(ar))) || (en && (en.includes(norm) || norm.includes(en)))) {
        return s.id;
      }
    }
  }

  // 4. Fallback: infer store from product name when filter cell is blank
  return matchByKeywords(nameNorm);
}

function resolveCategory(
  raw: string,
  storeId: StoreId,
  categories: Category[],
  productName = '',
  rawFilter = ''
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

  // Smart subcategory inference from filter + product name
  const combined = normalizeKey(`${rawFilter} ${productName}`);
  const pickById = (id: string) => storeCats.find((c) => c.id === id)?.id;

  if (storeId === 'vape') {
    if (combined.includes('فلاتر') || combined.includes('كويل') || combined.includes('رؤوس') || combined.includes('رؤس') || combined.includes('pnp') || combined.includes('gtx') || combined.includes('tpp') || combined.includes('زجاج')) {
      return { categoryId: pickById('cat-vp-3') || storeCats[0]?.id || 'cat-vp-3', matched: true };
    }
    if (combined.includes('جهاز') || combined.includes('اجهز') || combined.includes('بطاريات')) {
      return { categoryId: pickById('cat-vp-4') || storeCats[0]?.id || 'cat-vp-4', matched: true };
    }
    if (combined.includes('سحبات') || combined.includes('بف') || combined.includes('بود')) {
      return { categoryId: pickById('cat-vp-1') || storeCats[0]?.id || 'cat-vp-1', matched: true };
    }
    return { categoryId: pickById('cat-vp-2') || storeCats[0]?.id || 'cat-vp-2', matched: true };
  }

  if (storeId === 'shisha') {
    if (combined.includes('فحم') || combined.includes('قصدير') || combined.includes('غاز') || combined.includes('معسل')) {
      return { categoryId: pickById('cat-sh-3') || storeCats[0]?.id || 'cat-sh-3', matched: true };
    }
    if (combined.includes('بواري') || combined.includes('راس') || combined.includes('رأس')) {
      return { categoryId: pickById('cat-sh-2') || storeCats[0]?.id || 'cat-sh-2', matched: true };
    }
    if (combined.includes('بيب') || combined.includes('مدواخ') || combined.includes('دوخ') || combined.includes('قطن') || combined.includes('فلتر')) {
      return { categoryId: pickById('cat-sh-4') || storeCats[0]?.id || 'cat-sh-4', matched: true };
    }
    return { categoryId: pickById('cat-sh-1') || storeCats[0]?.id || 'cat-sh-1', matched: true };
  }

  if (storeId === 'perfume') {
    if (combined.includes('مسك')) return { categoryId: pickById('cat-pf-4') || storeCats[0]?.id || 'cat-pf-4', matched: true };
    if (combined.includes('بخور') || combined.includes('دخون')) return { categoryId: pickById('cat-pf-3') || storeCats[0]?.id || 'cat-pf-3', matched: true };
    if (combined.includes('عود')) return { categoryId: pickById('cat-pf-1') || storeCats[0]?.id || 'cat-pf-1', matched: true };
    return { categoryId: pickById('cat-pf-2') || storeCats[0]?.id || 'cat-pf-2', matched: true };
  }

  if (storeId === 'boutique') {
    if (combined.includes('ورد') || combined.includes('مزهري') || combined.includes('اغصان') || combined.includes('تنسيق') || combined.includes('ريش')) {
      return { categoryId: pickById('cat-bq-1') || storeCats[0]?.id || 'cat-bq-1', matched: true };
    }
    if (combined.includes('بكس') || combined.includes('بوكس') || combined.includes('علب') || combined.includes('اكياس') || combined.includes('هدايا')) {
      return { categoryId: pickById('cat-bq-2') || storeCats[0]?.id || 'cat-bq-2', matched: true };
    }
    if (combined.includes('تحف') || combined.includes('شمعدان') || combined.includes('بلور') || combined.includes('حوض') || combined.includes('سلل') || combined.includes('صندوق')) {
      return { categoryId: pickById('cat-bq-3') || storeCats[0]?.id || 'cat-bq-3', matched: true };
    }
    return { categoryId: pickById('cat-bq-4') || storeCats[0]?.id || 'cat-bq-4', matched: true };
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
    priceMultiplier?: number;
    allowBackorderOnZeroStock?: boolean;
  }
): Promise<ProductImportSummary> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('الملف لا يحتوي على أي ورقة بيانات (Sheet).');
  }

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (matrix.length === 0) {
    throw new Error('الملف فارغ أو لا يحتوي على صفوف منتجات.');
  }

  // Auto-detect header row within the first 10 rows (handles sheets with a title banner or blank top rows)
  const allAliases = new Set(
    Object.values(FIELD_ALIASES)
      .flat()
      .map((a) => normalizeKey(a))
  );
  let headerRowIdx = 0;
  let bestScore = -1;
  const scanLimit = Math.min(matrix.length, 10);
  for (let r = 0; r < scanLimit; r++) {
    const rowCells = Array.isArray(matrix[r]) ? matrix[r] : [];
    let score = 0;
    for (const cell of rowCells) {
      const k = normalizeKey(String(cell ?? ''));
      if (k && allAliases.has(k)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const headerCells = (Array.isArray(matrix[headerRowIdx]) ? matrix[headerRowIdx] : []).map((h, i) => {
    const txt = String(h ?? '').trim();
    return txt || `__col_${i}`;
  });

  const nonEmptyRows: Array<{ raw: Record<string, unknown>; rowNumber: number }> = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const cells = Array.isArray(matrix[r]) ? matrix[r] : [];
    const hasValue = cells.some((v) => String(v ?? '').trim() !== '');
    if (!hasValue) continue;
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headerCells.length; c++) {
      obj[headerCells[c]] = cells[c] ?? '';
    }
    nonEmptyRows.push({ raw: obj, rowNumber: r + 1 });
  }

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

  const priceMultiplier = context.priceMultiplier && context.priceMultiplier > 0 ? context.priceMultiplier : 1;
  const allowBackorderOnZero = context.allowBackorderOnZeroStock ?? true;

  const rows: ProductImportRow[] = nonEmptyRows.map(({ raw, rowNumber }, idx) => {
    const f = mapRowHeaders(raw);
    const errors: string[] = [];
    const warnings: string[] = [];

    const nameAr = cleanCellText(f.nameAr);
    const nameEn = cleanCellText(f.nameEn);
    const rawStore = cleanCellText(f.store);
    const rawCategory = cleanCellText(f.category);
    const rawSkuInput = cleanCellText(f.sku);
    const rawSku = rawSkuInput && /^\d+$/.test(rawSkuInput) ? `BSH-${rawSkuInput}` : rawSkuInput;
    const rawBarcode = cleanCellText(f.barcode);
    const rawPrice = String(f.sellingPrice ?? '').trim();
    const brand = cleanCellText(f.brand) || 'عالم الباشا';
    const unit = cleanCellText(f.unit) || 'حبة';
    const shortDescription = cleanCellText(f.shortDescription);
    let description = cleanCellText(f.description);
    if (normalizeKey(description) === 'مكرر') {
      description = '';
    }
    const mainImageInput = cleanCellText(f.mainImage);

    if (!nameAr) {
      errors.push('اسم المنتج بالعربي مطلوب');
    }

    const storeId = resolveStoreId(rawStore, context.stores, nameAr);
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

    const resolvedCat = resolveCategory(rawCategory, storeId, context.categories, nameAr, rawStore);
    if (rawCategory && !resolvedCat.matched) {
      warnings.push(`لم يُطابق التصنيف "${rawCategory}" — تم اختيار أنسب تصنيف في القسم تلقائياً`);
    }

    const safeImage = isSafeImageUrl(mainImageInput) ? mainImageInput : '';
    if (mainImageInput && !safeImage && normalizeKey(mainImageInput) !== 'ملاحظه') {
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
    const convertedSellingPrice =
      sellingPriceRes.value > 0 ? Math.round(sellingPriceRes.value * priceMultiplier) : 0;
    const finalCost =
      costPriceRes.valid && !costPriceRes.empty
        ? Math.max(0, Math.round(costPriceRes.value * priceMultiplier))
        : existing?.costPrice ?? 0;
    const convertedCompare =
      comparePriceRes.valid && !comparePriceRes.empty
        ? Math.round(comparePriceRes.value * priceMultiplier)
        : 0;
    const finalCompare =
      convertedCompare > convertedSellingPrice ? convertedCompare : existing?.comparePrice;
    const finalMinStock =
      minStockRes.valid && !minStockRes.empty ? Math.max(0, Math.round(minStockRes.value)) : existing?.minStockThreshold ?? 5;

    const tags = parseTags(f.tags);
    const finalShort = shortDescription || (description ? description.slice(0, 140) : '') || existing?.shortDescription || nameAr;
    const finalDesc = description || existing?.description || finalShort;

    if (convertedSellingPrice === 0) {
      warnings.push('السعر 0 — سيظهر للعميل زر «اسأل عن السعر عبر واتساب»');
    }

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
      subCategoryId: rawStore || existing?.subCategoryId,
      brand: brand || existing?.brand || 'عالم الباشا',
      sku: finalSku,
      barcode: finalBarcode,
      sellingPrice: convertedSellingPrice,
      costPrice: finalCost,
      comparePrice: finalCompare,
      stock: finalStock,
      allowBackorder: finalStock === 0 ? allowBackorderOnZero : existing?.allowBackorder ?? false,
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
      rawPrice: convertedSellingPrice === 0 ? 'عند الاستفسار' : String(convertedSellingPrice),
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
