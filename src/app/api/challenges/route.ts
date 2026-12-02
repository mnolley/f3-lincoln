import { NextResponse } from "next/server";
import {
  NAME_COOKIE,
  PAX_COOKIE,
  checkPaxPassword,
  cookieOptions,
  currentMember,
  isPaxMember,
  memberFromName,
  paxToken,
} from "@/lib/challenges/auth";
import { parseAmount, safeChallengePath, withMessage } from "@/lib/challenges/form";
import { chicagoToday, inWindow, isYmd, loggableWindow } from "@/lib/challenges/periods";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import {
  addEntry,
  deleteEntry,
  joinChallenge,
  loadChallengeDetail,
  loadEntry,
  updateEntry,
} from "@/lib/storage/challenges";

export const dynamic = "force-dynamic";

function go(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

/**
 * Member actions for /challenges. Plain form posts (work without JS), each
 * redirects back with ?ok= or ?error=. Every branch here is a real change
 * requested by a click; page renders never write.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const back = safeChallengePath(String(form.get("next") ?? ""), "/challenges");

  if (intent === "login") {
    if (!checkPaxPassword(String(form.get("password") ?? ""))) {
      return go(request, withMessage(back, "error", "Wrong password. Try again, HIM."));
    }
    const res = go(request, back);
    res.cookies.set(PAX_COOKIE, paxToken(), cookieOptions(30));
    return res;
  }

  if (intent === "logout") {
    const res = go(request, "/challenges");
    res.cookies.delete(PAX_COOKIE);
    return res;
  }

  if (!(await isPaxMember())) {
    return go(request, withMessage(back, "error", "Enter the Gloom password first."));
  }

  if (intent === "set-name") {
    const member = memberFromName(String(form.get("name") ?? ""));
    if (!member) return go(request, withMessage(back, "error", "Type your F3 name."));
    const res = go(request, back);
    res.cookies.set(NAME_COOKIE, encodeURIComponent(member.name), cookieOptions(365));
    return res;
  }

  if (intent === "clear-name") {
    const res = go(request, back);
    res.cookies.delete(NAME_COOKIE);
    return res;
  }

  const member = await currentMember();
  const admin = await isReadingGroupAdmin();
  const today = chicagoToday();

  if (intent === "join" || intent === "log") {
    if (!member) return go(request, withMessage(back, "error", "Pick your F3 name first."));
    const challengeId = String(form.get("challengeId") ?? "");
    const { challenge, participants, error } = await loadChallengeDetail(challengeId);
    if (error) return go(request, withMessage(back, "error", error));
    if (!challenge || challenge.status === "draft") {
      return go(request, withMessage("/challenges", "error", "Challenge not found."));
    }
    if (challenge.status === "closed") {
      return go(request, withMessage(back, "error", "This challenge is closed."));
    }
    const joined = participants.some((p) => p.memberKey === member.key);

    if (intent === "join") {
      if (joined) return go(request, back);
      const result = await joinChallenge(challenge.id, member);
      if (result.error) return go(request, withMessage(back, "error", result.error));
      return go(request, withMessage(back, "ok", `You're in, ${member.name}. Aye`));
    }

    if (!joined) return go(request, withMessage(back, "error", "Hit Join before logging."));
    const amount = parseAmount(String(form.get("amount") ?? ""));
    if (amount === null) return go(request, withMessage(back, "error", "Enter an amount above 0."));
    const entryDate = String(form.get("entryDate") ?? "") || today;
    const allowed = loggableWindow(challenge, today);
    if (!isYmd(entryDate) || !allowed || !inWindow(entryDate, allowed)) {
      return go(request, withMessage(back, "error", "That date is outside the challenge, or in the future."));
    }
    const result = await addEntry({
      challengeId: challenge.id,
      memberKey: member.key,
      memberName: member.name,
      entryDate,
      amount,
      note: String(form.get("note") ?? "").trim().slice(0, 200),
    });
    if (result.error) return go(request, withMessage(back, "error", result.error));
    return go(request, withMessage(back, "ok", "Logged."));
  }

  if (intent === "edit" || intent === "delete") {
    const entry = await loadEntry(String(form.get("entryId") ?? ""));
    if (!entry) return go(request, withMessage(back, "error", "Entry not found."));
    const own = member?.key === entry.memberKey;
    if (!own && !admin) {
      return go(request, withMessage(back, "error", "You can only change your own entries."));
    }
    const { challenge } = await loadChallengeDetail(entry.challengeId);
    if (!challenge) return go(request, withMessage(back, "error", "Challenge not found."));
    if (!admin && challenge.status !== "active") {
      return go(request, withMessage(back, "error", "This challenge is closed."));
    }

    if (intent === "delete") {
      const result = await deleteEntry(entry);
      if (result.error) return go(request, withMessage(back, "error", result.error));
      return go(request, withMessage(back, "ok", "Entry deleted."));
    }

    const amount = parseAmount(String(form.get("amount") ?? ""));
    if (amount === null) return go(request, withMessage(back, "error", "Enter an amount above 0."));
    const entryDate = String(form.get("entryDate") ?? "");
    const allowed = loggableWindow(challenge, today);
    if (!isYmd(entryDate) || !allowed || !inWindow(entryDate, allowed)) {
      return go(request, withMessage(back, "error", "That date is outside the challenge, or in the future."));
    }
    const result = await updateEntry(entry, {
      entryDate,
      amount,
      note: String(form.get("note") ?? "").trim().slice(0, 200),
    });
    if (result.error) return go(request, withMessage(back, "error", result.error));
    return go(request, withMessage(back, "ok", "Entry updated."));
  }

  return go(request, back);
}
