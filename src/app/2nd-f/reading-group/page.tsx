import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { MonthHighlight } from "@/components/reading-group/MonthHighlight";
import { ScheduleTable } from "@/components/reading-group/ScheduleTable";
import { SlackCta } from "@/components/SlackCta";
import { featuredDisplay, loadReadingGroup, upcomingDisplays } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "2nd F Reading Group",
  description:
    "F3 Lincoln Reading Group — this month’s book, upcoming meetings, and fellowship off the asphalt.",
};

export const dynamic = "force-dynamic";

export default async function ReadingGroupPage() {
  const data = await loadReadingGroup();
  const featured = featuredDisplay(data);
  const upcoming = upcomingDisplays(data);

  return (
    <PageShell
      eyebrow="2nd F · Fellowship"
      title="Reading Group"
      intro="Once a month the pack sits down with a book instead of a coupon. Same men. Same honesty. Slightly better lighting."
    >
      <div className="space-y-12">
        <div className="prose-gloom max-w-3xl">
          <p>
            The F3 Lincoln Reading Group is a 2nd F gathering for HIMs who want more than the
            beatdown. We pick a book, give it a month, then meet to talk about what landed — as
            husbands, fathers, leaders, and teammates.
          </p>
          <p>
            No homework grade. No lecture. Show up having read what you could, bring a thought or
            a question, and leave the rest of the pack better than you found them.
          </p>
        </div>

        <MonthHighlight display={featured} />

        <section>
          <p className="section-label">Calendar</p>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase text-white">
            Upcoming schedule
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Future months, votes, and who is Q&apos;ing the discussion. Meetup details live in
            Slack.
          </p>
          <div className="card-panel mt-5">
            <ScheduleTable rows={upcoming} empty="No additional months on the board yet." />
          </div>
        </section>

        <SlackCta
          label="Talk books in Slack"
          description="Pre-reads, meetup details, and the next book vote live with the rest of the pack. Ask for the 2nd F / reading-group channel after you join."
        />

        <p className="text-center text-sm text-ink-dim">
          <Link href="/2nd-f/admin" className="underline-offset-2 hover:text-ink-muted hover:underline">
            Admin — manage calendar &amp; poll
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
