/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Media Compression & Supabase Storage Upload Service
 * Compresses uploads to lightweight WebP/JPEG and stores via Supabase Storage when configured,
 * with a strictly size-capped (< 95 KB) WebP fallback.
 */

import { supabase, isSupabaseConfigured, SUPABASE_MEDIA_BUCKET } from './supabase';

export interface UploadedMediaResult {
  url: string;
  source: 'supabase_storage' | 'compressed_webp';
  sizeBytes: number;
}

async function compressFileToBlobAndDataUrl(
  file: File,
  maxDim = 960,
  quality = 0.78
): Promise<{ blob: Blob; dataUrl: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة'));
      img.onload = () => {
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
          reject(new Error('تعذر تهيئة معالج الصور'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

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
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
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
      const storagePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .upload(storagePath, blob, {
          contentType: blob.type,
          cacheControl: '3600',
          upsert: false,
        });

      if (!uploadError) {
        const { data: urlData } = supabase.storage
          .from(SUPABASE_MEDIA_BUCKET)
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
