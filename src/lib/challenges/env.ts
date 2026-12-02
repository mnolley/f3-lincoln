/**
 * Environment switches for challenges.
 *
 * - Anything that is not the production deployment (previews, local dev) writes
 *   rows with is_test = true and may only change rows that are already test rows.
 * - Production hides test rows.
 * - Slack posting stays off unless CHALLENGES_SLACK_POSTING is exactly "on".
 */

export function isProductionEnv(): boolean {
  return process.env.VERCEL_ENV === "production";
}

/** True for rows written from a preview or local build. */
export function writesAreTest(): boolean {
  return !isProductionEnv();
}

export function slackPostingEnabled(): boolean {
  return process.env.CHALLENGES_SLACK_POSTING?.trim().toLowerCase() === "on";
}

export function challengesSlackChannel(): string {
  return process.env.CHALLENGES_SLACK_CHANNEL_ID?.trim() ?? "";
}

export const SITE_URL = "https://f3lincoln.com";
