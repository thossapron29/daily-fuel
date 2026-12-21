-- Test two tenants and Bangkok month boundaries without persisting any rows.
begin;
insert into auth.users(id,email) values
 ('ab000000-0000-4000-8000-000000000001','usage-a@example.invalid'),
 ('ab000000-0000-4000-8000-000000000002','usage-b@example.invalid');
insert into public.ai_usage_events(owner_id,event_id,recorded_at,feature,model,input_tokens,output_tokens,cost_nanos)
 values
 ('ab000000-0000-4000-8000-000000000001',gen_random_uuid(),'2025-12-31 16:59:59+00','training','m',10,30,100),
 ('ab000000-0000-4000-8000-000000000001',gen_random_uuid(),'2025-12-31 17:00:00+00','training','m',30,20,500),
 ('ab000000-0000-4000-8000-000000000001',gen_random_uuid(),'2026-01-01 16:59:59+00','training','m',40,10,null),
 ('ab000000-0000-4000-8000-000000000002',gen_random_uuid(),'2026-01-01 12:00:00+00','nutrition','m',10,10,200);
set local role authenticated;
select set_config('request.jwt.claim.sub','ab000000-0000-4000-8000-000000000001',true);
do $$declare k uuid:=gen_random_uuid();
begin
 if (select count(*) from public.ai_usage_events)<>3 then raise exception 'owner leak'; end if;
 if not exists(select from public.ai_usage_month('2026-01-01') where usage_day='2026-01-01' and calls=2
   and unpriced=1 and input_tokens=70 and output_tokens=30 and cost_nanos=500)
   or (select count(*) from public.ai_usage_month('2026-01-01'))<>1 then raise exception 'wrong rollup'; end if;
 if (select cost_nanos from public.ai_usage_month('2025-12-01'))<>100 then raise exception 'midnight'; end if;
 insert into public.ai_usage_events(event_id,feature,model) values(k,'training','sample');
 if not exists(select from public.ai_usage_events where event_id=k and owner_id=auth.uid()) then raise exception 'not saved';end if;
 begin
  insert into public.ai_usage_events(event_id,feature,model) values(k,'training','sample');
  raise exception 'duplicate allowed';
 exception when unique_violation then null;end;
 begin
  insert into public.ai_usage_events(owner_id,event_id,feature,model) values('ab000000-0000-4000-8000-000000000002',gen_random_uuid(),'training','sample');
  raise exception 'foreign insert';
 exception when insufficient_privilege then null;end;
 begin
  update public.ai_usage_events set cost_nanos=null;
  raise exception 'client update';
 exception when insufficient_privilege then null;end;
 begin
  delete from public.ai_usage_events;
  raise exception 'client delete';
 exception when insufficient_privilege then null;end;
 if has_function_privilege('anon','public.ai_usage_month(date)','execute') or has_table_privilege('anon','public.ai_usage_events','select') then raise exception 'anon grants'; end if;
end $$;
rollback;
