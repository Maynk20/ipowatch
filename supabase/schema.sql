-- =============================================================================
-- IPO Desk — Supabase / PostgreSQL Schema Blueprint
-- Run this script in your Supabase SQL Editor when connecting a live backend.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Primary IPO listings table
create table if not exists public.ipos (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  symbol text not null,
  monogram text not null,
  accent_hue text not null default '#334155',
  sector text not null,
  segment text not null check (segment in ('Mainboard', 'BSE SME', 'NSE Emerge')),
  status text not null check (status in ('Open', 'Upcoming', 'Closed', 'Listed')),
  exchanges text[] not null default array['NSE', 'BSE'],

  -- Pricing & issue structure
  price_band_low numeric(10, 2) not null,
  price_band_high numeric(10, 2) not null,
  face_value numeric(6, 2) not null default 10,
  lot_size integer not null,
  issue_size_cr numeric(12, 2) not null,
  fresh_issue_cr numeric(12, 2) not null default 0,
  ofs_cr numeric(12, 2) not null default 0,

  -- Grey Market Premium (nullable when unverified)
  gmp numeric(10, 2),
  gmp_range_low numeric(10, 2),
  gmp_range_high numeric(10, 2),
  confidence text not null default 'Medium' check (confidence in ('High', 'Medium', 'Low')),
  last_checked_ist text not null,

  -- Post-listing outcome
  actual_listing_price numeric(10, 2),
  listing_close_price numeric(10, 2),

  -- Milestones (JSONB keeps query mapping concise)
  milestones jsonb not null,
  subscription jsonb,
  summary text not null default '',
  brlms text[] not null default array[]::text[],
  registrar_id text not null,
  financials jsonb not null default '[]'::jsonb,
  valuation jsonb not null default '{}'::jsonb,
  strengths text[] not null default array[]::text[],
  risks text[] not null default array[]::text[],
  objectives text[] not null default array[]::text[],
  documents jsonb not null default '{}'::jsonb,

  is_illustrative boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Time-series GMP observations per IPO
create table if not exists public.gmp_history (
  id uuid primary key default gen_random_uuid(),
  ipo_id uuid not null references public.ipos(id) on delete cascade,
  observed_date date not null,
  label text not null,
  gmp numeric(10, 2) not null,
  range_low numeric(10, 2) not null,
  range_high numeric(10, 2) not null,
  unique (ipo_id, observed_date)
);

-- 3. Authenticated user watchlists (Row-Level Security enabled)
create table if not exists public.user_watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ipo_slug text not null references public.ipos(slug) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, ipo_slug)
);

-- Indexes
create index if not exists idx_ipos_status on public.ipos(status);
create index if not exists idx_ipos_segment on public.ipos(segment);
create index if not exists idx_gmp_history_ipo_date on public.gmp_history(ipo_id, observed_date desc);
create index if not exists idx_user_watchlists_user on public.user_watchlists(user_id);

-- Row-Level Security
alter table public.ipos enable row level security;
alter table public.gmp_history enable row level security;
alter table public.user_watchlists enable row level security;

-- Public read access for market data
create policy "Public read access for ipos"
  on public.ipos for select
  using (true);

create policy "Public read access for gmp_history"
  on public.gmp_history for select
  using (true);

-- Strict per-user access for watchlists
create policy "Users can view their own watchlist"
  on public.user_watchlists for select
  using (auth.uid() = user_id);

create policy "Users can insert into their own watchlist"
  on public.user_watchlists for insert
  with check (auth.uid() = user_id);

create policy "Users can delete from their own watchlist"
  on public.user_watchlists for delete
  using (auth.uid() = user_id);
