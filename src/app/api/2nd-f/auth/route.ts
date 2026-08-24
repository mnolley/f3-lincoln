import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  checkAdminPassword,
  sessionToken,
} from "@/lib/reading-group/auth";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  };
}

function dest(request: Request, path: string) {
  return new URL(path, request.url);
}

function safeNext(raw: string): string {
  if (
    (raw === "/2nd-f/admin" || raw.startsWith("/2nd-f/admin/")) &&
    !raw.startsWith("//") &&
    !raw.includes("://")
  ) {
    return raw;
  }
  return "/2nd-f/admin";
}

export async function POST(request: Request) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "login");
  const next = safeNext(String(form.get("next") ?? ""));

  if (intent === "logout") {
    const res = NextResponse.redirect(dest(request, "/2nd-f/reading-group"), 303);
    res.cookies.delete(ADMIN_COOKIE);
    return res;
  }

  const password = String(form.get("password") ?? "");
  if (!checkAdminPassword(password)) {
    const err = next !== "/2nd-f/admin" ? `/2nd-f/admin?error=1&next=${encodeURIComponent(next)}` : "/2nd-f/admin?error=1";
    return NextResponse.redirect(dest(request, err), 303);
  }

  const res = NextResponse.redirect(dest(request, next), 303);
  res.cookies.set(ADMIN_COOKIE, sessionToken(), cookieOptions());
  return res;
}
