import Link from "next/link";
import { BookQ } from "@/components/reading-group/BookQ";
import { formatMeetingWhen, formatTargetMonth } from "@/lib/reading-group/dates";
import type { MonthDisplay } from "@/lib/reading-group/types";
import { photoForPaxName, type PaxPhotoMap } from "@/lib/slack/users";

export function ScheduleTable({
  rows,
  empty = "No upcoming months yet.",
  paxPhotos,
}: {
  rows: MonthDisplay[];
  empty?: string;
  paxPhotos?: PaxPhotoMap;
}) {
  if (!rows.length) {
    return <p className="text-sm text-ink-dim">{empty}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-left text-sm">
        <thead>
          <tr className="border-b border-gloom-border font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-dim">
            <th className="px-3 py-3">Month</th>
            <th className="px-3 py-3">Book</th>
            <th className="px-3 py-3">Book Q</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.month} className="border-b border-gloom-border/70 last:border-0">
              <td className="px-3 py-3 align-top text-ink">
                {row.meeting
                  ? formatMeetingWhen(row.meeting, "short")
                  : formatTargetMonth(row.month)}
                {row.meeting?.isFeatured ? (
                  <span className="mt-1 block font-display text-[10px] font-bold uppercase tracking-wide text-f3-red">
                    This month
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-3 align-top">
                {row.poll?.status === "active" ? (
                  <>
                    <Link
                      href={`/2nd-f/reading-group/poll/${row.month}`}
                      className="font-medium text-white hover:underline"
                    >
                      {row.poll.title || "Book vote"}
                    </Link>
                    <div className="text-xs">
                      <Link
                        href={`/2nd-f/reading-group/poll/${row.month}`}
                        className="text-f3-red hover:underline"
                      >
                        Voting open →
                      </Link>
                    </div>
                  </>
                ) : row.poll?.status === "closed" && !row.poll.winnerOptionId ? (
                  <>
                    <Link
                      href={`/2nd-f/reading-group/poll/${row.month}`}
                      className="font-medium text-white hover:underline"
                    >
                      {row.poll.title || "Book vote"}
                    </Link>
                    <div className="text-xs text-ink-dim">Vote closed — winner TBD</div>
                  </>
                ) : (
                  <>
                    <div className="font-medium text-white">
                      {row.meeting?.bookTitle || "Book TBD"}
                    </div>
                    {row.meeting?.bookAuthor ? (
                      <div className="text-xs text-ink-dim">{row.meeting.bookAuthor}</div>
                    ) : null}
                  </>
                )}
              </td>
              <td className="px-3 py-3 align-top text-ink-muted">
                <BookQ
                  name={row.meeting?.bookQ || "TBD"}
                  photoUrl={
                    row.meeting?.bookQ
                      ? photoForPaxName(row.meeting.bookQ, paxPhotos ?? new Map())
                      : undefined
                  }
                  size="sm"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
