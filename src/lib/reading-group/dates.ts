import { SITE_TIMEZONE } from "@/lib/format";

/** Format a YYYY-MM-DD meeting date in Central Time. */
export function formatMeetingDate(ymd: string, weekday: "long" | "short" | "none" = "long") {
  const match = ymd.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return ymd;
  const [, ys, ms, ds] = match;
  const date = new Date(Date.UTC(Number(ys), Number(ms) - 1, Number(ds), 18, 0, 0));
  return date.toLocaleDateString("en-US", {
    timeZone: SITE_TIMEZONE,
    weekday: weekday === "none" ? undefined : weekday,
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Format YYYY-MM as "September 2026". */
export function formatTargetMonth(ym: string) {
  const match = ym.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return ym;
  const [, ys, ms] = match;
  const date = new Date(Date.UTC(Number(ys), Number(ms) - 1, 15, 18, 0, 0));
  return date.toLocaleDateString("en-US", {
    timeZone: SITE_TIMEZONE,
    month: "long",
    year: "numeric",
  });
}
