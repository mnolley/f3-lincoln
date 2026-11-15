import { BookQ } from "@/components/reading-group/BookQ";
import { CoverImage } from "@/components/reading-group/CoverImage";
import { formatTargetMonth } from "@/lib/reading-group/dates";
import type { MonthDisplay } from "@/lib/reading-group/types";
import { photoForPaxName, type PaxPhotoMap } from "@/lib/slack/users";

export function PastBooksTable({
  rows,
  paxPhotos,
}: {
  rows: MonthDisplay[];
  paxPhotos?: PaxPhotoMap;
}) {
  if (!rows.length) {
    return <p className="text-sm text-ink-dim">No past books on the list yet.</p>;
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
              <td className="px-3 py-3 align-top text-ink">{formatTargetMonth(row.month)}</td>
              <td className="px-3 py-3 align-top">
                <div className="flex items-start gap-3">
                  {row.meeting?.coverImage ? (
                    <CoverImage
                      src={row.meeting.coverImage}
                      alt={`Cover of ${row.meeting.bookTitle || "this book"}`}
                      className="h-16 w-auto shrink-0 rounded-sm shadow shadow-black/40"
                    />
                  ) : null}
                  <div>
                    <div className="font-medium text-white">{row.meeting?.bookTitle || "—"}</div>
                    {row.meeting?.bookAuthor ? (
                      <div className="text-xs text-ink-dim">{row.meeting.bookAuthor}</div>
                    ) : null}
                  </div>
                </div>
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
