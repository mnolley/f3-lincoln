import type { Meeting, Poll, PollOption, PollStatus, ReadingGroupData } from "@/lib/reading-group/types";
import { errorMessage, getStorage, readSignal } from "./client";
import { stableStringify } from "./hash";

export const MEETINGS_TABLE = "rg_meetings";
export const POLLS_TABLE = "rg_polls";
export const VOTES_TABLE = "rg_poll_votes";

export type MeetingRow = {
  id: string;
  month: string;
  date: string;
  book_title: string;
  book_author: string;
  book_type: string;
  location: string;
  book_q: string;
  background: string;
  cover_image: string;
  is_featured: boolean;
  is_complete: boolean;
};

export type PollRow = {
  id: string;
  title: string;
  target_month: string;
  deadline: string;
  status: PollStatus;
  options: PollOption[];
  winner_option_id: string;
};

export type VoteRow = {
  poll_id: string;
  voter_key: string;
  ranking: string[];
};

export type ReadingGroupRows = {
  meetings: MeetingRow[];
  polls: PollRow[];
  votes: VoteRow[];
};

export function meetingToRow(m: Meeting): MeetingRow {
  return {
    id: m.id,
    month: m.month,
    date: m.date,
    book_title: m.bookTitle,
    book_author: m.bookAuthor,
    book_type: m.bookType,
    location: m.location,
    book_q: m.bookQ,
    background: m.background,
    cover_image: m.coverImage,
    is_featured: m.isFeatured,
    is_complete: m.isComplete,
  };
}

export function rowToMeeting(r: MeetingRow): Meeting {
  return {
    id: r.id,
    month: r.month,
    date: r.date ?? "",
    bookTitle: r.book_title ?? "",
    bookAuthor: r.book_author ?? "",
    bookType: r.book_type ?? "",
    location: r.location ?? "",
    bookQ: r.book_q ?? "",
    background: r.background ?? "",
    coverImage: r.cover_image ?? "",
    isFeatured: Boolean(r.is_featured),
    isComplete: Boolean(r.is_complete),
  };
}

/** Legacy ballots without a voter key get a stable synthetic one. */
export function voterKeyFor(pollId: string, index: number, voterKey?: string): string {
  return voterKey?.trim() || `legacy-${pollId}-${index}`;
}

export function dataToRows(data: ReadingGroupData): ReadingGroupRows {
  const votes: VoteRow[] = [];
  const polls: PollRow[] = data.polls.map((p) => {
    p.votes.forEach((v, i) => {
      votes.push({ poll_id: p.id, voter_key: voterKeyFor(p.id, i, v.voterKey), ranking: v.ranking });
    });
    return {
      id: p.id,
      title: p.title,
      target_month: p.targetMonth,
      deadline: p.deadline,
      status: p.status,
      options: p.options.map((o) => ({ id: o.id, title: o.title, author: o.author })),
      winner_option_id: p.winnerOptionId,
    };
  });
  return { meetings: data.meetings.map(meetingToRow), polls, votes };
}

export function rowsToData(rows: ReadingGroupRows): ReadingGroupData {
  const votesByPoll = new Map<string, VoteRow[]>();
  for (const v of rows.votes) {
    const list = votesByPoll.get(v.poll_id) ?? [];
    list.push(v);
    votesByPoll.set(v.poll_id, list);
  }
  return {
    meetings: rows.meetings.map(rowToMeeting),
    polls: rows.polls.map(
      (p): Poll => ({
        id: p.id,
        title: p.title ?? "",
        targetMonth: p.target_month ?? "",
        deadline: p.deadline ?? "",
        status: p.status,
        options: Array.isArray(p.options) ? p.options : [],
        votes: (votesByPoll.get(p.id) ?? []).map((v) => ({
          ranking: v.ranking ?? [],
          voterKey: v.voter_key,
        })),
        winnerOptionId: p.winner_option_id ?? "",
      })
    ),
  };
}

export type ReadingGroupDiff = {
  upsertMeetings: MeetingRow[];
  deleteMeetingIds: string[];
  upsertPolls: PollRow[];
  deletePollIds: string[];
  upsertVotes: VoteRow[];
  deleteVotes: { poll_id: string; voter_key: string }[];
};

function diffBy<T>(
  base: T[],
  next: T[],
  key: (row: T) => string
): { upserts: T[]; deletes: T[] } {
  const before = new Map(base.map((r) => [key(r), stableStringify(r)]));
  const after = new Set(next.map(key));
  const upserts = next.filter((r) => before.get(key(r)) !== stableStringify(r));
  const deletes = base.filter((r) => !after.has(key(r)));
  return { upserts, deletes };
}

/**
 * Rows that changed between the state an action loaded (`base`) and the state
 * it wants to save (`next`). Rows other requests added meanwhile are untouched.
 */
export function diffReadingGroup(base: ReadingGroupData, next: ReadingGroupData): ReadingGroupDiff {
  const a = dataToRows(base);
  const b = dataToRows(next);
  const meetings = diffBy(a.meetings, b.meetings, (r) => r.id);
  const polls = diffBy(a.polls, b.polls, (r) => r.id);
  const votes = diffBy(a.votes, b.votes, (r) => `${r.poll_id}\u0000${r.voter_key}`);
  const deletedPolls = new Set(polls.deletes.map((p) => p.id));
  return {
    upsertMeetings: meetings.upserts,
    deleteMeetingIds: meetings.deletes.map((m) => m.id),
    upsertPolls: polls.upserts,
    deletePollIds: [...deletedPolls],
    upsertVotes: votes.upserts,
    // Votes of deleted polls go away via ON DELETE CASCADE.
    deleteVotes: votes.deletes
      .filter((v) => !deletedPolls.has(v.poll_id))
      .map((v) => ({ poll_id: v.poll_id, voter_key: v.voter_key })),
  };
}

export function isEmptyDiff(d: ReadingGroupDiff): boolean {
  return (
    !d.upsertMeetings.length &&
    !d.deleteMeetingIds.length &&
    !d.upsertPolls.length &&
    !d.deletePollIds.length &&
    !d.upsertVotes.length &&
    !d.deleteVotes.length
  );
}

/**
 * Load Reading Group data from Postgres.
 * `data` is null when storage is not configured or unreachable.
 */
export async function loadReadingGroupRows(): Promise<{
  data: ReadingGroupData | null;
  error?: string;
}> {
  const db = getStorage();
  if (!db) return { data: null, error: "Storage not configured" };
  const signal = readSignal();
  try {
    const [meetings, polls, votes] = await Promise.all([
      db
        .from(MEETINGS_TABLE)
        .select(
          "id, month, date, book_title, book_author, book_type, location, book_q, background, cover_image, is_featured, is_complete"
        )
        .order("month", { ascending: true })
        .abortSignal(signal),
      db
        .from(POLLS_TABLE)
        .select("id, title, target_month, deadline, status, options, winner_option_id")
        .order("created_at", { ascending: true })
        .abortSignal(signal),
      db
        .from(VOTES_TABLE)
        .select("poll_id, voter_key, ranking")
        .order("created_at", { ascending: true })
        .abortSignal(signal),
    ]);
    const err = meetings.error || polls.error || votes.error;
    if (err) return { data: null, error: errorMessage(err, "Reading Group read failed") };
    return {
      data: rowsToData({
        meetings: (meetings.data as MeetingRow[] | null) ?? [],
        polls: (polls.data as PollRow[] | null) ?? [],
        votes: (votes.data as VoteRow[] | null) ?? [],
      }),
    };
  } catch (e) {
    return { data: null, error: errorMessage(e, "Reading Group read failed") };
  }
}

/** Apply a diff. Polls are written before votes (foreign key). */
export async function applyReadingGroupDiff(diff: ReadingGroupDiff): Promise<{ error?: string }> {
  if (isEmptyDiff(diff)) return {};
  const db = getStorage();
  if (!db) return { error: "Reading Group storage is not configured." };
  try {
    if (diff.upsertMeetings.length) {
      const { error } = await db.from(MEETINGS_TABLE).upsert(diff.upsertMeetings, { onConflict: "id" });
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    if (diff.deleteMeetingIds.length) {
      const { error } = await db.from(MEETINGS_TABLE).delete().in("id", diff.deleteMeetingIds);
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    if (diff.upsertPolls.length) {
      const { error } = await db.from(POLLS_TABLE).upsert(diff.upsertPolls, { onConflict: "id" });
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    if (diff.upsertVotes.length) {
      const { error } = await db
        .from(VOTES_TABLE)
        .upsert(diff.upsertVotes, { onConflict: "poll_id,voter_key" });
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    for (const v of diff.deleteVotes) {
      const { error } = await db
        .from(VOTES_TABLE)
        .delete()
        .eq("poll_id", v.poll_id)
        .eq("voter_key", v.voter_key);
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    if (diff.deletePollIds.length) {
      const { error } = await db.from(POLLS_TABLE).delete().in("id", diff.deletePollIds);
      if (error) return { error: errorMessage(error, "Save failed") };
    }
    return {};
  } catch (e) {
    return { error: errorMessage(e, "Save failed") };
  }
}
