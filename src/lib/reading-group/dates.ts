import { SITE_TIMEZONE } from "@/lib/format";
import type { Meeting } from "./types";

/** Current calendar month in Lincoln as YYYY-MM. */
export function currentYearMonth(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SITE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${year}-${month}`;
}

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

/** Month name, plus the meetup date when one is set. */
export function formatMeetingWhen(
  meeting: Pick<Meeting, "month" | "date">,
  weekday: "long" | "short" | "none" = "long"
) {
  const monthLabel = formatTargetMonth(meeting.month);
  if (meeting.date) {
    return `${monthLabel} · ${formatMeetingDate(meeting.date, weekday)}`;
  }
  return monthLabel;
}
