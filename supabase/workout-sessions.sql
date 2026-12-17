-- A workout is committed as a single bounded, versioned snapshot.
-- Blocks and sets carry stable UUIDs. The approved plan remains a separate immutable record.
create table public.workout_sessions (
 id uuid primary key, owner_id uuid not null, profile_id uuid not null, plan_id uuid not null,
 version integer not null check(version>0), change_id uuid not null,
 started_at timestamptz not null, ended_at timestamptz check(ended_at>=started_at),
 data jsonb not null check(octet_length(data::text)<=1500000),
 foreign key(plan_id,owner_id,profile_id) references public.workout_plans(id,owner_id,profile_id) on delete cascade
);
create unique index one_live_workout on public.workout_sessions(owner_id,profile_id) where ended_at is null;
create index workout_history on public.workout_sessions(owner_id,profile_id,ended_at desc) where ended_at is not null;
create index workout_session_plan on public.workout_sessions(plan_id,owner_id,profile_id);
alter table public.workout_sessions enable row level security;
revoke all on public.workout_sessions from public,anon,authenticated;
grant select,insert,update(data,ended_at,version,change_id) on public.workout_sessions to authenticated;
create policy session_read on public.workout_sessions for select to authenticated using(owner_id=(select auth.uid()));
create policy session_start on public.workout_sessions for insert to authenticated
 with check(owner_id=(select auth.uid()) and ended_at is null and version=1);
create policy session_update on public.workout_sessions for update to authenticated
 using(owner_id=(select auth.uid()) and ended_at is null) with check(owner_id=(select auth.uid()));

create function dailyfuel_private.validate_session() returns trigger language plpgsql
security invoker set search_path='' as $$
declare settings jsonb; plan jsonb; b jsonb; r jsonb; key text; info jsonb; seen uuid[]:='{}'; prior jsonb; ids uuid[]:='{}';
begin
 if tg_op='UPDATE' and (new.version<>old.version+1 or new.change_id=old.change_id)
 then raise exception 'Stale workout'; end if;
 select data into plan from public.workout_plans where id=new.plan_id and owner_id=new.owner_id and profile_id=new.profile_id and approved;
 if plan is null then raise exception 'An approved plan for this profile is required'; end if;
 select data into settings from public.fitness_profile_versions where owner_id=new.owner_id and profile_id=new.profile_id order by version desc limit 1;
 if tg_op='INSERT' and exists(select from jsonb_array_elements(plan->'items') item,
  jsonb_array_elements(item->'options') opt where not dailyfuel_private.exercise_allowed(opt->>'exercise',settings))
 then raise exception 'Plan no longer allowed'; end if;
 if not coalesce(jsonb_array_length(new.data->'blocks') between 1 and 80,false) then raise exception 'Invalid blocks'; end if;
 for b in select value from jsonb_array_elements(new.data->'blocks') loop
  key:=b#>>'{actual,exercise}';
  info:=dailyfuel_private.exercise_info(key);
  if info is null or not coalesce((b->>'id')::uuid is not null and not (b->>'id')::uuid=any(ids)
    and b->>'state' in ('open','swapped','skipped') and jsonb_array_length(b->'sets') between 0 and 50
    and jsonb_typeof(b->'target'->'options')='array' and jsonb_typeof(b#>'{actual,station}')='string'
    and (b->>'severity'='' or nullif(b->>'severity','')::int between 0 and 10),false)
  then raise exception 'Invalid block'; end if;
  ids:=array_append(ids,(b->>'id')::uuid);
  prior:=null;
  if tg_op='UPDATE' then
    select value into prior from jsonb_array_elements(old.data->'blocks') where value->>'id'=b->>'id';
    if prior is not null and (prior->'actual'<>b->'actual' or prior->'slot' is distinct from b->'slot')
    then raise exception 'Exercise identity cannot change'; end if;
  end if;
  if not dailyfuel_private.exercise_allowed(key,settings) and (prior is null or exists(
    select from jsonb_array_elements(b->'sets') s where s->'done'='true' and not (prior->'sets' @> jsonb_build_array(s))))
  then raise exception 'Restricted exercise'; end if;
  for r in select value from jsonb_array_elements(b->'sets') loop
    if (r->>'id')::uuid is null or (r->>'id')::uuid=any(seen) or jsonb_typeof(r->'done') is distinct from 'boolean'
    then raise exception 'Duplicate or invalid set'; end if;
    seen:=array_append(seen,(r->>'id')::uuid);
    if r->'done'='true' and not coalesce(
      (info->>2='body' or nullif(r->>'kg','')::numeric between 0 and 2000)
      and (r->>'rpe'='' or nullif(r->>'rpe','')::integer between 1 and 10)
      and case when (info->>3)::boolean then (r->>'reps')::int between 0 and 1000 and (r->>'other')::int between 0 and 1000
        and (r->>'reps')::int+(r->>'other')::int>0 else (r->>'reps')::int between 1 and 1000 end,false)
    then raise exception 'Invalid completed set'; end if;
  end loop;
 end loop;
 return new;
end $$;
create trigger validate_workout_session before insert or update on public.workout_sessions
 for each row execute function dailyfuel_private.validate_session();
