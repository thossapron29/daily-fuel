-- Account-level usage estimates only. No prompts, profiles, model output or API credentials.
create table public.ai_usage_events (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null,
  recorded_at timestamptz not null default now(),
  feature text not null check (feature in ('training','nutrition')),
  model text not null check (model ~ '^[A-Za-z0-9._:-]{1,96}$'),
  input_tokens integer check (input_tokens between 0 and 2000000),
  output_tokens integer check (output_tokens between 0 and 2000000),
  cached_tokens integer not null default 0 check (cached_tokens >= 0),
  write_tokens integer not null default 0 check (write_tokens >= 0),
  cost_nanos bigint check (cost_nanos between 0 and 100000000000),
  primary key (owner_id,event_id),
  check (cached_tokens::bigint + write_tokens <= coalesce(input_tokens,0)),
  check (cost_nanos is null or (input_tokens is not null and output_tokens is not null))
);
create index ai_usage_month_lookup on public.ai_usage_events(owner_id, recorded_at);
alter table public.ai_usage_events enable row level security;
revoke all on public.ai_usage_events from public, anon, authenticated;
grant select on public.ai_usage_events to authenticated;
-- DB assigns the owner and timestamp. The caller can append only to their own history.
grant insert (event_id,feature,model,input_tokens,output_tokens,cached_tokens,write_tokens,cost_nanos)
  on public.ai_usage_events to authenticated;
create policy ai_usage_self_read on public.ai_usage_events for select to authenticated
  using (owner_id = (select auth.uid()));
create policy ai_usage_self_append on public.ai_usage_events for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- Aggregate in the database to avoid REST row limits. Bucket by request month in Thailand,
-- independently of a historical meal date or training plan date.
create function public.ai_usage_month(p_month date)
returns table (
  usage_day date, feature text, model text, calls bigint, unpriced bigint,
  input_tokens bigint, output_tokens bigint, cost_nanos bigint
)
language sql stable security invoker set search_path = '' as $$
  select (e.recorded_at at time zone 'Asia/Bangkok')::date, e.feature, e.model,
    count(*), count(*) filter(where e.cost_nanos is null),
    coalesce(sum(e.input_tokens),0), coalesce(sum(e.output_tokens),0),
    coalesce(sum(e.cost_nanos),0)::bigint
  from public.ai_usage_events e
  where e.owner_id = (select auth.uid())
    and e.recorded_at >= (date_trunc('month', p_month::timestamp) at time zone 'Asia/Bangkok')
    and e.recorded_at < ((date_trunc('month', p_month::timestamp) + interval '1 month') at time zone 'Asia/Bangkok')
  group by 1,2,3 order by 1 desc,2,3;
$$;
revoke execute on function public.ai_usage_month(date) from public, anon, authenticated;
grant execute on function public.ai_usage_month(date) to authenticated;
