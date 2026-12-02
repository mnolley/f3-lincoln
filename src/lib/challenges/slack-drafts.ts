import { SITE_URL } from "./env";
import {
  buildLeaderboard,
  challengeWindow,
  formatAmount,
  formatWindow,
  formatYmd,
  goalText,
  weekWindow,
} from "./periods";
import type { Challenge, Entry, LeaderboardRow, Participant } from "./types";

/**
 * Slack draft text, written in Mark's voice (first person, plain, F3 lingo, no
 * em-dashes). Drafts are only built on demand in the admin panel. Nothing here
 * sends anything.
 */

export type DraftKind = "open" | "close" | "weekly";

function unitLabel(c: Pick<Challenge, "unit" | "exercise">): string {
  return c.unit === "reps" ? c.exercise.trim() || "reps" : c.unit;
}

function rangeText(c: Challenge, today: string): string {
  if (c.endDate) return `${formatYmd(c.startDate, today)} through ${formatYmd(c.endDate, today)}`;
  return `starting ${formatYmd(c.startDate, today)}`;
}

function topLines(rows: LeaderboardRow[], pick: (r: LeaderboardRow) => number, unit: string, n = 3) {
  return rows
    .filter((r) => pick(r) > 0)
    .slice(0, n)
    .map((r, i) => `${i + 1}. ${r.memberName}: ${formatAmount(pick(r))} ${unit}`);
}

export function openDraft(c: Challenge, today: string): string {
  const lines = [
    `Fellas, new challenge is up on the site: *${c.name}*`,
    `The goal is ${goalText(c)}, ${rangeText(c, today)}.`,
  ];
  if (c.description.trim()) lines.push(c.description.trim());
  lines.push(
    `Hit Join and log your ${unitLabel(c)} at ${SITE_URL}/challenges/${c.id} (same Gloom password). Honor system. If you miss a day you can backfill it.`,
    "Aye"
  );
  return lines.join("\n");
}

export function closeDraft(
  c: Challenge,
  participants: Participant[],
  entries: Entry[],
  today: string
): string {
  const overall = challengeWindow(c, today);
  const board = buildLeaderboard(c, participants, entries, overall, overall);
  const active = board.filter((r) => r.total > 0);
  const total = active.reduce((sum, r) => sum + r.total, 0);
  const unit = unitLabel(c);
  const lines = [`*${c.name}* is in the books.`];
  if (active.length === 0) {
    lines.push("Nobody logged anything this time. We'll get the next one.");
  } else {
    lines.push(
      `${active.length} PAX put up ${formatAmount(total)} ${unit} total over ${formatWindow(overall, today)}.`,
      "",
      "Top of the board:",
      ...topLines(board, (r) => r.total, unit)
    );
  }
  lines.push("", `Nice work fellas. Full board: ${SITE_URL}/challenges/${c.id}`);
  return lines.join("\n");
}

export function weeklyDraft(
  challenges: Challenge[],
  participants: Participant[],
  entries: Entry[],
  today: string
): string {
  const week = weekWindow(today);
  const lines = [`Weekly challenge standings, ${formatWindow(week, today)}`];
  if (challenges.length === 0) {
    lines.push("", "No active challenges right now.");
  }
  for (const c of challenges) {
    const p = participants.filter((x) => x.challengeId === c.id);
    const e = entries.filter((x) => x.challengeId === c.id);
    const board = buildLeaderboard(c, p, e, week, challengeWindow(c, today));
    const unit = unitLabel(c);
    const top = topLines(board, (r) => r.periodTotal, unit, 5);
    lines.push("", `*${c.name}* (${goalText(c)})`);
    lines.push(...(top.length ? top : ["Nothing logged yet this week."]));
  }
  lines.push(
    "",
    `Keep logging fellas, backfill counts. ${SITE_URL}/challenges`
  );
  return lines.join("\n");
}
