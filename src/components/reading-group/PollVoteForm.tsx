"use client";

import { useActionState, useMemo, useState } from "react";
import { votePollAction } from "@/app/2nd-f/admin/actions";
import { formatTargetMonth } from "@/lib/reading-group/dates";
import type { Poll } from "@/lib/reading-group/types";

export function PollVoteForm({
  poll,
  publicView = false,
}: {
  poll: Poll;
  publicView?: boolean;
}) {
  const [state, formAction, pending] = useActionState(votePollAction, undefined);
  const [ranks, setRanks] = useState<Record<string, string>>({});

  const used = useMemo(() => new Set(Object.values(ranks).filter(Boolean)), [ranks]);
  const choices = poll.options.map((_, i) => String(i + 1));

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="pollId" value={poll.id} />
      <div>
        {publicView ? null : (
          <>
            <p className="section-label">Active poll</p>
            <h3 className="mt-1 font-display text-xl font-bold uppercase text-white">{poll.title}</h3>
            <p className="mt-1 text-sm text-ink-dim">
              {poll.targetMonth ? `Month: ${formatTargetMonth(poll.targetMonth)}` : null}
              {poll.deadline ? ` · Deadline ${poll.deadline}` : null}
            </p>
          </>
        )}
        <p className={`${publicView ? "" : "mt-2"} text-sm text-ink-muted`}>
          Rank every book. <strong className="text-ink">1</strong> is your top choice.
        </p>
      </div>

      <ul className="space-y-3">
        {poll.options.map((option) => (
          <li
            key={option.id}
            className="flex flex-col gap-2 rounded-md border border-gloom-border bg-gloom-deep p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <input type="hidden" name="optionId" value={option.id} />
            <div>
              <div className="font-medium text-white">{option.title}</div>
              {option.author ? <div className="text-xs text-ink-dim">{option.author}</div> : null}
            </div>
            <label className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wide text-ink-dim">
              Rank
              <select
                name={`rank_${option.id}`}
                className="field-input min-h-11 w-24"
                required
                value={ranks[option.id] ?? ""}
                onChange={(e) =>
                  setRanks((prev) => ({ ...prev, [option.id]: e.target.value }))
                }
              >
                <option value="">—</option>
                {choices.map((n) => (
                  <option
                    key={n}
                    value={n}
                    disabled={used.has(n) && ranks[option.id] !== n}
                  >
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>

      {state?.error ? (
        <p className="text-sm text-f3-red" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-sm text-ink-muted" role="status">
          Vote saved. You can change your ranking and submit again.
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Submit ranking"}
      </button>
    </form>
  );
}
