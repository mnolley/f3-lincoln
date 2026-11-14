import type { ParsedBackblast } from "@/lib/slack/parse-backblast";
import { errorMessage, getStorage, readSignal } from "./client";
import { contentHash } from "./hash";

export const BACKBLASTS_TABLE = "f3_backblasts";
const PAGE_SIZE = 1000;
const WRITE_CHUNK = 100;

export type BackblastRow = {
  id: string;
  ts: string;
  title: string;
  date: string;
  ao: string;
  qic: string;
  pax_roster: string[] | null;
  pax_count: number;
  fng_count: number;
  fngs: string;
  warm_a_rama: string;
  the_thang: string;
  cot: string;
  body: string;
  raw_text: string;
  username: string | null;
  source: string;
};

export function postToRow(post: ParsedBackblast): BackblastRow {
  return {
    id: post.id,
    ts: post.ts,
    title: post.title,
    date: post.date,
    ao: post.ao,
    qic: post.qic,
    pax_roster: post.paxRoster,
    pax_count: post.paxCount,
    fng_count: post.fngCount,
    fngs: post.fngs,
    warm_a_rama: post.warmARama,
    the_thang: post.theThang,
    cot: post.cot,
    body: post.body,
    raw_text: post.rawText,
    username: post.username ?? null,
    source: "slack",
  };
}

export function rowToPost(row: BackblastRow): ParsedBackblast {
  return {
    id: row.id,
    ts: row.ts,
    title: row.title,
    date: row.date,
    ao: row.ao,
    qic: row.qic,
    paxRoster: row.pax_roster ?? [],
    paxCount: row.pax_count ?? 0,
    fngCount: row.fng_count ?? 0,
    fngs: row.fngs ?? "",
    warmARama: row.warm_a_rama ?? "",
    theThang: row.the_thang ?? "",
    cot: row.cot ?? "",
    body: row.body ?? "",
    rawText: row.raw_text ?? "",
    username: row.username ?? undefined,
  };
}

/**
 * Hash of the stored content. The date is normalized to epoch ms because
 * Postgres returns timestamptz in a different string format than Slack parsing.
 */
export function backblastHash(row: BackblastRow): string {
  const time = new Date(row.date).getTime();
  return contentHash({ ...row, date: Number.isFinite(time) ? time : row.date });
}

/** Read the full archive (newest first). Read-only; safe during render. */
export async function loadArchivedBackblasts(): Promise<{
  posts: ParsedBackblast[];
  error?: string;
}> {
  const db = getStorage();
  if (!db) return { posts: [], error: "Archive not configured" };

  const signal = readSignal();
  const posts: ParsedBackblast[] = [];
  try {
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await db
        .from(BACKBLASTS_TABLE)
        .select(
          "id, ts, title, date, ao, qic, pax_roster, pax_count, fng_count, fngs, warm_a_rama, the_thang, cot, body, raw_text, username, source"
        )
        .order("date", { ascending: false })
        .order("id", { ascending: true })
        .range(from, from + PAGE_SIZE - 1)
        .abortSignal(signal);
      if (error) return { posts, error: errorMessage(error, "Archive read failed") };
      const rows = (data as BackblastRow[] | null) ?? [];
      posts.push(...rows.map(rowToPost));
      if (rows.length < PAGE_SIZE) break;
    }
    return { posts };
  } catch (e) {
    return { posts, error: errorMessage(e, "Archive read failed") };
  }
}

export type SyncResult = {
  inserted: number;
  updated: number;
  unchanged: number;
  error?: string;
};

/**
 * Upsert only posts that are new or whose content changed.
 * Call from cron or one-off scripts, never from render.
 */
export async function syncBackblasts(posts: ParsedBackblast[]): Promise<SyncResult> {
  const result: SyncResult = { inserted: 0, updated: 0, unchanged: 0 };
  if (!posts.length) return result;
  const db = getStorage();
  if (!db) return { ...result, error: "Archive not configured" };

  // Dedupe by id (last one wins, same as the old merge).
  const byId = new Map<string, BackblastRow>();
  for (const post of posts) byId.set(post.id, postToRow(post));
  const rows = [...byId.values()];

  try {
    const existing = new Map<string, string | null>();
    for (let i = 0; i < rows.length; i += WRITE_CHUNK) {
      const ids = rows.slice(i, i + WRITE_CHUNK).map((r) => r.id);
      const { data, error } = await db
        .from(BACKBLASTS_TABLE)
        .select("id, content_hash")
        .in("id", ids);
      if (error) return { ...result, error: errorMessage(error, "Archive read failed") };
      for (const row of (data as { id: string; content_hash: string | null }[] | null) ?? []) {
        existing.set(row.id, row.content_hash);
      }
    }

    const changed: (BackblastRow & { content_hash: string })[] = [];
    for (const row of rows) {
      const hash = backblastHash(row);
      if (!existing.has(row.id)) {
        result.inserted += 1;
        changed.push({ ...row, content_hash: hash });
      } else if (existing.get(row.id) !== hash) {
        result.updated += 1;
        changed.push({ ...row, content_hash: hash });
      } else {
        result.unchanged += 1;
      }
    }

    for (let i = 0; i < changed.length; i += WRITE_CHUNK) {
      const { error } = await db
        .from(BACKBLASTS_TABLE)
        .upsert(changed.slice(i, i + WRITE_CHUNK), { onConflict: "id" });
      if (error) return { ...result, error: errorMessage(error, "Archive write failed") };
    }
    return result;
  } catch (e) {
    return { ...result, error: errorMessage(e, "Archive sync failed") };
  }
}
