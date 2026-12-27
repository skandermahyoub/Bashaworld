/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Missing Product Photos Exporter & Bulk Image URL Importer
 * Lets the owner copy the exact list of products still missing real photos
 * in one tap, and later paste external image URLs (JSON or SKU | URL lines)
 * to preview and attach them safely straight to Supabase.
 */

import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  Link2,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Product } from '../../types';
import { StorageService } from '../../services/storage';

interface MissingPhotosUrlModalProps {
  isOpen: boolean;
  onClose: () => void;
  allProducts: Product[];
  actorName: string;
  onSuccess: (summary: { updated: number; skippedHasPhoto: number }) => void;
}

interface ParsedUrlItem {
  id?: string;
  sku?: string;
  imageUrl: string;
  matchedProduct?: Product;
  alreadyHasRealPhoto: boolean;
  validUrl: boolean;
}

function isRealUploadedPhoto(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.length > 0 && !trimmed.startsWith('/assets/images/store_');
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const MissingPhotosUrlModal: React.FC<MissingPhotosUrlModalProps> = ({
  isOpen,
  onClose,
  allProducts,
  actorName,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [copied, setCopied] = useState(false);
  const [rawInput, setRawInput] = useState('');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const missingProducts = useMemo(
    () =>
      allProducts
        .filter((p) => p.status === 'active' && !isRealUploadedPhoto(p.mainImage))
        .sort((a, b) => a.storeId.localeCompare(b.storeId) || a.sku.localeCompare(b.sku)),
    [allProducts]
  );

  const exportText = useMemo(() => {
    const lines = missingProducts.map(
      (p) => `${p.sku || p.id} | ${p.id} | ${p.storeId} | ${p.nameAr}${p.brand ? ` | ${p.brand}` : ''}`
    );
    return lines.join('\n');
  }, [missingProducts]);

  const parsedItems: ParsedUrlItem[] = useMemo(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) return [];

    const byId = new Map<string, Product>();
    const bySku = new Map<string, Product>();
    for (const p of allProducts) {
      byId.set(p.id.trim().toLowerCase(), p);
      if (p.sku) bySku.set(p.sku.trim().toLowerCase(), p);
    }

    const rawEntries: Array<{ id?: string; sku?: string; imageUrl: string }> = [];

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        for (const obj of arr) {
          if (!obj || typeof obj !== 'object') continue;
          const url = String(obj.imageUrl || obj.url || obj.image || obj.mainImage || '').trim();
          const id = obj.id ? String(obj.id).trim() : undefined;
          const sku = obj.sku ? String(obj.sku).trim() : undefined;
          if (url && (id || sku)) {
            rawEntries.push({ id, sku, imageUrl: url });
          }
        }
      } catch {
        return [];
      }
    } else {
      const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const parts = line.split(/[|\t]+/).map((s) => s.trim()).filter(Boolean);
        if (parts.length < 2) continue;
        const urlPart = parts.find((part) => /^https?:\/\//i.test(part));
        if (!urlPart) continue;
        const codePart = parts[0];
        if (codePart === urlPart) continue;
        rawEntries.push({ id: codePart, sku: codePart, imageUrl: urlPart });
      }
    }

    return rawEntries.map((entry) => {
      const matched =
        (entry.id ? byId.get(entry.id.toLowerCase()) : undefined) ||
        (entry.sku ? bySku.get(entry.sku.toLowerCase()) : undefined);
      return {
        ...entry,
        matchedProduct: matched,
        alreadyHasRealPhoto: matched ? isRealUploadedPhoto(matched.mainImage) : false,
        validUrl: isSafeHttpUrl(entry.imageUrl),
      };
    });
  }, [rawInput, allProducts]);

  const applicableItems = useMemo(
    () =>
      parsedItems.filter(
        (item) =>
          item.matchedProduct &&
          item.validUrl &&
          (overwriteExisting || !item.alreadyHasRealPhoto)
      ),
    [parsedItems, overwriteExisting]
  );

  if (!isOpen) return null;

  const handleCopyList = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy for older mobile WebViews
      const ta = document.createElement('textarea');
      ta.value = exportText;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `albasha-missing-photos-${missingProducts.length}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleApplyUrls = async () => {
    if (applicableItems.length === 0 || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    setDoneMsg(null);
    try {
      const res = await StorageService.bulkUpdateProductImages(
        applicableItems.map((i) => ({
          id: i.matchedProduct?.id,
          sku: i.matchedProduct?.sku,
          imageUrl: i.imageUrl,
        })),
        actorName,
        overwriteExisting
      );
      if (!res.ok) {
        setErrorMsg(res.error || 'تعذر حفظ الصور في قاعدة البيانات.');
        return;
      }
      setDoneMsg(
        `تم تحديث صور ${res.updated} منتجاً بنجاح${
          res.skippedHasPhoto > 0 ? ` (وتخطي ${res.skippedHasPhoto} منتجاً لها صور حقيقية مسبقاً)` : ''
        }.`
      );
      onSuccess({ updated: res.updated, skippedHasPhoto: res.skippedHasPhoto });
      setRawInput('');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
      dir="rtl"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-zinc-900 border border-zinc-700/80 shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                إدارة المنتجات بلا صور ({missingProducts.length})
              </h2>
              <p className="text-[11px] text-zinc-400">
                انسخ القائمة لإرسالها أو الصق روابط الصور لربطها بالمنتجات فوراً وبأمان
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-5 pt-3 flex items-center gap-2 border-b border-zinc-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'export'
                ? 'bg-amber-600 text-white shadow'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
            <span>1. نسخ القائمة ({missingProducts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'import'
                ? 'bg-pink-600 text-white shadow'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>2. لصق روابط الصور</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {activeTab === 'export' ? (
            missingProducts.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-400" />
                <p className="text-sm font-black text-white">ممتاز! جميع المنتجات النشطة لها صور حقيقية</p>
                <p className="text-xs text-zinc-400">لا يوجد أي منتج نشط يعتمد على الصورة الافتراضية حالياً.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyList}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center gap-2 transition"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'تم نسخ القائمة بنجاح!' : `نسخ قائمة الـ ${missingProducts.length} منتجاً`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-bold flex items-center gap-2 transition"
                  >
                    <Download className="w-4 h-4 text-amber-400" />
                    <span>تنزيل ملف نصي</span>
                  </button>
                </div>

                <textarea
                  readOnly
                  value={exportText}
                  rows={10}
                  dir="auto"
                  className="w-full rounded-2xl bg-zinc-950 border border-zinc-800 p-3 font-mono text-[11px] text-zinc-300 leading-relaxed focus:outline-none"
                />

                <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>هذه القائمة تحتوي فقط على المنتجات النشطة التي ما زالت بدون صورة حقيقية.</span>
                </p>
              </>
            )
          ) : (
            <div className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {doneMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{doneMsg}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-zinc-300">
                  الصق قائمة روابط الصور (JSON أو كل سطر: الرمز | الرابط)
                </label>
                <textarea
                  value={rawInput}
                  onChange={(e) => {
                    setRawInput(e.target.value);
                    setErrorMsg(null);
                    setDoneMsg(null);
                  }}
                  rows={6}
                  dir="ltr"
                  placeholder={`BSH-12 | https://example.com/product12.jpg\nBSH-15 | https://example.com/product15.jpg`}
                  className="w-full rounded-2xl bg-zinc-950 border border-zinc-700 p-3 font-mono text-[11px] text-left text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-pink-600 focus:ring-pink-500"
                />
                <span>استبدال الصور الحقيقية المرفوعة مسبقاً (اتركه غير مفعّل لحماية صورك الحالية)</span>
              </label>

              {parsedItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-emerald-400">
                      جاهز للتحديث: {applicableItems.length} من أصل {parsedItems.length} رابطاً
                    </span>
                    <span className="text-zinc-400">
                      غير مطابق: {parsedItems.filter((i) => !i.matchedProduct).length} · محمي (له صورة):{' '}
                      {parsedItems.filter((i) => i.matchedProduct && i.alreadyHasRealPhoto && !overwriteExisting).length}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                    {parsedItems.slice(0, 40).map((item, idx) => {
                      const willSkip = !item.matchedProduct || !item.validUrl || (!overwriteExisting && item.alreadyHasRealPhoto);
                      return (
                        <div
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center gap-2.5 ${
                            willSkip
                              ? 'bg-zinc-950/60 border-zinc-800 opacity-65'
                              : 'bg-zinc-950 border-emerald-500/35'
                          }`}
                        >
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="w-11 h-11 rounded-lg object-cover bg-zinc-800 shrink-0"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.opacity = '0.25';
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[11px] text-white truncate">
                              {item.matchedProduct ? item.matchedProduct.nameAr : `غير مطابق: ${item.sku || item.id}`}
                            </p>
                            <p className="text-[10px] text-zinc-400 truncate font-mono">
                              {item.matchedProduct
                                ? willSkip
                                  ? 'محمي — يملك صورة حقيقية'
                                  : `SKU: ${item.matchedProduct.sku}`
                                : item.imageUrl}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleApplyUrls}
                disabled={applicableItems.length === 0 || isSaving}
                className="w-full py-3 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white font-black text-xs flex items-center justify-center gap-2 transition"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>
                  {isSaving
                    ? 'جاري حفظ روابط الصور في قاعدة البيانات...'
                    : `حفظ صور ${applicableItems.length} منتجاً في الموقع الآن`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
