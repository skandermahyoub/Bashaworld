/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Shared Product Image Helpers
 */

export function isMissingProductPhoto(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('/assets/images/store_');
}
