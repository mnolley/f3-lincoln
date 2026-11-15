import assert from "node:assert/strict";
import { test } from "node:test";
import { backblastHash, postToRow } from "../src/lib/storage/backblasts";
import { contentHash, stableStringify } from "../src/lib/storage/hash";
import { claimsToWrite, mergeQClaims, type CachedQClaim } from "../src/lib/storage/q-claims";
import {
  dataToRows,
  diffReadingGroup,
  isEmptyDiff,
  rowsToData,
} from "../src/lib/storage/reading-group";
import type { ReadingGroupData } from "../src/lib/reading-group/types";
import type { ParsedBackblast } from "../src/lib/slack/parse-backblast";

test("stableStringify ignores key order", () => {
  assert.equal(stableStringify({ a: 1, b: [1, { d: 2, c: 3 }] }), stableStringify({ b: [1, { c: 3, d: 2 }], a: 1 }));
  assert.equal(contentHash({ x: 1, y: 2 }), contentHash({ y: 2, x: 1 }));
});

const post: ParsedBackblast = {
  id: "1700000000.000100",
  ts: "1700000000.000100",
  title: "Sparta beatdown",
  date: "2026-11-13T11:30:00.000Z",
  ao: "Sparta",
  qic: "Gandalf",
  paxRoster: ["Gandalf", "Jon Snow"],
  paxCount: 2,
  fngCount: 0,
  fngs: "",
  warmARama: "SSH",
  theThang: "Merkins",
  cot: "",
  body: "",
  rawText: "raw",
};

test("backblast hash is stable across date formats and detects edits", () => {
  const a = backblastHash(postToRow(post));
  const pgFormat = backblastHash({ ...postToRow(post), date: "2026-11-13 11:30:00+00" });
  assert.equal(a, pgFormat);
  assert.notEqual(a, backblastHash(postToRow({ ...post, paxCount: 3 })));
});

function claim(ymd: string, qic: string, updatedAt = "2026-11-14T00:00:00Z"): CachedQClaim {
  return { ymd, ao: "Sparta", qic, title: "", updatedAt };
}

test("q claims: unchanged claims are not rewritten even with new timestamps", () => {
  const existing = [claim("2099-01-02", "Gandalf", "2026-11-13T00:00:00Z")];
  const next = mergeQClaims(existing, [claim("2099-01-02", "Gandalf", "2026-11-14T00:00:00Z")]);
  assert.deepEqual(claimsToWrite(existing, next), []);
  const changed = mergeQClaims(existing, [claim("2099-01-02", "Chino", "2026-11-14T00:00:00Z")]);
  assert.equal(claimsToWrite(existing, changed).length, 1);
  const added = mergeQClaims(existing, [claim("2099-01-04", "Chino", "2026-11-14T00:00:00Z")]);
  assert.equal(claimsToWrite(existing, added).length, 1);
});

test("q claims: past days are dropped", () => {
  assert.deepEqual(mergeQClaims([], [claim("2000-01-01", "X")]), []);
});

function sample(): ReadingGroupData {
  return {
    meetings: [
      {
        id: "m1",
        month: "2026-12",
        date: "",
        bookTitle: "Book",
        bookAuthor: "Author",
        bookType: "Fiction",
        location: "",
        bookQ: "",
        background: "",
        coverImage: "",
        isFeatured: true,
        isComplete: false,
      },
    ],
    polls: [
      {
        id: "p1",
        title: "January",
        targetMonth: "2027-01",
        deadline: "",
        status: "active",
        options: [
          { id: "1", title: "A", author: "" },
          { id: "2", title: "B", author: "" },
          { id: "3", title: "C", author: "" },
        ],
        votes: [{ ranking: ["1", "2", "3"], voterKey: "alice" }],
        winnerOptionId: "",
      },
    ],
  };
}

test("reading group: rows round-trip", () => {
  const data = sample();
  assert.deepEqual(rowsToData(dataToRows(data)), data);
});

test("reading group: no change means no writes", () => {
  assert.ok(isEmptyDiff(diffReadingGroup(sample(), sample())));
});

test("reading group: a vote writes only that ballot", () => {
  const base = sample();
  const next = structuredClone(base);
  next.polls[0].votes.push({ ranking: ["2", "1", "3"], voterKey: "bob" });
  const diff = diffReadingGroup(base, next);
  assert.equal(diff.upsertVotes.length, 1);
  assert.equal(diff.upsertVotes[0].voter_key, "bob");
  assert.equal(diff.upsertPolls.length, 0);
  assert.equal(diff.upsertMeetings.length, 0);
  assert.equal(diff.deleteVotes.length, 0);
});

test("reading group: edits and deletes are detected", () => {
  const base = sample();
  const next = structuredClone(base);
  next.meetings[0].isComplete = true;
  next.polls[0].status = "closed";
  next.polls[0].votes = [];
  let diff = diffReadingGroup(base, next);
  assert.equal(diff.upsertMeetings.length, 1);
  assert.equal(diff.upsertPolls.length, 1);
  assert.deepEqual(diff.deleteVotes, [{ poll_id: "p1", voter_key: "alice" }]);

  diff = diffReadingGroup(base, { meetings: [], polls: [] });
  assert.deepEqual(diff.deleteMeetingIds, ["m1"]);
  assert.deepEqual(diff.deletePollIds, ["p1"]);
  assert.equal(diff.deleteVotes.length, 0, "votes of deleted polls cascade");
});

test("reading group: legacy ballots without a voter key get stable keys", () => {
  const data = sample();
  data.polls[0].votes = [{ ranking: ["1", "2", "3"] }, { ranking: ["3", "2", "1"] }];
  const keys = dataToRows(data).votes.map((v) => v.voter_key);
  assert.deepEqual(keys, ["legacy-p1-0", "legacy-p1-1"]);
});
