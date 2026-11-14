import {
  computeUpcomingFromAos,
  type UpcomingBeatdown,
} from "@/lib/schedule";
import {
  loadCachedQs,
  mergeQClaims,
  syncCachedQs,
  type CachedQClaim,
} from "@/lib/storage/q-claims";
import { fetchNationUpcomingQs } from "@/lib/f3nation/upcoming-qs";
import type { SlackHistoryResponse, SlackMessage } from "./types";
import {
  parsePreblastMessage,
  parseScheduleLine,
  withPreblastDirectory,
  type ParsedPreblast,
} from "./parse-preblast";
import {
  buildUserDirectory,
  fetchSlackUserDirectory,
  learnNamesFromBackblastMessages,
} from "./users";

const SLACK_API = "https://slack.com/api";

/** Live Paxminer/F3 Nation Q chatter is in #sparta, not the dormant #q-schedule. */
const SPARTA_CHANNEL_ID = "CNFV2RC80";
const Q_SCHEDULE_CHANNEL_ID = "CN369C1EW";

function getToken(): string | null {
  return process.env.SLACK_BOT_TOKEN?.trim() || null;
}

function stripQuotes(value: string): string {
  return value.trim().replace(/^["']|["']$/g, "");
}

function channelIdsFromEnv(): string[] {
  const raw = [
    process.env.SLACK_SCHEDULE_CHANNEL_ID,
    process.env.SLACK_BACKBLAST_CHANNEL_ID,
  ]
    .flatMap((value) => (value ?? "").split(/[,\s]+/))
    .map(stripQuotes)
    .filter(Boolean);

  return [...new Set([...raw, SPARTA_CHANNEL_ID, Q_SCHEDULE_CHANNEL_ID])];
}

async function slackGet(
  method: string,
  token: string,
  params: Record<string, string>
): Promise<SlackHistoryResponse> {
  const url = new URL(`${SLACK_API}/${method}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Slack HTTP ${res.status}`);
  return (await res.json()) as SlackHistoryResponse;
}

async function tryJoinChannel(token: string, channelId: string): Promise<void> {
  try {
    await fetch(`${SLACK_API}/conversations.join`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel: channelId }),
      cache: "no-store",
    });
  } catch {
    // optional — needs channels:join, or invite the bot
  }
}

async function fetchChannelMessages(
  token: string,
  channelId: string,
  limit = 100
): Promise<{ messages: SlackMessage[]; error?: string }> {
  await tryJoinChannel(token, channelId);

  try {
    const data = await slackGet("conversations.history", token, {
      channel: channelId,
      limit: String(limit),
    });
    if (!data.ok) {
      return {
        messages: [],
        error: data.error ?? "unknown",
      };
    }
    return { messages: data.messages ?? [] };
  } catch (e) {
    return {
      messages: [],
      error: e instanceof Error ? e.message : "Failed to fetch schedule channel",
    };
  }
}

function messageLines(message: SlackMessage): string[] {
  const chunks: string[] = [];
  if (message.text) chunks.push(message.text);
  for (const block of message.blocks ?? []) {
    if (block.text?.text) chunks.push(block.text.text);
    for (const field of block.fields ?? []) {
      if (field.text) chunks.push(field.text);
    }
  }
  return chunks.flatMap((chunk) => chunk.split(/\n+/)).map((line) => line.trim());
}

function collectPreblasts(
  messages: SlackMessage[],
  directory: Map<string, string>
): ParsedPreblast[] {
  return withPreblastDirectory(directory, () => {
    const out: ParsedPreblast[] = [];
    for (const m of messages) {
      const structured = parsePreblastMessage(m);
      if (structured) out.push(structured);
      for (const line of messageLines(m)) {
        const parsed = parseScheduleLine(line, directory);
        if (parsed) out.push(parsed);
      }
    }
    return out;
  });
}

function namesMatchAo(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function claimsFromPreblasts(preblasts: ParsedPreblast[]): CachedQClaim[] {
  const now = new Date().toISOString();
  return preblasts
    .filter((p) => p.qic)
    .map((p) => ({
      ymd: p.ymd,
      ao: p.ao || "Sparta",
      qic: p.qic,
      title: p.title,
      updatedAt: now,
    }));
}

function applyClaims(
  slots: UpcomingBeatdown[],
  claims: Array<Pick<CachedQClaim, "ymd" | "ao" | "qic" | "title">>
): UpcomingBeatdown[] {
  return slots.map((slot) => {
    const hit =
      claims.find(
        (p) => p.ymd === slot.ymd && namesMatchAo(p.ao, slot.ao) && p.qic
      ) || claims.find((p) => p.ymd === slot.ymd && p.qic);
    if (!hit) return slot;
    return {
      ...slot,
      qic: hit.qic || slot.qic,
      title: hit.title || slot.title,
      source: hit.qic || hit.title ? ("merged" as const) : slot.source,
    };
  });
}

/**
 * Next N beatdowns: AO calendar slots, enriched with Q/title from Slack
 * (#sparta Paxminer posts + #q-schedule + preblasts) and the Q claims cache
 * in Supabase.
 *
 * `persist: true` is for the cron only: it writes claims that changed. Pages
 * must call with persist false (the default) so render never writes.
 */
export async function fetchUpcomingBeatdowns(options?: {
  count?: number;
  persist?: boolean;
}): Promise<{
  slots: UpcomingBeatdown[];
  error?: string;
  slackScheduleOk?: boolean;
  cachedClaims?: number;
  claimsWritten?: number;
}> {
  const count = options?.count ?? 3;
  const persist = options?.persist ?? false;
  const base = computeUpcomingFromAos(count);
  const cacheRead = await loadCachedQs();
  const cached = cacheRead.claims;
  const notes: string[] = [];
  if (cacheRead.error) console.error("Q claims cache read failed:", cacheRead.error);

  const nation = await fetchNationUpcomingQs();
  if (nation.error) notes.push(nation.error);

  const token = getToken();
  if (!token) {
    const merged = mergeQClaims(
      cached,
      nation.claims.map((c) => ({ ...c, updatedAt: new Date().toISOString() }))
    );
    let claimsWritten = 0;
    if (persist && !cacheRead.error) {
      const saved = await syncCachedQs(cached, merged);
      if (saved.error) notes.push(saved.error);
      claimsWritten = saved.written;
    }
    return {
      slots: applyClaims(base, [...nation.claims, ...merged]),
      error: notes.length ? notes.join(" ") : undefined,
      slackScheduleOk: false,
      cachedClaims: merged.length,
      claimsWritten,
    };
  }

  const channelIds = channelIdsFromEnv();
  let messages: SlackMessage[] = [];
  const missing: string[] = [];

  for (const channelId of channelIds) {
    const result = await fetchChannelMessages(token, channelId, 150);
    if (result.error === "not_in_channel") {
      missing.push(channelId);
      continue;
    }
    if (result.error) {
      notes.push(`Slack ${channelId}: ${result.error}`);
      continue;
    }
    messages = [...messages, ...result.messages];
  }

  const { directory: fromApi } = await fetchSlackUserDirectory(token);
  const learned = learnNamesFromBackblastMessages(messages);
  const directory = buildUserDirectory(fromApi, learned);

  const preblasts = collectPreblasts(messages, directory);
  const liveClaims = claimsFromPreblasts(preblasts);
  const now = new Date().toISOString();
  const nationRows = nation.claims.map((c) => ({ ...c, updatedAt: now }));
  const mergedClaims = mergeQClaims(cached, [...liveClaims, ...nationRows]);

  let claimsWritten = 0;
  if (persist && !cacheRead.error) {
    const saved = await syncCachedQs(cached, mergedClaims);
    if (saved.error) notes.push(saved.error);
    claimsWritten = saved.written;
  }

  return {
    slots: applyClaims(base, [...nation.claims, ...liveClaims, ...mergedClaims]),
    error: notes.length ? notes.join(" ") : undefined,
    slackScheduleOk:
      messages.length > 0 && !missing.includes(SPARTA_CHANNEL_ID),
    cachedClaims: mergedClaims.length,
    claimsWritten,
  };
}
