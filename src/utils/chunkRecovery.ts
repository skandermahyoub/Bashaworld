/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Stale Deployment Chunk Recovery & Resilient Lazy Loader
 */

import React, { lazy, ComponentType } from 'react';

const RELOAD_GUARD_KEY = 'albasha_chunk_reload_ts_v1';
const RELOAD_COOLDOWN_MS = 15000;

export function isDynamicImportError(error: unknown): boolean {
  if (!error) return false;
  const msg =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : String(error);
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('loading chunk') ||
    lower.includes('loading css chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css')
  );
}

export async function clearOutdatedAppCaches(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore cache API restrictions
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.update().catch(() => {})));
    }
  } catch {
    // Ignore service worker update errors
  }
}

export function canAutoReloadForChunk(): boolean {
  try {
    const raw = sessionStorage.getItem(RELOAD_GUARD_KEY);
    if (!raw) return true;
    const last = Number(raw);
    return !Number.isFinite(last) || Date.now() - last > RELOAD_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export async function recoverFromChunkError(force = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!force && !canAutoReloadForChunk()) {
    return false;
  }
  try {
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors
  }
  await clearOutdatedAppCaches();
  window.location.reload();
  return true;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      if (!isDynamicImportError(firstErr)) {
        throw firstErr;
      }
      // Retry once after a short delay for transient network blips
      await new Promise((resolve) => setTimeout(resolve, 450));
      try {
        return await importer();
      } catch (secondErr) {
        if (isDynamicImportError(secondErr) && canAutoReloadForChunk()) {
          await recoverFromChunkError(true);
          // Pause render while the page reloads cleanly
          return new Promise<{ default: T }>(() => {});
        }
        throw secondErr;
      }
    }
  });
}
