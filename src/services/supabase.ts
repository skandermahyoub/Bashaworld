/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Supabase Client & Connection Health Check
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();

export const SUPABASE_MEDIA_BUCKET = 'albasha-media';
export const SUPABASE_RECEIPTS_BUCKET = 'albasha-receipts';

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    (supabaseUrl.startsWith('https://') || supabaseUrl.startsWith('http://'))
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'albasha_supabase_auth_v1',
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

/**
 * Validate read-only connectivity to Supabase with timeout fallback
 */
export async function testSupabaseConnection(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Supabase connection timeout')), 4500)
    );
    const checkPromise = supabase.from('app_settings').select('id').limit(1);
    const result = await Promise.race([checkPromise, timeoutPromise]);
    if (result && 'error' in result && result.error) {
      // Table reachable but might have RLS/empty state; only network errors mean offline
      const msg = (result.error.message || '').toLowerCase();
      if (msg.includes('fetch') || msg.includes('network')) return false;
    }
    return true;
  } catch {
    return false;
  }
}
