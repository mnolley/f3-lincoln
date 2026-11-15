/**
 * One-time copy of the old Vercel Blob data into Supabase.
 *
 * Run only after the Blob store is readable again (suspension expected to lift
 * around Dec 10, 2026) and the Supabase migrations have been applied.
 *
 *   npm run migrate:blob            # dry run: reads everything, writes nothing
 *   npm run migrate:blob -- --apply # writes to Supabase
 *
 * Needs BLOB_READ_WRITE_TOKEN, SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and
 * SUPABASE_SERVICE_ROLE_KEY in the environment or .env.local.
 *
 * Idempotent and safe to re-run. It never deletes anything, and for Reading
 * Group rows it only adds meetings, polls, and votes missing from Supabase, so
 * edits made on the new site before the migration are kept. Blob data is only
 * read, never modified.
 */
import { get, list } from "@vercel/blob";
import type { ParsedBackblast } from "../src/lib/slack/parse-backblast";
import type { ReadingGroupData } from "../src/lib/reading-group/types";

const APPLY = process.argv.includes("--apply");

// Scripts are not latency sensitive; allow slower reads than page renders.
process.env.STORAGE_READ_TIMEOUT_MS ||= "30000";
process.env.STORAGE_REQUEST_TIMEOUT_MS ||= "60000";

const BLOB = {
  backblasts: "archive/backblasts.json",
  qs: "archive/upcoming-qs.json",
  readingGroup: "reading-group/data.json",
  coversPrefix: "reading-group/covers/",
};

function log(msg: string) {
  console.log(`${APPLY ? "[apply]" : "[dry-run]"} ${msg}`);
}

async function readBlobText(pathname: string): Promise<string | null> {
  try {
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result?.stream) return null;
    return await new Response(result.stream).text();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not found|404|BlobNotFound/i.test(msg)) return null;
    throw e;
  }
}

async function readBlobJson(pathname: string): Promise<unknown | null> {
  const text = await readBlobText(pathname);
  if (!text?.trim()) return null;
  return JSON.parse(text) as unknown;
}

async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    throw new Error("BLOB_READ_WRITE_TOKEN is not set.");
  }

  const { isStorageConfigured, getStorage } = await import("../src/lib/storage/client");
  if (!isStorageConfigured()) {
    throw new Error("Set SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.");
  }
  const { rowToPost, syncBackblasts } = await import("../src/lib/storage/backblasts");
  const { loadCachedQs, mergeQClaims, claimsToWrite, syncCachedQs } = await import(
    "../src/lib/storage/q-claims"
  );
  const { loadReadingGroupRows, diffReadingGroup, applyReadingGroupDiff, isEmptyDiff, voterKeyFor } =
    await import("../src/lib/storage/reading-group");
  const { parseReadingGroupData } = await import("../src/lib/reading-group/store");
  const { COVERS_BUCKET, putCover } = await import("../src/lib/storage/covers");

  let failures = 0;

  // 1. Backblast archive ----------------------------------------------------
  {
    const raw = await readBlobJson(BLOB.backblasts);
    const items = Array.isArray(raw) ? raw : [];
    const posts: ParsedBackblast[] = items.map((item) => {
      const rec = item as Record<string, unknown>;
      return rec.pax_roster !== undefined
        ? rowToPost(rec as unknown as Parameters<typeof rowToPost>[0])
        : (rec as unknown as ParsedBackblast);
    });
    log(`backblasts: ${posts.length} in Blob`);
    if (APPLY && posts.length) {
      const res = await syncBackblasts(posts);
      log(`backblasts: inserted ${res.inserted}, updated ${res.updated}, unchanged ${res.unchanged}`);
      if (res.error) {
        failures += 1;
        console.error(`backblasts error: ${res.error}`);
      }
    }
  }

  // 2. Q claims cache (only today onward matters) ------------------------------
  {
    const raw = await readBlobJson(BLOB.qs);
    const items = (Array.isArray(raw) ? raw : []).filter(
      (r): r is { ymd: string; ao: string; qic: string; title?: string; updatedAt: string } =>
        Boolean(r && typeof r === "object" && typeof (r as { ymd?: unknown }).ymd === "string")
    );
    const existing = await loadCachedQs();
    if (existing.error) throw new Error(`Q claims read failed: ${existing.error}`);
    // Existing Supabase rows win over Blob rows for the same day and AO.
    const merged = mergeQClaims(
      items.map((c) => ({ ...c, ao: c.ao ?? "", qic: c.qic ?? "", updatedAt: "" })),
      existing.claims.map((c) => ({ ...c, updatedAt: c.updatedAt || "z" }))
    );
    const pending = claimsToWrite(existing.claims, merged);
    log(`q claims: ${items.length} in Blob, ${pending.length} to write`);
    if (APPLY && pending.length) {
      const res = await syncCachedQs(existing.claims, merged);
      log(`q claims: wrote ${res.written}`);
      if (res.error) {
        failures += 1;
        console.error(`q claims error: ${res.error}`);
      }
    }
  }

  // 3. Reading Group data -------------------------------------------------------
  {
    const raw = await readBlobJson(BLOB.readingGroup);
    const blobData = parseReadingGroupData(raw);
    const db = await loadReadingGroupRows();
    if (!db.data) throw new Error(`Reading Group read failed: ${db.error}`);
    const base: ReadingGroupData = db.data;

    const meetingIds = new Set(base.meetings.map((m) => m.id));
    const polls = structuredClone(base.polls);
    for (const bp of blobData.polls) {
      const target = polls.find((p) => p.id === bp.id);
      if (!target) {
        polls.push(bp);
        continue;
      }
      const keys = new Set(target.votes.map((v, i) => voterKeyFor(target.id, i, v.voterKey)));
      bp.votes.forEach((v, i) => {
        const key = voterKeyFor(bp.id, i, v.voterKey);
        if (!keys.has(key)) target.votes.push({ ranking: v.ranking, voterKey: key });
      });
    }
    const next: ReadingGroupData = {
      meetings: [...base.meetings, ...blobData.meetings.filter((m) => !meetingIds.has(m.id))],
      polls,
    };
    const diff = diffReadingGroup(base, next);
    log(
      `reading group: Blob has ${blobData.meetings.length} meetings, ${blobData.polls.length} polls; ` +
        `adding ${diff.upsertMeetings.length} meetings, ${diff.upsertPolls.length} polls, ${diff.upsertVotes.length} votes`
    );
    if (APPLY && !isEmptyDiff(diff)) {
      const res = await applyReadingGroupDiff(diff);
      if (res.error) {
        failures += 1;
        console.error(`reading group error: ${res.error}`);
      } else {
        log("reading group: saved");
      }
    }
  }

  // 4. Cover images (same filenames, so stored /api/2nd-f/covers/... URLs keep working)
  {
    const storage = getStorage()!;
    const { data: present, error } = await storage.storage
      .from(COVERS_BUCKET)
      .list("", { limit: 10000 });
    if (error) throw new Error(`Cover bucket list failed: ${error.message}`);
    const have = new Set((present ?? []).map((o) => o.name));

    let cursor: string | undefined;
    let seen = 0;
    let copied = 0;
    do {
      const page = await list({ prefix: BLOB.coversPrefix, cursor, limit: 1000 });
      for (const blob of page.blobs) {
        const filename = blob.pathname.slice(BLOB.coversPrefix.length);
        if (!filename || filename.includes("/")) continue;
        seen += 1;
        if (have.has(filename)) continue;
        if (!APPLY) {
          copied += 1;
          continue;
        }
        const result = await get(blob.pathname, { access: "private", useCache: false });
        if (!result?.stream) continue;
        const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
        const res = await putCover(filename, bytes, result.blob.contentType || "image/jpeg");
        if (res.error) {
          failures += 1;
          console.error(`cover ${filename}: ${res.error}`);
        } else {
          copied += 1;
        }
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    log(`covers: ${seen} in Blob, ${copied} ${APPLY ? "copied" : "to copy"}`);
  }

  if (!APPLY) log("Nothing was written. Re-run with --apply to copy.");
  if (failures) {
    console.error(`${failures} step(s) reported errors.`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
