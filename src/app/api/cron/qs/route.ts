import { revalidatePath } from "next/cache";
import { fetchUpcomingBeatdowns } from "@/lib/slack/fetch-upcoming";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const auth = request.headers.get("authorization");
  if (secret) return auth === `Bearer ${secret}`;
  const ua = request.headers.get("user-agent") ?? "";
  return ua.includes("vercel-cron") || request.headers.get("x-vercel-cron") === "1";
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const result = await fetchUpcomingBeatdowns({ count: 6, persist: true });
  revalidatePath("/locations");

  return Response.json({
    ok: true,
    qs: result.slots.map((slot) => ({
      ymd: slot.ymd,
      ao: slot.ao,
      qic: slot.qic || "Vacant",
    })),
    cachedClaims: result.cachedClaims ?? 0,
    error: result.error,
  });
}
