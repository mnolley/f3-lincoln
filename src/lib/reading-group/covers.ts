import { put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export const COVER_BLOB_PREFIX = "reading-group/covers/";

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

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
  const key = `${COVER_BLOB_PREFIX}${filename}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const contentType = file.type || `image/${ext === "jpg" ? "jpeg" : ext}`;

  if (isBlobConfigured()) {
    try {
      await put(key, bytes, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
        cacheControlMaxAge: 60 * 60 * 24 * 30,
      });
      return { url: `/api/2nd-f/covers/${filename}` };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Cover upload failed." };
    }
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
          : "Could not save the cover. On Vercel, set BLOB_READ_WRITE_TOKEN.",
    };
  }
}
