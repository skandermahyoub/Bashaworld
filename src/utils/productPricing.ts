/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Product Pricing & WhatsApp Inquiry Helpers
 */

export function isPriceOnRequest(price: number | null | undefined): boolean {
  return !Number.isFinite(Number(price)) || Number(price) <= 0;
}

export function buildPriceInquiryWhatsAppUrl(
  whatsappNumber: string | undefined,
  product: { nameAr: string; sku?: string; storeName?: string }
): string {
  const cleanPhone = (whatsappNumber || '967777313313').replace(/\D/g, '') || '967777313313';
  const lines = [
    'مرحباً عالم الباشا، أود الاستفسار عن سعر المنتج التالي:',
    `• المنتج: ${product.nameAr}`,
  ];
  if (product.sku) {
    lines.push(`• رقم المنتج: ${product.sku}`);
  }
  if (product.storeName) {
    lines.push(`• القسم: ${product.storeName}`);
  }
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
