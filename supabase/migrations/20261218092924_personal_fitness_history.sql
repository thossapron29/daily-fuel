-- Source observations have local dates, and often no start time or approved plan.
-- Never synthesize an app workout or a measurement in the nutrition profile.
create table public.fitness_history (
  owner_id uuid not null,
  profile_id uuid not null,
  source_key text not null check (length(source_key) between 1 and 190),
  kind text not null check (kind in ('profile','strength','pt','cardio','injury','inbody','blood_pressure')),
  observed_on date not null,
  local_time time,
  timezone text not null default 'Asia/Bangkok' check (timezone = 'Asia/Bangkok'),
  verification text not null check (verification in ('logged','transcribed','partial','attendance','review')),
  source_file text not null check (length(source_file) between 1 and 250),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  source_page integer check (source_page > 0),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text) <= 128000),
  imported_at timestamptz not null default now(),
  primary key (owner_id,profile_id,source_key),
  foreign key (profile_id,owner_id) references public.profiles(id,owner_id) on delete cascade,
  check (kind <> 'pt' or source_page is not null),
  check (kind not in ('strength','pt') or (jsonb_typeof(payload->'exercises')='array') is true),
  check (kind <> 'cardio' or ((payload->>'duration_seconds')::int > 0) is true),
  check (kind not in ('inbody','blood_pressure') or local_time is not null)
);
create index fitness_history_lookup on public.fitness_history(owner_id,profile_id,kind,observed_on desc);
alter table public.fitness_history enable row level security;
revoke all on public.fitness_history from public,anon,authenticated;
grant select on public.fitness_history to authenticated;
create policy read_owned_history on public.fitness_history for select to authenticated
 using (owner_id=(select auth.uid()));
comment on table public.fitness_history is 'Profile-scoped imported observations. Reviewed imports only. Never sum sensor duplicates, missing repetitions, warmups or unconfirmed rows.';
