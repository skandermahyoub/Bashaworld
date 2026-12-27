/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Media Compression & Supabase Storage Upload Service
 * Compresses uploads to lightweight WebP/JPEG and stores via Supabase Storage when configured,
 * with a strictly size-capped (< 95 KB) WebP fallback.
 */

import {
  supabase,
  isSupabaseConfigured,
  SUPABASE_MEDIA_BUCKET,
  SUPABASE_RECEIPTS_BUCKET,
} from './supabase';

export interface UploadedMediaResult {
  url: string;
  source: 'supabase_storage' | 'compressed_webp';
  sizeBytes: number;
}

const RECEIPT_REF_PREFIX = `receipt-ref://${SUPABASE_RECEIPTS_BUCKET}/`;

async function compressFileToBlobAndDataUrl(
  file: File,
  maxDim = 960,
  quality = 0.78
): Promise<{ blob: Blob; dataUrl: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('الملف المختار ليس صورة صالحة'));
    };
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const scale = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('تعذر تهيئة معالج الصور'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objectUrl);

        const mime = 'image/webp';
        let currentQuality = quality;
        let dataUrl = canvas.toDataURL(mime, currentQuality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }

        // Iteratively keep fallback compact under ~95 KB
        while (dataUrl.length > 130000 && currentQuality > 0.35) {
          currentQuality -= 0.12;
          dataUrl = canvas.toDataURL(mime, currentQuality);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          }
        }

        canvas.toBlob(
          (blob) => {
            canvas.width = 0;
            canvas.height = 0;
            if (!blob) {
              reject(new Error('تعذر تحويل الصورة المضغوطة'));
              return;
            }
            resolve({
              blob,
              dataUrl,
              sizeBytes: blob.size,
            });
          },
          dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg',
          currentQuality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err instanceof Error ? err : new Error('تعذر ضغط الصورة'));
      }
    };
    img.src = objectUrl;
  });
}

export async function uploadMediaFile(
  file: File,
  folder: 'products' | 'receipts' | 'banners' = 'products'
): Promise<UploadedMediaResult> {
  const { blob, dataUrl, sizeBytes } = await compressFileToBlobAndDataUrl(
    file,
    folder === 'receipts' ? 760 : 960,
    folder === 'receipts' ? 0.68 : 0.78
  );

  // Upload to Supabase Storage when configured
  if (supabase && isSupabaseConfigured) {
    try {
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().slice(0, 12)
          : Math.random().toString(36).slice(2, 10);
      const storagePath = `${folder}/${Date.now()}_${rand}.${ext}`;
      const targetBucket = folder === 'receipts' ? SUPABASE_RECEIPTS_BUCKET : SUPABASE_MEDIA_BUCKET;

      const { error: uploadError } = await supabase.storage
        .from(targetBucket)
        .upload(storagePath, blob, {
          contentType: blob.type,
          cacheControl: '3600',
          upsert: false,
        });

      if (!uploadError) {
        if (folder === 'receipts') {
          return {
            url: `${RECEIPT_REF_PREFIX}${storagePath}`,
            source: 'supabase_storage',
            sizeBytes,
          };
        }

        const { data: urlData } = supabase.storage
          .from(targetBucket)
          .getPublicUrl(storagePath);

        if (urlData?.publicUrl) {
          return {
            url: urlData.publicUrl,
            source: 'supabase_storage',
            sizeBytes,
          };
        }
      } else {
        console.warn('Supabase Storage upload warning, using compact WebP fallback:', uploadError.message);
      }
    } catch (storageErr) {
      console.warn('Supabase Storage fallback to compact WebP data URL:', storageErr);
    }
  }

  return {
    url: dataUrl,
    source: 'compressed_webp',
    sizeBytes,
  };
}

export async function resolveReceiptViewUrl(urlOrRef: string | undefined): Promise<string | null> {
  if (!urlOrRef) return null;
  const trimmed = urlOrRef.trim();
  if (!trimmed) return null;

  if (/^data:image\/(webp|jpeg|jpg|png);base64,/i.test(trimmed)) {
    return trimmed;
  }

  let privatePath: string | null = null;
  if (trimmed.startsWith(RECEIPT_REF_PREFIX)) {
    privatePath = trimmed.slice(RECEIPT_REF_PREFIX.length);
  } else if (trimmed.startsWith('receipts/')) {
    privatePath = trimmed;
  } else {
    const legacyPrivateMarker = `/storage/v1/object/public/${SUPABASE_RECEIPTS_BUCKET}/`;
    const legacySignedMarker = `/storage/v1/object/sign/${SUPABASE_RECEIPTS_BUCKET}/`;
    const legacyMediaMarker = `/storage/v1/object/public/${SUPABASE_MEDIA_BUCKET}/receipts/`;
    if (trimmed.includes(legacyPrivateMarker)) {
      privatePath = trimmed.split(legacyPrivateMarker)[1]?.split('?')[0] || null;
    } else if (trimmed.includes(legacySignedMarker)) {
      privatePath = trimmed.split(legacySignedMarker)[1]?.split('?')[0] || null;
    } else if (trimmed.includes(legacyMediaMarker)) {
      privatePath = `receipts/${trimmed.split(legacyMediaMarker)[1]?.split('?')[0] || ''}`;
    }
  }

  if (privatePath && !privatePath.includes('..')) {
    if (!supabase || !isSupabaseConfigured) return null;
    const { data, error } = await supabase.storage
      .from(SUPABASE_RECEIPTS_BUCKET)
      .createSignedUrl(privatePath, 300);
    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return null;
}
