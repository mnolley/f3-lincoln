import { revalidatePath } from "next/cache";
import { archiveRecentBackblasts } from "@/lib/backblasts";
import { fetchUpcomingBeatdowns } from "@/lib/slack/fetch-upcoming";
import { touchKeepalive } from "@/lib/storage/keepalive";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}` when CRON_SECRET is
 * set. No secret means the route is closed: headers like user-agent can be faked.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Daily cron (see vercel.json). The only place besides Reading Group admin
 * and vote actions that writes to storage:
 * 1. Keep-alive: one tiny row update so the free Supabase project never pauses.
 * 2. Q claims: write claims that changed since the last run.
 * 3. Backblast archive: upsert posts that are new or changed.
 * Each step runs even if another fails.
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const [keepalive, qs, backblasts] = await Promise.all([
    touchKeepalive("cron"),
    fetchUpcomingBeatdowns({ count: 6, persist: true }),
    archiveRecentBackblasts(),
  ]);

  if (qs.claimsWritten) revalidatePath("/locations");
  if (backblasts.inserted || backblasts.updated) {
    revalidatePath("/backblasts");
    revalidatePath("/stats");
  }

  return Response.json({
    ok: keepalive.ok && !backblasts.error,
    keepalive,
    qs: qs.slots.map((slot) => ({
      ymd: slot.ymd,
      ao: slot.ao,
      qic: slot.qic || "Vacant",
    })),
    cachedClaims: qs.cachedClaims ?? 0,
    claimsWritten: qs.claimsWritten ?? 0,
    qsError: qs.error,
    backblasts,
  });
}
