begin;
insert into auth.users(id,email) values('11111111-1111-4111-8111-111111111111','training-a@example.invalid'),('22222222-2222-4222-8222-222222222222','training-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.profiles(id,owner_id,slot,name,sex,age,weight,height,activity)
 values('33333333-3333-4333-8333-333333333333',auth.uid(),'new','Fixture','female',30,60,160,1.2),
 ('44444444-4444-4444-8444-444444444444',auth.uid(),'ben','Fixture','male',30,60,160,1.2);
insert into public.fitness_profile_versions(id,owner_id,profile_id,version,data)
 values('55555555-5555-4555-8555-555555555555',auth.uid(),'33333333-3333-4333-8333-333333333333',1,
 '{"goal":"fixture","days":3,"minutes":45,"split":"Push","gear":["machine","dumbbell"],"blocked":["row"],"patterns":[]}');
do $$ begin
 if (select count(*) from public.fitness_profile_versions)<>1 then raise exception 'Profile missing'; end if;
 begin
 perform public.import_local_data('{"profiles":[],"entries":[],"recipes":[],"weights":[]}');
 raise exception 'Import overwrote existing account';
 exception when others then if sqlerrm not like 'Cloud data already exists%' then raise; end if; end;
end $$;

-- Exercise restrictions also apply to alternatives.
insert into public.workout_plans(id,owner_id,profile_id,fitness_id,approved,data)
 values('66666666-6666-4666-8666-666666666666',auth.uid(),'33333333-3333-4333-8333-333333333333','55555555-5555-4555-8555-555555555555',false,
 '{"date":"2026-12-17","title":"Example","split":"Push","items":[{"sets":3,"reps":10,"rest":60,"note":"","options":[{"exercise":"chest","kg":20,"station":""},{"exercise":"db-chest","kg":5,"station":""}]}]}');
do $$ begin
 begin
 update public.workout_plans set data=jsonb_set(data,'{items,0,options,1,exercise}','"row"');
 raise exception 'Invalid option accepted';
 exception when others then if sqlerrm <> 'Invalid or restricted exercise' then raise; end if; end;
 update public.workout_plans set approved=true;
 update public.workout_plans set approved=false;
 if found then raise exception 'Approved plan edited'; end if;
end $$;

insert into public.workout_sessions(id,owner_id,profile_id,plan_id,version,change_id,started_at,data)
 values('77777777-7777-4777-8777-777777777777',auth.uid(),'33333333-3333-4333-8333-333333333333',
 '66666666-6666-4666-8666-666666666666',1,gen_random_uuid(),now(),
 '{"blocks":[{"id":"11111111-cccc-4333-8333-333333333333","state":"open","actual":{"station":"","exercise":"chest"},"target":{"options":[]},"severity":"","sets":[{"id":"11111111-dddd-4333-8333-333333333333","kg":"20","reps":"10","rpe":"","done":false}]}]}');
do $$ begin
 begin
 insert into public.workout_sessions(id,owner_id,profile_id,plan_id,version,change_id,started_at,data)
 select gen_random_uuid(),owner_id,'44444444-4444-4444-8444-444444444444',plan_id,1,gen_random_uuid(),now(),data from public.workout_sessions;
 raise exception 'Cross-profile plan accepted';
 exception when others then if sqlerrm<>'An approved plan for this profile is required' then raise; end if; end;
 begin
 insert into public.workout_sessions(id,owner_id,profile_id,plan_id,version,change_id,started_at,data)
 select gen_random_uuid(),owner_id,profile_id,plan_id,1,gen_random_uuid(),now(),data from public.workout_sessions;
 raise exception 'Two open sessions accepted';
 exception when unique_violation then null; end;
 begin
 update public.workout_sessions set version=2,change_id=gen_random_uuid(),data=jsonb_set(data,'{blocks,0,actual,exercise}','"row"');
 raise exception 'Identity overwritten';
 exception when others then if sqlerrm<>'Exercise identity cannot change' then raise; end if; end;
 update public.workout_sessions set version=2,change_id=gen_random_uuid(),data=jsonb_set(data,'{blocks,0,sets,0,done}','true');
 if not found then raise exception 'Session write failed'; end if;
 update public.workout_sessions set version=2,change_id=gen_random_uuid() where version=1;
 if found then raise exception 'Stale write accepted'; end if;
 update public.workout_sessions set version=3,change_id=gen_random_uuid(),ended_at=started_at+interval '40 minutes';
 if not found then raise exception 'Completion failed'; end if;
 update public.workout_sessions set version=4,change_id=gen_random_uuid(),ended_at=null;
 if found then raise exception 'Completed session overwritten'; end if;
 if not exists(select from public.workout_sessions s join public.workout_plans p on p.id=s.plan_id
  where s.ended_at is not null and s.data#>>'{blocks,0,sets,0,done}'='true' and p.approved)
 then raise exception 'Plan or performance lost'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if exists(select from public.fitness_profile_versions) or exists(select from public.workout_plans) or exists(select from public.workout_sessions) then raise exception 'Foreign profile leak'; end if;
 begin
 insert into public.fitness_profile_versions(id,owner_id,profile_id,version,data)
 values(gen_random_uuid(),'11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',1,
 '{"goal":"foreign","days":3,"minutes":45,"split":"Push","gear":["machine"],"blocked":[],"patterns":[]}');
 raise exception 'Cross-account write accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
