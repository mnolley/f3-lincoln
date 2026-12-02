import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { Flash, StatusBadge } from "@/components/challenges/ui";
import { AdminNav } from "@/components/reading-group/AdminNav";
import { isProductionEnv, slackPostingEnabled } from "@/lib/challenges/env";
import { chicagoToday, formatYmd, goalText } from "@/lib/challenges/periods";
import { closeDraft, openDraft, weeklyDraft, type DraftKind } from "@/lib/challenges/slack-drafts";
import { PERIODS, STATUSES, UNITS, type Challenge } from "@/lib/challenges/types";
import { isReadingGroupAdmin } from "@/lib/reading-group/auth";
import { loadActivity, loadChallenges } from "@/lib/storage/challenges";

export const metadata: Metadata = {
  title: "Challenges Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PATH = "/2nd-f/admin/challenges";
const DRAFT_TITLE: Record<DraftKind, string> = {
  open: "Challenge opens",
  close: "Challenge closes with results",
  weekly: "Weekly standings",
};

function ChallengeForm({ c, today }: { c: Challenge | null; today: string }) {
  return (
    <form action="/api/challenges/admin" method="post" className="card-panel grid gap-4 p-5 sm:grid-cols-2">
      <input type="hidden" name="intent" value="save" />
      {c ? <input type="hidden" name="id" value={c.id} /> : <input type="hidden" name="createdBy" value="admin" />}
      <h2 className="font-display text-lg font-bold uppercase text-white sm:col-span-2">
        {c ? `Edit ${c.name}` : "New challenge"}
      </h2>
      <label className="text-xs text-ink-dim sm:col-span-2">
        Name
        <input name="name" defaultValue={c?.name} maxLength={120} className="field-input mt-1" placeholder="December Merkin Challenge" required />
      </label>
      <label className="text-xs text-ink-dim sm:col-span-2">
        Description
        <textarea name="description" defaultValue={c?.description} maxLength={2000} rows={3} className="field-input mt-1" />
      </label>
      <label className="text-xs text-ink-dim">
        Exercise
        <input name="exercise" defaultValue={c?.exercise} maxLength={80} className="field-input mt-1" placeholder="merkins" />
      </label>
      <label className="text-xs text-ink-dim">
        Unit
        <select name="unit" defaultValue={c?.unit ?? "reps"} className="field-input mt-1">
          {UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </label>
      <label className="text-xs text-ink-dim">
        Target
        <input type="number" name="target" defaultValue={c?.target} min="0.01" step="any" className="field-input mt-1" required />
      </label>
      <label className="text-xs text-ink-dim">
        Period (target repeats each period; custom is one total)
        <select name="period" defaultValue={c?.period ?? "day"} className="field-input mt-1">
          {PERIODS.map((p) => (
            <option key={p} value={p}>{p === "custom" ? "custom range" : `per ${p}`}</option>
          ))}
        </select>
      </label>
      <label className="text-xs text-ink-dim">
        Start date
        <input type="date" name="startDate" defaultValue={c?.startDate ?? today} className="field-input mt-1" required />
      </label>
      <label className="text-xs text-ink-dim">
        End date (required for custom)
        <input type="date" name="endDate" defaultValue={c?.endDate} className="field-input mt-1" />
      </label>
      <label className="text-xs text-ink-dim">
        Status
        <select name="status" defaultValue={c?.status ?? "draft"} className="field-input mt-1">
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" className="btn btn-primary">Save</button>
        <Link href={PATH} className="btn btn-ghost">Cancel</Link>
      </div>
    </form>
  );
}

function StatusButton({ id, status, label }: { id: string; status: string; label: string }) {
  return (
    <form action="/api/challenges/admin" method="post">
      <input type="hidden" name="intent" value="status" />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className="btn btn-ghost min-h-9 px-3 text-xs">{label}</button>
    </form>
  );
}

export default async function ChallengesAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; edit?: string; draft?: string; id?: string }>;
}) {
  if (!(await isReadingGroupAdmin())) redirect(`/2nd-f/admin?next=${encodeURIComponent(PATH)}`);
  const q = await searchParams;
  const today = chicagoToday();
  const { challenges, error } = await loadChallenges({ includeDrafts: true });
  const activity = await loadActivity(challenges.map((c) => c.id));
  const editing = q.edit === "new" ? null : challenges.find((c) => c.id === q.edit) ?? null;
  const showForm = q.edit === "new" || Boolean(editing);
  const testCount =
    challenges.filter((c) => c.isTest).length +
    activity.participants.filter((p) => p.isTest).length +
    activity.entries.filter((e) => e.isTest).length;

  let draftText = "";
  const draftKind = (["open", "close", "weekly"] as const).find((k) => k === q.draft);
  const draftChallenge = challenges.find((c) => c.id === q.id);
  if (draftKind === "weekly") {
    const active = challenges.filter((c) => c.status === "active");
    draftText = weeklyDraft(active, activity.participants, activity.entries, today);
  } else if (draftKind && draftChallenge) {
    draftText =
      draftKind === "open"
        ? openDraft(draftChallenge, today)
        : closeDraft(
            draftChallenge,
            activity.participants.filter((p) => p.challengeId === draftChallenge.id),
            activity.entries.filter((e) => e.challengeId === draftChallenge.id),
            today
          );
  }

  return (
    <PageShell
      eyebrow="2nd F · Admin"
      title="Challenges"
      intro="Create fitness challenges for the PAX. Members join and log at /challenges with the Gloom password."
    >
      <AdminNav current="challenges" />
      <Flash ok={q.ok} error={q.error || error || activity.error} />
      {!isProductionEnv() ? (
        <p className="mb-6 rounded-md border border-sky-500/50 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
          Preview build: anything you create here is saved as test data and hidden on the live site.
        </p>
      ) : null}

      <div className="mb-6 flex flex-wrap gap-2">
        <Link href={`${PATH}?edit=new`} className="btn btn-primary min-h-11 px-4 text-xs">New challenge</Link>
        <Link href={`${PATH}?draft=weekly#draft`} className="btn btn-ghost min-h-11 px-4 text-xs">Weekly standings draft</Link>
        <Link href="/challenges" className="btn btn-ghost min-h-11 px-4 text-xs">Member view</Link>
      </div>

      {showForm ? (
        <div className="mb-8">
          <ChallengeForm c={editing} today={today} />
        </div>
      ) : null}

      {draftText && draftKind ? (
        <section id="draft" className="card-panel mb-8 space-y-3 p-5">
          <h2 className="font-display text-lg font-bold uppercase text-white">
            Slack draft: {DRAFT_TITLE[draftKind]}
          </h2>
          <p className="text-xs text-ink-dim">
            Review and edit, then post. Nothing posts on its own.{" "}
            {slackPostingEnabled()
              ? "Posting is on."
              : "Posting is off (CHALLENGES_SLACK_POSTING), so the button only shows a notice. Copy the text to post it yourself."}
          </p>
          <form action="/api/challenges/admin" method="post" className="space-y-3">
            <input type="hidden" name="intent" value="post-slack" />
            <textarea name="text" defaultValue={draftText} rows={Math.min(16, draftText.split("\n").length + 2)} className="field-input font-mono text-sm" />
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary min-h-11 px-4 text-xs">Post to Slack</button>
              <Link href={PATH} className="btn btn-ghost min-h-11 px-4 text-xs">Close</Link>
            </div>
          </form>
        </section>
      ) : null}

      <section className="space-y-3">
        {challenges.length === 0 ? (
          <p className="text-sm text-ink-dim">No challenges yet.</p>
        ) : (
          challenges.map((c) => {
            const joined = activity.participants.filter((p) => p.challengeId === c.id).length;
            const logs = activity.entries.filter((e) => e.challengeId === c.id).length;
            return (
              <div key={c.id} className="card-panel flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/challenges/${c.id}`} className="font-display font-bold uppercase text-white hover:text-f3-red">{c.name}</Link>
                    <StatusBadge c={c} />
                  </div>
                  <p className="text-sm text-ink-muted">{goalText(c)}</p>
                  <p className="text-xs text-ink-dim">
                    {formatYmd(c.startDate, today)}
                    {c.endDate ? ` to ${formatYmd(c.endDate, today)}` : " onward"} · {joined} joined · {logs} logs
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`${PATH}?edit=${c.id}`} className="btn btn-ghost min-h-9 px-3 text-xs">Edit</Link>
                  {c.status === "draft" ? <StatusButton id={c.id} status="active" label="Open" /> : null}
                  {c.status === "active" ? <StatusButton id={c.id} status="closed" label="Close" /> : null}
                  {c.status === "closed" ? <StatusButton id={c.id} status="active" label="Reopen" /> : null}
                  <Link href={`${PATH}?draft=open&id=${c.id}#draft`} className="btn btn-ghost min-h-9 px-3 text-xs">Open draft</Link>
                  <Link href={`${PATH}?draft=close&id=${c.id}#draft`} className="btn btn-ghost min-h-9 px-3 text-xs">Results draft</Link>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="mt-10 rounded-md border border-gloom-border p-4">
        <h2 className="font-display text-sm font-bold uppercase text-white">Test data</h2>
        <p className="mt-1 text-xs text-ink-dim">
          {testCount} test rows visible here (from preview builds). Deleting removes every test challenge, join and log. Real data is not touched.
        </p>
        <form action="/api/challenges/admin" method="post" className="mt-3">
          <input type="hidden" name="intent" value="delete-test-data" />
          <button type="submit" className="btn btn-ghost min-h-10 px-3 text-xs">Delete test data</button>
        </form>
      </section>
    </PageShell>
  );
}
