-- Run after the migration in an isolated test database. All fixtures roll back.
begin;
-- Force one second-step failure to verify that the weight insert rolls back too.
create policy "weight sync rollback fixture" on public.profiles as restrictive for update
  to authenticated using (true) with check (weight <> 87.7);
insert into auth.users (id,email) values
  ('11111111-1111-4111-8111-111111111111','weight-owner-a@example.invalid'),
  ('22222222-2222-4222-8222-222222222222','weight-owner-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare
  actor uuid := auth.uid();
  p uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  first_id uuid := gen_random_uuid();
  result jsonb;
begin
  if has_function_privilege('anon','public.log_weight(uuid,uuid,date,numeric)','execute') then
    raise exception 'Anonymous role must not be allowed to log weight';
  end if;
  insert into public.profiles(id,owner_id,slot,name,sex,age,weight,height,activity,goal,adjustment,macro_plan)
    values (p,actor,'new','Test A','female',30,60,165,1.2,'lose',-300,'higher'),
           (other,actor,'ben','Test B','male',30,75,175,1.2,'maintain',0,'moderate');
  result := public.log_weight(first_id,p,'2026-12-23',61.2);
  if not (result->>'synced')::boolean or (result->>'profile_weight')::numeric <> 61.2 then
    raise exception 'First measurement did not sync';
  end if;
  perform public.log_weight(gen_random_uuid(),p,'2026-12-23',61.7);
  result := public.log_weight(gen_random_uuid(),p,'2026-12-20',60.5);
  if (result->>'synced')::boolean or (result->>'profile_weight')::numeric <> 61.7 then
    raise exception 'Historical measurement changed profile';
  end if;
  begin
    perform public.log_weight(first_id,p,'2026-12-25',62.1);
    raise exception 'Duplicate ID accepted';
  exception when unique_violation then null; end;
  begin
    perform public.log_weight(gen_random_uuid(),p,'2026-12-26',501);
    raise exception 'Invalid measurement accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.log_weight(gen_random_uuid(),p,'2026-12-27',87.7);
    raise exception 'Profile policy failure not propagated';
  exception when insufficient_privilege then null; end;
  if not exists(select 1 from public.profiles where id = p and weight = 61.7 and adjustment = -300 and macro_plan = 'higher') or
     not exists(select 1 from public.profiles where id = other and weight = 75) or
     (select count(*) from public.weights where profile_id = p and recorded_at is not null) <> 3 then
    raise exception 'Measurement loss or wrong profile update';
  end if;
  perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
  begin
    perform public.log_weight(gen_random_uuid(),p,'2026-12-25',48.1);
    raise exception 'Foreign profile accepted';
  exception when insufficient_privilege then null; end;
  if exists(select from public.weights) then raise exception 'Foreign records visible'; end if;
end;
$$;
reset role;
rollback;
select 'PASS: weight log, profile, backfill, same-day repeats, constraints and owner isolation' as result;
