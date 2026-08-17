import { createHash } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "f3_2nd_f_admin";
export const VOTER_COOKIE = "f3_2nd_f_voter";

const DEFAULT_PASSWORD = "gloom";

function adminPassword(): string {
  return (process.env.READING_GROUP_ADMIN_PASSWORD || DEFAULT_PASSWORD).trim().toLowerCase();
}

function sessionSecret(): string {
  return (
    process.env.READING_GROUP_SESSION_SECRET ||
    process.env.READING_GROUP_ADMIN_PASSWORD ||
    "f3-lincoln-2nd-f-session"
  );
}

export function sessionToken(): string {
  return createHash("sha256").update(`ok:${sessionSecret()}`).digest("hex");
}

export function checkAdminPassword(password: string): boolean {
  return password.trim().toLowerCase() === adminPassword();
}

export async function isReadingGroupAdmin(): Promise<boolean> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE)?.value === sessionToken();
}

export async function getOrCreateVoterKey(): Promise<string> {
  const store = await cookies();
  const existing = store.get(VOTER_COOKIE)?.value;
  if (existing) return existing;
  const key = createHash("sha256")
    .update(`${Date.now()}:${Math.random()}:${sessionSecret()}`)
    .digest("hex")
    .slice(0, 24);
  store.set(VOTER_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return key;
}
