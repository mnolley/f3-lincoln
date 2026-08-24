import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { MonthHighlight } from "@/components/reading-group/MonthHighlight";
import { ScheduleTable } from "@/components/reading-group/ScheduleTable";
import { PastBooksTable } from "@/components/reading-group/PastBooksTable";
import {
  featuredDisplay,
  loadReadingGroup,
  pastDisplays,
  upcomingDisplays,
} from "@/lib/reading-group/store";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { fetchSlackUserDirectory, type PaxPhotoMap } from "@/lib/slack/users";

export const metadata: Metadata = {
  title: "2nd F Reading Group",
  description:
    "F3 Lincoln Reading Group — this month’s book, upcoming meetings, and fellowship off the asphalt.",
};

export const dynamic = "force-dynamic";

async function loadPaxPhotos(): Promise<PaxPhotoMap> {
  const token = process.env.SLACK_BOT_TOKEN?.trim();
  if (!token) return new Map();
  const { photosByName } = await fetchSlackUserDirectory(token);
  return photosByName;
}

export default async function ReadingGroupPage() {
  const data = await loadReadingGroup();
  const featured = featuredDisplay(data);
  const upcoming = upcomingDisplays(data);
  const past = pastDisplays(data);
  const paxPhotos = await loadPaxPhotos();
  const canVote = await isReadingGroupAdmin();

  return (
    <PageShell
      eyebrow="2nd F · Fellowship"
      title="Reading Group"
      intro="Once a month the pack sits down with a book instead of a coupon. Same men. Same honesty. Slightly better lighting."
      introWide
    >
      <div className="space-y-12">
        <div className="prose-gloom">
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

        <MonthHighlight display={featured} paxPhotos={paxPhotos} canVote={canVote} />

        <section>
          <p className="section-label">Calendar</p>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase text-white">
            Upcoming schedule
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Future months, votes, and who is Q&apos;ing the discussion. Meetup details live in
            Slack.
          </p>
          <div className="card-panel mt-5">
            <ScheduleTable
              rows={upcoming}
              empty="No additional months on the board yet."
              paxPhotos={paxPhotos}
            />
          </div>
        </section>

        <section>
          <p className="section-label">Archive</p>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase text-white">
            Past books
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            What the pack has already read. Newest completed month first.
          </p>
          <div className="card-panel mt-5">
            <PastBooksTable rows={past} paxPhotos={paxPhotos} />
          </div>
        </section>

        <p className="text-center text-sm text-ink-dim">
          <Link href="/2nd-f/admin" className="underline-offset-2 hover:text-ink-muted hover:underline">
            Admin — manage calendar &amp; poll
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
