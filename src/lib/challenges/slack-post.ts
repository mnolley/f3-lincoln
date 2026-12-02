import { challengesSlackChannel, slackPostingEnabled } from "./env";

/**
 * Post an admin-reviewed draft to Slack.
 *
 * Kill switch: does nothing unless CHALLENGES_SLACK_POSTING=on, and also needs
 * CHALLENGES_SLACK_CHANNEL_ID plus SLACK_BOT_TOKEN (with chat:write). None of
 * these are set by default, so nothing can post from a preview.
 */
export async function postDraftToSlack(text: string): Promise<{ ok?: boolean; error?: string }> {
  if (!slackPostingEnabled()) {
    return {
      error: "Slack posting is off (CHALLENGES_SLACK_POSTING is not on). Copy the text and post it yourself.",
    };
  }
  const channel = challengesSlackChannel();
  const token = process.env.SLACK_BOT_TOKEN?.trim();
  if (!channel || !token) {
    return { error: "Slack posting needs CHALLENGES_SLACK_CHANNEL_ID and SLACK_BOT_TOKEN." };
  }
  if (!text.trim()) return { error: "Draft is empty." };
  try {
    const res = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ channel, text, unfurl_links: false }),
      signal: AbortSignal.timeout(10000),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!json.ok) return { error: `Slack said: ${json.error ?? res.status}` };
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Slack post failed" };
  }
}
