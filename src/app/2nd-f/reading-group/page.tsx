import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { CoverImage } from "@/components/reading-group/CoverImage";
import { ScheduleTable } from "@/components/reading-group/ScheduleTable";
import { SlackCta } from "@/components/SlackCta";
import { resolveCoverImage } from "@/lib/reading-group/covers";
import { formatMeetingWhen } from "@/lib/reading-group/dates";
import { featuredMeeting, loadReadingGroup, upcomingMeetings } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "2nd F Reading Group",
  description:
    "F3 Lincoln Reading Group — this month’s book, upcoming meetings, and fellowship off the asphalt.",
};

export const dynamic = "force-dynamic";

export default async function ReadingGroupPage() {
  const data = await loadReadingGroup();
  const featured = featuredMeeting(data);
  const upcoming = upcomingMeetings(data);
  const featuredCover = featured
    ? await resolveCoverImage(featured.bookTitle, featured.bookAuthor, featured.coverImage)
    : "";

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

        {featured ? (
          <section className="card-panel overflow-hidden border-f3-red/40">
            <div className="grid gap-0 lg:grid-cols-[220px_1fr]">
              <div className="flex items-center justify-center bg-gloom-panel p-6">
                {featuredCover ? (
                  <CoverImage
                    src={featuredCover}
                    alt={featured.bookTitle ? `Cover of ${featured.bookTitle}` : "This month’s book"}
                    className="h-64 w-auto max-w-full object-contain shadow-lg shadow-black/40"
                  />
                ) : (
                  <div className="flex h-64 w-44 items-center justify-center rounded bg-gloom font-display text-sm font-bold uppercase tracking-wide text-ink-dim">
                    This month
                  </div>
                )}
              </div>
              <div className="p-6 sm:p-8">
                <p className="section-label">This month’s book</p>
                <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-white">
                  {featured.bookTitle || "Book TBD"}
                </h2>
                {featured.bookAuthor ? (
                  <p className="mt-1 text-lg text-ink-muted">{featured.bookAuthor}</p>
                ) : null}

                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                  <Fact label="When" value={formatMeetingWhen(featured)} />
                  <Fact label="Book Q" value={featured.bookQ || "TBD"} />
                </dl>

                {featured.background ? (
                  <p className="mt-6 text-sm leading-relaxed text-ink-muted">{featured.background}</p>
                ) : null}
              </div>
            </div>
          </section>
        ) : (
          <section className="card-panel p-6">
            <p className="section-label">This month’s book</p>
            <p className="mt-2 text-sm text-ink-muted">
              The next title is being queued. Check back soon — or ping the 2nd F Q in Slack.
            </p>
          </section>
        )}

        <section>
          <p className="section-label">Calendar</p>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase text-white">
            Upcoming schedule
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Future meetings and who is Q&apos;ing the discussion. Details live in Slack if
            weather or life happens.
          </p>
          <div className="card-panel mt-5">
            <ScheduleTable
              meetings={upcoming}
              empty="No additional meetings on the board yet."
            />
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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-gloom-deep p-3">
      <dt className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-f3-red">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-ink">{value}</dd>
    </div>
  );
}
