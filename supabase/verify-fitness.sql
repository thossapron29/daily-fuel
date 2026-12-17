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
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if exists(select from public.fitness_profile_versions) then raise exception 'Foreign profile leak'; end if;
end $$;
rollback;
