# F3 Lincoln

Regional website for **F3 Lincoln** (Fitness · Fellowship · Faith) — built for [f3lincoln.com](https://f3lincoln.com).

| | |
|--|--|
| **Local** | `C:\Users\Mark\Projects\f3-lincoln` |
| **GitHub** | https://github.com/mnolley/f3-lincoln |
| **PRD** | [docs/PRD.md](./docs/PRD.md) |

## Stack

Next.js · TypeScript · Tailwind CSS · Vercel · Supabase (Postgres + Storage)

## Getting started

```bash
cd C:\Users\Mark\Projects\f3-lincoln
npm install
cp .env.example .env.local   # then fill Slack + Supabase
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Storage (Supabase)

All persistent data lives in one Supabase project. Vercel Blob is no longer used
(the Hobby Blob store was suspended for going over 2,000 operations a month).

| Data | Where |
|------|-------|
| Backblast archive | table `f3_backblasts` |
| Upcoming Q claims cache | table `f3_q_claims` |
| Reading Group meetings | table `rg_meetings` |
| Reading Group polls | table `rg_polls` (options as jsonb) |
| Reading Group ballots | table `rg_poll_votes` (one per voter per poll) |
| Keep-alive | table `f3_keepalive` (one row) |
| Cover images | private Storage bucket `reading-group-covers`, served by `/api/2nd-f/covers/[filename]` |

Code: `src/lib/storage/` (typed, server-only, service role).

**Setup**

1. Create a Supabase project (free tier is fine).
2. Apply the SQL in `supabase/migrations/` in filename order: SQL Editor, paste, Run (or `supabase db push`). It creates the tables with RLS enabled and no anon access, plus the covers bucket.
3. Set env vars (locally in `.env.local`, on Vercel in Project Settings):
   - `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`)
   - `SUPABASE_SERVICE_ROLE_KEY` (server only)
   - Optional: `SUPABASE_COVERS_BUCKET`, `STORAGE_READ_TIMEOUT_MS`, `STORAGE_REQUEST_TIMEOUT_MS`

**When data is written**

- Pages and ISR revalidation only read. Nothing is written during render.
- The daily cron (`/api/cron/qs`, see `vercel.json`) writes Q claims and backblasts that are new or changed (content hash or value comparison), and touches `f3_keepalive` so the free project never pauses for inactivity.
- Reading Group admin actions and votes write only the rows that changed.

**If Supabase is down** reads time out after 2.5 s. Backblasts and stats fall back to live Slack, the schedule falls back to Slack and F3 Nation, and the Reading Group falls back to `data/reading-group.json`. Admin saves and votes show an error instead of hanging.

**Local dev without Supabase**: Reading Group edits are saved to `data/reading-group.json` and covers to `public/reading-group/covers/`.

**One-time Blob copy**: once the old Blob store is readable again, run `npm run migrate:blob` (dry run) and then `npm run migrate:blob -- --apply`. It needs `BLOB_READ_WRITE_TOKEN` plus the Supabase vars, never deletes anything, and is safe to re-run.

**Checks**: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

### PAX tools

| Path | Password | Notes |
|------|----------|--------|
| `/stats` | `gloom` | Individual Q / attendance stats |
| `/leaderboard` | `gloom` | Top Qs, posts, recent joiners, CSV export |
| `/challenges` | `gloom` | Join fitness challenges and log reps |

Date pickers are limited to the first/last backblast dates in the archive.

### Challenges

Admins create challenges at `/2nd-f/admin/challenges` (same login as the Reading Group admin). Each challenge has one exercise, a unit (reps, minutes or miles), a target, and a period: per day, per week (Mon to Sun) or per year, where the target repeats each period, or a custom range, where the target is one total. Dates use America/Chicago.

PAX unlock `/challenges` with the Gloom password (`PAX_PASSWORD`, default `gloom`; the admin password also works), pick their F3 name (saved in a cookie, honor system), hit Join, and log. Several logs a day are summed, and a missed day can be backfilled inside the challenge dates. Members can edit or delete their own logs while a challenge is active; admins can change any log.

- Tables: `ch_challenges`, `ch_participants`, `ch_entries` (migration `20261202000000_challenges.sql`).
- Progress and leaderboards are summed on read. Page views never write; only join, log, edit, delete and admin saves do.
- Test data: anything written outside production (`VERCEL_ENV` is not `production`) is saved with `is_test = true`, is hidden on the live site, and previews can only change test rows. The admin page has a "Delete test data" button.
- Slack: the admin page builds drafts on demand (challenge opens, results, weekly standings). Nothing posts on its own. The "Post to Slack" button only works when `CHALLENGES_SLACK_POSTING=on` and `CHALLENGES_SLACK_CHANNEL_ID` are set and the bot token has `chat:write`. Both are unset by default.

## Site map

| Path | Page |
|------|------|
| `/` | Home |
| `/new` | New Here (FNG) |
| `/locations` | Schedule & locations (Q names from Slack, daily refresh) |
| `/leadership` | Leadership directory |
| `/backblasts` | Backblasts (Slack + archive) |
| `/backblasts/[id]` | Backblast detail |
| `/stats` | PAX stats (password) |
| `/leaderboard` | Leaderboard (password) |
| `/challenges` | Fitness challenges (password) |
| `/challenges/[id]` | Challenge detail, log, leaderboard |
| `/2nd-f/admin/challenges` | Challenges admin |

## Edit content

| Content | File |
|---------|------|
| Site name, Slack, email, map | `src/lib/site.ts` |
| AO schedule | `src/content/aos.ts` |
| Leadership | `src/content/leadership.ts` |
| Backblasts / pre-blasts | `src/content/backblasts.ts` |
| Brand images | `public/brand/` |

## Design system (PRD)

- **Background:** The Gloom — charcoal `#1F2937` / deep slate
- **Accent:** F3 Red `#DC2626`
- **Text:** Off-white body, white headers
- **Fonts:** Montserrat (display), Inter (body)
- **Mobile-first** large CTAs for 5 AM parking-lot use

## Deploy

Connect the GitHub repo to Vercel and set domain `f3lincoln.com`.
