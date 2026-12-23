-- Preserve legacy rows without inferring when they were recorded.
alter table public.weights add column if not exists recorded_at timestamptz;
alter table public.weights alter column recorded_at set default clock_timestamp();

-- Only a new measurement invokes this operation. Imports and edits to other
-- profile fields do not rewrite historical measurements or adjust other goals.
create or replace function public.log_weight(p_id uuid, p_profile_id uuid, p_date date, p_weight numeric)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  measured_at timestamptz;
  sync_profile boolean;
  current_weight numeric;
begin
  if actor is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;
  if p_id is null or p_date is null or not isfinite(p_date) or
      p_weight is null or p_weight < 1 or p_weight > 500 or p_weight <> round(p_weight, 1) then
    raise exception 'Invalid weight entry' using errcode='22023';
  end if;

  -- Serialize submissions for this profile before comparing dates, including
  -- when the account is logging on more than one device.
  select weight into current_weight from public.profiles
    where id = p_profile_id and owner_id = actor for update;
  if not found then
    raise exception 'Profile unavailable' using errcode='42501';
  end if;

  select not exists (
    select 1 from public.weights
    where owner_id = actor and profile_id = p_profile_id and date > p_date
  ) into sync_profile;

  insert into public.weights(id, owner_id, profile_id, date, weight)
    values (p_id, actor, p_profile_id, p_date, p_weight)
    returning recorded_at into measured_at;

  if sync_profile then
    update public.profiles set weight = p_weight
      where id = p_profile_id and owner_id = actor returning weight into strict current_weight;
  end if;
  return jsonb_build_object('recorded_at',measured_at,'profile_weight',current_weight,'synced',sync_profile);
end;
$$;
revoke all on function public.log_weight(uuid,uuid,date,numeric) from public, anon;
grant execute on function public.log_weight(uuid,uuid,date,numeric) to authenticated;
