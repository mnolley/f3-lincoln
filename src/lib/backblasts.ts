import { isStorageConfigured } from "@/lib/storage/client";
import { loadArchivedBackblasts, syncBackblasts, type SyncResult } from "@/lib/storage/backblasts";
import {
  fetchSlackBackblastById as fetchSlackById,
  fetchSlackBackblasts,
} from "@/lib/slack/fetch-backblasts";
import type { ParsedBackblast } from "@/lib/slack/parse-backblast";

export type GetBackblastsResult = {
  posts: ParsedBackblast[];
  error?: string;
  /** True when at least some rows came from the durable archive */
  fromArchive?: boolean;
};

function mergePosts(
  archived: ParsedBackblast[],
  live: ParsedBackblast[]
): ParsedBackblast[] {
  const byId = new Map<string, ParsedBackblast>();

  // Archive first, then live overwrites with fresher parses
  for (const p of archived) byId.set(p.id, p);
  for (const p of live) byId.set(p.id, p);

  return [...byId.values()].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

/**
 * Source of truth for backblasts, read-only (safe during render and ISR):
 * live Slack posts merged in memory with the Supabase archive, so posts that
 * rolled off Slack stay on the site. The archive is only written by the cron
 * (see archiveRecentBackblasts). If the archive is unreachable the page still
 * renders from Slack alone.
 */
export async function getBackblasts(options?: {
  limit?: number;
  maxPages?: number;
}): Promise<GetBackblastsResult> {
  const archiveEnabled = isStorageConfigured();

  const [slackResult, archiveResult] = await Promise.all([
    fetchSlackBackblasts(options),
    archiveEnabled
      ? loadArchivedBackblasts()
      : Promise.resolve({ posts: [] as ParsedBackblast[], error: undefined }),
  ]);

  const posts = mergePosts(archiveResult.posts ?? [], slackResult.posts);

  // Prefer data over hard failure when either source has posts
  if (posts.length === 0) {
    const error =
      slackResult.error ||
      archiveResult.error ||
      (archiveEnabled ? "No backblasts found in Slack or the archive." : undefined);
    return { posts: [], error };
  }

  if (archiveResult.error) {
    console.error("backblast archive read failed:", archiveResult.error);
  }

  const warnings: string[] = [];
  if (slackResult.error) warnings.push(`Slack: ${slackResult.error}`);

  return {
    posts,
    error: warnings.length ? warnings.join(" · ") : undefined,
    fromArchive: (archiveResult.posts?.length ?? 0) > 0,
  };
}

export async function getBackblastById(
  id: string
): Promise<{ post?: ParsedBackblast; error?: string }> {
  // Prefer merged catalog (archive + recent Slack) so old posts survive
  const { posts, error } = await getBackblasts({ limit: 200, maxPages: 8 });

  const post =
    posts.find((p) => p.id === id || p.ts === id) ??
    posts.find((p) => p.ts.replace(".", "") === id.replace(".", ""));

  if (post) return { post };

  // Fallback: direct Slack lookup (may fail if message is gone). No archive
  // write here; the cron archives it on its next run.
  const slack = await fetchSlackById(id);
  if (slack.post) return { post: slack.post };

  return {
    error: slack.error || error || "Backblast not found",
  };
}

/**
 * Cron only: pull recent Slack backblasts and upsert the ones that are new or
 * changed into the archive. Unchanged posts cause no writes.
 */
export async function archiveRecentBackblasts(options?: {
  limit?: number;
  maxPages?: number;
}): Promise<SyncResult & { fetched: number }> {
  const slack = await fetchSlackBackblasts({ limit: 200, maxPages: 8, ...options });
  if (!slack.posts.length) {
    return { fetched: 0, inserted: 0, updated: 0, unchanged: 0, error: slack.error };
  }
  const result = await syncBackblasts(slack.posts);
  return {
    ...result,
    fetched: slack.posts.length,
    error: [slack.error, result.error].filter(Boolean).join(" · ") || undefined,
  };
}
