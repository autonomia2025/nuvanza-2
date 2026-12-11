alter table public.xray_followups add column if not exists intent text;
update public.xray_followups
  set intent = case when run_id is null then 'capacity' else 'contact' end
  where intent is null;
alter table public.xray_followups alter column intent set not null;
alter table public.xray_followups drop constraint if exists xray_followups_intent_check;
alter table public.xray_followups add constraint xray_followups_intent_check check (
  (run_id is null and intent = 'capacity')
  or (run_id is not null and intent in ('contact', 'report_email'))
);
drop index if exists public.xray_followups_contact;
create unique index if not exists xray_followups_run_intent on public.xray_followups(run_id, email, intent) where run_id is not null;

alter table public.conversion_events drop constraint if exists conversion_events_type_check;
alter table public.conversion_events add constraint conversion_events_type_check check (
  type in ('report_unlocked', 'lead_submitted', 'contact_requested', 'report_email_requested', 'report_opened', 'demo_opened', 'shared')
  or type ~ '^booking_[a-z][a-z0-9_]*$'
);

create or replace function public.xray_save_followup(p_domain text, p_run uuid, p_lead jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_intent text := coalesce(p_lead->>'intent', case when p_run is null then 'capacity' else 'contact' end);
begin
  insert into public.xray_followups (run_id, domain, email, name, role, company, free_provider, intent)
  values (p_run, p_domain, p_lead->>'email', p_lead->>'name', p_lead->>'role', p_lead->>'company',
    (p_lead->>'freeProvider')::boolean, v_intent)
  on conflict do nothing;
  if not found then return false; end if;
  if p_run is not null then
    insert into public.conversion_events (run_id, type, consented_at)
    values (p_run, case when v_intent = 'report_email' then 'report_email_requested' else 'contact_requested' end, now());
  end if;
  return true;
end;
$$;
