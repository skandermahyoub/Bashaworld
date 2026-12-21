/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Real Scannable Thermal Receipt QR & Code128 Barcode Components
 */

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

export const ReceiptBarcodeSvg: React.FC<{ value: string; className?: string }> = ({
  value,
  className = 'w-48 h-10 bg-white mx-auto',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        lineColor: '#111111',
        background: '#ffffff',
        width: 1.6,
        height: 36,
        displayValue: true,
        fontSize: 10,
        margin: 4,
      });
    } catch {
      // ignore invalid barcode chars
    }
  }, [value]);

  return <svg ref={svgRef} className={className} aria-label="باركود الفاتورة" />;
};

export const ReceiptQrImage: React.FC<{ value: string; size?: number; className?: string }> = ({
  value,
  size = 112,
  className = 'w-24 h-24 border border-gray-300 p-1 rounded bg-white mx-auto',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111111',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`${className} flex items-center justify-center text-[9px] text-gray-400`}
      >
        QR...
      </div>
    );
  }

  return <img src={dataUrl} alt="رمز QR للفاتورة" className={className} />;
};
