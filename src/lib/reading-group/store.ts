import { promises as fs } from "fs";
import path from "path";
import { isStorageConfigured } from "@/lib/storage/client";
import {
  applyReadingGroupDiff,
  diffReadingGroup,
  loadReadingGroupRows,
} from "@/lib/storage/reading-group";
import { currentYearMonth } from "./dates";
import type {
  Meeting,
  MeetingInput,
  MonthDisplay,
  Poll,
  PollInput,
  PollResults,
  PollVote,
  ReadingGroupData,
} from "./types";

const LOCAL_PATH = path.join(process.cwd(), "data", "reading-group.json");

function emptyData(): ReadingGroupData {
  return { meetings: [], polls: [] };
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asBoolean(value: unknown): boolean {
  return value === true;
}

function parseMeeting(raw: unknown): Meeting | null {
  if (!isRecord(raw) || !asString(raw.id)) return null;
  const date = asString(raw.date);
  let month = asString(raw.month);
  if (!month && /^\d{4}-\d{2}-\d{2}$/.test(date)) month = date.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  return {
    id: asString(raw.id),
    month,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    bookTitle: asString(raw.bookTitle),
    bookAuthor: asString(raw.bookAuthor),
    bookType: asString(raw.bookType),
    location: asString(raw.location),
    bookQ: asString(raw.bookQ),
    background: asString(raw.background),
    coverImage: asString(raw.coverImage),
    isFeatured: asBoolean(raw.isFeatured),
    isComplete: asBoolean(raw.isComplete),
  };
}

function parseVote(raw: unknown): PollVote | null {
  if (!isRecord(raw)) return null;

  let ranking: string[] = [];
  if (Array.isArray(raw.ranking)) {
    ranking = raw.ranking.map((id) => String(id)).filter(Boolean);
  } else if (Array.isArray(raw.rankings)) {
    ranking = raw.rankings
      .filter(isRecord)
      .map((r) => ({ optionId: asString(r.optionId), rank: Number(r.rank) }))
      .filter((r) => r.optionId && Number.isFinite(r.rank))
      .sort((a, b) => a.rank - b.rank)
      .map((r) => r.optionId);
  }

  if (!ranking.length) return null;
  const voterKey = asString(raw.voterKey);
  return voterKey ? { ranking, voterKey } : { ranking };
}

function parsePoll(raw: unknown): Poll | null {
  if (!isRecord(raw) || !asString(raw.id)) return null;
  const status = raw.status;
  const options = Array.isArray(raw.options)
    ? raw.options
        .filter(isRecord)
        .map((opt) => ({
          id: asString(opt.id) || newId("opt"),
          title: asString(opt.title),
          author: asString(opt.author),
        }))
        .filter((opt) => opt.title)
    : [];
  const votes = Array.isArray(raw.votes)
    ? raw.votes.map(parseVote).filter((v): v is PollVote => Boolean(v))
    : [];

  return {
    id: asString(raw.id),
    title: asString(raw.title),
    targetMonth: asString(raw.targetMonth),
    deadline: asString(raw.deadline),
    status: status === "active" || status === "closed" || status === "draft" ? status : "draft",
    options,
    votes,
    winnerOptionId: asString(raw.winnerOptionId),
  };
}

/** Parse the legacy Blob/seed JSON document into typed data. */
export function parseReadingGroupData(raw: unknown): ReadingGroupData {
  if (!isRecord(raw)) return emptyData();
  return {
    meetings: Array.isArray(raw.meetings)
      ? raw.meetings.map(parseMeeting).filter((m): m is Meeting => Boolean(m))
      : [],
    polls: Array.isArray(raw.polls)
      ? raw.polls.map(parsePoll).filter((p): p is Poll => Boolean(p))
      : [],
  };
}

async function loadFromFile(): Promise<ReadingGroupData> {
  try {
    const text = await fs.readFile(LOCAL_PATH, "utf8");
    return parseReadingGroupData(JSON.parse(text) as unknown);
  } catch {
    return emptyData();
  }
}

/**
 * Add bundled seed meetings (by month) and seed polls (by id and target month)
 * that the database does not have yet. Nothing is written here; a seed row is
 * saved on the first write that touches it.
 */
function mergeSeed(primary: ReadingGroupData, seed: ReadingGroupData): ReadingGroupData {
  const months = new Set(primary.meetings.map((m) => m.month));
  const extraMeetings = seed.meetings.filter((m) => !months.has(m.month));
  const pollIds = new Set(primary.polls.map((p) => p.id));
  const pollMonths = new Set(primary.polls.map((p) => p.targetMonth));
  const extraPolls = seed.polls.filter((p) => !pollIds.has(p.id) && !pollMonths.has(p.targetMonth));
  if (!extraMeetings.length && !extraPolls.length) return primary;
  return {
    meetings: [...primary.meetings, ...extraMeetings],
    polls: [...primary.polls, ...extraPolls],
  };
}

function clone(data: ReadingGroupData): ReadingGroupData {
  return structuredClone(data);
}

type ReadingGroupState = {
  /** What pages show: database rows plus bundled seed months and polls not yet in the database. */
  data: ReadingGroupData;
  /** Database rows only, as loaded. Saves write the difference against this. */
  base: ReadingGroupData;
  /** False when storage is missing or unreachable; writes are refused. */
  writable: boolean;
  error?: string;
};

async function loadState(): Promise<ReadingGroupState> {
  const seed = await loadFromFile();
  const db = await loadReadingGroupRows();
  if (!db.data) {
    if (db.error && db.error !== "Storage not configured") {
      console.error("reading-group storage read failed, using seed data:", db.error);
    }
    return { data: seed, base: emptyData(), writable: false, error: db.error };
  }
  return {
    data: mergeSeed(clone(db.data), seed),
    base: clone(db.data),
    writable: true,
  };
}

/**
 * Read-only load for pages. Never writes. Falls back to the bundled seed file
 * (data/reading-group.json) when storage is unreachable.
 */
export async function loadReadingGroup(): Promise<ReadingGroupData> {
  return (await loadState()).data;
}

const STORAGE_DOWN =
  "Reading Group storage is unavailable right now, so changes cannot be saved. Try again in a few minutes.";

/** Load for a write action. Seed months are written to the database on the first save that touches them. */
async function loadForUpdate(): Promise<{ data: ReadingGroupData; base: ReadingGroupData; error?: string }> {
  const state = await loadState();
  if (!state.writable) {
    if (process.env.NODE_ENV !== "production" && state.error === "Storage not configured") {
      return { data: state.data, base: clone(state.data) };
    }
    return { data: state.data, base: state.base, error: STORAGE_DOWN };
  }
  return { data: state.data, base: state.base };
}

/**
 * Persist only rows that differ from `base`. With no Supabase env vars in local
 * dev, falls back to writing data/reading-group.json.
 */
export async function saveReadingGroup(
  data: ReadingGroupData,
  base: ReadingGroupData
): Promise<{ error?: string }> {
  if (!isStorageConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return { error: "Reading Group storage is not configured (set the Supabase env vars)." };
    }
    try {
      await fs.mkdir(path.dirname(LOCAL_PATH), { recursive: true });
      await fs.writeFile(LOCAL_PATH, `${JSON.stringify(data, null, 2)}\n`, "utf8");
      return {};
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Could not write reading-group.json." };
    }
  }
  return applyReadingGroupDiff(diffReadingGroup(base, data));
}

async function saveFrom(
  loaded: { base: ReadingGroupData; error?: string },
  next: ReadingGroupData
): Promise<{ error?: string }> {
  if (loaded.error) return { error: loaded.error };
  return saveReadingGroup(next, loaded.base);
}

function sortMeetings(meetings: Meeting[]): Meeting[] {
  return [...meetings].sort((a, b) => {
    const byMonth = a.month.localeCompare(b.month);
    if (byMonth) return byMonth;
    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;
    return (a.bookTitle || a.id).localeCompare(b.bookTitle || b.id);
  });
}

export function featuredMeeting(data: ReadingGroupData): Meeting | undefined {
  const featured = data.meetings.find((m) => m.isFeatured && !m.isComplete);
  if (featured) return featured;
  const now = currentYearMonth();
  const open = sortMeetings(data.meetings).filter((m) => !m.isComplete);
  return open.find((m) => m.month === now) ?? open.find((m) => m.month >= now);
}

export function upcomingMeetings(data: ReadingGroupData, afterMonth?: string): Meeting[] {
  const start = afterMonth ?? currentYearMonth();
  return sortMeetings(data.meetings).filter((m) => m.month >= start);
}

export function activePoll(data: ReadingGroupData): Poll | undefined {
  return data.polls.find((p) => p.status === "active");
}

/** Poll that should be shown for a month until a winner is assigned. */
export function pollForMonth(data: ReadingGroupData, month: string): Poll | undefined {
  return data.polls.find(
    (p) =>
      p.targetMonth === month &&
      !p.winnerOptionId &&
      (p.status === "active" || p.status === "closed")
  );
}

export function monthDisplay(data: ReadingGroupData, month: string): MonthDisplay {
  return {
    month,
    meeting: data.meetings.find((m) => m.month === month),
    poll: pollForMonth(data, month),
  };
}

/** Hero month: featured meeting, else an active poll’s month, else this calendar month. */
export function featuredDisplay(data: ReadingGroupData): MonthDisplay {
  const featured = featuredMeeting(data);
  const active = activePoll(data);
  const month = featured?.month || active?.targetMonth || currentYearMonth();
  return monthDisplay(data, month);
}

export function upcomingDisplays(data: ReadingGroupData): MonthDisplay[] {
  const start = currentYearMonth();
  const months = new Set<string>();
  for (const meeting of data.meetings) {
    if (!meeting.isComplete && meeting.month >= start) months.add(meeting.month);
  }
  for (const poll of data.polls) {
    if (poll.targetMonth >= start && !poll.winnerOptionId && poll.status !== "draft") {
      const meeting = data.meetings.find((m) => m.month === poll.targetMonth);
      if (!meeting?.isComplete) months.add(poll.targetMonth);
    }
  }
  return [...months].sort().map((month) => monthDisplay(data, month));
}

export function pastDisplays(data: ReadingGroupData): MonthDisplay[] {
  const start = currentYearMonth();
  return sortMeetings(data.meetings)
    .filter((m) => m.isComplete || m.month < start)
    .reverse()
    .map((meeting) => monthDisplay(data, meeting.month));
}

function isArchivedRow(row: MonthDisplay, start: string): boolean {
  return Boolean(row.meeting?.isComplete) || row.month < start;
}

/** Admin schedule: upcoming/future first (soonest at top), archived at the bottom. */
export function adminScheduleDisplays(data: ReadingGroupData): MonthDisplay[] {
  const start = currentYearMonth();
  const months = new Set<string>();
  for (const meeting of data.meetings) months.add(meeting.month);
  for (const poll of data.polls) {
    if (poll.targetMonth && poll.status !== "draft") months.add(poll.targetMonth);
  }
  const displays = [...months].map((month) => monthDisplay(data, month));
  const upcoming = displays
    .filter((row) => !isArchivedRow(row, start))
    .sort((a, b) => a.month.localeCompare(b.month));
  const archived = displays
    .filter((row) => isArchivedRow(row, start))
    .sort((a, b) => b.month.localeCompare(a.month));
  return [...upcoming, ...archived];
}

/** Rank 1 = 10 pts, 2 = 6, 3 = 4, 4 = 3, 5 = 2 */
export const RANK_POINTS = [0, 10, 6, 4, 3, 2] as const;

export function pointsForRank(rank: number): number {
  return RANK_POINTS[rank] ?? 0;
}

export function tallyPoll(poll: Poll): PollResults {
  const byId = new Map(
    poll.options.map((opt) => [
      opt.id,
      {
        optionId: opt.id,
        title: opt.title,
        author: opt.author,
        firstPlace: 0,
        bordaPoints: 0,
        rankSum: 0,
        rankedCount: 0,
      },
    ])
  );

  for (const vote of poll.votes) {
    vote.ranking.forEach((optionId, index) => {
      const row = byId.get(optionId);
      if (!row) return;
      const rank = index + 1;
      row.rankSum += rank;
      row.rankedCount += 1;
      row.bordaPoints += pointsForRank(rank);
      if (rank === 1) row.firstPlace += 1;
    });
  }

  const tallies = [...byId.values()]
    .map((row) => ({
      optionId: row.optionId,
      title: row.title,
      author: row.author,
      firstPlace: row.firstPlace,
      bordaPoints: row.bordaPoints,
      rankSum: row.rankSum,
      averageRank: row.rankedCount ? row.rankSum / row.rankedCount : null,
    }))
    .sort((a, b) => {
      if (b.bordaPoints !== a.bordaPoints) return b.bordaPoints - a.bordaPoints;
      if (b.firstPlace !== a.firstPlace) return b.firstPlace - a.firstPlace;
      return a.title.localeCompare(b.title);
    });

  return { voteCount: poll.votes.length, tallies };
}

export async function upsertMeeting(
  input: MeetingInput
): Promise<{ meeting: Meeting; error?: string }> {
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const id = input.id?.trim() || newId("mtg");
  const date = input.date.trim();
  let month = input.month.trim();
  if (!month && /^\d{4}-\d{2}-\d{2}$/.test(date)) month = date.slice(0, 7);

  const meeting: Meeting = {
    id,
    month,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    bookTitle: input.bookTitle.trim(),
    bookAuthor: input.bookAuthor.trim(),
    bookType: input.bookType.trim(),
    location: input.location.trim(),
    bookQ: input.bookQ.trim(),
    background: input.background.trim(),
    coverImage: input.coverImage.trim(),
    isFeatured: Boolean(input.isFeatured) && !Boolean(input.isComplete),
    isComplete: Boolean(input.isComplete),
  };

  if (!/^\d{4}-\d{2}$/.test(meeting.month)) {
    return { meeting, error: "Pick a month for this entry." };
  }

  const nextMeetings = data.meetings.filter((m) => m.id !== id);
  if (meeting.isFeatured) {
    for (const existing of nextMeetings) existing.isFeatured = false;
  }
  nextMeetings.push(meeting);

  const nextPolls = data.polls.map((p) => {
    if (
      p.targetMonth === meeting.month &&
      p.status === "closed" &&
      !p.winnerOptionId &&
      meeting.bookTitle
    ) {
      const match = p.options.find(
        (o) => o.title.toLowerCase() === meeting.bookTitle.toLowerCase()
      );
      return { ...p, winnerOptionId: match?.id || "custom" };
    }
    return p;
  });

  const error = (await saveFrom(loaded, { ...data, meetings: nextMeetings, polls: nextPolls }))
    .error;
  return { meeting, error };
}

export async function setMeetingComplete(
  id: string,
  isComplete: boolean
): Promise<{ error?: string }> {
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const meeting = data.meetings.find((m) => m.id === id);
  if (!meeting) return { error: "Meeting not found." };
  meeting.isComplete = isComplete;
  if (isComplete) meeting.isFeatured = false;
  return saveFrom(loaded, data);
}

export async function deleteMeeting(id: string): Promise<{ error?: string }> {
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const meetings = data.meetings.filter((m) => m.id !== id);
  if (meetings.length === data.meetings.length) {
    return { error: "Meeting not found." };
  }
  return saveFrom(loaded, { ...data, meetings });
}

function normalizePollOptions(input: PollInput["options"]) {
  const used = new Set<string>();
  let next = 1;
  return input
    .map((opt) => {
      let id = opt.id?.trim() ?? "";
      if (!id || used.has(id)) {
        while (used.has(String(next))) next += 1;
        id = String(next);
        next += 1;
      }
      used.add(id);
      return { id, title: opt.title.trim(), author: opt.author.trim() };
    })
    .filter((opt) => opt.title);
}

function stubPoll(
  id: string,
  input: PollInput,
  options: Poll["options"],
  existing?: Poll
): Poll {
  return (
    existing ?? {
      id,
      title: input.title,
      targetMonth: input.targetMonth,
      deadline: input.deadline,
      status: input.status,
      options,
      votes: [],
      winnerOptionId: "",
    }
  );
}

export async function upsertPoll(input: PollInput): Promise<{ poll: Poll; error?: string }> {
  const options = normalizePollOptions(input.options);
  const id = input.id?.trim() || newId("poll");
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const existing = data.polls.find((p) => p.id === id);
  const month = input.targetMonth.trim();

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return { poll: stubPoll(id, input, options, existing), error: "Assign this poll to a month." };
  }

  if (options.length < 3 || options.length > 5) {
    return {
      poll: stubPoll(id, input, options, existing),
      error: "Add 3 to 5 book options.",
    };
  }

  if (!input.title.trim()) {
    return { poll: stubPoll(id, input, options, existing), error: "Poll title is required." };
  }

  const poll: Poll = {
    id,
    title: input.title.trim(),
    targetMonth: month,
    deadline: input.deadline.trim(),
    status: input.status,
    options,
    votes: existing?.votes ?? [],
    winnerOptionId: input.status === "active" ? "" : existing?.winnerOptionId ?? "",
  };

  const nextPolls = data.polls.filter((p) => p.id !== id);
  if (poll.status === "active") {
    for (const other of nextPolls) {
      if (other.status === "active") other.status = "closed";
    }
  }
  nextPolls.push(poll);

  const error = (await saveFrom(loaded, { ...data, polls: nextPolls })).error;
  if (error) return { poll, error };

  if (poll.status === "closed" && !poll.winnerOptionId) {
    const assigned = await applyPollWinner({ pollId: poll.id });
    if (assigned.error) return { poll, error: assigned.error };
  }
  return { poll };
}

export async function closePoll(pollId: string): Promise<{ error?: string }> {
  return applyPollWinner({ pollId });
}

export async function applyPollWinner(input: {
  pollId: string;
  optionId?: string;
}): Promise<{ error?: string }> {
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const poll = data.polls.find((p) => p.id === input.pollId);
  if (!poll) return { error: "Poll not found." };
  if (!/^\d{4}-\d{2}$/.test(poll.targetMonth)) {
    return { error: "This poll is not assigned to a month." };
  }

  if (poll.status === "active") poll.status = "closed";

  const results = tallyPoll(poll);
  const optionId = input.optionId || results.tallies[0]?.optionId;
  const option = poll.options.find((o) => o.id === optionId);
  if (!option) return { error: "Pick a winning book." };

  poll.winnerOptionId = option.id;

  const existing = data.meetings.find((m) => m.month === poll.targetMonth);
  const meeting: Meeting = {
    id: existing?.id || newId("mtg"),
    month: poll.targetMonth,
    date: existing?.date ?? "",
    bookTitle: option.title,
    bookAuthor: option.author,
    bookType: existing?.bookType ?? "",
    location: existing?.location ?? "",
    bookQ: existing?.bookQ ?? "",
    background: existing?.background ?? "",
    coverImage: existing?.coverImage ?? "",
    isFeatured: existing?.isFeatured ?? poll.targetMonth === currentYearMonth(),
    isComplete: existing?.isComplete ?? false,
  };

  const meetings = data.meetings.filter((m) => m.id !== meeting.id);
  if (meeting.isFeatured) {
    for (const other of meetings) other.isFeatured = false;
  }
  meetings.push(meeting);

  return saveFrom(loaded, { ...data, meetings });
}

export async function castVote(input: {
  pollId: string;
  voterKey: string;
  ranking: string[];
}): Promise<{ vote?: PollVote; error?: string }> {
  const loaded = await loadForUpdate();
  const { data } = loaded;
  const poll = data.polls.find((p) => p.id === input.pollId);
  if (!poll) return { error: "Poll not found." };
  if (poll.status !== "active") return { error: "This poll is closed." };

  if (poll.deadline) {
    const today = new Date().toISOString().slice(0, 10);
    if (today > poll.deadline) return { error: "The voting deadline has passed." };
  }

  const optionIds = new Set(poll.options.map((o) => o.id));
  const ranking = input.ranking.map((id) => String(id).trim()).filter((id) => optionIds.has(id));
  const unique = new Set(ranking);

  if (ranking.length !== poll.options.length || unique.size !== ranking.length) {
    return { error: "Rank every book from 1 (top choice) through the last option." };
  }

  const vote: PollVote = {
    ranking,
    voterKey: input.voterKey,
  };

  const otherVotes = poll.votes.filter((v) => v.voterKey !== input.voterKey);
  poll.votes = [...otherVotes, vote];

  const error = (await saveFrom(loaded, data)).error;
  return { vote, error };
}
