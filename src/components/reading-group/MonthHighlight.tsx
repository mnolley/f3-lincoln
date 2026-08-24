import Link from "next/link";
import { BookQ } from "@/components/reading-group/BookQ";
import { CoverImage } from "@/components/reading-group/CoverImage";
import { PollVoteForm } from "@/components/reading-group/PollVoteForm";
import { formatMeetingWhen, formatTargetMonth } from "@/lib/reading-group/dates";
import type { MonthDisplay } from "@/lib/reading-group/types";
import { photoForPaxName, type PaxPhotoMap } from "@/lib/slack/users";

export async function MonthHighlight({
  display,
  paxPhotos,
  canVote = false,
}: {
  display: MonthDisplay;
  paxPhotos?: PaxPhotoMap;
  canVote?: boolean;
}) {
  const { month, meeting, poll } = display;
  const monthLabel = formatTargetMonth(month);

  if (poll?.status === "active") {
    return (
      <section className="card-panel overflow-hidden border-f3-red/40 p-6 sm:p-8">
        <p className="section-label">{monthLabel} · Vote open</p>
        <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-white">
          {poll.title || "Pick next month’s book"}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Rankings: 1st=10 pts, 2nd=6, 3rd=4, 4th=3, 5th=2. The top score becomes the book
          for {monthLabel} when the poll closes. Log in to vote.
        </p>
        <div className="mt-6">
          {canVote ? (
            <PollVoteForm poll={poll} publicView />
          ) : (
            <>
              <ul className="space-y-2">
                {poll.options.map((option) => (
                  <li
                    key={option.id}
                    className="rounded-md border border-gloom-border bg-gloom-deep px-4 py-3"
                  >
                    <div className="font-medium text-white">{option.title}</div>
                    {option.author ? (
                      <div className="text-xs text-ink-dim">{option.author}</div>
                    ) : null}
                  </li>
                ))}
              </ul>
              <Link
                href={`/2nd-f/admin?next=${encodeURIComponent(`/2nd-f/reading-group/poll/${month}`)}`}
                className="btn btn-primary mt-6"
              >
                Log in to vote
              </Link>
            </>
          )}
        </div>
      </section>
    );
  }

  if (poll?.status === "closed" && !poll.winnerOptionId) {
    return (
      <section className="card-panel overflow-hidden border-f3-red/40 p-6 sm:p-8">
        <p className="section-label">{monthLabel} · Vote closed</p>
        <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-white">
          {poll.title || "Book vote"}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Voting is closed. The Book Q will assign the winner as the {monthLabel} book.
        </p>
        <ul className="mt-6 space-y-2">
          {poll.options.map((option) => (
            <li key={option.id} className="rounded-md border border-gloom-border bg-gloom-deep px-4 py-3">
              <div className="font-medium text-white">{option.title}</div>
              {option.author ? <div className="text-xs text-ink-dim">{option.author}</div> : null}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (!meeting && !poll) {
    return (
      <section className="card-panel p-6">
        <p className="section-label">This month’s book</p>
        <p className="mt-2 text-sm text-ink-muted">
          The next title is being queued. Check back soon — or ping the 2nd F Q in Slack.
        </p>
      </section>
    );
  }

  if (!meeting) return null;

  const cover = meeting.coverImage.trim();

  return (
    <section className="card-panel overflow-hidden border-f3-red/40">
      <div className="grid gap-0 lg:grid-cols-[220px_1fr]">
        <div className="flex items-center justify-center bg-gloom-panel p-6">
          {cover ? (
            <CoverImage
              src={cover}
              alt={meeting.bookTitle ? `Cover of ${meeting.bookTitle}` : "This month’s book"}
              className="h-64 w-auto max-w-full object-contain shadow-lg shadow-black/40"
            />
          ) : (
            <div className="flex h-64 w-44 items-center justify-center rounded bg-gloom font-display text-sm font-bold uppercase tracking-wide text-ink-dim">
              {monthLabel}
            </div>
          )}
        </div>
        <div className="p-6 sm:p-8">
          <p className="section-label">This month’s book</p>
          <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-white">
            {meeting.bookTitle || "Book TBD"}
          </h2>
          {meeting.bookAuthor ? (
            <p className="mt-1 text-lg text-ink-muted">{meeting.bookAuthor}</p>
          ) : null}

          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded bg-gloom-deep p-3">
              <dt className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-f3-red">
                When
              </dt>
              <dd className="mt-1 text-sm text-ink">{formatMeetingWhen(meeting)}</dd>
            </div>
            <div className="rounded bg-gloom-deep p-3">
              <dt className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-f3-red">
                Book Q
              </dt>
              <dd className="mt-1 text-sm text-ink">
                <BookQ
                  name={meeting.bookQ || "TBD"}
                  photoUrl={
                    meeting.bookQ ? photoForPaxName(meeting.bookQ, paxPhotos ?? new Map()) : undefined
                  }
                />
              </dd>
            </div>
          </dl>

          {meeting.background ? (
            <p className="mt-6 text-sm leading-relaxed text-ink-muted">{meeting.background}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
