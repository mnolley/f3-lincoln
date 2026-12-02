-- F3 Lincoln fitness challenges (admin-created, PAX log reps on the honor system).
-- Additive only: creates three new tables. Nothing existing is altered or dropped.
-- Safe to re-run.
--
-- Access model matches the storage tables: RLS enabled with NO policies, so only
-- the server (service role key) can read or write.
--
-- is_test: rows written from a preview or local build (VERCEL_ENV is not
-- "production"). Production pages hide them, and the admin page can delete them.

-- Challenges ----------------------------------------------------------------

create table if not exists public.ch_challenges (
  id text primary key,
  name text not null,
  description text not null default '',
  exercise text not null default '',
  unit text not null default 'reps' check (unit in ('reps', 'minutes', 'miles')),
  target numeric not null check (target > 0),
  period text not null default 'day' check (period in ('day', 'week', 'year', 'custom')),
  start_date date not null,
  end_date date,
  status text not null default 'draft' check (status in ('draft', 'active', 'closed')),
  created_by text not null default '',
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ch_challenges_dates_check check (end_date is null or end_date >= start_date),
  constraint ch_challenges_custom_end_check check (period <> 'custom' or end_date is not null)
);

create index if not exists ch_challenges_status_idx on public.ch_challenges (status, start_date desc);

-- Participants (one row per member per challenge) -----------------------------
-- member_key is the normalized F3 name (lowercase, single spaces).

create table if not exists public.ch_participants (
  challenge_id text not null references public.ch_challenges (id) on delete cascade,
  member_key text not null,
  member_name text not null,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (challenge_id, member_key)
);

-- Log entries (several per day are allowed and summed) ------------------------

create table if not exists public.ch_entries (
  id text primary key,
  challenge_id text not null references public.ch_challenges (id) on delete cascade,
  member_key text not null,
  member_name text not null,
  entry_date date not null,
  amount numeric not null check (amount > 0),
  note text not null default '',
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ch_entries_challenge_date_idx on public.ch_entries (challenge_id, entry_date);
create index if not exists ch_entries_member_idx on public.ch_entries (challenge_id, member_key);

-- updated_at triggers (reuses public.f3_set_updated_at from the storage migration)

create or replace trigger ch_challenges_updated_at before update on public.ch_challenges
  for each row execute function public.f3_set_updated_at();
create or replace trigger ch_participants_updated_at before update on public.ch_participants
  for each row execute function public.f3_set_updated_at();
create or replace trigger ch_entries_updated_at before update on public.ch_entries
  for each row execute function public.f3_set_updated_at();

-- RLS: enabled, no policies (service role only) -------------------------------

alter table public.ch_challenges enable row level security;
alter table public.ch_participants enable row level security;
alter table public.ch_entries enable row level security;

revoke all on public.ch_challenges, public.ch_participants, public.ch_entries from anon, authenticated;
