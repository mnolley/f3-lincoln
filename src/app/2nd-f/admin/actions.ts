"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE,
  checkAdminPassword,
  getOrCreateVoterKey,
  isReadingGroupAdmin,
  sessionToken,
} from "@/lib/reading-group/auth";
import { uploadCoverImage } from "@/lib/reading-group/covers";
import {
  applyPollWinner,
  castVote,
  closePoll,
  deleteMeeting,
  setMeetingComplete,
  upsertMeeting,
  upsertPoll,
} from "@/lib/reading-group/store";
import type { MeetingInput, PollInput, PollStatus } from "@/lib/reading-group/types";

function revalidateReadingGroup() {
  revalidatePath("/2nd-f/reading-group");
  revalidatePath("/2nd-f/admin");
  revalidatePath("/2nd-f/admin/calendar");
  revalidatePath("/2nd-f/admin/poll");
}

async function requireAdminAction() {
  if (!(await isReadingGroupAdmin())) {
    return "You need to log in first.";
  }
  return null;
}

export async function loginAdmin(
  _prev: { error?: string } | undefined,
  formData: FormData
): Promise<{ error?: string }> {
  const password = String(formData.get("password") ?? "");
  if (!checkAdminPassword(password)) {
    return { error: "Wrong password. Try again, HIM." };
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });

  redirect("/2nd-f/admin");
}

export async function logoutAdmin() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  redirect("/2nd-f/reading-group");
}

function meetingFromForm(formData: FormData, coverImage: string): MeetingInput {
  return {
    id: String(formData.get("id") ?? "").trim() || undefined,
    month: String(formData.get("month") ?? ""),
    date: String(formData.get("date") ?? ""),
    bookTitle: String(formData.get("bookTitle") ?? ""),
    bookAuthor: String(formData.get("bookAuthor") ?? ""),
    bookType: String(formData.get("bookType") ?? ""),
    location: String(formData.get("location") ?? ""),
    bookQ: String(formData.get("bookQ") ?? ""),
    background: String(formData.get("background") ?? ""),
    coverImage,
    isFeatured: formData.get("isFeatured") === "on",
    isComplete: formData.get("isComplete") === "on",
  };
}

export async function saveMeetingAction(
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const denied = await requireAdminAction();
  if (denied) return { error: denied };

  let coverImage = String(formData.get("coverImage") ?? "").trim();
  if (formData.get("clearCover") === "on") coverImage = "";

  const file = formData.get("coverFile");
  if (file instanceof File && file.size > 0) {
    const uploaded = await uploadCoverImage(file);
    if (uploaded.error || !uploaded.url) {
      return { error: uploaded.error || "Cover upload failed." };
    }
    coverImage = uploaded.url;
  }

  const result = await upsertMeeting(meetingFromForm(formData, coverImage));
  if (result.error) return { error: result.error };
  revalidateReadingGroup();
  return { ok: true };
}

export async function setMeetingCompleteAction(formData: FormData) {
  const denied = await requireAdminAction();
  if (denied) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const complete = String(formData.get("complete") ?? "") === "1";
  await setMeetingComplete(id, complete);
  revalidateReadingGroup();
}

export async function deleteMeetingAction(formData: FormData) {
  const denied = await requireAdminAction();
  if (denied) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await deleteMeeting(id);
  revalidateReadingGroup();
}

function pollFromForm(formData: FormData): PollInput {
  const options: PollInput["options"] = [];
  for (let i = 0; i < 5; i++) {
    const title = String(formData.get(`optionTitle_${i}`) ?? "").trim();
    const author = String(formData.get(`optionAuthor_${i}`) ?? "").trim();
    const id = String(formData.get(`optionId_${i}`) ?? "").trim();
    if (title) options.push({ id: id || undefined, title, author });
  }

  const statusRaw = String(formData.get("status") ?? "draft");
  const status: PollStatus =
    statusRaw === "active" || statusRaw === "closed" || statusRaw === "draft"
      ? statusRaw
      : "draft";

  return {
    id: String(formData.get("id") ?? "").trim() || undefined,
    title: String(formData.get("title") ?? ""),
    targetMonth: String(formData.get("targetMonth") ?? ""),
    deadline: String(formData.get("deadline") ?? ""),
    status,
    options,
  };
}

export async function savePollAction(
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const denied = await requireAdminAction();
  if (denied) return { error: denied };

  const result = await upsertPoll(pollFromForm(formData));
  if (result.error) return { error: result.error };
  revalidateReadingGroup();
  return { ok: true };
}

export async function closePollAction(formData: FormData) {
  const denied = await requireAdminAction();
  if (denied) return;
  const pollId = String(formData.get("pollId") ?? "");
  if (!pollId) return;
  await closePoll(pollId);
  revalidateReadingGroup();
}

export async function assignPollWinnerAction(
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const denied = await requireAdminAction();
  if (denied) return { error: denied };

  const result = await applyPollWinner({
    pollId: String(formData.get("pollId") ?? ""),
    optionId: String(formData.get("optionId") ?? "").trim() || undefined,
  });
  if (result.error) return { error: result.error };
  revalidateReadingGroup();
  return { ok: true };
}

export async function votePollAction(
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const denied = await requireAdminAction();
  if (denied) return { error: "Log in to vote." };

  const pollId = String(formData.get("pollId") ?? "");
  const optionIds = formData.getAll("optionId").map((v) => String(v));
  const ranking = optionIds
    .map((optionId) => ({
      optionId,
      rank: Number(formData.get(`rank_${optionId}`)),
    }))
    .filter((row) => Number.isInteger(row.rank) && row.rank >= 1)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => row.optionId);

  const voterKey = await getOrCreateVoterKey();
  const result = await castVote({ pollId, voterKey, ranking });
  if (result.error) return { error: result.error };
  revalidateReadingGroup();
  return { ok: true };
}
