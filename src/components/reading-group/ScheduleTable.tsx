import { formatMeetingWhen } from "@/lib/reading-group/dates";
import type { Meeting } from "@/lib/reading-group/types";

export function ScheduleTable({
  meetings,
  empty = "No upcoming meetings yet.",
  showLocation = false,
}: {
  meetings: Meeting[];
  empty?: string;
  showLocation?: boolean;
}) {
  if (!meetings.length) {
    return <p className="text-sm text-ink-dim">{empty}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-sm ${showLocation ? "min-w-[36rem]" : "min-w-[28rem]"}`}>
        <thead>
          <tr className="border-b border-gloom-border font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-dim">
            <th className="px-3 py-3">Month</th>
            <th className="px-3 py-3">Book</th>
            {showLocation ? <th className="px-3 py-3">Location</th> : null}
            <th className="px-3 py-3">Book Q</th>
          </tr>
        </thead>
        <tbody>
          {meetings.map((meeting) => (
            <tr key={meeting.id} className="border-b border-gloom-border/70 last:border-0">
              <td className="px-3 py-3 align-top text-ink">
                {formatMeetingWhen(meeting, "short")}
                {meeting.isFeatured ? (
                  <span className="mt-1 block font-display text-[10px] font-bold uppercase tracking-wide text-f3-red">
                    This month
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-3 align-top">
                <div className="font-medium text-white">{meeting.bookTitle || "Book TBD"}</div>
                {meeting.bookAuthor ? (
                  <div className="text-xs text-ink-dim">{meeting.bookAuthor}</div>
                ) : null}
              </td>
              {showLocation ? (
                <td className="px-3 py-3 align-top text-ink-muted">{meeting.location || "—"}</td>
              ) : null}
              <td className="px-3 py-3 align-top text-ink-muted">{meeting.bookQ || "TBD"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
