"use client";

import { useState } from "react";
import { deleteMeetingAction } from "@/app/2nd-f/admin/actions";
import { formatMeetingWhen } from "@/lib/reading-group/dates";
import type { Meeting } from "@/lib/reading-group/types";
import { MeetingForm } from "./MeetingForm";

export function CalendarManager({ meetings }: { meetings: Meeting[] }) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const sorted = [...meetings].sort((a, b) => {
    const byMonth = a.month.localeCompare(b.month);
    if (byMonth) return byMonth;
    return (a.date || "9999").localeCompare(b.date || "9999");
  });
  const editing = editingId && editingId !== "new" ? meetings.find((m) => m.id === editingId) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold uppercase text-white">Monthly entries</h2>
          <button
            type="button"
            className="btn btn-primary min-h-11 px-4 text-xs"
            onClick={() => setEditingId("new")}
          >
            Add month
          </button>
        </div>

        {sorted.length === 0 ? (
          <p className="text-sm text-ink-dim">No months yet. Add the first one.</p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((meeting) => (
              <li key={meeting.id} className="card-panel p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-display text-[10px] font-bold uppercase tracking-wide text-f3-red">
                      {formatMeetingWhen(meeting, "short")}
                      {meeting.isFeatured ? " · Featured" : ""}
                    </p>
                    <p className="mt-1 font-medium text-white">
                      {meeting.bookTitle || "Book TBD"}
                    </p>
                    <p className="text-xs text-ink-dim">
                      {meeting.bookAuthor || "Unknown author"} · Q: {meeting.bookQ || "TBD"}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">{meeting.location}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-ghost min-h-10 px-3 text-xs"
                      onClick={() => setEditingId(meeting.id)}
                    >
                      Edit
                    </button>
                    <form action={deleteMeetingAction}>
                      <input type="hidden" name="id" value={meeting.id} />
                      <button
                        type="submit"
                        className="btn btn-ghost min-h-10 px-3 text-xs"
                        onClick={(e) => {
                          if (!confirm("Delete this meeting?")) e.preventDefault();
                        }}
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card-panel p-5 sm:p-6">
        <p className="section-label">{editingId === "new" || !editing ? "New" : "Edit"}</p>
        <h2 className="mt-1 font-display text-lg font-bold uppercase text-white">
          {editing ? "Update entry" : "Add a monthly entry"}
        </h2>
        <div className="mt-5">
          <MeetingForm
            key={editing?.id ?? "new"}
            meeting={editing}
            onSaved={() => setEditingId(null)}
          />
        </div>
      </div>
    </div>
  );
}
