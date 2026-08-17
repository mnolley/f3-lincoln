import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { CalendarManager } from "@/components/reading-group/CalendarManager";
import { LoginForm } from "@/components/reading-group/LoginForm";
import { PollEditor } from "@/components/reading-group/PollEditor";
import { PollResultsPanel } from "@/components/reading-group/PollResults";
import { PollVoteForm } from "@/components/reading-group/PollVoteForm";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { activePoll, loadReadingGroup, tallyPoll } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "Reading Group Admin",
  description: "Manage the F3 Lincoln Reading Group calendar and book poll.",
};

export const dynamic = "force-dynamic";

export default async function AdminLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const authed = await isReadingGroupAdmin();
  const params = await searchParams;

  if (!authed) {
    return (
      <PageShell
        eyebrow="2nd F · Restricted"
        title="Admin Login"
        intro="Password-protected tools to manage the Reading Group calendar and book poll."
      >
        <LoginForm
          error={
            params.error === "1" ? "Wrong password. Try again, HIM." : undefined
          }
        />
      </PageShell>
    );
  }

  const data = await loadReadingGroup();
  const poll = activePoll(data);
  const results = poll ? tallyPoll(poll) : null;
  const resultsById = Object.fromEntries(data.polls.map((p) => [p.id, tallyPoll(p)]));

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Manage Reading Group"
      intro="Assign each poll to a month. While it is open it shows on that month’s public page. After you close it, assign the winner as the book."
    >
      <AdminNav current="home" />

      <div className="space-y-12">
        <section id="calendar">
          <p className="section-label">Schedule</p>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase text-white">
            Calendar
          </h2>
          <p className="mt-2 mb-6 max-w-2xl text-sm text-ink-muted">
            Create, edit, or delete meetings. Check Featured to pin a meeting as This
            Month’s Book on the public page.
          </p>
          <CalendarManager meetings={data.meetings} />
        </section>

        <section id="poll">
          <p className="section-label">Book vote</p>
          <h2 className="mt-1 mb-6 font-display text-2xl font-bold uppercase text-white">
            Poll
          </h2>
          <PollEditor polls={data.polls} resultsById={resultsById} />
        </section>

        {poll ? (
          <section id="vote" className="card-panel p-5 sm:p-6">
            <div className="grid gap-8 lg:grid-cols-2">
              <PollVoteForm poll={poll} />
              <div>
                <p className="section-label">Results</p>
                <h3 className="mt-1 font-display text-xl font-bold uppercase text-white">
                  Live tally
                </h3>
                <div className="mt-4">
                  <PollResultsPanel results={results ?? { voteCount: 0, tallies: [] }} />
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </PageShell>
  );
}
