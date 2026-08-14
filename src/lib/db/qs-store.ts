import { get, put } from "@vercel/blob";

const BLOB_PATH = "archive/upcoming-qs.json";

export type CachedQClaim = {
  ymd: string;
  ao: string;
  qic: string;
  title?: string;
  updatedAt: string;
};

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

async function streamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

export async function loadCachedQs(): Promise<CachedQClaim[]> {
  if (!isBlobConfigured()) return [];

  try {
    const result = await get(BLOB_PATH, { access: "private", useCache: false });
    if (!result?.stream) return [];
    const text = await streamToString(result.stream);
    if (!text.trim()) return [];
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is CachedQClaim =>
        Boolean(row && typeof row === "object" && typeof row.ymd === "string")
    );
  } catch {
    return [];
  }
}

export async function saveCachedQs(claims: CachedQClaim[]): Promise<{ error?: string }> {
  if (!isBlobConfigured()) return { error: "Blob not configured" };

  try {
    await put(BLOB_PATH, JSON.stringify(claims), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Blob save failed" };
  }
}

export function mergeQClaims(
  existing: CachedQClaim[],
  incoming: CachedQClaim[]
): CachedQClaim[] {
  const map = new Map<string, CachedQClaim>();
  for (const row of existing) {
    map.set(`${row.ymd}|${row.ao.toLowerCase()}`, row);
  }
  for (const row of incoming) {
    const key = `${row.ymd}|${row.ao.toLowerCase()}`;
    const prev = map.get(key);
    if (!prev || (row.qic && !prev.qic) || row.updatedAt >= (prev.updatedAt ?? "")) {
      map.set(key, row);
    }
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return [...map.values()]
    .filter((row) => row.ymd >= today)
    .sort((a, b) => a.ymd.localeCompare(b.ymd));
}
