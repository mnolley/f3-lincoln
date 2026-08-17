"use client";

import { useActionState } from "react";
import { assignPollWinnerAction } from "@/app/2nd-f/admin/actions";
import { formatTargetMonth } from "@/lib/reading-group/dates";
import type { Poll, PollResults } from "@/lib/reading-group/types";

export function AssignWinner({ poll, results }: { poll: Poll; results: PollResults }) {
  const [state, formAction, pending] = useActionState(assignPollWinnerAction, undefined);
  const top = results.tallies[0];

  if (poll.winnerOptionId) {
    const winner = poll.options.find((o) => o.id === poll.winnerOptionId);
    return (
      <p className="text-sm text-ink-muted">
        Winner assigned
        {winner ? `: ${winner.title}` : ""}{" "}
        {poll.targetMonth ? `for ${formatTargetMonth(poll.targetMonth)}` : ""}.
      </p>
    );
  }

  if (poll.status === "active") {
    return (
      <p className="text-xs text-ink-dim">
        Close the poll, then assign the winner as the {formatTargetMonth(poll.targetMonth)} book.
      </p>
    );
  }

  if (!top) {
    return <p className="text-xs text-ink-dim">No votes yet — pick a book below to assign.</p>;
  }

  return (
    <form action={formAction} className="mt-4 space-y-3 border-t border-gloom-border pt-4">
      <input type="hidden" name="pollId" value={poll.id} />
      <p className="font-display text-xs font-bold uppercase tracking-wide text-ink-dim">
        Assign winner to {formatTargetMonth(poll.targetMonth)}
      </p>
      <select
        name="optionId"
        className="field-input"
        defaultValue={top.optionId}
      >
        {poll.options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.title}
            {option.author ? ` — ${option.author}` : ""}
          </option>
        ))}
      </select>
      {state?.error ? (
        <p className="text-sm text-f3-red" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-sm text-ink-muted" role="status">
          Winner saved as the book for that month.
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Assigning…" : "Assign as month’s book"}
      </button>
    </form>
  );
}
