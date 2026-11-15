import { errorMessage, getStorage } from "./client";

export const KEEPALIVE_TABLE = "f3_keepalive";

/**
 * One cheap row update per cron run. Free Supabase projects pause after a week
 * without activity; the daily cron keeps this one awake.
 */
export async function touchKeepalive(
  source = "cron"
): Promise<{ ok: boolean; touchedAt?: string; error?: string }> {
  const db = getStorage();
  if (!db) return { ok: false, error: "Storage not configured" };
  const touchedAt = new Date().toISOString();
  try {
    const { error } = await db
      .from(KEEPALIVE_TABLE)
      .upsert({ id: 1, touched_at: touchedAt, source }, { onConflict: "id" });
    if (error) return { ok: false, error: errorMessage(error, "Keep-alive failed") };
    return { ok: true, touchedAt };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Keep-alive failed") };
  }
}
