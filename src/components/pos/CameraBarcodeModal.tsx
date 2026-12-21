/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Live Camera Barcode & QR Scanner Modal (html5-qrcode)
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, Barcode, AlertCircle, Search } from 'lucide-react';
import { Product } from '../../types';

interface CameraBarcodeModalProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onDetected: (code: string) => void;
}

export const CameraBarcodeModal: React.FC<CameraBarcodeModalProps> = ({
  open,
  products,
  onClose,
  onDetected,
}) => {
  const reactId = useId().replace(/:/g, '');
  const scannerElId = `albasha-qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const detectedOnceRef = useRef(false);

  const [cameraStatus, setCameraStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [manualCode, setManualCode] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    detectedOnceRef.current = false;
    setCameraStatus('starting');
    setErrorMsg('');

    let cancelled = false;
    const html5QrCode = new Html5Qrcode(scannerElId);
    scannerRef.current = html5QrCode;

    const startScanner = async () => {
      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 140 }, aspectRatio: 1.5 },
          (decodedText) => {
            if (detectedOnceRef.current) return;
            const trimmed = decodedText.trim();
            if (!trimmed) return;
            detectedOnceRef.current = true;
            onDetected(trimmed);
            onClose();
          },
          () => {
            // ignore frame decode misses
          }
        );
        if (!cancelled) setCameraStatus('active');
      } catch (err) {
        if (cancelled) return;
        setCameraStatus('error');
        const raw = err instanceof Error ? err.message : '';
        setErrorMsg(
          raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('notallowed')
            ? 'لم يتم السماح بالوصول إلى الكاميرا. اسمح بإذن الكاميرا من إعدادات المتصفح أو أدخل الباركود يدوياً بالأسفل.'
            : 'الكاميرا غير متوفرة حالياً على هذا الجهاز. يمكنك إدخال الباركود يدوياً أو استخدام جهاز قارئ USB/بلوتوث مباشرة.'
        );
      }
    };

    const timer = setTimeout(startScanner, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (scannerRef.current) {
        const instance = scannerRef.current;
        scannerRef.current = null;
        if (instance.isScanning) {
          instance
            .stop()
            .then(() => instance.clear())
            .catch(() => {});
        } else {
          try {
            instance.clear();
          } catch {
            // ignore
          }
        }
      }
    };
  }, [open, scannerElId, onDetected, onClose]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualCode.trim();
    if (!clean) return;
    onDetected(clean);
    setManualCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-5 sm:p-6 shadow-2xl text-right space-y-4 text-zinc-100">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Camera className="w-5 h-5 text-pink-400" />
            <span>قارئ الباركود عبر الكاميرا</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Real html5-qrcode viewport */}
        <div className="relative rounded-2xl bg-black border border-pink-500/40 overflow-hidden min-h-[210px] flex items-center justify-center">
          <div id={scannerElId} className="w-full" />
          {cameraStatus === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-zinc-300 text-xs gap-2">
              <Barcode className="w-10 h-10 text-pink-400 animate-pulse" />
              <span>جاري تشغيل كاميرا الجهاز...</span>
            </div>
          )}
          {cameraStatus === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/95 p-5 text-center gap-2.5">
              <AlertCircle className="w-9 h-9 text-amber-400" />
              <p className="text-xs text-zinc-300 leading-relaxed">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Manual Barcode Input */}
        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="أو اكتب رقم الباركود / SKU هنا..."
            dir="ltr"
            autoFocus
            className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white font-mono text-left focus:outline-none focus:border-pink-500"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-1 shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>بحث</span>
          </button>
        </form>

        {/* Quick pick fallback for fast testing */}
        {products.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-zinc-800">
            <p className="text-[11px] font-bold text-zinc-400">إضافة سريعة لأصناف القسم:</p>
            <div className="flex flex-wrap gap-1.5">
              {products.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onDetected(p.barcode || p.sku);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] text-pink-300 font-bold"
                >
                  {p.nameAr.slice(0, 16)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
