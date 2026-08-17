import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { LoginForm } from "@/components/reading-group/LoginForm";
import { PollResultsPanel } from "@/components/reading-group/PollResults";
import { PollVoteForm } from "@/components/reading-group/PollVoteForm";
import { ScheduleTable } from "@/components/reading-group/ScheduleTable";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import {
  activePoll,
  loadReadingGroup,
  tallyPoll,
  upcomingMeetings,
} from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "Reading Group Admin",
  description: "Manage the F3 Lincoln Reading Group calendar and book poll.",
};

export const dynamic = "force-dynamic";

export default async function AdminLandingPage() {
  const authed = await isReadingGroupAdmin();

  if (!authed) {
    return (
      <PageShell
        eyebrow="2nd F · Restricted"
        title="Admin Login"
        intro="Password-protected calendar and poll tools for the Reading Group."
      >
        <LoginForm />
      </PageShell>
    );
  }

  const data = await loadReadingGroup();
  const upcoming = upcomingMeetings(data);
  const poll = activePoll(data);
  const results = poll ? tallyPoll(poll) : null;

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Reading Group HQ"
      intro="Overview of the calendar, the live book vote, and shortcuts to manage both."
    >
      <AdminNav current="home" />

      <div className="space-y-8">
        <section className="card-panel p-5 sm:p-6">
          <p className="section-label">Schedule</p>
          <h2 className="mt-1 font-display text-xl font-bold uppercase text-white">
            Upcoming meetings
          </h2>
          <div className="mt-4">
            <ScheduleTable meetings={upcoming} empty="Nothing on the calendar. Add a meeting." />
          </div>
        </section>

        <section className="card-panel p-5 sm:p-6">
          {poll ? (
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
          ) : (
            <div>
              <p className="section-label">Book poll</p>
              <h2 className="mt-1 font-display text-xl font-bold uppercase text-white">
                No active poll
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                Create a poll and set it to Active so the pack can rank next month’s book.
              </p>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
