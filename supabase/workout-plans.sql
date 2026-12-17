-- Catalog projection is checked against lib/training/catalog.ts by the Node suite.
create function dailyfuel_private.exercise_info(key text) returns jsonb
language sql immutable set search_path='' as $$
 select '{"chest":["machine","ดันแนวนอน","total",false],"db-chest":["dumbbell","ดันแนวนอน","perHand",false],"cable-chest":["cable","ดันแนวนอน","total",false],"push-up":["body","ดันแนวนอน","body",false],"shoulder":["machine","ดันเหนือศีรษะ","total",false],"db-shoulder":["dumbbell","ดันเหนือศีรษะ","perHand",false],"row":["machine","ดึงแนวนอน","total",false],"db-row":["dumbbell","ดึงแนวนอน","perHand",true],"cable-row":["cable","ดึงแนวนอน","total",false],"pulldown":["machine","ดึงแนวดิ่ง","total",false],"cable-lat":["cable","ดึงแนวดิ่ง","total",true],"curl":["dumbbell","งอศอก","perHand",false],"cable-curl":["cable","งอศอก","total",false],"pushdown":["cable","เหยียดศอก","total",false],"press":["machine","ย่อเข่า","total",false],"plate-press":["plate","ย่อเข่า","perSide",false],"squat":["body","ย่อเข่า","body",false],"lunge":["body","ย่อเข่า","body",true],"rdl":["dumbbell","พับสะโพก","perHand",false],"bridge":["body","เหยียดสะโพก","body",false],"leg-curl":["machine","งอเข่า","total",false]}'::jsonb -> key
$$;

create function dailyfuel_private.exercise_allowed(key text, settings jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce((settings->'gear' ? (info->>0)) and not(settings->'blocked' ? key)
  and not(settings->'patterns' ? (info->>1)),false)
 from (select dailyfuel_private.exercise_info(key) info) x
$$;

create table public.workout_plans (
 id uuid primary key, owner_id uuid not null, profile_id uuid not null, fitness_id uuid not null,
 approved boolean not null default false, updated_at timestamptz not null default now(),
 data jsonb not null check(octet_length(data::text)<=100000),
 foreign key(fitness_id,owner_id,profile_id) references public.fitness_profile_versions(id,owner_id,profile_id) on delete cascade,
 unique(id,owner_id,profile_id)
);
create index workout_plans_recent on public.workout_plans(owner_id,profile_id,updated_at desc);
alter table public.workout_plans enable row level security;
revoke all on public.workout_plans from public,anon,authenticated;
grant select,insert,update(data,fitness_id,approved) on public.workout_plans to authenticated;
create policy plan_read on public.workout_plans for select to authenticated using(owner_id=(select auth.uid()));
create policy plan_insert on public.workout_plans for insert to authenticated with check(owner_id=(select auth.uid()));
create policy plan_edit on public.workout_plans for update to authenticated
 using(owner_id=(select auth.uid()) and not approved) with check(owner_id=(select auth.uid()));

create function dailyfuel_private.check_plan() returns trigger language plpgsql security invoker set search_path='' as $$
declare settings public.fitness_profile_versions; item jsonb; opt jsonb; key text; seen text[];
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text,0));
 select * into settings from public.fitness_profile_versions where owner_id=new.owner_id and profile_id=new.profile_id order by version desc limit 1;
 if settings.id is distinct from new.fitness_id then raise exception 'Profile changed or unavailable'; end if;
 if not coalesce(jsonb_array_length(new.data->'items') between 1 and 30
   and jsonb_typeof(new.data->'title')='string' and length(trim(new.data->>'title')) between 1 and 100
   and new.data->>'split' in ('Push','Pull','Full Body','Lower Body','Upper Body','Custom')
   and (new.data->>'date')::date is not null,false) then raise exception 'Invalid plan'; end if;
 for item in select value from jsonb_array_elements(new.data->'items') loop
   if not coalesce(jsonb_array_length(item->'options') between 1 and 3 and (item->>'sets')::int between 1 and 30
    and (item->>'reps')::int between 1 and 1000 and (item->>'rest')::int between 0 and 3600
    and ((item->>'rpe') is null or (item->>'rpe')::int between 1 and 10)
    and jsonb_typeof(item->'note')='string',false) then raise exception 'Invalid targets'; end if;
   seen:='{}';
   for opt in select value from jsonb_array_elements(item->'options') loop
    key:=opt->>'exercise';
    if key=any(seen) or not dailyfuel_private.exercise_allowed(key,settings.data)
     or jsonb_typeof(opt->'station') is distinct from 'string'
     or (opt->>'kg' is not null and (dailyfuel_private.exercise_info(key)->>2='body' or (opt->>'kg')::numeric not between 0 and 2000))
     then raise exception 'Invalid or restricted exercise'; end if;
    seen:=array_append(seen,key);
   end loop;
 end loop;
 new.updated_at:=now();
 return new;
end $$;
create trigger validate_workout_plan before insert or update on public.workout_plans
 for each row execute function dailyfuel_private.check_plan();
