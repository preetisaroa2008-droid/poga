-- Poga: daily usage counter, Poga Plus interest, and reported replies.
-- Run this once in Supabase (SQL Editor > New query > paste > Run).
-- Only the cloud function (service role) can read or write these tables:
-- row level security is on and there are no public policies.

create table if not exists public.poga_usage (
  device_id text not null,
  day date not null,
  replies integer not null default 0,
  primary key (device_id, day)
);

create table if not exists public.poga_plus_interest (
  id bigint generated always as identity primary key,
  device_id text not null,
  source text not null default '',
  price text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.poga_reports (
  id bigint generated always as identity primary key,
  device_id text not null,
  poga_line text not null default '',
  reason text not null default '',
  created_at timestamptz not null default now()
);

alter table public.poga_usage enable row level security;
alter table public.poga_plus_interest enable row level security;
alter table public.poga_reports enable row level security;

-- Adds one reply for this phone today and returns the new total, in one step.
create or replace function public.poga_count_reply(p_device text, p_day date)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.poga_usage as u (device_id, day, replies)
  values (p_device, p_day, 1)
  on conflict (device_id, day) do update set replies = u.replies + 1
  returning replies;
$$;

revoke all on function public.poga_count_reply(text, date) from public, anon, authenticated;

-- Handy views for you (Kai's dashboard queries):
-- How many phones tapped Poga Plus, and what price felt fair:
--   select price, count(distinct device_id) from poga_plus_interest group by price order by 2 desc;
-- How many phones used Poga each day:
--   select day, count(*) as phones, sum(replies) as replies from poga_usage group by day order by day desc;
