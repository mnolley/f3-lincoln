import { createHash } from "crypto";
import { cookies } from "next/headers";
import { checkAdminPassword, isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { cleanPersonName, isUsableName, normalizeName } from "@/lib/stats";

/** Server cookie for the Gloom password gate on /challenges. */
export const PAX_COOKIE = "f3_pax";
/** The F3 name this browser logs as (honor system). */
export const NAME_COOKIE = "f3_pax_name";

/** Same default as the client-side PAX gate (PaxAuthGate). */
function paxPassword(): string {
  return (process.env.PAX_PASSWORD || "gloom").trim().toLowerCase();
}

function secret(): string {
  return (
    process.env.READING_GROUP_SESSION_SECRET ||
    process.env.READING_GROUP_ADMIN_PASSWORD ||
    "f3-lincoln-2nd-f-session"
  );
}

export function paxToken(): string {
  return createHash("sha256").update(`pax:${secret()}`).digest("hex");
}

/** The Gloom password, or the admin password, unlocks member tools. */
export function checkPaxPassword(password: string): boolean {
  return password.trim().toLowerCase() === paxPassword() || checkAdminPassword(password);
}

export async function isPaxMember(): Promise<boolean> {
  const store = await cookies();
  if (store.get(PAX_COOKIE)?.value === paxToken()) return true;
  return isReadingGroupAdmin();
}

export type Member = { key: string; name: string };

export function cleanMemberName(raw: string): string {
  return cleanPersonName(raw).slice(0, 40);
}

export function memberFromName(raw: string): Member | null {
  const name = cleanMemberName(raw);
  if (!isUsableName(name)) return null;
  const key = normalizeName(name);
  return key ? { key, name } : null;
}

/** The F3 name saved in this browser, if any. */
export async function currentMember(): Promise<Member | null> {
  const store = await cookies();
  const raw = store.get(NAME_COOKIE)?.value;
  if (!raw) return null;
  try {
    return memberFromName(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

export function cookieOptions(maxAgeDays: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * maxAgeDays,
  };
}
