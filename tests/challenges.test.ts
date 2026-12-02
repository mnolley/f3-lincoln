import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  buildLeaderboard,
  challengeWindow,
  chicagoToday,
  currentWindow,
  goalText,
  isYmd,
  loggableWindow,
  percentOf,
  sumWindow,
  weekStart,
  weekWindow,
} from "../src/lib/challenges/periods";
import { closeDraft, openDraft, weeklyDraft } from "../src/lib/challenges/slack-drafts";
import { safeChallengePath } from "../src/lib/challenges/form";
import type { Challenge, Entry, Participant } from "../src/lib/challenges/types";

const base: Challenge = {
  id: "c1",
  name: "December Merkins",
  description: "",
  exercise: "merkins",
  unit: "reps",
  target: 100,
  period: "day",
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  status: "active",
  createdBy: "",
  isTest: false,
};

function entry(memberKey: string, entryDate: string, amount: number, memberName = memberKey): Entry {
  return {
    id: `${memberKey}-${entryDate}-${amount}`,
    challengeId: "c1",
    memberKey,
    memberName,
    entryDate,
    amount,
    note: "",
    isTest: false,
    createdAt: "",
  };
}

test("chicagoToday uses America/Chicago, not UTC", () => {
  // 2026-12-03 03:30 UTC is still Dec 2 at 9:30 PM in Lincoln (CST, UTC-6)
  assert.equal(chicagoToday(new Date("2026-12-03T03:30:00Z")), "2026-12-02");
  assert.equal(chicagoToday(new Date("2026-12-03T06:30:00Z")), "2026-12-03");
  // Summer (CDT, UTC-5): 04:59 UTC Jul 5 is Jul 4 at 11:59 PM
  assert.equal(chicagoToday(new Date("2026-07-05T04:59:00Z")), "2026-07-04");
  // New Year's Eve in Lincoln while UTC is already in the new year
  assert.equal(chicagoToday(new Date("2027-01-01T05:00:00Z")), "2026-12-31");
});

test("date helpers", () => {
  assert.ok(isYmd("2028-02-29"));
  assert.ok(!isYmd("2027-02-29"));
  assert.ok(!isYmd("12/02/2026"));
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-08", 1), "2026-03-09"); // DST start, no skipped day
  assert.equal(weekStart("2026-12-02"), "2026-11-30"); // Wed -> Mon
  assert.equal(weekStart("2026-12-06"), "2026-11-30"); // Sun belongs to the week before
  assert.equal(weekStart("2026-11-30"), "2026-11-30");
  assert.deepEqual(weekWindow("2026-12-02"), { start: "2026-11-30", end: "2026-12-06" });
});

test("day window is today, clamped into the challenge", () => {
  assert.deepEqual(currentWindow(base, "2026-12-15"), { start: "2026-12-15", end: "2026-12-15" });
  assert.deepEqual(currentWindow(base, "2026-11-20"), { start: "2026-12-01", end: "2026-12-01" });
  assert.deepEqual(currentWindow(base, "2027-01-10"), { start: "2026-12-31", end: "2026-12-31" });
});

test("week window is Mon to Sun, clipped to start and end", () => {
  const c = { ...base, period: "week" as const, startDate: "2026-12-02", endDate: "2026-12-31" };
  assert.deepEqual(currentWindow(c, "2026-12-03"), { start: "2026-12-02", end: "2026-12-06" });
  assert.deepEqual(currentWindow(c, "2026-12-09"), { start: "2026-12-07", end: "2026-12-13" });
  assert.deepEqual(currentWindow(c, "2026-12-30"), { start: "2026-12-28", end: "2026-12-31" });
});

test("year window and open-ended challenges", () => {
  const c = { ...base, period: "year" as const, startDate: "2026-03-01", endDate: "" };
  assert.deepEqual(currentWindow(c, "2026-12-02"), { start: "2026-03-01", end: "2026-12-31" });
  assert.deepEqual(currentWindow(c, "2027-06-01"), { start: "2027-01-01", end: "2027-12-31" });
  assert.deepEqual(challengeWindow(c, "2027-06-01"), { start: "2026-03-01", end: "2027-06-01" });
});

test("custom range is one window for the whole challenge", () => {
  const c = { ...base, period: "custom" as const, startDate: "2026-12-01", endDate: "2027-01-15" };
  assert.deepEqual(currentWindow(c, "2026-12-20"), { start: "2026-12-01", end: "2027-01-15" });
  assert.deepEqual(currentWindow(c, "2027-03-01"), { start: "2026-12-01", end: "2027-01-15" });
});

test("loggable window allows backfill but not the future", () => {
  assert.deepEqual(loggableWindow(base, "2026-12-10"), { start: "2026-12-01", end: "2026-12-10" });
  assert.deepEqual(loggableWindow(base, "2027-02-01"), { start: "2026-12-01", end: "2026-12-31" });
  assert.equal(loggableWindow(base, "2026-11-30"), null);
});

test("rollups sum several logs per day and respect the window", () => {
  const es = [entry("a", "2026-12-02", 40), entry("a", "2026-12-02", 60.5), entry("a", "2026-12-01", 100)];
  assert.equal(sumWindow(es, { start: "2026-12-02", end: "2026-12-02" }), 100.5);
  assert.equal(sumWindow(es, { start: "2026-11-30", end: "2026-12-06" }), 200.5);
  assert.equal(sumWindow([entry("a", "2026-12-02", 0.1), entry("a", "2026-12-02", 0.2)], { start: "2026-12-02", end: "2026-12-02" }), 0.3);
  assert.equal(percentOf(50, 100), 50);
  assert.equal(percentOf(250, 100), 250);
  assert.equal(percentOf(5, 0), 0);
});

test("leaderboard sorts by current period, ties share a rank, joiners with zero included", () => {
  const participants: Participant[] = ["a", "b", "c", "d"].map((k) => ({
    challengeId: "c1",
    memberKey: k,
    memberName: k.toUpperCase(),
    isTest: false,
  }));
  const es = [
    entry("a", "2026-12-02", 50, "A"),
    entry("a", "2026-12-01", 500, "A"), // big yesterday, not today
    entry("b", "2026-12-02", 120, "B"),
    entry("c", "2026-12-02", 50, "C"),
  ];
  const today = { start: "2026-12-02", end: "2026-12-02" };
  const overall = challengeWindow(base, "2026-12-02");
  const rows = buildLeaderboard(base, participants, es, today, overall);
  assert.deepEqual(
    rows.map((r) => [r.rank, r.memberName, r.periodTotal, r.percent, r.total]),
    [
      [1, "B", 120, 120, 120],
      [2, "A", 50, 50, 550], // ties broken by challenge total
      [2, "C", 50, 50, 50],
      [4, "D", 0, 0, 0],
    ]
  );
});

test("goal text", () => {
  assert.equal(goalText(base), "100 merkins per day");
  assert.equal(goalText({ ...base, unit: "miles", exercise: "rucking", period: "custom", target: 50 }), "50 miles of rucking total");
  assert.equal(goalText({ ...base, unit: "minutes", exercise: "", period: "week", target: 90 }), "90 minutes per week");
});

test("slack drafts have no em-dashes and point at the site", () => {
  const participants: Participant[] = [{ challengeId: "c1", memberKey: "a", memberName: "Gandalf", isTest: false }];
  const es = [entry("a", "2026-12-02", 100, "Gandalf")];
  for (const text of [
    openDraft(base, "2026-12-02"),
    closeDraft(base, participants, es, "2026-12-31"),
    weeklyDraft([base], participants, es, "2026-12-02"),
  ]) {
    assert.ok(!text.includes("\u2014"), text);
    assert.ok(text.includes("f3lincoln.com/challenges"), text);
  }
  assert.match(closeDraft(base, participants, es, "2026-12-31"), /1\. Gandalf: 100 merkins/);
});

test("redirect targets stay on challenge pages", () => {
  assert.equal(safeChallengePath("/challenges/abc-123", "/challenges"), "/challenges/abc-123");
  assert.equal(safeChallengePath("https://evil.example", "/challenges"), "/challenges");
  assert.equal(safeChallengePath("//evil.example", "/challenges"), "/challenges");
  assert.equal(safeChallengePath("/challenges/../admin", "/challenges"), "/challenges");
});
