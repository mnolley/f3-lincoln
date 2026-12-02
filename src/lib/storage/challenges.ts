import { randomUUID } from "crypto";
import { isProductionEnv, writesAreTest } from "@/lib/challenges/env";
import type {
  Challenge,
  ChallengePeriod,
  ChallengeStatus,
  ChallengeUnit,
  Entry,
  Participant,
} from "@/lib/challenges/types";
import { BACKBLASTS_TABLE } from "./backblasts";
import { errorMessage, getStorage, readSignal } from "./client";

export const CHALLENGES_TABLE = "ch_challenges";
export const PARTICIPANTS_TABLE = "ch_participants";
export const ENTRIES_TABLE = "ch_entries";

const NOT_CONFIGURED = "Storage is not configured";
const PREVIEW_GUARD = "Previews can only change test rows. Make this change on the live site.";

type ChallengeRow = {
  id: string;
  name: string;
  description: string;
  exercise: string;
  unit: ChallengeUnit;
  target: number | string;
  period: ChallengePeriod;
  start_date: string;
  end_date: string | null;
  status: ChallengeStatus;
  created_by: string;
  is_test: boolean;
};

type ParticipantRow = {
  challenge_id: string;
  member_key: string;
  member_name: string;
  is_test: boolean;
};

type EntryRow = {
  id: string;
  challenge_id: string;
  member_key: string;
  member_name: string;
  entry_date: string;
  amount: number | string;
  note: string;
  is_test: boolean;
  created_at: string;
};

const CHALLENGE_COLS =
  "id, name, description, exercise, unit, target, period, start_date, end_date, status, created_by, is_test";
const ENTRY_COLS =
  "id, challenge_id, member_key, member_name, entry_date, amount, note, is_test, created_at";

export function rowToChallenge(r: ChallengeRow): Challenge {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? "",
    exercise: r.exercise ?? "",
    unit: r.unit,
    target: Number(r.target),
    period: r.period,
    startDate: r.start_date,
    endDate: r.end_date ?? "",
    status: r.status,
    createdBy: r.created_by ?? "",
    isTest: Boolean(r.is_test),
  };
}

function rowToParticipant(r: ParticipantRow): Participant {
  return {
    challengeId: r.challenge_id,
    memberKey: r.member_key,
    memberName: r.member_name,
    isTest: Boolean(r.is_test),
  };
}

function rowToEntry(r: EntryRow): Entry {
  return {
    id: r.id,
    challengeId: r.challenge_id,
    memberKey: r.member_key,
    memberName: r.member_name,
    entryDate: r.entry_date,
    amount: Number(r.amount),
    note: r.note ?? "",
    isTest: Boolean(r.is_test),
    createdAt: r.created_at,
  };
}

/** Production hides test rows; previews and local dev see everything. */
function visibleTest(): boolean[] {
  return isProductionEnv() ? [false] : [true, false];
}

/** Outside production only test rows may be changed or deleted. */
function canChange(row: { is_test: boolean }): boolean {
  return !isProductionEnv() ? Boolean(row.is_test) : true;
}

// Reads (render-safe, never write) --------------------------------------------

export async function loadChallenges(opts: { includeDrafts: boolean }): Promise<{
  challenges: Challenge[];
  error?: string;
}> {
  const db = getStorage();
  if (!db) return { challenges: [], error: NOT_CONFIGURED };
  try {
    const statuses = opts.includeDrafts ? ["draft", "active", "closed"] : ["active", "closed"];
    const { data, error } = await db
      .from(CHALLENGES_TABLE)
      .select(CHALLENGE_COLS)
      .in("status", statuses)
      .in("is_test", visibleTest())
      .order("start_date", { ascending: false })
      .abortSignal(readSignal());
    if (error) return { challenges: [], error: errorMessage(error, "Challenges read failed") };
    return { challenges: ((data as ChallengeRow[] | null) ?? []).map(rowToChallenge) };
  } catch (e) {
    return { challenges: [], error: errorMessage(e, "Challenges read failed") };
  }
}

export async function loadChallengeDetail(id: string): Promise<{
  challenge: Challenge | null;
  participants: Participant[];
  entries: Entry[];
  error?: string;
}> {
  const empty = { challenge: null, participants: [], entries: [] };
  const db = getStorage();
  if (!db) return { ...empty, error: NOT_CONFIGURED };
  try {
    const signal = readSignal();
    const [c, p, e] = await Promise.all([
      db
        .from(CHALLENGES_TABLE)
        .select(CHALLENGE_COLS)
        .eq("id", id)
        .in("is_test", visibleTest())
        .abortSignal(signal)
        .maybeSingle(),
      db
        .from(PARTICIPANTS_TABLE)
        .select("challenge_id, member_key, member_name, is_test")
        .eq("challenge_id", id)
        .in("is_test", visibleTest())
        .abortSignal(signal),
      db
        .from(ENTRIES_TABLE)
        .select(ENTRY_COLS)
        .eq("challenge_id", id)
        .in("is_test", visibleTest())
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false })
        .abortSignal(signal),
    ]);
    const err = c.error || p.error || e.error;
    if (err) return { ...empty, error: errorMessage(err, "Challenge read failed") };
    return {
      challenge: c.data ? rowToChallenge(c.data as ChallengeRow) : null,
      participants: ((p.data as ParticipantRow[] | null) ?? []).map(rowToParticipant),
      entries: ((e.data as EntryRow[] | null) ?? []).map(rowToEntry),
    };
  } catch (err) {
    return { ...empty, error: errorMessage(err, "Challenge read failed") };
  }
}

/** Participants and entries for several challenges (list page, admin, drafts). */
export async function loadActivity(challengeIds: string[]): Promise<{
  participants: Participant[];
  entries: Entry[];
  error?: string;
}> {
  const db = getStorage();
  if (!db) return { participants: [], entries: [], error: NOT_CONFIGURED };
  if (challengeIds.length === 0) return { participants: [], entries: [] };
  try {
    const signal = readSignal();
    const [p, e] = await Promise.all([
      db
        .from(PARTICIPANTS_TABLE)
        .select("challenge_id, member_key, member_name, is_test")
        .in("challenge_id", challengeIds)
        .in("is_test", visibleTest())
        .abortSignal(signal),
      db
        .from(ENTRIES_TABLE)
        .select(ENTRY_COLS)
        .in("challenge_id", challengeIds)
        .in("is_test", visibleTest())
        .abortSignal(signal),
    ]);
    const err = p.error || e.error;
    if (err) return { participants: [], entries: [], error: errorMessage(err, "Activity read failed") };
    return {
      participants: ((p.data as ParticipantRow[] | null) ?? []).map(rowToParticipant),
      entries: ((e.data as EntryRow[] | null) ?? []).map(rowToEntry),
    };
  } catch (err) {
    return { participants: [], entries: [], error: errorMessage(err, "Activity read failed") };
  }
}

/** Raw F3 names from recent backblasts (Q + roster) for the name picker. */
export async function loadRosterNames(): Promise<string[]> {
  const db = getStorage();
  if (!db) return [];
  try {
    const { data, error } = await db
      .from(BACKBLASTS_TABLE)
      .select("qic, pax_roster")
      .order("date", { ascending: false })
      .limit(500)
      .abortSignal(readSignal());
    if (error) return [];
    const names: string[] = [];
    for (const row of (data as { qic: string; pax_roster: string[] | null }[] | null) ?? []) {
      if (row.qic) names.push(...row.qic.split(/\s*(?:,|&|\/|\band\b)\s*/i));
      names.push(...(row.pax_roster ?? []));
    }
    return names;
  } catch {
    return [];
  }
}

export async function loadEntry(id: string): Promise<Entry | null> {
  const db = getStorage();
  if (!db) return null;
  const { data } = await db
    .from(ENTRIES_TABLE)
    .select(ENTRY_COLS)
    .eq("id", id)
    .in("is_test", visibleTest())
    .maybeSingle();
  return data ? rowToEntry(data as EntryRow) : null;
}

// Writes (only from POST handlers on a real change) --------------------------

export type ChallengeInput = Omit<Challenge, "id" | "isTest"> & { id?: string };
type WriteResult = { ok?: boolean; id?: string; error?: string };

export async function saveChallenge(input: ChallengeInput): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  const fields = {
    name: input.name,
    description: input.description,
    exercise: input.exercise,
    unit: input.unit,
    target: input.target,
    period: input.period,
    start_date: input.startDate,
    end_date: input.endDate || null,
    status: input.status,
  };
  try {
    if (input.id) {
      const { data: existing, error: readErr } = await db
        .from(CHALLENGES_TABLE)
        .select(CHALLENGE_COLS)
        .eq("id", input.id)
        .maybeSingle();
      if (readErr) return { error: errorMessage(readErr, "Challenge read failed") };
      if (!existing) return { error: "Challenge not found" };
      const row = existing as ChallengeRow;
      if (!canChange(row)) return { error: PREVIEW_GUARD };
      const current = rowToChallenge(row);
      const unchanged =
        current.name === input.name &&
        current.description === input.description &&
        current.exercise === input.exercise &&
        current.unit === input.unit &&
        current.target === input.target &&
        current.period === input.period &&
        current.startDate === input.startDate &&
        current.endDate === (input.endDate || "") &&
        current.status === input.status;
      if (unchanged) return { ok: true, id: input.id };
      const { error } = await db.from(CHALLENGES_TABLE).update(fields).eq("id", input.id);
      if (error) return { error: errorMessage(error, "Challenge save failed") };
      return { ok: true, id: input.id };
    }
    const id = randomUUID();
    const { error } = await db.from(CHALLENGES_TABLE).insert({
      id,
      ...fields,
      created_by: input.createdBy,
      is_test: writesAreTest(),
    });
    if (error) return { error: errorMessage(error, "Challenge save failed") };
    return { ok: true, id };
  } catch (e) {
    return { error: errorMessage(e, "Challenge save failed") };
  }
}

export async function setChallengeStatus(id: string, status: ChallengeStatus): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  try {
    const { data, error: readErr } = await db
      .from(CHALLENGES_TABLE)
      .select("status, is_test")
      .eq("id", id)
      .maybeSingle();
    if (readErr) return { error: errorMessage(readErr, "Challenge read failed") };
    if (!data) return { error: "Challenge not found" };
    const row = data as { status: ChallengeStatus; is_test: boolean };
    if (!canChange(row)) return { error: PREVIEW_GUARD };
    if (row.status === status) return { ok: true, id };
    const { error } = await db.from(CHALLENGES_TABLE).update({ status }).eq("id", id);
    if (error) return { error: errorMessage(error, "Status change failed") };
    return { ok: true, id };
  } catch (e) {
    return { error: errorMessage(e, "Status change failed") };
  }
}

/** Join is idempotent: an existing join row is left alone (no write). */
export async function joinChallenge(
  challengeId: string,
  member: { key: string; name: string }
): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  try {
    const { error } = await db.from(PARTICIPANTS_TABLE).upsert(
      {
        challenge_id: challengeId,
        member_key: member.key,
        member_name: member.name,
        is_test: writesAreTest(),
      },
      { onConflict: "challenge_id,member_key", ignoreDuplicates: true }
    );
    if (error) return { error: errorMessage(error, "Join failed") };
    return { ok: true };
  } catch (e) {
    return { error: errorMessage(e, "Join failed") };
  }
}

export async function addEntry(input: {
  challengeId: string;
  memberKey: string;
  memberName: string;
  entryDate: string;
  amount: number;
  note: string;
}): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  try {
    const id = randomUUID();
    const { error } = await db.from(ENTRIES_TABLE).insert({
      id,
      challenge_id: input.challengeId,
      member_key: input.memberKey,
      member_name: input.memberName,
      entry_date: input.entryDate,
      amount: input.amount,
      note: input.note,
      is_test: writesAreTest(),
    });
    if (error) return { error: errorMessage(error, "Log failed") };
    return { ok: true, id };
  } catch (e) {
    return { error: errorMessage(e, "Log failed") };
  }
}

export async function updateEntry(
  entry: Entry,
  changes: { entryDate: string; amount: number; note: string }
): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  if (!canChange({ is_test: entry.isTest })) return { error: PREVIEW_GUARD };
  if (
    entry.entryDate === changes.entryDate &&
    entry.amount === changes.amount &&
    entry.note === changes.note
  ) {
    return { ok: true, id: entry.id };
  }
  try {
    const { error } = await db
      .from(ENTRIES_TABLE)
      .update({ entry_date: changes.entryDate, amount: changes.amount, note: changes.note })
      .eq("id", entry.id);
    if (error) return { error: errorMessage(error, "Edit failed") };
    return { ok: true, id: entry.id };
  } catch (e) {
    return { error: errorMessage(e, "Edit failed") };
  }
}

export async function deleteEntry(entry: Entry): Promise<WriteResult> {
  const db = getStorage();
  if (!db) return { error: NOT_CONFIGURED };
  if (!canChange({ is_test: entry.isTest })) return { error: PREVIEW_GUARD };
  try {
    const { error } = await db.from(ENTRIES_TABLE).delete().eq("id", entry.id);
    if (error) return { error: errorMessage(error, "Delete failed") };
    return { ok: true };
  } catch (e) {
    return { error: errorMessage(e, "Delete failed") };
  }
}

/** Remove every is_test row (entries, joins, then challenges). */
export async function deleteTestData(): Promise<{
  entries: number;
  participants: number;
  challenges: number;
  error?: string;
}> {
  const result = { entries: 0, participants: 0, challenges: 0 };
  const db = getStorage();
  if (!db) return { ...result, error: NOT_CONFIGURED };
  try {
    for (const [table, key] of [
      [ENTRIES_TABLE, "entries"],
      [PARTICIPANTS_TABLE, "participants"],
      [CHALLENGES_TABLE, "challenges"],
    ] as const) {
      const { count, error } = await db
        .from(table)
        .delete({ count: "exact" })
        .eq("is_test", true);
      if (error) return { ...result, error: errorMessage(error, "Delete test data failed") };
      result[key] = count ?? 0;
    }
    return result;
  } catch (e) {
    return { ...result, error: errorMessage(e, "Delete test data failed") };
  }
}
