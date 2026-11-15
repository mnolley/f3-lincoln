import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client for all persistent storage.
 *
 * Uses the service role key, so it must only ever run on the server. Tables
 * have RLS enabled with no anon policies; the service role bypasses RLS.
 *
 * Env vars (existing names are still honored):
 *   SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

/** Reads during render must fail fast so pages fall back instead of hanging. */
export const READ_TIMEOUT_MS = envInt("STORAGE_READ_TIMEOUT_MS", 2500);
/** Hard cap on any request (writes, uploads) so a cron or action never hangs. */
export const REQUEST_TIMEOUT_MS = envInt("STORAGE_REQUEST_TIMEOUT_MS", 10000);

function envInt(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

let client: SupabaseClient | null | undefined;

function storageEnv(): { url: string; key: string } | null {
  const url =
    process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

/** fetch with a hard timeout, merged with any caller-supplied signal. */
const timedFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
};

export function isStorageConfigured(): boolean {
  return storageEnv() !== null;
}

/** Returns null when storage env vars are missing (local dev without Supabase). */
export function getStorage(): SupabaseClient | null {
  if (client !== undefined) return client;
  const env = storageEnv();
  if (!env) {
    client = null;
    return client;
  }
  client = createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch },
  });
  return client;
}

/** Signal for render-path reads. */
export function readSignal(): AbortSignal {
  return AbortSignal.timeout(READ_TIMEOUT_MS);
}

export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error) {
    if (e.name === "AbortError" || e.name === "TimeoutError") return "Storage timed out";
    return e.message || fallback;
  }
  if (e && typeof e === "object" && "message" in e) {
    const msg = String((e as { message: unknown }).message);
    if (/abort/i.test(msg)) return "Storage timed out";
    return msg || fallback;
  }
  return fallback;
}
