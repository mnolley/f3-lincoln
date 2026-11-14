import { errorMessage, getStorage, readSignal } from "./client";

export const Q_CLAIMS_TABLE = "f3_q_claims";

export type CachedQClaim = {
  ymd: string;
  ao: string;
  qic: string;
  title?: string;
  updatedAt: string;
};

type QClaimRow = {
  ymd: string;
  ao_key: string;
  ao: string;
  qic: string;
  title: string;
  updated_at?: string;
};

export function claimKey(claim: Pick<CachedQClaim, "ymd" | "ao">): string {
  return `${claim.ymd}|${claim.ao.trim().toLowerCase()}`;
}

export function todayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function mergeQClaims(
  existing: CachedQClaim[],
  incoming: CachedQClaim[]
): CachedQClaim[] {
  const map = new Map<string, CachedQClaim>();
  for (const row of existing) map.set(claimKey(row), row);
  for (const row of incoming) {
    const key = claimKey(row);
    const prev = map.get(key);
    if (!prev || (row.qic && !prev.qic) || row.updatedAt >= (prev.updatedAt ?? "")) {
      map.set(key, row);
    }
  }
  const today = todayYmd();
  return [...map.values()]
    .filter((row) => row.ymd >= today)
    .sort((a, b) => a.ymd.localeCompare(b.ymd));
}

function toRow(claim: CachedQClaim): QClaimRow {
  return {
    ymd: claim.ymd,
    ao_key: claim.ao.trim().toLowerCase(),
    ao: claim.ao,
    qic: claim.qic ?? "",
    title: claim.title ?? "",
  };
}

/** Value comparison that ignores timestamps, so unchanged claims are not rewritten. */
export function claimsToWrite(existing: CachedQClaim[], next: CachedQClaim[]): CachedQClaim[] {
  const prev = new Map(existing.map((c) => [claimKey(c), toRow(c)]));
  return next.filter((claim) => {
    const before = prev.get(claimKey(claim));
    const after = toRow(claim);
    return (
      !before ||
      before.ao !== after.ao ||
      before.qic !== after.qic ||
      before.title !== after.title
    );
  });
}

/** Upcoming cached claims (today onward). Read-only; safe during render. */
export async function loadCachedQs(): Promise<{ claims: CachedQClaim[]; error?: string }> {
  const db = getStorage();
  if (!db) return { claims: [] };
  try {
    const { data, error } = await db
      .from(Q_CLAIMS_TABLE)
      .select("ymd, ao_key, ao, qic, title, updated_at")
      .gte("ymd", todayYmd())
      .order("ymd", { ascending: true })
      .abortSignal(readSignal());
    if (error) return { claims: [], error: errorMessage(error, "Q claims read failed") };
    return {
      claims: ((data as QClaimRow[] | null) ?? []).map((row) => ({
        ymd: String(row.ymd).slice(0, 10),
        ao: row.ao,
        qic: row.qic ?? "",
        title: row.title || undefined,
        updatedAt: row.updated_at ?? "",
      })),
    };
  } catch (e) {
    return { claims: [], error: errorMessage(e, "Q claims read failed") };
  }
}

/** Upsert only claims that differ from what is stored. Cron only. */
export async function syncCachedQs(
  existing: CachedQClaim[],
  next: CachedQClaim[]
): Promise<{ written: number; error?: string }> {
  const db = getStorage();
  if (!db) return { written: 0, error: "Storage not configured" };
  const changed = claimsToWrite(existing, next);
  if (!changed.length) return { written: 0 };
  try {
    const { error } = await db
      .from(Q_CLAIMS_TABLE)
      .upsert(changed.map(toRow), { onConflict: "ymd,ao_key" });
    if (error) return { written: 0, error: errorMessage(error, "Q claims write failed") };
    return { written: changed.length };
  } catch (e) {
    return { written: 0, error: errorMessage(e, "Q claims write failed") };
  }
}
