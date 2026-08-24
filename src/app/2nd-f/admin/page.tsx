import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { LoginForm } from "@/components/reading-group/LoginForm";
import { ScheduleBoard } from "@/components/reading-group/ScheduleBoard";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { adminScheduleDisplays, loadReadingGroup, tallyPoll } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "Reading Group Schedule",
  description: "Manage the F3 Lincoln Reading Group monthly schedule and post poll winners.",
};

export const dynamic = "force-dynamic";

export default async function AdminSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const authed = await isReadingGroupAdmin();
  const params = await searchParams;
  const next =
    params.next &&
    (params.next === "/2nd-f/admin" || params.next.startsWith("/2nd-f/admin/")) &&
    !params.next.includes("://")
      ? params.next
      : undefined;

  if (!authed) {
    return (
      <PageShell
        eyebrow="2nd F · Restricted"
        title="Log in to vote"
        intro="Enter the Gloom password to rank the books or manage the Reading Group."
      >
        <LoginForm
          error={params.error === "1" ? "Wrong password. Try again, HIM." : undefined}
          next={next}
        />
      </PageShell>
    );
  }

  const data = await loadReadingGroup();
  const rows = adminScheduleDisplays(data);
  const resultsById = Object.fromEntries(data.polls.map((p) => [p.id, tallyPoll(p)]));

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Schedule"
      intro="Each month shows its poll while voting is open. Closing a poll selects the top-scoring book for that month (you can still override)."
    >
      <AdminNav current="schedule" />
      <ScheduleBoard rows={rows} resultsById={resultsById} />
    </PageShell>
  );
}
