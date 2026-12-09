import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key'),
);

const effectiveSupabaseUrl =
  import.meta.env.DEV && typeof window !== 'undefined' && isSupabaseConfigured
    ? `${window.location.origin}/_api`
    : `${typeof window !== 'undefined' ? window.location.origin : ''}/_api`;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(effectiveSupabaseUrl, supabaseAnonKey, {
      // Fail fast instead of leaving catalog/detail/chat requests pending when
      // the database endpoint is unreachable.
      db: { timeout: 15000 },
    })
  : null;

const STORAGE_MARKER = '/storage/v1/object/public/sapcon-media/';

export function resolveMediaUrl(url: string): string {
  const clean = url.trim();
  if (!clean) return clean;
  const idx = clean.indexOf(STORAGE_MARKER);
  if (idx !== -1) {
    const relPath = clean.slice(idx + STORAGE_MARKER.length).replace(/^\/+/, '');
    return `/media/${relPath}`;
  }
  return clean;
}
