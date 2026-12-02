import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import {
  EntryRow,
  Flash,
  JoinButton,
  LeaderboardTable,
  MemberBar,
  NamePicker,
  PaxLogin,
  ProgressBar,
  StatusBadge,
} from "@/components/challenges/ui";
import { currentMember, isPaxMember } from "@/lib/challenges/auth";
import { nameSuggestions } from "@/lib/challenges/names";
import {
  buildLeaderboard,
  challengeWindow,
  chicagoToday,
  currentWindow,
  formatAmount,
  formatWindow,
  formatYmd,
  goalText,
  loggableWindow,
  percentOf,
  sumWindow,
} from "@/lib/challenges/periods";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { loadChallengeDetail, loadRosterNames } from "@/lib/storage/challenges";

export const metadata: Metadata = {
  title: "Challenge",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PERIOD_COLUMN = { day: "Today", week: "This week", year: "This year", custom: "Total" } as const;
const ENTRY_LIMIT = 100;

export default async function ChallengePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; edit?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const path = `/challenges/${id}`;

  if (!(await isPaxMember())) {
    return (
      <PageShell eyebrow="Challenges" title="Challenge">
        <Flash ok={query.ok} error={query.error} />
        <PaxLogin next={path} />
      </PageShell>
    );
  }

  const [{ challenge, participants, entries, error }, member, admin] = await Promise.all([
    loadChallengeDetail(id),
    currentMember(),
    isReadingGroupAdmin(),
  ]);

  if (error) {
    return (
      <PageShell eyebrow="Challenges" title="Challenge">
        <Flash error={error} />
      </PageShell>
    );
  }
  if (!challenge || (challenge.status === "draft" && !admin)) notFound();

  const today = chicagoToday();
  const window = currentWindow(challenge, today);
  const overall = challengeWindow(challenge, today);
  const board = buildLeaderboard(challenge, participants, entries, window, overall);
  const joined = member ? participants.some((p) => p.memberKey === member.key) : false;
  const mine = member ? entries.filter((e) => e.memberKey === member.key) : [];
  const myPeriod = sumWindow(mine, window);
  const pct = percentOf(myPeriod, challenge.target);
  const loggable = loggableWindow(challenge, today);
  const isActive = challenge.status === "active";
  const unit = challenge.unit === "reps" ? challenge.exercise || "reps" : challenge.unit;
  const suggestions = member
    ? []
    : nameSuggestions(await loadRosterNames(), participants.map((p) => p.memberName));

  return (
    <PageShell eyebrow="Challenge" title={challenge.name} intro={challenge.description || undefined}>
      <Flash ok={query.ok} error={query.error} />
      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
        <StatusBadge c={challenge} />
        <span>{goalText(challenge)}</span>
        <span className="text-ink-dim">
          · {formatYmd(challenge.startDate, today)}
          {challenge.endDate ? ` to ${formatYmd(challenge.endDate, today)}` : " onward"}
        </span>
        <Link href="/challenges" className="ml-auto text-xs text-ink-dim hover:text-white">
          All challenges
        </Link>
      </div>

      {member ? <MemberBar name={member.name} next={path} /> : <NamePicker next={path} suggestions={suggestions} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section id="log" className="card-panel space-y-4 p-5">
          <h2 className="font-display text-lg font-bold uppercase text-white">Your progress</h2>
          {member && joined ? (
            <>
              <div className="space-y-1">
                <ProgressBar percent={pct} />
                <p className="text-sm text-ink-muted">
                  {formatAmount(myPeriod)} of {formatAmount(challenge.target)} {unit} ({pct}%)
                  <span className="block text-xs text-ink-dim">
                    {challenge.period === "custom" ? "Whole challenge" : "Current period"}: {formatWindow(window, today)}
                  </span>
                </p>
              </div>
              {isActive && loggable ? (
                <form action="/api/challenges" method="post" className="grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="intent" value="log" />
                  <input type="hidden" name="challengeId" value={challenge.id} />
                  <input type="hidden" name="next" value={path} />
                  <label className="text-xs text-ink-dim">
                    Amount ({unit})
                    <input type="number" name="amount" min="0.01" step="any" inputMode="decimal" className="field-input mt-1" required />
                  </label>
                  <label className="text-xs text-ink-dim">
                    Date
                    <input
                      type="date"
                      name="entryDate"
                      defaultValue={loggable.end}
                      min={loggable.start}
                      max={loggable.end}
                      className="field-input mt-1"
                      required
                    />
                  </label>
                  <label className="text-xs text-ink-dim sm:col-span-2">
                    Note (optional)
                    <input name="note" maxLength={200} className="field-input mt-1" placeholder="Sparta, 3 sets of 25" />
                  </label>
                  <button type="submit" className="btn btn-primary sm:col-span-2">
                    Log it
                  </button>
                </form>
              ) : (
                <p className="text-sm text-ink-dim">
                  {isActive ? "Logging opens on the start date." : "This challenge is closed."}
                </p>
              )}
            </>
          ) : member && isActive ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-muted">Join to start logging.</p>
              <JoinButton challengeId={challenge.id} next={path} />
            </div>
          ) : (
            <p className="text-sm text-ink-dim">
              {member ? "This challenge is not open for joining." : "Save your F3 name above to join."}
            </p>
          )}
        </section>

        <section className="card-panel space-y-3 p-5">
          <h2 className="font-display text-lg font-bold uppercase text-white">Leaderboard</h2>
          <p className="text-xs text-ink-dim">
            Sorted by {PERIOD_COLUMN[challenge.period].toLowerCase()} ({formatWindow(window, today)}).
          </p>
          <LeaderboardTable
            rows={board}
            unit={unit}
            highlightKey={member?.key}
            periodLabel={PERIOD_COLUMN[challenge.period]}
          />
        </section>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold uppercase text-white">Recent logs</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-ink-dim">No logs yet.</p>
        ) : (
          <ul className="space-y-2">
            {entries.slice(0, ENTRY_LIMIT).map((e) => {
              const canChange = admin || (member?.key === e.memberKey && isActive);
              return (
                <EntryRow
                  key={e.id}
                  entry={e}
                  unit={unit}
                  canChange={canChange}
                  editing={canChange && query.edit === e.id}
                  next={path}
                  minDate={challenge.startDate}
                  maxDate={loggable?.end ?? challenge.startDate}
                  today={today}
                />
              );
            })}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
