export type ChallengeUnit = "reps" | "minutes" | "miles";
export type ChallengePeriod = "day" | "week" | "year" | "custom";
export type ChallengeStatus = "draft" | "active" | "closed";

export const UNITS: ChallengeUnit[] = ["reps", "minutes", "miles"];
export const PERIODS: ChallengePeriod[] = ["day", "week", "year", "custom"];
export const STATUSES: ChallengeStatus[] = ["draft", "active", "closed"];

export type Challenge = {
  id: string;
  name: string;
  description: string;
  exercise: string;
  unit: ChallengeUnit;
  /** Per period for day/week/year; one total for a custom range. */
  target: number;
  period: ChallengePeriod;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD, or "" when open-ended (not allowed for custom). */
  endDate: string;
  status: ChallengeStatus;
  createdBy: string;
  isTest: boolean;
};

export type Participant = {
  challengeId: string;
  memberKey: string;
  memberName: string;
  isTest: boolean;
};

export type Entry = {
  id: string;
  challengeId: string;
  memberKey: string;
  memberName: string;
  /** YYYY-MM-DD */
  entryDate: string;
  amount: number;
  note: string;
  isTest: boolean;
  createdAt: string;
};

export type DateWindow = { start: string; end: string };

export type LeaderboardRow = {
  rank: number;
  memberKey: string;
  memberName: string;
  /** Sum inside the current period window. */
  periodTotal: number;
  /** Percent of target for the current period (0+, may exceed 100). */
  percent: number;
  /** Sum across the whole challenge. */
  total: number;
  entryCount: number;
};
