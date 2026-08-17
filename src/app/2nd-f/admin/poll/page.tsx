import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { PollEditor } from "@/components/reading-group/PollEditor";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { loadReadingGroup, tallyPoll } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "Reading Group Poll",
  description: "Create or edit the F3 Lincoln Reading Group book vote.",
};

export const dynamic = "force-dynamic";

export default async function PollAdminPage() {
  if (!(await isReadingGroupAdmin())) {
    redirect("/2nd-f/admin");
  }

  const data = await loadReadingGroup();
  const resultsById = Object.fromEntries(data.polls.map((poll) => [poll.id, tallyPoll(poll)]));

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Create / Edit Poll"
      intro="Add 3–5 books, set a target month, and activate the poll so HIMs can rank their picks."
    >
      <AdminNav current="poll" />
      <PollEditor polls={data.polls} resultsById={resultsById} />
    </PageShell>
  );
}
