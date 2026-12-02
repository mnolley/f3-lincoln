import { isYmd } from "./periods";
import {
  PERIODS,
  STATUSES,
  UNITS,
  type ChallengePeriod,
  type ChallengeStatus,
  type ChallengeUnit,
} from "./types";
import type { ChallengeInput } from "@/lib/storage/challenges";

export const MAX_AMOUNT = 100000;

function str(form: FormData, key: string, max = 2000): string {
  return String(form.get(key) ?? "").trim().slice(0, max);
}

export function parseAmount(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT) return null;
  return Math.round(n * 100) / 100;
}

export function challengeFromForm(
  form: FormData
): { input: ChallengeInput; error?: undefined } | { input?: undefined; error: string } {
  const name = str(form, "name", 120);
  const unit = str(form, "unit") as ChallengeUnit;
  const period = str(form, "period") as ChallengePeriod;
  const status = str(form, "status") as ChallengeStatus;
  const startDate = str(form, "startDate");
  const endDate = str(form, "endDate");
  const target = parseAmount(str(form, "target"));

  if (!name) return { error: "Give the challenge a name." };
  if (!UNITS.includes(unit)) return { error: "Pick a unit." };
  if (!PERIODS.includes(period)) return { error: "Pick a period." };
  if (!STATUSES.includes(status)) return { error: "Pick a status." };
  if (target === null) return { error: "Target must be a number above 0." };
  if (!isYmd(startDate)) return { error: "Start date is required." };
  if (endDate && !isYmd(endDate)) return { error: "End date is not a valid date." };
  if (endDate && endDate < startDate) return { error: "End date is before the start date." };
  if (period === "custom" && !endDate) return { error: "A custom range needs an end date." };

  return {
    input: {
      id: str(form, "id") || undefined,
      name,
      description: str(form, "description", 2000),
      exercise: str(form, "exercise", 80),
      unit,
      target,
      period,
      startDate,
      endDate,
      status,
      createdBy: str(form, "createdBy", 60),
    },
  };
}

/** Redirect targets are limited to challenge pages. */
export function safeChallengePath(raw: string, fallback: string): string {
  if (raw.startsWith("//") || raw.includes("://") || raw.includes("\\")) return fallback;
  if (raw === "/challenges" || /^\/challenges\/[A-Za-z0-9-]+$/.test(raw)) return raw;
  if (raw === "/2nd-f/admin/challenges") return raw;
  return fallback;
}

export function withMessage(path: string, kind: "ok" | "error", message: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}${kind}=${encodeURIComponent(message.slice(0, 200))}`;
}
