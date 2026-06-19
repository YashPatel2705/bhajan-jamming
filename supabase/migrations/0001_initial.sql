-- ── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "pgcrypto";

-- ── responses ────────────────────────────────────────────────────────────────
create table public.responses (
  id            uuid        primary key default gen_random_uuid(),
  response_id   text        unique not null,   -- Google Form response ID (upsert key)
  submitted_at  timestamptz not null,
  ingested_at   timestamptz not null default now(),
  name          text        not null,
  email         text        not null,
  phone         text        not null default '',
  raw           jsonb       not null default '{}'::jsonb  -- address, family fields, heard_about, referred_by
);

create index responses_submitted_at_idx on public.responses (submitted_at desc);
create index responses_email_idx        on public.responses (lower(email));

-- ── response_meta ────────────────────────────────────────────────────────────
-- Admin annotations. Never written back to the Google Sheet.
create table public.response_meta (
  response_id   text        primary key references public.responses (response_id) on delete cascade,
  status        text        not null default 'new'
                            check (status in ('new', 'contacted', 'confirmed', 'declined')),
  notes         text,
  tags          text[]      not null default '{}',
  updated_at    timestamptz not null default now()
);

-- ── Row-Level Security ────────────────────────────────────────────────────────
alter table public.responses     enable row level security;
alter table public.response_meta enable row level security;

-- Authenticated admins can read all responses
create policy "admins_read_responses"
  on public.responses for select
  to authenticated using (true);

-- Authenticated admins can read meta
create policy "admins_read_meta"
  on public.response_meta for select
  to authenticated using (true);

-- Authenticated admins can insert / update meta
create policy "admins_insert_meta"
  on public.response_meta for insert
  to authenticated with check (true);

create policy "admins_update_meta"
  on public.response_meta for update
  to authenticated using (true);

-- responses are INSERT/UPDATE only via service_role (Edge Function + backfill).
-- No direct INSERT policy for authenticated role — writes go through the Edge Function.
