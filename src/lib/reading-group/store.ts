import { get, put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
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

const BLOB_PATH = "reading-group/data.json";
const LOCAL_PATH = path.join(process.cwd(), "data", "reading-group.json");

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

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

function parseData(raw: unknown): ReadingGroupData {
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

async function streamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

async function loadFromBlob(): Promise<ReadingGroupData | null> {
  if (!isBlobConfigured()) return null;
  try {
    const result = await get(BLOB_PATH, { access: "private", useCache: false });
    if (!result?.stream) return null;
    const text = await streamToString(result.stream);
    if (!text.trim()) return null;
    return parseData(JSON.parse(text) as unknown);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/not found|404|BlobNotFound/i.test(msg)) return null;
    console.error("reading-group blob load failed", e);
    return null;
  }
}

async function loadFromFile(): Promise<ReadingGroupData> {
  try {
    const text = await fs.readFile(LOCAL_PATH, "utf8");
    return parseData(JSON.parse(text) as unknown);
  } catch {
    return emptyData();
  }
}

function mergeSeedMeetings(primary: ReadingGroupData, seed: ReadingGroupData): ReadingGroupData {
  const months = new Set(primary.meetings.map((m) => m.month));
  const extra = seed.meetings.filter((m) => !months.has(m.month));
  if (!extra.length) return primary;
  return { ...primary, meetings: [...primary.meetings, ...extra] };
}

export async function loadReadingGroup(): Promise<ReadingGroupData> {
  const seed = await loadFromFile();
  const blob = await loadFromBlob();
  if (!blob) return seed;
  const merged = mergeSeedMeetings(blob, seed);
  if (merged.meetings.length > blob.meetings.length) {
    await saveReadingGroup(merged);
  }
  return merged;
}

export async function saveReadingGroup(
  data: ReadingGroupData
): Promise<{ error?: string }> {
  const payload = JSON.stringify(data, null, 2);

  if (isBlobConfigured()) {
    try {
      await put(BLOB_PATH, payload, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      return {};
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Blob save failed" };
    }
  }

  try {
    await fs.mkdir(path.dirname(LOCAL_PATH), { recursive: true });
    await fs.writeFile(LOCAL_PATH, `${payload}\n`, "utf8");
    return {};
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "Could not write reading-group.json. On Vercel, set BLOB_READ_WRITE_TOKEN.",
    };
  }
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
  const data = await loadReadingGroup();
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

  const error = (await saveReadingGroup({ ...data, meetings: nextMeetings, polls: nextPolls }))
    .error;
  return { meeting, error };
}

export async function setMeetingComplete(
  id: string,
  isComplete: boolean
): Promise<{ error?: string }> {
  const data = await loadReadingGroup();
  const meeting = data.meetings.find((m) => m.id === id);
  if (!meeting) return { error: "Meeting not found." };
  meeting.isComplete = isComplete;
  if (isComplete) meeting.isFeatured = false;
  return saveReadingGroup(data);
}

export async function deleteMeeting(id: string): Promise<{ error?: string }> {
  const data = await loadReadingGroup();
  const meetings = data.meetings.filter((m) => m.id !== id);
  if (meetings.length === data.meetings.length) {
    return { error: "Meeting not found." };
  }
  return saveReadingGroup({ ...data, meetings });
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
  const data = await loadReadingGroup();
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

  const error = (await saveReadingGroup({ ...data, polls: nextPolls })).error;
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
  const data = await loadReadingGroup();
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

  return saveReadingGroup({ ...data, meetings });
}

export async function castVote(input: {
  pollId: string;
  voterKey: string;
  ranking: string[];
}): Promise<{ vote?: PollVote; error?: string }> {
  const data = await loadReadingGroup();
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

  const error = (await saveReadingGroup(data)).error;
  return { vote, error };
}
