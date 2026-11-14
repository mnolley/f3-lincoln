import { errorMessage, getStorage } from "./client";

/** Supabase Storage bucket for Reading Group cover images (private). */
export const COVERS_BUCKET = process.env.SUPABASE_COVERS_BUCKET?.trim() || "reading-group-covers";

/** Cover downloads are not on the page render path, but should still fail fast. */
const COVER_READ_TIMEOUT_MS = 5000;

export async function putCover(
  filename: string,
  bytes: Uint8Array,
  contentType: string
): Promise<{ error?: string }> {
  const db = getStorage();
  if (!db) return { error: "Cover storage is not configured." };
  try {
    const { error } = await db.storage.from(COVERS_BUCKET).upload(filename, bytes, {
      contentType,
      cacheControl: String(60 * 60 * 24 * 30),
      upsert: true,
    });
    if (error) return { error: errorMessage(error, "Cover upload failed.") };
    return {};
  } catch (e) {
    return { error: errorMessage(e, "Cover upload failed.") };
  }
}

export async function getCover(
  filename: string
): Promise<{ body?: Blob; contentType?: string; error?: string }> {
  const db = getStorage();
  if (!db) return { error: "Cover storage is not configured." };
  try {
    const { data, error } = await db.storage
      .from(COVERS_BUCKET)
      .download(filename, {}, { signal: AbortSignal.timeout(COVER_READ_TIMEOUT_MS) });
    if (error || !data) return { error: errorMessage(error, "Cover not found") };
    return { body: data, contentType: data.type || undefined };
  } catch (e) {
    return { error: errorMessage(e, "Cover not found") };
  }
}
