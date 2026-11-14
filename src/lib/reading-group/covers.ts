import { promises as fs } from "fs";
import path from "path";
import { isStorageConfigured } from "@/lib/storage/client";
import { putCover } from "@/lib/storage/covers";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/** Public URL prefix; covers are served by /api/2nd-f/covers/[filename]. */
export const COVER_URL_PREFIX = "/api/2nd-f/covers/";

function extensionFor(type: string, filename: string): string {
  const fromName = path.extname(filename).toLowerCase().replace(".", "");
  if (fromName === "jpg" || fromName === "jpeg" || fromName === "png" || fromName === "webp" || fromName === "gif") {
    return fromName === "jpeg" ? "jpg" : fromName;
  }
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  return "jpg";
}

export async function uploadCoverImage(file: File): Promise<{ url?: string; error?: string }> {
  if (!file || file.size === 0) return { error: "Choose a cover image." };
  if (file.size > MAX_BYTES) return { error: "Cover must be 5 MB or smaller." };
  if (file.type && !ALLOWED.has(file.type)) {
    return { error: "Use a JPG, PNG, WebP, or GIF." };
  }

  const ext = extensionFor(file.type, file.name);
  const filename = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const contentType = file.type || `image/${ext === "jpg" ? "jpeg" : ext}`;

  if (isStorageConfigured()) {
    const saved = await putCover(filename, new Uint8Array(bytes), contentType);
    if (saved.error) return { error: saved.error };
    return { url: `${COVER_URL_PREFIX}${filename}` };
  }

  if (process.env.NODE_ENV === "production") {
    return { error: "Cover storage is not configured (set the Supabase env vars)." };
  }

  try {
    const dir = path.join(process.cwd(), "public", "reading-group", "covers");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, filename), bytes);
    return { url: `/reading-group/covers/${filename}` };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "Could not save the cover locally.",
    };
  }
}
