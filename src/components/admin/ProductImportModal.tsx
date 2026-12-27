/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Bulk Excel / CSV Product Import Modal
 */

import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { Category, Product, Store } from '../../types';
import { StorageService } from '../../services/storage';
import {
  downloadProductImportTemplate,
  parseProductImportFile,
  ProductImportSummary,
} from '../../utils/productImport';

interface ProductImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stores: Store[];
  categories: Category[];
  existingProducts: Product[];
  actorName: string;
  currencySymbol: string;
  onImported: (result: { added: number; updated: number; skipped: number }) => void;
}

export const ProductImportModal: React.FC<ProductImportModalProps> = ({
  isOpen,
  onClose,
  stores,
  categories,
  existingProducts,
  actorName,
  currencySymbol,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const [summary, setSummary] = useState<ProductImportSummary | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileCurrency, setFileCurrency] = useState<'SAR' | 'YER' | 'USD'>('SAR');
  const [allowBackorderOnZeroStock, setAllowBackorderOnZeroStock] = useState(true);
  const [updateExisting, setUpdateExisting] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'valid' | 'error'>('all');
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const settings = StorageService.getSettings();
  const sarRate = settings.exchangeRates?.SAR || 430;
  const usdRate = settings.exchangeRates?.USD || 1630;
  const getMultiplier = (curr: 'SAR' | 'YER' | 'USD') =>
    curr === 'SAR' ? sarRate : curr === 'USD' ? usdRate : 1;

  const resetModal = () => {
    lastFileRef.current = null;
    setSummary(null);
    setFileName('');
    setErrorMsg('');
    setFilterMode('all');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelected = async (
    file: File | undefined,
    overrideCurrency?: 'SAR' | 'YER' | 'USD',
    overrideBackorder?: boolean
  ) => {
    if (!file) return;
    setErrorMsg('');
    const lower = (file.name || '').trim().toLowerCase();
    const mime = (file.type || '').toLowerCase();
    const hasKnownExt = /\.(xlsx|xls|xlsm|xlsb|ods|csv|tsv|txt)$/.test(lower);
    const hasKnownMime =
      mime.includes('spreadsheet') ||
      mime.includes('excel') ||
      mime.includes('csv') ||
      mime.includes('opendocument') ||
      mime === '' ||
      mime === 'application/octet-stream';

    // Only reject clearly unrelated extensions (like images, videos, pdfs)
    if (!hasKnownExt && !hasKnownMime && /\.(png|jpe?g|webp|gif|pdf|mp4|mp3|zip|rar|docx?)$/.test(lower)) {
      setErrorMsg('يرجى اختيار ملف جداول بصيغة Excel (.xlsx / .xls) أو CSV (.csv) فقط.');
      return;
    }

    try {
      setParsing(true);
      lastFileRef.current = file;
      setFileName(file.name || 'ملف إكسل');
      const branches = StorageService.getBranches();
      const defaultBranchId = branches.find((b) => b.isDefault)?.id || branches[0]?.id;
      const effCurr = overrideCurrency || fileCurrency;
      const effBackorder = overrideBackorder ?? allowBackorderOnZeroStock;
      const result = await parseProductImportFile(file, {
        stores,
        categories,
        existingProducts,
        defaultBranchId,
        priceMultiplier: getMultiplier(effCurr),
        allowBackorderOnZeroStock: effBackorder,
      });
      setSummary(result);
    } catch (err) {
      setSummary(null);
      setErrorMsg(err instanceof Error ? err.message : 'تعذر قراءة الملف. تأكد أنه ملف Excel (.xlsx / .xls) أو CSV صالح.');
    } finally {
      setParsing(false);
    }
  };

  const handleImportConfirm = () => {
    if (!summary) return;
    const toSave = summary.rows
      .filter((r) => {
        if (!r.product || r.action === 'error') return false;
        if (r.action === 'update' && !updateExisting) return false;
        return true;
      })
      .map((r) => r.product as Product);

    if (toSave.length === 0) {
      setErrorMsg('لا توجد صفوف صالحة للاستيراد وفق الخيارات المحددة.');
      return;
    }

    try {
      setImporting(true);
      const res = StorageService.bulkSaveProducts(toSave, actorName);
      const skipped = summary.total - toSave.length;
      onImported({ added: res.added, updated: res.updated, skipped });
      resetModal();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ المنتجات');
    } finally {
      setImporting(false);
    }
  };

  const visibleRows = (summary?.rows || []).filter((r) => {
    if (filterMode === 'valid') return r.action !== 'error';
    if (filterMode === 'error') return r.action === 'error';
    return true;
  });

  const readyToImportCount = (summary?.rows || []).filter((r) => {
    if (!r.product || r.action === 'error') return false;
    if (r.action === 'update' && !updateExisting) return false;
    return true;
  }).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                استيراد المنتجات دفعة واحدة (Excel / CSV)
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                حمّل القالب الجاهز، عبّئ بيانات الأصناف، ثم ارفع الملف للمعاينة والحفظ المباشر في Supabase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Template & Required Fields */}
          <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-black text-white">1. قالب الإدخال الرسمي (يضم دليل الأقسام والتعليمات)</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  الأعمدة الأساسية المطلوبة فقط: <span className="text-pink-400 font-bold">الاسم بالعربي</span> ·{' '}
                  <span className="text-pink-400 font-bold">القسم</span> ·{' '}
                  <span className="text-pink-400 font-bold">سعر البيع ({currencySymbol})</span> — والباقي اختياري.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadProductImportTemplate(stores, categories)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shrink-0 transition"
              >
                <Download className="w-4 h-4" />
                <span>تحميل قالب Excel جاهز</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-zinc-400">
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">التصنيف الفرعي</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">سعر التكلفة</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">سعر المقارنة</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">SKU</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الباركود</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الماركة</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">المخزون</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">حد التنبيه</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الوحدة</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الوصف</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الوسوم</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">الحالة</span>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800">رابط الصورة (اختياري)</span>
            </div>
            <p className="text-[11px] text-amber-300/90">
              يدعم النظام ملف المدير مباشرةً (رقم المنتج، اسم المنتج، باي فلتر، السعر، الكمية، الوصف). المنتجات ذات السعر 0 تحصل تلقائياً على زر «اسأل عن السعر عبر واتساب».
            </p>
          </div>

          {/* Import Currency & Zero-Stock Behavior */}
          <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="text-xs font-black text-white">عملة الأسعار داخل ملف Excel:</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { code: 'SAR', label: `ريال سعودي (× ${sarRate} ر.ي)` },
                    { code: 'YER', label: 'ريال يمني (مباشر)' },
                    { code: 'USD', label: `دولار أمريكي (× ${usdRate} ر.ي)` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setFileCurrency(opt.code);
                      if (lastFileRef.current) {
                        handleFileSelected(lastFileRef.current, opt.code, allowBackorderOnZeroStock);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition ${
                      fileCurrency === opt.code
                        ? 'bg-pink-600 text-white shadow'
                        : 'bg-zinc-900 border border-zinc-700 text-zinc-300 hover:border-pink-500/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer pt-1 border-t border-zinc-800/80">
              <input
                type="checkbox"
                checked={allowBackorderOnZeroStock}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAllowBackorderOnZeroStock(checked);
                  if (lastFileRef.current) {
                    handleFileSelected(lastFileRef.current, fileCurrency, checked);
                  }
                }}
                className="rounded border-zinc-700 bg-zinc-900 accent-pink-600 w-4 h-4"
              />
              <span>تفعيل «متوفر حسب الطلب» تلقائياً للمنتجات التي كميتها 0 (يمكن تعديل الكمية لاحقاً في أي وقت)</span>
            </label>
          </div>

          {/* Step 2: Upload Dropzone (no restrictive accept attribute so Android Chrome never greys out .xlsx files) */}
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = '';
                handleFileSelected(picked);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                handleFileSelected(dropped);
              }}
              disabled={parsing}
              className={`w-full p-6 rounded-2xl border-2 border-dashed transition flex flex-col items-center justify-center gap-2 text-center disabled:opacity-60 ${
                isDragging
                  ? 'border-pink-500 bg-pink-500/10'
                  : 'border-zinc-700 hover:border-pink-500 bg-zinc-950/60 hover:bg-pink-500/5'
              }`}
            >
              {parsing ? (
                <>
                  <Loader2 className="w-8 h-8 text-pink-400 animate-spin" />
                  <span className="text-xs font-bold text-white">جاري قراءة الملف وفحص الصفوف...</span>
                </>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-pink-400" />
                  <span className="text-xs font-black text-white">
                    {fileName ? `الملف المختار: ${fileName} (اضغط للاستبدال)` : '2. اضغط لاختيار ملف Excel (.xlsx / .xls) أو CSV'}
                  </span>
                  <span className="text-[11px] text-zinc-400">يدعم العناوين العربية والإنجليزية والأرقام العربية والسحب والإفلات</span>
                </>
              )}
            </button>
          </div>

          {/* Step 3: Live Preview */}
          {summary && (
            <div className="space-y-4">
              {/* Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                  <span className="block text-[10px] text-zinc-400 font-bold">إجمالي الصفوف</span>
                  <span className="text-lg font-black text-white">{summary.total}</span>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                  <span className="block text-[10px] text-emerald-300 font-bold">منتجات جديدة</span>
                  <span className="text-lg font-black text-emerald-400">{summary.newCount}</span>
                </div>
                <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30">
                  <span className="block text-[10px] text-sky-300 font-bold">تحديث موجود (SKU/باركود)</span>
                  <span className="text-lg font-black text-sky-400">{summary.updateCount}</span>
                </div>
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                  <span className="block text-[10px] text-rose-300 font-bold">أخطاء ستُتخطى</span>
                  <span className="text-lg font-black text-rose-400">{summary.errorCount}</span>
                </div>
              </div>

              {/* Options + Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <label className="flex items-center gap-2 text-xs font-bold text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateExisting}
                    onChange={(e) => setUpdateExisting(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900 accent-pink-600 w-4 h-4"
                  />
                  <span>تحديث المنتج الموجود تلقائياً عند تطابق SKU أو الباركود</span>
                </label>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition ${
                      filterMode === 'all' ? 'bg-pink-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                    }`}
                  >
                    الكل ({summary.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('valid')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition ${
                      filterMode === 'valid' ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                    }`}
                  >
                    صالح ({summary.newCount + summary.updateCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('error')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition ${
                      filterMode === 'error' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                    }`}
                  >
                    أخطاء ({summary.errorCount})
                  </button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="rounded-2xl border border-zinc-800 overflow-x-auto bg-zinc-950/60 max-h-72">
                <table className="w-full text-right text-[11px] min-w-[680px]">
                  <thead className="bg-zinc-900 text-zinc-400 border-b border-zinc-800 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">صف</th>
                      <th className="py-2.5 px-3 font-bold">الحالة</th>
                      <th className="py-2.5 px-3 font-bold">اسم المنتج</th>
                      <th className="py-2.5 px-3 font-bold">القسم</th>
                      <th className="py-2.5 px-3 font-bold">السعر</th>
                      <th className="py-2.5 px-3 font-bold">المخزون</th>
                      <th className="py-2.5 px-3 font-bold">SKU / الباركود</th>
                      <th className="py-2.5 px-3 font-bold">ملاحظات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {visibleRows.slice(0, 100).map((row) => {
                      const storeName = row.product
                        ? stores.find((s) => s.id === row.product?.storeId)?.nameAr || row.product.storeId
                        : row.rawStore || '-';
                      return (
                        <tr key={`${row.rowNumber}-${row.rawSku}`} className="hover:bg-zinc-900/50">
                          <td className="py-2 px-3 font-mono text-zinc-500">{row.rowNumber}</td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {row.action === 'error' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 font-bold">
                                <AlertCircle className="w-3 h-3" /> خطأ
                              </span>
                            ) : row.action === 'update' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-bold">
                                <RefreshCw className="w-3 h-3" /> تحديث
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
                                <CheckCircle2 className="w-3 h-3" /> جديد
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-white font-bold max-w-[180px] truncate">{row.rawName || '-'}</td>
                          <td className="py-2 px-3 text-zinc-300">{storeName}</td>
                          <td className="py-2 px-3 font-mono text-pink-300">{row.rawPrice || '-'}</td>
                          <td className="py-2 px-3 font-mono text-zinc-300">{row.product ? row.product.stock : '-'}</td>
                          <td className="py-2 px-3 font-mono text-[10px] text-zinc-400">
                            <div>{row.rawSku || '-'}</div>
                            <div>{row.rawBarcode || ''}</div>
                          </td>
                          <td className="py-2 px-3 max-w-[200px]">
                            {row.errors.length > 0 && (
                              <div className="text-rose-400 font-semibold">{row.errors.join(' · ')}</div>
                            )}
                            {row.warnings.length > 0 && (
                              <div className="text-amber-300 flex items-start gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>{row.warnings.join(' · ')}</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visibleRows.length > 100 && (
                  <p className="text-center text-[11px] text-zinc-400 py-2 border-t border-zinc-800">
                    تم عرض أول 100 صف للمعاينة — سيتم استيراد كافة الصفوف الصالحة ({readyToImportCount}) عند التأكيد.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950/70 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={summary ? resetModal : onClose}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition"
          >
            {summary ? 'اختيار ملف آخر' : 'إغلاق'}
          </button>

          <button
            type="button"
            disabled={!summary || readyToImportCount === 0 || importing}
            onClick={handleImportConfirm}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs shadow-lg shadow-pink-600/20 disabled:opacity-40 transition"
          >
            {importing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>
              {importing
                ? 'جاري الاستيراد...'
                : summary
                ? `استيراد وحفظ (${readyToImportCount}) منتج`
                : 'اختر ملفاً أولاً'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
