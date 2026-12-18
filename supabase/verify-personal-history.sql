-- Synthetic identities in an isolated transaction only.
begin;
insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','history-a@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','history-b@example.invalid');
insert into public.profiles(id,owner_id,slot,name,sex,age,weight,height,activity)
 select gen_random_uuid(),u.id,s,'Fixture','female',32,60,164,1.2
 from auth.users u cross join unnest(array['new','ben']) s
 where u.email in ('history-a@example.invalid','history-b@example.invalid');
insert into public.fitness_history(owner_id,profile_id,kind,source_key,observed_on,verification,source_file,source_sha256,payload)
 select owner_id,id,'strength','s1',current_date,'logged','example.json',repeat('a',64),'{"exercises":[]}'
 from public.profiles where slot='ben' and owner_id='11111111-1111-4111-8111-111111111111';
do $$begin
 begin
 insert into public.fitness_history select * from public.fitness_history where source_key='s1';
 raise exception 'duplicate allowed';
 exception when unique_violation then null;end;
 begin
 insert into public.fitness_history(owner_id,profile_id,kind,source_key,observed_on,verification,source_file,source_sha256,payload)
 select '22222222-2222-4222-8222-222222222222',profile_id,'profile','bad',current_date,'logged','x',repeat('b',64),'{}'
 from public.fitness_history where source_key='s1';
 raise exception 'cross owner allowed';
 exception when foreign_key_violation then null;end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$begin
 if (select count(*) from public.fitness_history)<>1 or exists(select from public.fitness_history h join public.profiles p on p.id=h.profile_id where p.slot='new') then raise exception 'wrong profile';end if;
 begin
 delete from public.fitness_history;
 raise exception 'client write allowed';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$begin if exists(select from public.fitness_history) then raise exception 'foreign read';end if;end $$;
rollback;
