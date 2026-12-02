import Link from "next/link";
import {
  formatAmount,
  formatYmd,
} from "@/lib/challenges/periods";
import type { Challenge, Entry, LeaderboardRow } from "@/lib/challenges/types";

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`mb-6 rounded-md border px-4 py-3 text-sm ${
        error ? "border-f3-red/60 bg-f3-red/10 text-white" : "border-emerald-600/60 bg-emerald-600/10 text-white"
      }`}
    >
      {error || ok}
    </p>
  );
}

export function PaxLogin({ next }: { next: string }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="card-panel p-6 sm:p-8">
        <p className="section-label">Restricted</p>
        <h2 className="mt-2 font-display text-xl font-bold uppercase text-white">Enter the Gloom</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Challenges are for the pack. Enter the PAX password to join and log.
        </p>
        <form action="/api/challenges" method="post" className="mt-6 space-y-4">
          <input type="hidden" name="intent" value="login" />
          <input type="hidden" name="next" value={next} />
          <label htmlFor="pax-password" className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim">
            Password
          </label>
          <input
            id="pax-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="field-input"
            placeholder="•••••"
            required
          />
          <button type="submit" className="btn btn-primary w-full">
            Unlock
          </button>
        </form>
      </div>
    </div>
  );
}

export function NamePicker({
  next,
  suggestions,
  current,
}: {
  next: string;
  suggestions: string[];
  current?: string;
}) {
  return (
    <div className="card-panel p-5 sm:p-6">
      <p className="section-label">Who are you?</p>
      <p className="mt-2 text-sm text-ink-muted">
        Pick or type your F3 name. It is saved in this browser and used on the board. Honor system.
      </p>
      <form action="/api/challenges" method="post" className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input type="hidden" name="intent" value="set-name" />
        <input type="hidden" name="next" value={next} />
        <input
          name="name"
          list="pax-names"
          defaultValue={current}
          className="field-input sm:flex-1"
          placeholder="F3 name"
          autoComplete="off"
          aria-label="F3 name"
          required
        />
        <datalist id="pax-names">
          {suggestions.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <button type="submit" className="btn btn-primary">
          Save name
        </button>
      </form>
    </div>
  );
}

export function MemberBar({ name, next }: { name: string; next: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
      <span>
        Logging as <strong className="text-white">{name}</strong>
      </span>
      <div className="flex gap-2">
        <form action="/api/challenges" method="post">
          <input type="hidden" name="intent" value="clear-name" />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="btn btn-ghost min-h-10 px-3 text-xs">
            Not you?
          </button>
        </form>
        <form action="/api/challenges" method="post">
          <input type="hidden" name="intent" value="logout" />
          <button type="submit" className="btn btn-ghost min-h-10 px-3 text-xs">
            Lock
          </button>
        </form>
      </div>
    </div>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-gloom-deep" aria-hidden>
      <div className={`h-full ${percent >= 100 ? "bg-emerald-500" : "bg-f3-red"}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export function StatusBadge({ c }: { c: Pick<Challenge, "status" | "isTest"> }) {
  return (
    <span className="inline-flex gap-1">
      <span
        className={`rounded px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide ${
          c.status === "active"
            ? "bg-emerald-600/20 text-emerald-300"
            : c.status === "closed"
              ? "bg-gloom-deep text-ink-dim"
              : "bg-amber-500/20 text-amber-300"
        }`}
      >
        {c.status}
      </span>
      {c.isTest ? (
        <span className="rounded bg-sky-500/20 px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-sky-300">
          test
        </span>
      ) : null}
    </span>
  );
}

export function JoinButton({ challengeId, next }: { challengeId: string; next: string }) {
  return (
    <form action="/api/challenges" method="post">
      <input type="hidden" name="intent" value="join" />
      <input type="hidden" name="challengeId" value={challengeId} />
      <input type="hidden" name="next" value={next} />
      <button type="submit" className="btn btn-primary min-h-11 px-5 text-xs">
        Join
      </button>
    </form>
  );
}

export function LeaderboardTable({
  rows,
  unit,
  highlightKey,
  periodLabel,
}: {
  rows: LeaderboardRow[];
  unit: string;
  highlightKey?: string;
  periodLabel: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-ink-dim">Nobody has joined yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="font-display text-[11px] uppercase tracking-wide text-ink-dim">
          <tr>
            <th className="py-2 pr-3">#</th>
            <th className="py-2 pr-3">PAX</th>
            <th className="py-2 pr-3 text-right">{periodLabel}</th>
            <th className="py-2 pr-3 text-right">% of target</th>
            <th className="py-2 text-right">Challenge total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.memberKey}
              className={`border-t border-gloom-border ${r.memberKey === highlightKey ? "bg-f3-red/10" : ""}`}
            >
              <td className="py-2 pr-3 text-ink-dim">{r.rank}</td>
              <td className="py-2 pr-3 font-medium text-white">{r.memberName}</td>
              <td className="py-2 pr-3 text-right">
                {formatAmount(r.periodTotal)} <span className="text-ink-dim">{unit}</span>
              </td>
              <td className="py-2 pr-3 text-right">{r.percent}%</td>
              <td className="py-2 text-right text-ink-muted">{formatAmount(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EntryRow({
  entry,
  unit,
  canChange,
  editing,
  next,
  minDate,
  maxDate,
  today,
}: {
  entry: Entry;
  unit: string;
  canChange: boolean;
  editing: boolean;
  next: string;
  minDate: string;
  maxDate: string;
  today: string;
}) {
  if (editing) {
    return (
      <li className="rounded-md border border-f3-red/60 bg-gloom-deep p-3">
        <form action="/api/challenges" method="post" className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
          <input type="hidden" name="intent" value="edit" />
          <input type="hidden" name="entryId" value={entry.id} />
          <input type="hidden" name="next" value={next} />
          <label className="text-xs text-ink-dim">
            Date
            <input type="date" name="entryDate" defaultValue={entry.entryDate} min={minDate} max={maxDate} className="field-input mt-1" required />
          </label>
          <label className="text-xs text-ink-dim">
            Amount ({unit})
            <input type="number" name="amount" defaultValue={entry.amount} min="0.01" step="any" className="field-input mt-1" required />
          </label>
          <label className="text-xs text-ink-dim">
            Note
            <input name="note" defaultValue={entry.note} maxLength={200} className="field-input mt-1" />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary min-h-11 px-4 text-xs">
              Save
            </button>
            <Link href={next} className="btn btn-ghost min-h-11 px-4 text-xs">
              Cancel
            </Link>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gloom-border bg-gloom-deep px-3 py-2">
      <div className="text-sm">
        <span className="font-medium text-white">{entry.memberName}</span>{" "}
        <span className="text-ink-muted">
          {formatAmount(entry.amount)} {unit} on {formatYmd(entry.entryDate, today)}
        </span>
        {entry.note ? <span className="block text-xs text-ink-dim">{entry.note}</span> : null}
      </div>
      {canChange ? (
        <div className="flex gap-2">
          <Link href={`${next}?edit=${entry.id}#log`} className="btn btn-ghost min-h-9 px-3 text-xs">
            Edit
          </Link>
          <form action="/api/challenges" method="post">
            <input type="hidden" name="intent" value="delete" />
            <input type="hidden" name="entryId" value={entry.id} />
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="btn btn-ghost min-h-9 px-3 text-xs">
              Delete
            </button>
          </form>
        </div>
      ) : null}
    </li>
  );
}
