import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import {
  Flash,
  JoinButton,
  MemberBar,
  NamePicker,
  PaxLogin,
  ProgressBar,
  StatusBadge,
} from "@/components/challenges/ui";
import { currentMember, isPaxMember } from "@/lib/challenges/auth";
import { nameSuggestions } from "@/lib/challenges/names";
import {
  chicagoToday,
  currentWindow,
  formatAmount,
  formatWindow,
  goalText,
  percentOf,
  sumWindow,
} from "@/lib/challenges/periods";
import { loadActivity, loadChallenges, loadRosterNames } from "@/lib/storage/challenges";

export const metadata: Metadata = {
  title: "Challenges",
  description: "F3 Lincoln fitness challenges for the PAX.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PATH = "/challenges";

export default async function ChallengesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const shell = (children: React.ReactNode) => (
    <PageShell
      eyebrow="For the pack"
      title="Challenges"
      intro="Pick a challenge, hit Join, and log your reps. Honor system. Backfill a missed day any time inside the challenge."
    >
      <Flash ok={params.ok} error={params.error} />
      {children}
    </PageShell>
  );

  if (!(await isPaxMember())) return shell(<PaxLogin next={PATH} />);

  const member = await currentMember();
  const { challenges, error } = await loadChallenges({ includeDrafts: false });
  const ids = challenges.map((c) => c.id);
  const activity = await loadActivity(ids);
  const today = chicagoToday();

  let suggestions: string[] = [];
  if (!member) {
    suggestions = nameSuggestions(
      await loadRosterNames(),
      activity.participants.map((p) => p.memberName)
    );
  }

  const active = challenges.filter((c) => c.status === "active");
  const closed = challenges.filter((c) => c.status === "closed");

  return shell(
    <div className="space-y-8">
      {member ? (
        <MemberBar name={member.name} next={PATH} />
      ) : (
        <NamePicker next={PATH} suggestions={suggestions} />
      )}
      {error || activity.error ? <Flash error={error || activity.error} /> : null}

      <section>
        <h2 className="mb-4 font-display text-lg font-bold uppercase text-white">Active</h2>
        {active.length === 0 ? (
          <p className="text-sm text-ink-dim">No active challenges right now. Check back soon.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {active.map((c) => {
              const window = currentWindow(c, today);
              const joinedCount = activity.participants.filter((p) => p.challengeId === c.id).length;
              const joined =
                member && activity.participants.some((p) => p.challengeId === c.id && p.memberKey === member.key);
              const mine = member
                ? sumWindow(
                    activity.entries.filter((e) => e.challengeId === c.id && e.memberKey === member.key),
                    window
                  )
                : 0;
              const pct = percentOf(mine, c.target);
              return (
                <li key={c.id} className="card-panel flex flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/challenges/${c.id}`} className="font-display text-xl font-bold uppercase text-white hover:text-f3-red">
                      {c.name}
                    </Link>
                    <StatusBadge c={c} />
                  </div>
                  <p className="text-sm text-ink-muted">{goalText(c)}</p>
                  <p className="text-xs text-ink-dim">
                    {c.period === "custom" ? "Range" : "This period"}: {formatWindow(window, today)} · {joinedCount} PAX in
                  </p>
                  {joined ? (
                    <div className="space-y-1">
                      <ProgressBar percent={pct} />
                      <p className="text-xs text-ink-muted">
                        You: {formatAmount(mine)} of {formatAmount(c.target)} {c.unit} ({pct}%)
                      </p>
                    </div>
                  ) : null}
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Link href={`/challenges/${c.id}`} className="btn btn-ghost min-h-11 px-5 text-xs">
                      {joined ? "Log reps" : "View"}
                    </Link>
                    {member && !joined ? <JoinButton challengeId={c.id} next={PATH} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {closed.length > 0 ? (
        <section>
          <h2 className="mb-4 font-display text-lg font-bold uppercase text-white">Closed</h2>
          <ul className="space-y-2">
            {closed.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gloom-border bg-gloom px-4 py-3">
                <Link href={`/challenges/${c.id}`} className="font-medium text-white hover:text-f3-red">
                  {c.name}
                </Link>
                <span className="text-xs text-ink-dim">{goalText(c)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
