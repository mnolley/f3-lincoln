import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { MonthHighlight } from "@/components/reading-group/MonthHighlight";
import { formatTargetMonth } from "@/lib/reading-group/dates";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { loadReadingGroup, monthDisplay } from "@/lib/reading-group/store";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ month: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month } = await params;
  const label = /^\d{4}-\d{2}$/.test(month) ? formatTargetMonth(month) : "Book vote";
  return {
    title: `${label} Book Vote`,
    description: `F3 Lincoln Reading Group poll for ${label}.`,
  };
}

export default async function MonthPollPage({ params }: Props) {
  const { month } = await params;
  if (!/^\d{4}-\d{2}$/.test(month)) notFound();

  const data = await loadReadingGroup();
  const display = monthDisplay(data, month);
  if (!display.poll || display.poll.status === "draft") notFound();
  const canVote = await isReadingGroupAdmin();

  return (
    <PageShell
      eyebrow="2nd F · Reading Group"
      title={display.poll.title || "Book vote"}
      intro={`Poll for ${formatTargetMonth(month)}. The pack can see the options here; log in with the Gloom password to rank them.`}
      introWide
    >
      <div className="space-y-8">
        <MonthHighlight display={display} canVote={canVote} />
        <p>
          <Link
            href="/2nd-f/reading-group"
            className="font-display text-xs font-bold uppercase tracking-wide text-f3-red hover:underline"
          >
            ← Back to Reading Group
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
