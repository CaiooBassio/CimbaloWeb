begin;

alter table public.schedules
  add column if not exists service_time time without time zone;

create or replace function public.save_worship_schedule_with_time(
  target_group uuid,
  target_schedule uuid,
  event_title text,
  event_date date,
  event_period text,
  event_minister uuid,
  song_ids uuid[],
  assignments jsonb,
  event_time time without time zone
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
  schedule_values public.schedules;
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;

  schedule_values := pg_catalog.jsonb_populate_record(
    null::public.schedules, pg_catalog.jsonb_build_object('service_period', event_period)
  );

  saved_id := public.save_worship_schedule(
    target_group => target_group, target_schedule => target_schedule,
    event_title => event_title, event_date => event_date, event_period => schedule_values.service_period,
    event_minister => event_minister, song_ids => song_ids, assignments => assignments
  );

  update public.schedules
  set service_time = event_time
  where group_id = target_group and id = saved_id;

  if not found then raise exception 'Escala não encontrada.'; end if;
  return saved_id;
end;
$$;

revoke all on function public.save_worship_schedule_with_time(
  uuid, uuid, text, date, text, uuid, uuid[], jsonb, time
) from public, anon;

grant execute on function public.save_worship_schedule_with_time(
  uuid, uuid, text, date, text, uuid, uuid[], jsonb, time
) to authenticated;

notify pgrst, 'reload schema';
commit;
