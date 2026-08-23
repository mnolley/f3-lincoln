"use client";

import { useState } from "react";
import {
  closePollAction,
  deleteMeetingAction,
  setMeetingCompleteAction,
} from "@/app/2nd-f/admin/actions";
import { currentYearMonth, formatMeetingWhen, formatTargetMonth } from "@/lib/reading-group/dates";
import type { MonthDisplay, PollResults } from "@/lib/reading-group/types";
import { AssignWinner } from "./AssignWinner";
import { MeetingForm } from "./MeetingForm";
import { PollResultsPanel } from "./PollResults";
import { PollVoteForm } from "./PollVoteForm";

export function ScheduleBoard({
  rows,
  resultsById,
}: {
  rows: MonthDisplay[];
  resultsById: Record<string, PollResults>;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const start = currentYearMonth();
  const upcoming = rows.filter((row) => !row.meeting?.isComplete && row.month >= start);
  const archived = rows.filter((row) => row.meeting?.isComplete || row.month < start);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold uppercase text-white">Monthly schedule</h2>
        <button
          type="button"
          className="btn btn-primary min-h-11 px-4 text-xs"
          onClick={() => {
            setAdding(true);
            setEditingId(null);
          }}
        >
          Add month
        </button>
      </div>

      {adding ? (
        <div className="card-panel p-5 sm:p-6">
          <p className="section-label">New</p>
          <h3 className="mt-1 font-display text-lg font-bold uppercase text-white">
            Add a monthly entry
          </h3>
          <div className="mt-5">
            <MeetingForm onSaved={() => setAdding(false)} />
          </div>
        </div>
      ) : null}

      {rows.length === 0 && !adding ? (
        <p className="text-sm text-ink-dim">
          No months yet. Add a month here, or set up a poll assigned to a month.
        </p>
      ) : null}

      {upcoming.length ? (
        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-f3-red">
          Upcoming
        </p>
      ) : null}
      <ul className="space-y-4">
        {upcoming.map((row) => renderRow(row))}
      </ul>

      {archived.length ? (
        <p className="pt-4 font-display text-xs font-bold uppercase tracking-[0.14em] text-ink-dim">
          Archive
        </p>
      ) : null}
      <ul className="space-y-4">
        {archived.map((row) => renderRow(row))}
      </ul>
    </div>
  );

  function renderRow(row: MonthDisplay) {
          const poll = row.poll;
          const meeting = row.meeting;
          const results = poll ? resultsById[poll.id] : undefined;
          const editing = meeting && editingId === meeting.id;

          return (
            <li key={row.month} className="card-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="section-label">
                    {formatTargetMonth(row.month)}
                    {meeting?.isFeatured ? " · Featured" : ""}
                    {meeting?.isComplete ? " · Archived" : ""}
                  </p>
                  {meeting?.date ? (
                    <p className="mt-1 text-sm text-ink-muted">{formatMeetingWhen(meeting)}</p>
                  ) : null}
                </div>
                {meeting ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-ghost min-h-10 px-3 text-xs"
                      onClick={() => {
                        setEditingId(editing ? null : meeting.id);
                        setAdding(false);
                      }}
                    >
                      {editing ? "Close" : "Edit / override"}
                    </button>
                    <form action={setMeetingCompleteAction}>
                      <input type="hidden" name="id" value={meeting.id} />
                      <input
                        type="hidden"
                        name="complete"
                        value={meeting.isComplete ? "0" : "1"}
                      />
                      <button
                        type="submit"
                        className="btn btn-ghost min-h-10 px-3 text-xs"
                        onClick={(e) => {
                          const msg = meeting.isComplete
                            ? "Restore this month to the upcoming schedule?"
                            : "Mark this month complete and move it to Past books?";
                          if (!confirm(msg)) e.preventDefault();
                        }}
                      >
                        {meeting.isComplete ? "Restore" : "Mark complete"}
                      </button>
                    </form>
                    <form action={deleteMeetingAction}>
                      <input type="hidden" name="id" value={meeting.id} />
                      <button
                        type="submit"
                        className="btn btn-ghost min-h-10 px-3 text-xs"
                        onClick={(e) => {
                          if (!confirm("Delete this month’s schedule entry?")) e.preventDefault();
                        }}
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>

              {poll?.status === "active" ? (
                <div className="mt-5 grid gap-8 lg:grid-cols-2">
                  <div>
                    <PollVoteForm poll={poll} />
                    <form action={closePollAction} className="mt-4">
                      <input type="hidden" name="pollId" value={poll.id} />
                      <button type="submit" className="btn btn-ghost min-h-10 px-4 text-xs">
                        Close poll
                      </button>
                    </form>
                  </div>
                  <div>
                    <p className="section-label">Live tally</p>
                    <div className="mt-3">
                      <PollResultsPanel results={results ?? { voteCount: 0, tallies: [] }} />
                    </div>
                  </div>
                </div>
              ) : null}

              {poll?.status === "closed" && !poll.winnerOptionId ? (
                <div className="mt-5 space-y-4">
                  <p className="text-sm text-ink-muted">
                    Voting is closed. Post the winner to this month, or pick a different book
                    from the poll (override).
                  </p>
                  <PollResultsPanel results={results ?? { voteCount: 0, tallies: [] }} />
                  <AssignWinner poll={poll} results={results ?? { voteCount: 0, tallies: [] }} />
                  <details className="pt-2">
                    <summary className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide text-ink-dim">
                      Override with a custom book
                    </summary>
                    <div className="mt-4">
                      <MeetingForm
                        key={`override-${row.month}`}
                        meeting={
                          meeting ?? {
                            id: "",
                            month: row.month,
                            date: "",
                            bookTitle: "",
                            bookAuthor: "",
                            bookType: "",
                            location: "",
                            bookQ: "",
                            background: "",
                            coverImage: "",
                            isFeatured: false,
                            isComplete: false,
                          }
                        }
                      />
                    </div>
                  </details>
                </div>
              ) : null}

              {(!poll || poll.winnerOptionId) && meeting && !editing ? (
                <div className="mt-4">
                  <p className="font-medium text-white">{meeting.bookTitle || "Book TBD"}</p>
                  {meeting.bookAuthor ? (
                    <p className="text-sm text-ink-dim">{meeting.bookAuthor}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-ink-muted">
                    Q: {meeting.bookQ || "TBD"}
                    {meeting.location ? ` · ${meeting.location}` : ""}
                  </p>
                </div>
              ) : null}

              {(!poll || poll.winnerOptionId) && !meeting ? (
                <p className="mt-4 text-sm text-ink-dim">No book posted for this month yet.</p>
              ) : null}

              {editing && meeting ? (
                <div className="mt-5 border-t border-gloom-border pt-5">
                  <MeetingForm
                    key={meeting.id}
                    meeting={meeting}
                    onSaved={() => setEditingId(null)}
                  />
                </div>
              ) : null}
            </li>
          );
  }
}
