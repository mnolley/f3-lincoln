export type Meeting = {
  id: string;
  /** YYYY-MM — the month this entry belongs to */
  month: string;
  /** YYYY-MM-DD, optional until the meetup date is set */
  date: string;
  bookTitle: string;
  bookAuthor: string;
  /** Fiction, Nonfiction, etc. */
  bookType: string;
  location: string;
  bookQ: string;
  background: string;
  coverImage: string;
  isFeatured: boolean;
  /** When true, this month is in the public archive (Past books). */
  isComplete: boolean;
};

export type PollOption = {
  id: string;
  title: string;
  author: string;
};

export type PollStatus = "draft" | "active" | "closed";

/** One ballot. `ranking` is option ids in preference order (index 0 = 1st choice). */
export type PollVote = {
  ranking: string[];
  voterKey?: string;
};

export type Poll = {
  id: string;
  title: string;
  targetMonth: string;
  deadline: string;
  status: PollStatus;
  options: PollOption[];
  votes: PollVote[];
  /** Set when an admin assigns the winner as that month’s book. */
  winnerOptionId: string;
};

export type MonthDisplay = {
  month: string;
  meeting?: Meeting;
  /** Active poll, or a closed poll that has not been assigned yet. */
  poll?: Poll;
};

export type ReadingGroupData = {
  meetings: Meeting[];
  polls: Poll[];
};

export type MeetingInput = Omit<Meeting, "id"> & { id?: string };

export type PollInput = {
  id?: string;
  title: string;
  targetMonth: string;
  deadline: string;
  status: PollStatus;
  options: { id?: string; title: string; author: string }[];
};

export type OptionTally = {
  optionId: string;
  title: string;
  author: string;
  firstPlace: number;
  bordaPoints: number;
  rankSum: number;
  averageRank: number | null;
};

export type PollResults = {
  voteCount: number;
  tallies: OptionTally[];
};
