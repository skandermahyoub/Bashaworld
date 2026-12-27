/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Bulk Product Photos Upload Modal (ZIP / Multiple Images)
 * Lets non-technical admins select one or two ZIP files downloaded from Google Drive,
 * auto-matches numbered photos to their exact products, compresses to WebP,
 * uploads to Supabase Storage, and saves product galleries in checkpoints.
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  FolderArchive,
  CheckCircle2,
  AlertTriangle,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { Product } from '../../types';
import { StorageService } from '../../services/storage';
import { uploadMediaFile } from '../../services/mediaService';
import {
  scanImageFilesOrZips,
  revokeZipPreviewUrls,
  ZipImageScanResult,
} from '../../utils/bulkImageZipImport';

interface BulkImageZipModalProps {
  isOpen: boolean;
  onClose: () => void;
  actorName: string;
  onSuccess: (summary: { updatedProducts: number; uploadedImages: number }) => void;
}

export const BulkImageZipModal: React.FC<BulkImageZipModalProps> = ({
  isOpen,
  onClose,
  actorName,
  onSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileNames, setSelectedFileNames] = useState<string[]>([]);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanStatusText, setScanStatusText] = useState<string>('');
  const [scanResult, setScanResult] = useState<ZipImageScanResult | null>(null);
  const [replaceExistingGallery, setReplaceExistingGallery] = useState<boolean>(true);
  const [skipAlreadyUploaded, setSkipAlreadyUploaded] = useState<boolean>(true);
  const [showUnmatchedList, setShowUnmatchedList] = useState<boolean>(false);

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<{
    doneImages: number;
    totalImages: number;
    doneProducts: number;
    totalProducts: number;
    failedImages: number;
    currentProductName: string;
  } | null>(null);

  const [doneSummary, setDoneSummary] = useState<{
    updatedProducts: number;
    uploadedImages: number;
    failedImages: number;
  } | null>(null);

  // Clean up object URLs on unmount or close
  useEffect(() => {
    if (!isOpen && scanResult) {
      revokeZipPreviewUrls(scanResult);
      setScanResult(null);
      setSelectedFileNames([]);
      setDoneSummary(null);
      setUploadProgress(null);
      setShowUnmatchedList(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      revokeZipPreviewUrls(scanResult);
    };
  }, [scanResult]);

  if (!isOpen) return null;

  const resetPicker = () => {
    revokeZipPreviewUrls(scanResult);
    setScanResult(null);
    setSelectedFileNames([]);
    setDoneSummary(null);
    setUploadProgress(null);
    setShowUnmatchedList(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    revokeZipPreviewUrls(scanResult);
    setScanResult(null);
    setDoneSummary(null);
    setSelectedFileNames(files.map((f) => f.name));
    setIsScanning(true);
    setScanStatusText('جاري فحص الملفات ومطابقة أرقام الصور مع المنتجات...');

    try {
      const allProducts = StorageService.getProducts();
      const result = await scanImageFilesOrZips(files, allProducts, (msg) => {
        setScanStatusText(msg);
      });
      setScanResult(result);
    } finally {
      setIsScanning(false);
      setScanStatusText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const targetGroups = scanResult
    ? scanResult.matchedProducts.filter((g) => !(skipAlreadyUploaded && g.alreadyHasCustomPhoto))
    : [];

  const skippedAlreadyUploadedCount = scanResult
    ? scanResult.matchedProducts.length - targetGroups.length
    : 0;

  const handleStartUpload = async () => {
    if (!scanResult || targetGroups.length === 0 || isUploading) return;

    const groups = targetGroups;
    const totalImages = groups.reduce((acc, g) => acc + g.images.length, 0);
    const totalProducts = groups.length;

    setIsUploading(true);
    setDoneSummary(null);
    setUploadProgress({
      doneImages: 0,
      totalImages,
      doneProducts: 0,
      totalProducts,
      failedImages: 0,
      currentProductName: groups[0]?.product.nameAr || '',
    });

    let doneImages = 0;
    let failedImages = 0;
    let doneProducts = 0;
    let totalUpdatedProducts = 0;
    let pendingBatch: Product[] = [];

    const flushCheckpoint = () => {
      if (pendingBatch.length > 0) {
        StorageService.bulkSaveProducts(pendingBatch, actorName);
        pendingBatch = [];
      }
    };

    try {
      // Strictly 1 image at a time so large 250MB-500MB ZIP files never exceed phone RAM
      for (const group of groups) {
        const uploadedUrls: string[] = [];

        for (const imgEntry of group.images) {
          try {
            const rawFile = await imgEntry.getFile();
            const res = await uploadMediaFile(rawFile, 'products');
            if (res?.url) {
              uploadedUrls.push(res.url);
            } else {
              failedImages += 1;
            }
          } catch {
            failedImages += 1;
          }

          doneImages += 1;
          setUploadProgress({
            doneImages,
            totalImages,
            doneProducts,
            totalProducts,
            failedImages,
            currentProductName: group.product.nameAr,
          });
        }

        if (uploadedUrls.length > 0) {
          const existingGallery = replaceExistingGallery
            ? []
            : (group.product.gallery || []).filter((u) => u && !u.startsWith('/assets/images/store_'));
          const combinedGallery = Array.from(new Set([...uploadedUrls, ...existingGallery]));

          const updatedProduct: Product = {
            ...group.product,
            mainImage: uploadedUrls[0],
            gallery: combinedGallery,
          };

          pendingBatch.push(updatedProduct);
          totalUpdatedProducts += 1;

          // Save checkpoint every 10 products so mobile interruptions never lose progress
          if (pendingBatch.length >= 10) {
            flushCheckpoint();
          }
        }

        doneProducts += 1;
        setUploadProgress({
          doneImages,
          totalImages,
          doneProducts,
          totalProducts,
          failedImages,
          currentProductName: group.product.nameAr,
        });
      }

      flushCheckpoint();

      const summary = {
        updatedProducts: totalUpdatedProducts,
        uploadedImages: doneImages - failedImages,
        failedImages,
      };
      setDoneSummary(summary);
      onSuccess({
        updatedProducts: summary.updatedProducts,
        uploadedImages: summary.uploadedImages,
      });
    } finally {
      setIsUploading(false);
    }
  };

  const matchedImagesCount = targetGroups.reduce((sum, g) => sum + g.images.length, 0);

  const uploadPct = uploadProgress
    ? Math.round((uploadProgress.doneImages / Math.max(1, uploadProgress.totalImages)) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
      dir="rtl"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                رفع صور المنتجات تلقائياً من ملف ZIP
              </h2>
              <p className="text-[11px] text-zinc-400">
                يربط كل صورة مرقمة بمنتجها المطابق ويضغطها ويرفعها للموقع تلقائياً
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (!isUploading) onClose();
            }}
            disabled={isUploading}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white disabled:opacity-40 transition"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Simple 3-step guide */}
          {!scanResult && !isScanning && !doneSummary && (
            <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5 text-xs text-zinc-300">
              <p className="font-black text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>كيف ترفع الصور بسهولة في 3 خطوات فقط؟</span>
              </p>
              <ol className="space-y-1.5 list-decimal list-inside text-zinc-300 leading-relaxed">
                <li>نزّل ملفّي الصور (ZIP) من Google Drive إلى جهازك (لا داعي لفك الضغط).</li>
                <li>اضغط الزر أدناه واختر <strong>ملف ZIP واحد في كل مرة</strong> (مناسب جداً للملفات الكبيرة حتى 500 ميجا).</li>
                <li>اضغط <strong className="text-emerald-400">«ربط ورفع الصور الآن»</strong> — وسيضغط التطبيق كل صورة تلقائياً بحجم خفيف (~70 كيلوبايت) ويربطها بمنتجها!</li>
              </ol>
              <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                ملاحظة مهمة: تأكد أولاً أنك ضغطت زر <strong>«رفع الـ 374 منتجاً للموقع الآن»</strong> حتى تكون أرقام المنتجات موجودة لربط الصور بها.
              </p>
            </div>
          )}

          {/* File Picker Drop Zone */}
          {!isUploading && !doneSummary && (
            <div>
              {/* Omitting strict accept so Android Chrome reliably allows picking .zip files */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning}
                className="w-full p-6 sm:p-8 rounded-2xl border-2 border-dashed border-indigo-500/40 hover:border-indigo-400 bg-indigo-950/20 hover:bg-indigo-950/35 transition flex flex-col items-center justify-center gap-3 text-center"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
                    <div className="space-y-1">
                      <p className="text-sm font-black text-white">جاري قراءة وفحص الصور...</p>
                      <p className="text-xs text-indigo-300">{scanStatusText}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                      <Upload className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm sm:text-base font-black text-white">
                        {selectedFileNames.length > 0
                          ? 'اختيار ملف ZIP آخر أو إضافة ملفات أخرى'
                          : 'اضغط هنا لاختيار ملف الصور المضغوط (ZIP)'}
                      </p>
                      <p className="text-xs text-zinc-400">
                        يمكنك اختيار ملف ZIP واحد أو الملفين معاً، أو اختيار صور مباشرة (JPG / PNG / WebP)
                      </p>
                    </div>
                  </>
                )}
              </button>
              {selectedFileNames.length > 0 && !isScanning && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedFileNames.map((fname, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-300"
                    >
                      📦 {fname}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Scan Preview */}
          {scanResult && !isScanning && !doneSummary && (
            <div className="space-y-4">
              {/* Warnings */}
              {scanResult.warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 space-y-1">
                  {scanResult.warnings.map((w, i) => (
                    <p key={i}>• {w}</p>
                  ))}
                </div>
              )}

              {/* Summary Counters */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                  <p className="text-xl sm:text-2xl font-black text-emerald-400">
                    {scanResult.matchedProducts.length}
                  </p>
                  <p className="text-[11px] font-bold text-zinc-300 mt-0.5">منتج متطابق</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-center">
                  <p className="text-xl sm:text-2xl font-black text-indigo-400">
                    {matchedImagesCount}
                  </p>
                  <p className="text-[11px] font-bold text-zinc-300 mt-0.5">صورة جاهزة للربط</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 text-center">
                  <p className="text-xl sm:text-2xl font-black text-amber-400">
                    {scanResult.unmatchedFiles.length}
                  </p>
                  <p className="text-[11px] font-bold text-zinc-400 mt-0.5">صور لم يطابق رقمها</p>
                </div>
              </div>

              {/* Upload Options */}
              {scanResult.matchedProducts.length > 0 && !isUploading && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-900 border border-zinc-800 cursor-pointer text-xs text-zinc-200">
                    <input
                      type="checkbox"
                      checked={skipAlreadyUploaded}
                      onChange={(e) => setSkipAlreadyUploaded(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500 rounded"
                    />
                    <span className="font-bold">
                      تخطي المنتجات التي لديها صور حقيقية بالفعل ({skippedAlreadyUploadedCount} منتج) — مفيد للاستكمال السريع
                    </span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-900 border border-zinc-800 cursor-pointer text-xs text-zinc-200">
                    <input
                      type="checkbox"
                      checked={replaceExistingGallery}
                      onChange={(e) => setReplaceExistingGallery(e.target.checked)}
                      className="w-4 h-4 accent-indigo-500 rounded"
                    />
                    <span className="font-bold">
                      استبدال الصورة الافتراضية القديمة بالصور الحقيقية الجديدة (موصى به)
                    </span>
                  </label>
                </div>
              )}

              {/* Upload Progress */}
              {isUploading && uploadProgress && (
                <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/40 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-white flex items-center gap-2">
                      <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                      <span>
                        جاري ضغط ورفع الصور ({uploadProgress.doneImages} / {uploadProgress.totalImages})
                      </span>
                    </span>
                    <span className="text-indigo-300 font-mono">{uploadPct}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-l from-emerald-500 to-indigo-500 transition-all duration-300"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-300 truncate">
                    المنتج الحالي: <strong className="text-white">{uploadProgress.currentProductName}</strong> ({uploadProgress.doneProducts} / {uploadProgress.totalProducts})
                  </p>
                  <p className="text-[11px] text-amber-300">
                    يرجى إبقاء هذه النافذة مفتوحة حتى يكتمل الرفع — يتم حفظ التقدم تلقائياً كل 15 منتجاً.
                  </p>
                </div>
              )}

              {/* Matched Preview Grid (first 6 sampled thumbnails to keep mobile RAM light) */}
              {scanResult.matchedProducts.length > 0 && !isUploading && (
                <div className="space-y-2">
                  <p className="text-xs font-black text-zinc-300 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>
                      معاينة عينة من الصور المطابقة (أول {Math.min(6, scanResult.matchedProducts.length)} من {scanResult.matchedProducts.length} منتج):
                    </span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {scanResult.matchedProducts.slice(0, 6).map((group) => (
                      <div
                        key={group.product.id}
                        className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2.5"
                      >
                        {group.images[0]?.previewUrl ? (
                          <img
                            src={group.images[0].previewUrl}
                            alt={group.product.nameAr}
                            className="w-12 h-12 rounded-lg object-cover border border-zinc-700 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-black text-white truncate">
                            {group.product.nameAr}
                          </p>
                          <p className="text-[10px] text-emerald-400 font-bold">
                            رقم {group.matchedCode} · {group.images.length} صورة
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Zero matched guidance */}
              {scanResult.matchedProducts.length === 0 && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1.5">
                  <p className="font-black flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>لم يتم العثور على صور مطابقة لأرقام المنتجات الحالية</span>
                  </p>
                  <p className="leading-relaxed">
                    تأكد أولاً من الضغط على زر <strong>«رفع الـ 374 منتجاً للموقع الآن»</strong> ثم أعد اختيار ملف الصور، وتأكد أن أسماء الصور تحتوي على رقم المنتج مثل <span dir="ltr" className="font-mono">12.jpg</span> أو <span dir="ltr" className="font-mono">395.png</span>.
                  </p>
                </div>
              )}

              {/* Unmatched collapsible list */}
              {scanResult.unmatchedFiles.length > 0 && !isUploading && (
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowUnmatchedList((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-amber-300 hover:bg-zinc-800/60 transition"
                  >
                    <span>عرض أسماء الصور التي لم يُعثر لها على منتج مطابق ({scanResult.unmatchedFiles.length})</span>
                    <span>{showUnmatchedList ? 'إخفاء' : 'عرض'}</span>
                  </button>
                  {showUnmatchedList && (
                    <div className="px-3.5 pb-3 max-h-40 overflow-y-auto flex flex-wrap gap-1.5 border-t border-zinc-800 pt-2.5">
                      {scanResult.unmatchedFiles.slice(0, 80).map((u, idx) => (
                        <span
                          key={idx}
                          dir="ltr"
                          className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-400"
                        >
                          {u.filename}
                        </span>
                      ))}
                      {scanResult.unmatchedFiles.length > 80 && (
                        <span className="text-[10px] text-zinc-500">
                          +{scanResult.unmatchedFiles.length - 80} أخرى
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Done Success Card */}
          {doneSummary && (
            <div className="p-6 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-base sm:text-lg font-black text-white">
                تم رفع وربط الصور بنجاح!
              </h3>
              <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                تم تحديث صور <strong className="text-emerald-400">{doneSummary.updatedProducts} منتجاً</strong> بنجاح ({doneSummary.uploadedImages} صورة حقيقية مرفوعة ومضغوطة).
                {doneSummary.failedImages > 0 && (
                  <span className="block text-amber-300 mt-1">
                    تعذر رفع {doneSummary.failedImages} صورة — يمكنك إعادة المحاولة لاحقاً.
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetPicker}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>رفع ملف ZIP الثاني الآن</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition"
                >
                  إغلاق والعودة للمنتجات
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {!doneSummary && (
          <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-900/70 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 text-xs font-bold transition"
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleStartUpload}
              disabled={targetGroups.length === 0 || isUploading || isScanning}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري الرفع ({uploadPct}%)...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>
                    {targetGroups.length > 0
                      ? `ربط ورفع ${matchedImagesCount} صورة الآن`
                      : 'ربط ورفع الصور الآن'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
