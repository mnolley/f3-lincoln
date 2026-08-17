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

export async function POST(request: Request) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "login");

  if (intent === "logout") {
    const res = NextResponse.redirect(dest(request, "/2nd-f/reading-group"), 303);
    res.cookies.delete(ADMIN_COOKIE);
    return res;
  }

  const password = String(form.get("password") ?? "");
  if (!checkAdminPassword(password)) {
    const res = NextResponse.redirect(dest(request, "/2nd-f/admin?error=1"), 303);
    return res;
  }

  const res = NextResponse.redirect(dest(request, "/2nd-f/admin"), 303);
  res.cookies.set(ADMIN_COOKIE, sessionToken(), cookieOptions());
  return res;
}
