import { SITE_TIMEZONE } from "@/lib/format";
import type {
  Challenge,
  ChallengePeriod,
  DateWindow,
  Entry,
  LeaderboardRow,
  Participant,
} from "./types";

/**
 * Pure date math on YYYY-MM-DD strings. "Today" is the calendar date in
 * America/Chicago; everything else is plain calendar arithmetic (UTC under the
 * hood so DST never shifts a day).
 */

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isYmd(value: string): boolean {
  const m = value.match(YMD);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

/** Calendar date in Lincoln right now (or at `now`). */
export function chicagoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SITE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function toUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(ymd: string, days: number): string {
  const d = toUtc(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** Monday that starts the week containing `ymd` (F3 weeks run Mon to Sun). */
export function weekStart(ymd: string): string {
  const dow = toUtc(ymd).getUTCDay(); // 0 = Sunday
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

export function maxYmd(a: string, b: string): string {
  return a > b ? a : b;
}

export function minYmd(a: string, b: string): string {
  return a < b ? a : b;
}

/** Raw period window containing `ref`, before clipping to the challenge dates. */
export function rawWindow(period: Exclude<ChallengePeriod, "custom">, ref: string): DateWindow {
  if (period === "day") return { start: ref, end: ref };
  if (period === "week") {
    const start = weekStart(ref);
    return { start, end: addDays(start, 6) };
  }
  const year = ref.slice(0, 4);
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

type ChallengeDates = Pick<Challenge, "period" | "startDate" | "endDate">;

/**
 * The date the "current period" is measured from: today, pulled inside the
 * challenge range (before it starts we show the first period, after it ends the
 * last one).
 */
export function referenceDate(c: ChallengeDates, today: string): string {
  let ref = maxYmd(today, c.startDate);
  if (c.endDate) ref = minYmd(ref, c.endDate);
  return ref;
}

/** Current period window for a challenge, clipped to its start and end dates. */
export function currentWindow(c: ChallengeDates, today: string): DateWindow {
  if (c.period === "custom") {
    return { start: c.startDate, end: c.endDate || c.startDate };
  }
  const raw = rawWindow(c.period, referenceDate(c, today));
  return {
    start: maxYmd(raw.start, c.startDate),
    end: c.endDate ? minYmd(raw.end, c.endDate) : raw.end,
  };
}

/** This week's Mon to Sun window (used by the weekly standings draft). */
export function weekWindow(today: string): DateWindow {
  return rawWindow("week", today);
}

/** Whole challenge range, open-ended challenges run through `today`. */
export function challengeWindow(c: ChallengeDates, today: string): DateWindow {
  return { start: c.startDate, end: c.endDate || maxYmd(today, c.startDate) };
}

export function inWindow(ymd: string, w: DateWindow): boolean {
  return ymd >= w.start && ymd <= w.end;
}

/** Dates a member may log for: inside the challenge range and not in the future. */
export function loggableWindow(c: ChallengeDates, today: string): DateWindow | null {
  const end = c.endDate ? minYmd(c.endDate, today) : today;
  if (end < c.startDate) return null;
  return { start: c.startDate, end };
}

export function sumWindow(entries: Pick<Entry, "entryDate" | "amount">[], w: DateWindow): number {
  let total = 0;
  for (const e of entries) if (inWindow(e.entryDate, w)) total += e.amount;
  return roundAmount(total);
}

/** Avoid float noise like 0.30000000000000004 miles. */
export function roundAmount(n: number): number {
  return Math.round(n * 100) / 100;
}

export function percentOf(total: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.round((total / target) * 100);
}

/**
 * Leaderboard: every participant (plus anyone who logged without a join row),
 * sorted by total in `window` (desc), then whole-challenge total, then name.
 * Ties on the window total share a rank.
 */
export function buildLeaderboard(
  challenge: Pick<Challenge, "target" | "period" | "startDate" | "endDate">,
  participants: Pick<Participant, "memberKey" | "memberName">[],
  entries: Pick<Entry, "memberKey" | "memberName" | "entryDate" | "amount">[],
  window: DateWindow,
  overall: DateWindow
): LeaderboardRow[] {
  const byKey = new Map<string, { name: string; period: number; total: number; count: number }>();
  for (const p of participants) {
    byKey.set(p.memberKey, { name: p.memberName, period: 0, total: 0, count: 0 });
  }
  for (const e of entries) {
    const row = byKey.get(e.memberKey) ?? { name: e.memberName, period: 0, total: 0, count: 0 };
    if (inWindow(e.entryDate, overall)) {
      row.total += e.amount;
      row.count += 1;
    }
    if (inWindow(e.entryDate, window)) row.period += e.amount;
    byKey.set(e.memberKey, row);
  }

  const rows = [...byKey.entries()].map(([memberKey, r]) => ({
    memberKey,
    memberName: r.name,
    periodTotal: roundAmount(r.period),
    total: roundAmount(r.total),
    entryCount: r.count,
    percent: percentOf(r.period, challenge.target),
  }));

  rows.sort(
    (a, b) =>
      b.periodTotal - a.periodTotal ||
      b.total - a.total ||
      a.memberName.localeCompare(b.memberName, undefined, { sensitivity: "base" })
  );

  let rank = 0;
  let last: number | null = null;
  return rows.map((r, i) => {
    if (last === null || r.periodTotal !== last) {
      rank = i + 1;
      last = r.periodTotal;
    }
    return { rank, ...r };
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 7" or "Dec 7, 2027" when the year differs from `today`. */
export function formatYmd(ymd: string, today?: string): string {
  if (!isYmd(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  const base = `${MONTHS[m - 1]} ${d}`;
  return today && today.slice(0, 4) === String(y) ? base : `${base}, ${y}`;
}

export function formatWindow(w: DateWindow, today?: string): string {
  if (w.start === w.end) return formatYmd(w.start, today);
  return `${formatYmd(w.start, today)} to ${formatYmd(w.end, today)}`;
}

export function formatAmount(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export const PERIOD_LABEL: Record<ChallengePeriod, string> = {
  day: "per day",
  week: "per week",
  year: "per year",
  custom: "total",
};

/** "100 merkins per day" / "50 miles of rucking total". */
export function goalText(c: Pick<Challenge, "target" | "unit" | "exercise" | "period">): string {
  const ex = c.exercise.trim();
  const amount = formatAmount(c.target);
  const body =
    c.unit === "reps" ? `${amount} ${ex || "reps"}` : `${amount} ${c.unit}${ex ? ` of ${ex}` : ""}`;
  return `${body} ${PERIOD_LABEL[c.period]}`;
}
