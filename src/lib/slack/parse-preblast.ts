import { workoutStartIso } from "@/lib/format";
import type { SlackMessage } from "./types";
import { resolveUserName, type UserDirectory } from "./users";

export type ParsedPreblast = {
  id: string;
  ts: string;
  title: string;
  date: string;
  ymd: string;
  ao: string;
  qic: string;
  theme?: string;
  rawText: string;
  username?: string;
};

let activeDirectory: UserDirectory = new Map();

export function withPreblastDirectory<T>(
  directory: UserDirectory,
  fn: () => T
): T {
  const prev = activeDirectory;
  activeDirectory = directory;
  try {
    return fn();
  } finally {
    activeDirectory = prev;
  }
}

/** True if this Slack message looks like a Paxminer / Slackblast preblast. */
export function isPaxminerPreblast(message: SlackMessage): boolean {
  if (message.metadata?.event_type === "preblast") return true;

  const header = extractHeaderMarkdown(message);
  if (header && /^\*?Pre-?blast!?/i.test(header.trim())) return true;

  if (message.bot_id || message.subtype === "bot_message") {
    const blob = `${header ?? ""}\n${message.text ?? ""}`;
    if (
      /^\*?Pre-?blast!?/im.test(blob) ||
      (/\*AO\*/i.test(blob) &&
        /\*DATE\*/i.test(blob) &&
        (/\*Q\*/i.test(blob) || /\*QIC\*/i.test(blob)) &&
        !/\*PAX\*/i.test(blob) &&
        !/\*COUNT\*/i.test(blob))
    ) {
      return true;
    }
  }

  return false;
}

function extractHeaderMarkdown(message: SlackMessage): string | null {
  const section = message.blocks?.find(
    (b) => b.type === "section" && b.text?.type === "mrkdwn" && b.text.text
  );
  return section?.text?.text ?? null;
}

function fieldValue(header: string, label: string): string {
  // F3 Nation: *Date:* Friday, August 14   Slackblast: *DATE*: 2026-08-14
  const re = new RegExp(`\\*${label}\\s*:\\*?\\s*([^\\n*]+)`, "i");
  const m = header.match(re);
  return m?.[1]?.trim() ?? "";
}

function isVacantQ(name: string): boolean {
  return /^(open|tbd|none|vacant|unclaimed|\?+)(?:\s|$)/i.test(name.trim());
}

function pad2(n: string | number): string {
  return String(n).padStart(2, "0");
}

function todayYmdLocal(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function inferYmd(month: number, day: number): string {
  const today = todayYmdLocal();
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${pad2(month)}-${pad2(day)}`;
  return thisYear >= today ? thisYear : `${year + 1}-${pad2(month)}-${pad2(day)}`;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** Pull YYYY-MM-DD from ISO, M/D/YY, M/D, or "Aug 14" / "August 14, 2026". */
export function extractYmd(text: string): string | undefined {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const mdy = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (mdy) {
    const month = Number(mdy[1]);
    const day = Number(mdy[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
    if (mdy[3]) {
      let year = Number(mdy[3]);
      if (year < 100) year += 2000;
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
    return inferYmd(month, day);
  }

  const named = text.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?\b/i
  );
  if (named) {
    const month = MONTH_INDEX[named[1].slice(0, 3).toLowerCase()];
    const day = Number(named[2]);
    if (!month || day < 1 || day > 31) return undefined;
    if (named[3]) return `${named[3]}-${pad2(month)}-${pad2(day)}`;
    return inferYmd(month, day);
  }

  return undefined;
}

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/** Next occurrence of a weekday name in America/Chicago, including today. */
function ymdFromWeekdayName(text: string): string | undefined {
  const hit = text.match(
    /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i
  );
  if (!hit) return undefined;
  const target = WEEKDAY_INDEX[hit[1].toLowerCase()];
  const today = todayYmdLocal();
  const [y, m, d] = today.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, 17, 0, 0));
  const todayName = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
  }).format(probe);
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayIdx = names.indexOf(todayName);
  if (todayIdx < 0) return undefined;
  const delta = (target - todayIdx + 7) % 7;
  const next = new Date(Date.UTC(y, m - 1, d + delta, 17, 0, 0));
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(next);
}

function extractUserIds(text: string): string[] {
  const ids: string[] = [];
  const re = /<@([A-Z0-9]+)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    ids.push(m[1]);
  }
  return ids;
}

function mrkdwnToPlain(text: string): string {
  return text
    .replace(/<@([A-Z0-9]+)>/g, (_, id: string) =>
      resolveUserName(id, activeDirectory)
    )
    .replace(/<([^|>]+)\|([^>]+)>/g, "$2")
    .replace(/<([^>]+)>/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

/**
 * Loose line patterns often posted in #q-schedule, e.g.:
 * "Mon 8/11 — Gandalf" or "2026-08-11 Sparta Q: Not Jake"
 */
export function parseScheduleLine(
  text: string,
  directory: UserDirectory
): ParsedPreblast | null {
  const plain = mrkdwnToPlain(text).replace(/\s+/g, " ").trim();
  if (!plain || plain.length < 4) return null;

  const looksLikeSignup =
    /\b(?:signed up|q(?:ic)?(?:ing|'ing)?|claimed the q|is q(?:ic)?)\b/i.test(
      plain
    );

  const ymd = extractYmd(plain) || (looksLikeSignup ? ymdFromWeekdayName(plain) : undefined);
  if (!ymd) return null;

  // Q after "Q:" or em-dash / hyphen name
  let qic = "";
  const qField = plain.match(/\bQ(?:IC)?\s*[:\-–—]\s*(.+)$/i)?.[1]?.trim();
  if (qField && !isVacantQ(qField)) {
    qic = qField.replace(/\s*\(via F3 Nation\)\s*/i, "").trim();
  } else {
    const signupName = plain.match(
      /(?:^|[\s*])([A-Za-z][A-Za-z0-9 .']{1,40})\s+(?:has\s+)?(?:signed up|is Q(?:'ing|ing)?|claimed)/i
    );
    if (signupName && !isVacantQ(signupName[1])) {
      qic = signupName[1].trim();
    } else {
      // "Mon 8/11 - Gandalf" / "Aug 14 — Not Jake"
      const dashName = plain.match(/[-–—]\s*([A-Za-z][A-Za-z0-9 .']{1,40})\s*$/);
      if (dashName && !isVacantQ(dashName[1])) {
        qic = dashName[1].trim();
      }
    }
  }

  // Resolve any leftover <@U…> in qic via directory
  for (const id of extractUserIds(text)) {
    const name = resolveUserName(id, directory);
    if (name && !qic) qic = name;
  }

  const aoMatch = plain.match(/\bAO\s*[:\-–—]\s*([A-Za-z0-9 ]+)/i);
  const ao = aoMatch?.[1]?.trim() || "Sparta";

  return {
    id: `line-${ymd}-${ao}`,
    ts: "",
    title: plain.slice(0, 80),
    date: workoutStartIso(ymd),
    ymd,
    ao,
    qic,
    rawText: plain,
  };
}

export function parsePreblastMessage(
  message: SlackMessage
): ParsedPreblast | null {
  if (!isPaxminerPreblast(message)) {
    // Try loose schedule lines for non-bot human posts
    if (message.text && !message.bot_id) {
      return null; // handled separately with directory
    }
    return null;
  }

  const header = extractHeaderMarkdown(message) ?? message.text ?? "";
  const headerPlain = mrkdwnToPlain(header);

  const titleLine =
    header
      .split("\n")[0]
      ?.replace(/^\*Pre-?blast:?\s*/i, "")
      .replace(/^\*|\*$/g, "")
      .trim() || "Preblast";

  const dateField = fieldValue(header, "DATE") || fieldValue(header, "Date");
  const ao = fieldValue(header, "AO") || "Sparta";
  const qField = fieldValue(header, "Q") || fieldValue(header, "QIC");
  const qIds = extractUserIds(qField || header);

  const ymd = extractYmd(dateField) || extractYmd(header);
  if (!ymd) return null;

  const qicFromIds = qIds.map((id) => resolveUserName(id, activeDirectory));
  const qicFromUsername = message.username
    ?.replace(/\s*\(via F3 Nation\)\s*/i, "")
    .trim();
  const qic =
    (qIds[0] && activeDirectory.get(qIds[0])) ||
    qicFromIds.filter(Boolean).join(", ") ||
    mrkdwnToPlain(qField).replace(/^[,;\s]+|[,;\s]+$/g, "") ||
    qicFromUsername ||
    "";

  const cleanQ = !qic || isVacantQ(qic) ? "" : qic.trim();

  return {
    id: message.ts.replace(".", ""),
    ts: message.ts,
    title: titleLine,
    date: workoutStartIso(ymd),
    ymd,
    ao: mrkdwnToPlain(ao),
    qic: cleanQ,
    theme: titleLine,
    rawText: headerPlain,
    username: message.username,
  };
}
