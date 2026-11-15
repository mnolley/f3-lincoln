-- F3 Lincoln persistent storage (replaces Vercel Blob).
-- Apply once to a new Supabase project: Dashboard > SQL Editor > paste > Run,
-- or `supabase db push` with the Supabase CLI. Safe to re-run.
--
-- Access model: RLS is enabled on every table with NO policies, so the anon
-- and authenticated roles cannot read or write. The Next.js server uses the
-- service role key (SUPABASE_SERVICE_ROLE_KEY), which bypasses RLS.

create or replace function public.f3_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Backblast archive ---------------------------------------------------------

create table if not exists public.f3_backblasts (
  id text primary key,
  ts text not null,
  title text not null,
  date timestamptz not null,
  ao text not null default '',
  qic text not null default '',
  pax_roster text[] not null default '{}',
  pax_count integer not null default 0,
  fng_count integer not null default 0,
  fngs text not null default '',
  warm_a_rama text not null default '',
  the_thang text not null default '',
  cot text not null default '',
  body text not null default '',
  raw_text text not null default '',
  username text,
  source text not null default 'slack',
  -- sha256 of the row content; the cron skips posts whose hash is unchanged
  content_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Columns for projects created from the old database/backblasts.sql
alter table public.f3_backblasts add column if not exists content_hash text;

create index if not exists f3_backblasts_date_idx on public.f3_backblasts (date desc);

-- Upcoming Q claims cache -----------------------------------------------------

create table if not exists public.f3_q_claims (
  ymd date not null,
  ao_key text not null,
  ao text not null default '',
  qic text not null default '',
  title text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (ymd, ao_key)
);

-- Reading Group: meetings (one per book month) --------------------------------

create table if not exists public.rg_meetings (
  id text primary key,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  date text not null default '',
  book_title text not null default '',
  book_author text not null default '',
  book_type text not null default '',
  location text not null default '',
  book_q text not null default '',
  background text not null default '',
  cover_image text not null default '',
  is_featured boolean not null default false,
  is_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rg_meetings_month_idx on public.rg_meetings (month);

-- Reading Group: polls (options stored as jsonb [{id,title,author}]) ----------

create table if not exists public.rg_polls (
  id text primary key,
  title text not null default '',
  target_month text not null default '',
  deadline text not null default '',
  status text not null default 'draft' check (status in ('draft', 'active', 'closed')),
  options jsonb not null default '[]'::jsonb,
  winner_option_id text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reading Group: ranked ballots, one per voter per poll ----------------------

create table if not exists public.rg_poll_votes (
  poll_id text not null references public.rg_polls (id) on delete cascade,
  voter_key text not null,
  ranking text[] not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (poll_id, voter_key)
);

-- Keep-alive (single row touched by the daily cron) -------------------------

create table if not exists public.f3_keepalive (
  id smallint primary key default 1 check (id = 1),
  touched_at timestamptz not null default now(),
  source text not null default 'cron',
  updated_at timestamptz not null default now()
);

-- updated_at triggers -------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['f3_backblasts', 'f3_q_claims', 'rg_meetings', 'rg_polls', 'rg_poll_votes', 'f3_keepalive']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.f3_set_updated_at()',
      t || '_updated_at', t
    );
  end loop;
end;
$$;

-- RLS: enabled, no policies (service role only) -------------------------------

alter table public.f3_backblasts enable row level security;
alter table public.f3_q_claims enable row level security;
alter table public.rg_meetings enable row level security;
alter table public.rg_polls enable row level security;
alter table public.rg_poll_votes enable row level security;
alter table public.f3_keepalive enable row level security;

-- Remove the permissive anon policies from the old database/backblasts.sql, if present.
drop policy if exists "f3_backblasts_select" on public.f3_backblasts;
drop policy if exists "f3_backblasts_insert" on public.f3_backblasts;
drop policy if exists "f3_backblasts_update" on public.f3_backblasts;

revoke all on public.f3_backblasts, public.f3_q_claims, public.rg_meetings,
  public.rg_polls, public.rg_poll_votes, public.f3_keepalive from anon, authenticated;
