/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Memory-Safe Smart Bulk ZIP / Multi-Image Matcher for Products
 * Uses lazy on-demand extraction so even 250MB-500MB ZIP files open instantaneously
 * on mobile phones without crashing browser memory.
 */

import JSZip from 'jszip';
import { Product } from '../types';

export interface ExtractedImageEntry {
  filename: string;
  getFile: () => Promise<File>;
  previewUrl?: string;
  sortRank: number;
}

export interface MatchedProductImages {
  product: Product;
  matchedCode: string;
  alreadyHasCustomPhoto: boolean;
  images: ExtractedImageEntry[];
}

export interface UnmatchedImageEntry {
  filename: string;
  extractedCode: string | null;
  reason: string;
}

export interface ZipImageScanResult {
  totalImagesFound: number;
  matchedProducts: MatchedProductImages[];
  unmatchedFiles: UnmatchedImageEntry[];
  warnings: string[];
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;

function normalizeArabicDigits(input: string): string {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  return input
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)));
}

function guessMimeFromName(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'image/jpeg';
}

function stripLeadingZeros(numStr: string): string {
  const trimmed = numStr.replace(/^0+/, '');
  return trimmed || '0';
}

function getBaseName(fullPath: string): { base: string; parentFolder: string } {
  const parts = fullPath.replace(/\\/g, '/').split('/').filter(Boolean);
  const fileWithExt = parts[parts.length - 1] || '';
  const parentFolder = parts.length >= 2 ? parts[parts.length - 2] : '';
  const dotIdx = fileWithExt.lastIndexOf('.');
  const base = dotIdx > 0 ? fileWithExt.slice(0, dotIdx) : fileWithExt;
  return { base: base.trim(), parentFolder: parentFolder.trim() };
}

function extractCandidateCodes(rawName: string): { codes: string[]; sortRank: number } {
  const norm = normalizeArabicDigits(rawName).trim();
  if (!norm) return { codes: [], sortRank: 99 };

  const codes = new Set<string>();
  let sortRank = 0;

  codes.add(norm.toLowerCase());

  if (/^\d+$/.test(norm)) {
    codes.add(norm);
    codes.add(stripLeadingZeros(norm));
    return { codes: Array.from(codes), sortRank: 0 };
  }

  const numWithSuffix = norm.match(/^(\d+)\s*(?:[-_\s]+|\()\s*(\d+|[a-zA-Z])?\)?$/);
  if (numWithSuffix) {
    const mainNum = stripLeadingZeros(numWithSuffix[1]);
    codes.add(numWithSuffix[1]);
    codes.add(mainNum);
    const suffix = numWithSuffix[2];
    if (suffix && /^\d+$/.test(suffix)) {
      sortRank = Number(suffix);
    } else if (suffix) {
      sortRank = suffix.toLowerCase().charCodeAt(0) - 96;
    } else {
      sortRank = 1;
    }
    return { codes: Array.from(codes), sortRank };
  }

  const bshMatch = norm.match(/(?:bsh|prod-real|sku|item|img|pic|photo|منتج|صورة|صوره|رقم)[\s_-]*(\d+)(?:[\s_-]*(\d+))?/i);
  if (bshMatch) {
    codes.add(bshMatch[1]);
    codes.add(stripLeadingZeros(bshMatch[1]));
    if (bshMatch[2]) sortRank = Number(bshMatch[2]);
    return { codes: Array.from(codes), sortRank };
  }

  const allNums = norm.match(/\d+/g);
  if (allNums && allNums.length > 0) {
    codes.add(allNums[0]);
    codes.add(stripLeadingZeros(allNums[0]));
    if (allNums.length > 1) {
      sortRank = Number(allNums[1]) || 1;
    }
  }

  return { codes: Array.from(codes), sortRank };
}

function buildProductLookupIndex(products: Product[]): Map<string, Product> {
  const map = new Map<string, Product>();

  for (const p of products) {
    if (p.id) map.set(p.id.toLowerCase(), p);
    if (p.sku) map.set(p.sku.toLowerCase().trim(), p);
    if (p.barcode) map.set(p.barcode.toLowerCase().trim(), p);

    const idMatch = p.id.match(/^prod-real-(\d+)$/i);
    if (idMatch) {
      map.set(idMatch[1], p);
      map.set(stripLeadingZeros(idMatch[1]), p);
    }

    const skuMatch = (p.sku || '').match(/^bsh-(\d+)$/i);
    if (skuMatch) {
      map.set(skuMatch[1], p);
      map.set(stripLeadingZeros(skuMatch[1]), p);
    }

    const cleanSku = normalizeArabicDigits((p.sku || '').trim());
    if (/^\d+$/.test(cleanSku)) {
      map.set(cleanSku, p);
      map.set(stripLeadingZeros(cleanSku), p);
    }
  }

  return map;
}

function hasCustomProductPhoto(p: Product): boolean {
  const img = (p.mainImage || '').trim();
  if (!img) return false;
  if (img.startsWith('/assets/images/store_')) return false;
  return true;
}

/**
 * Scans one or more selected ZIP archives and/or direct image files WITHOUT
 * decompressing all images into RAM at once. Only reads filenames during scan,
 * generates up to 6 lightweight previews, and extracts each image lazily during upload.
 */
export async function scanImageFilesOrZips(
  selectedFiles: File[],
  products: Product[],
  onScanProgress?: (message: string) => void
): Promise<ZipImageScanResult> {
  const lookup = buildProductLookupIndex(products);
  const grouped = new Map<string, MatchedProductImages>();
  const unmatchedFiles: UnmatchedImageEntry[] = [];
  const warnings: string[] = [];
  let totalImagesFound = 0;

  const registerImageCandidate = (
    fullPath: string,
    getFile: () => Promise<File>
  ) => {
    const cleanPath = fullPath.replace(/\\/g, '/');
    const fileNameOnly = cleanPath.split('/').pop() || cleanPath;

    if (
      cleanPath.includes('__MACOSX/') ||
      fileNameOnly.startsWith('.') ||
      fileNameOnly.startsWith('._')
    ) {
      return;
    }
    if (!IMAGE_EXT_REGEX.test(fileNameOnly)) {
      return;
    }

    totalImagesFound += 1;

    const { base, parentFolder } = getBaseName(cleanPath);
    const baseCandidates = extractCandidateCodes(base);

    let matchedProduct: Product | undefined;
    let matchedCode = '';
    let sortRank = baseCandidates.sortRank;

    for (const code of baseCandidates.codes) {
      const hit = lookup.get(code.toLowerCase());
      if (hit) {
        matchedProduct = hit;
        matchedCode = code;
        break;
      }
    }

    if (!matchedProduct && parentFolder) {
      const folderCandidates = extractCandidateCodes(parentFolder);
      for (const code of folderCandidates.codes) {
        const hit = lookup.get(code.toLowerCase());
        if (hit) {
          matchedProduct = hit;
          matchedCode = code;
          sortRank = baseCandidates.sortRank;
          break;
        }
      }
    }

    if (!matchedProduct) {
      unmatchedFiles.push({
        filename: fileNameOnly,
        extractedCode: baseCandidates.codes[baseCandidates.codes.length - 1] || null,
        reason: 'لم يتم العثور على منتج مطابق لهذا الرقم في الكتالوج الحالي',
      });
      return;
    }

    const existingGroup = grouped.get(matchedProduct.id);
    const entry: ExtractedImageEntry = {
      filename: fileNameOnly,
      getFile,
      sortRank,
    };

    if (existingGroup) {
      existingGroup.images.push(entry);
    } else {
      grouped.set(matchedProduct.id, {
        product: matchedProduct,
        matchedCode,
        alreadyHasCustomPhoto: hasCustomProductPhoto(matchedProduct),
        images: [entry],
      });
    }
  };

  for (const inputFile of selectedFiles) {
    const lowerName = inputFile.name.toLowerCase();

    if (lowerName.endsWith('.zip')) {
      onScanProgress?.(`جاري قراءة فهرس الملف المضغوط: ${inputFile.name}...`);
      try {
        const zip = await JSZip.loadAsync(inputFile);
        const entries = Object.values(zip.files).filter((f) => !f.dir);
        for (const zipEntry of entries) {
          const entryName = zipEntry.name;
          const fileNameOnly = entryName.split('/').pop() || entryName;
          if (
            entryName.includes('__MACOSX/') ||
            fileNameOnly.startsWith('.') ||
            fileNameOnly.startsWith('._') ||
            !IMAGE_EXT_REGEX.test(fileNameOnly)
          ) {
            continue;
          }
          const mime = guessMimeFromName(fileNameOnly);
          registerImageCandidate(entryName, async () => {
            const blob = await zipEntry.async('blob');
            return new File([blob], fileNameOnly, { type: blob.type || mime });
          });
        }
      } catch {
        warnings.push(`تعذر فتح الملف المضغوط "${inputFile.name}" — تأكد أنه ملف ZIP سليم غير محمي بكلمة مرور.`);
      }
    } else if (IMAGE_EXT_REGEX.test(lowerName) || inputFile.type.startsWith('image/')) {
      registerImageCandidate(inputFile.name, async () => inputFile);
    } else {
      warnings.push(`تم تجاهل الملف "${inputFile.name}" لأنه ليس ملف ZIP ولا صورة.`);
    }
  }

  // Sort images inside each matched product
  const matchedProducts = Array.from(grouped.values()).map((group) => ({
    ...group,
    images: [...group.images].sort(
      (a, b) => a.sortRank - b.sortRank || a.filename.localeCompare(b.filename, 'en', { numeric: true })
    ),
  }));

  // Generate preview thumbnails ONLY for the first 6 matched products to keep mobile RAM tiny!
  const previewTargets = matchedProducts.slice(0, 6);
  if (previewTargets.length > 0) {
    onScanProgress?.('جاري تجهيز عينة معاينة سريعة...');
    for (const group of previewTargets) {
      try {
        const sampleFile = await group.images[0].getFile();
        group.images[0].previewUrl = URL.createObjectURL(sampleFile);
      } catch {
        // Ignore single preview failure
      }
    }
  }

  return {
    totalImagesFound,
    matchedProducts,
    unmatchedFiles,
    warnings,
  };
}

export function revokeZipPreviewUrls(result: ZipImageScanResult | null): void {
  if (!result) return;
  for (const group of result.matchedProducts) {
    for (const img of group.images) {
      if (img.previewUrl) {
        try {
          URL.revokeObjectURL(img.previewUrl);
        } catch {
          // ignore cleanup error
        }
      }
    }
  }
}
