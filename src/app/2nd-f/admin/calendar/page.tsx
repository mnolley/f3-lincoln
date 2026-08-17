import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { CalendarManager } from "@/components/reading-group/CalendarManager";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { loadReadingGroup } from "@/lib/reading-group/store";

export const metadata: Metadata = {
  title: "Manage Reading Group Calendar",
  description: "Add, edit, and feature F3 Lincoln Reading Group meetings.",
};

export const dynamic = "force-dynamic";

export default async function CalendarAdminPage() {
  if (!(await isReadingGroupAdmin())) {
    redirect("/2nd-f/admin");
  }

  const data = await loadReadingGroup();

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Manage Calendar"
      intro="Full CRUD for Reading Group meetings. Mark one as Featured to pin it as This Month’s Book."
    >
      <AdminNav current="calendar" />
      <CalendarManager meetings={data.meetings} />
    </PageShell>
  );
}
