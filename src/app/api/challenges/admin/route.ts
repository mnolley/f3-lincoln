import { NextResponse } from "next/server";
import { challengeFromForm, withMessage } from "@/lib/challenges/form";
import { postDraftToSlack } from "@/lib/challenges/slack-post";
import type { ChallengeStatus } from "@/lib/challenges/types";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { deleteTestData, saveChallenge, setChallengeStatus } from "@/lib/storage/challenges";

export const dynamic = "force-dynamic";

const ADMIN_PATH = "/2nd-f/admin/challenges";

function go(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

/** Admin actions for challenges. Requires the Reading Group admin cookie. */
export async function POST(request: Request) {
  if (!(await isReadingGroupAdmin())) {
    return go(request, `/2nd-f/admin?next=${encodeURIComponent(ADMIN_PATH)}`);
  }
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "save") {
    const parsed = challengeFromForm(form);
    if (parsed.error !== undefined) {
      const id = String(form.get("id") ?? "");
      const path = id ? `${ADMIN_PATH}?edit=${encodeURIComponent(id)}` : `${ADMIN_PATH}?edit=new`;
      return go(request, withMessage(path, "error", parsed.error));
    }
    const result = await saveChallenge(parsed.input);
    if (result.error) return go(request, withMessage(ADMIN_PATH, "error", result.error));
    return go(request, withMessage(ADMIN_PATH, "ok", `Saved "${parsed.input.name}".`));
  }

  if (intent === "status") {
    const status = String(form.get("status") ?? "") as ChallengeStatus;
    if (!["draft", "active", "closed"].includes(status)) return go(request, ADMIN_PATH);
    const id = String(form.get("id") ?? "");
    const result = await setChallengeStatus(id, status);
    if (result.error) return go(request, withMessage(ADMIN_PATH, "error", result.error));
    return go(request, withMessage(ADMIN_PATH, "ok", `Challenge is now ${status}.`));
  }

  if (intent === "delete-test-data") {
    const r = await deleteTestData();
    if (r.error) return go(request, withMessage(ADMIN_PATH, "error", r.error));
    return go(
      request,
      withMessage(
        ADMIN_PATH,
        "ok",
        `Deleted test data: ${r.challenges} challenges, ${r.participants} joins, ${r.entries} entries.`
      )
    );
  }

  if (intent === "post-slack") {
    const result = await postDraftToSlack(String(form.get("text") ?? ""));
    if (result.error) return go(request, withMessage(ADMIN_PATH, "error", result.error));
    return go(request, withMessage(ADMIN_PATH, "ok", "Posted to Slack."));
  }

  return go(request, ADMIN_PATH);
}
