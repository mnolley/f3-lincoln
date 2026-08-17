import type { PollResults as PollResultsType } from "@/lib/reading-group/types";

export function PollResultsPanel({ results }: { results: PollResultsType }) {
  if (!results.voteCount) {
    return <p className="text-sm text-ink-dim">No votes yet.</p>;
  }

  const maxPoints = Math.max(...results.tallies.map((t) => t.bordaPoints), 1);

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        {results.voteCount} ranking{results.voteCount === 1 ? "" : "s"} · points use Borda
        (1st = {results.tallies.length} pts)
      </p>
      <ol className="space-y-3">
        {results.tallies.map((row, index) => (
          <li key={row.optionId}>
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <span className="mr-2 font-display text-xs font-bold text-f3-red">
                  #{index + 1}
                </span>
                <span className="font-medium text-white">{row.title}</span>
                {row.author ? (
                  <span className="ml-2 text-xs text-ink-dim">{row.author}</span>
                ) : null}
              </div>
              <div className="shrink-0 text-xs text-ink-dim">
                {row.bordaPoints} pts · {row.firstPlace} first-place
                {row.averageRank != null ? ` · avg ${row.averageRank.toFixed(1)}` : ""}
              </div>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gloom-deep">
              <div
                className="h-full bg-f3-red"
                style={{ width: `${(row.bordaPoints / maxPoints) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
