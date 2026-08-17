"use client";

import { useActionState, useMemo, useState } from "react";
import { savePollAction } from "@/app/2nd-f/admin/actions";
import { formatTargetMonth } from "@/lib/reading-group/dates";
import type { Poll, PollResults } from "@/lib/reading-group/types";
import { AssignWinner } from "./AssignWinner";
import { PollResultsPanel } from "./PollResults";

const EMPTY_OPTIONS = [
  { id: "", title: "", author: "" },
  { id: "", title: "", author: "" },
  { id: "", title: "", author: "" },
];

export function PollEditor({
  polls,
  resultsById,
}: {
  polls: Poll[];
  resultsById: Record<string, PollResults>;
}) {
  const sorted = useMemo(
    () =>
      [...polls].sort((a, b) => (b.targetMonth || b.id).localeCompare(a.targetMonth || a.id)),
    [polls]
  );
  const [selectedId, setSelectedId] = useState<string | "new">(sorted[0]?.id ?? "new");
  const selected = selectedId === "new" ? null : sorted.find((p) => p.id === selectedId) ?? null;
  const [optionCount, setOptionCount] = useState(() =>
    Math.min(5, Math.max(3, selected?.options.length ?? 3))
  );
  const [state, formAction, pending] = useActionState(savePollAction, undefined);

  function choose(id: string | "new") {
    setSelectedId(id);
    if (id === "new") {
      setOptionCount(3);
    } else {
      const poll = polls.find((p) => p.id === id);
      setOptionCount(Math.min(5, Math.max(3, poll?.options.length ?? 3)));
    }
  }

  const slots = Array.from({ length: optionCount }, (_, i) => selected?.options[i] ?? EMPTY_OPTIONS[i] ?? {
    id: "",
    title: "",
    author: "",
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold uppercase text-white">Polls</h2>
          <button
            type="button"
            className="btn btn-primary min-h-11 px-4 text-xs"
            onClick={() => choose("new")}
          >
            New poll
          </button>
        </div>
        {sorted.length === 0 ? (
          <p className="text-sm text-ink-dim">No polls yet.</p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((poll) => (
              <li key={poll.id}>
                <button
                  type="button"
                  onClick={() => choose(poll.id)}
                  className={`w-full rounded-md border px-4 py-3 text-left ${
                    selectedId === poll.id
                      ? "border-f3-red bg-gloom-deep"
                      : "border-gloom-border bg-gloom hover:border-f3-red/50"
                  }`}
                >
                  <p className="font-medium text-white">{poll.title}</p>
                  <p className="mt-0.5 text-xs uppercase tracking-wide text-ink-dim">
                    {poll.status}
                    {poll.targetMonth ? ` · ${formatTargetMonth(poll.targetMonth)}` : ""}
                    {` · ${poll.votes.length} vote${poll.votes.length === 1 ? "" : "s"}`}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-6">
        <div className="card-panel p-5 sm:p-6">
          <p className="section-label">{selected ? "Edit poll" : "Create poll"}</p>
          <h2 className="mt-1 font-display text-lg font-bold uppercase text-white">
            {selected ? selected.title : "New book vote"}
          </h2>

          <form action={formAction} className="mt-5 space-y-4" key={selected?.id ?? "new"}>
            {selected ? <input type="hidden" name="id" value={selected.id} /> : null}

            <div>
              <label
                htmlFor="title"
                className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
              >
                Poll title
              </label>
              <input
                id="title"
                name="title"
                required
                className="field-input"
                defaultValue={selected?.title ?? ""}
                placeholder="September Book Vote"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="targetMonth"
                  className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
                >
                  Assigned month
                </label>
                <input
                  id="targetMonth"
                  name="targetMonth"
                  type="month"
                  required
                  className="field-input"
                  defaultValue={selected?.targetMonth ?? ""}
                />
              </div>
              <div>
                <label
                  htmlFor="deadline"
                  className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
                >
                  Deadline (optional)
                </label>
                <input
                  id="deadline"
                  name="deadline"
                  type="date"
                  className="field-input"
                  defaultValue={selected?.deadline ?? ""}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="status"
                className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
              >
                Status
              </label>
              <select
                id="status"
                name="status"
                className="field-input"
                defaultValue={selected?.status ?? "draft"}
              >
                <option value="draft">Draft</option>
                <option value="active">Active (open for voting)</option>
                <option value="closed">Closed</option>
              </select>
              <p className="mt-1 text-xs text-ink-dim">
                An active poll shows on that month’s public page until you close it and assign
                the winner. Activating this poll closes any other open poll.
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-display text-xs font-bold uppercase tracking-wide text-ink-dim">
                  Book options (3–5)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost min-h-9 px-3 text-xs"
                    disabled={optionCount >= 5}
                    onClick={() => setOptionCount((n) => Math.min(5, n + 1))}
                  >
                    Add option
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost min-h-9 px-3 text-xs"
                    disabled={optionCount <= 3}
                    onClick={() => setOptionCount((n) => Math.max(3, n - 1))}
                  >
                    Remove last
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {slots.map((opt, i) => (
                  <div key={`${selected?.id ?? "new"}-${i}`} className="grid gap-2 sm:grid-cols-2">
                    <input type="hidden" name={`optionId_${i}`} defaultValue={opt?.id ?? ""} />
                    <input
                      name={`optionTitle_${i}`}
                      className="field-input"
                      placeholder={`Book ${i + 1} title`}
                      defaultValue={opt?.title ?? ""}
                      required={i < 3}
                    />
                    <input
                      name={`optionAuthor_${i}`}
                      className="field-input"
                      placeholder="Author"
                      defaultValue={opt?.author ?? ""}
                    />
                  </div>
                ))}
              </div>
            </div>

            {state?.error ? (
              <p className="text-sm text-f3-red" role="alert">
                {state.error}
              </p>
            ) : null}
            {state?.ok ? (
              <p className="text-sm text-ink-muted" role="status">
                Poll saved.
              </p>
            ) : null}

            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Saving…" : selected ? "Update poll" : "Create poll"}
            </button>
          </form>
        </div>

        {selected ? (
          <div className="card-panel p-5 sm:p-6">
            <p className="section-label">Results</p>
            <h3 className="mt-1 font-display text-lg font-bold uppercase text-white">
              Ranking tally
            </h3>
            <div className="mt-4">
              <PollResultsPanel results={resultsById[selected.id] ?? { voteCount: 0, tallies: [] }} />
            </div>
            <AssignWinner
              poll={selected}
              results={resultsById[selected.id] ?? { voteCount: 0, tallies: [] }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
