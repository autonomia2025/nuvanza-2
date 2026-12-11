alter table public.conversion_events drop constraint if exists conversion_events_type_check;
alter table public.conversion_events add constraint conversion_events_type_check check (
  type in ('report_unlocked', 'lead_submitted', 'contact_requested', 'report_opened', 'demo_opened', 'shared')
  or type ~ '^booking_[a-z][a-z0-9_]*$'
);

create table if not exists public.xray_followups (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.research_runs(id) on delete cascade,
  domain text not null,
  email text not null,
  name text,
  role text,
  company text,
  free_provider boolean not null,
  consented_at timestamptz not null default now()
);

create unique index if not exists xray_followups_contact on public.xray_followups(run_id, email) where run_id is not null;
create unique index if not exists xray_followups_capacity on public.xray_followups(domain, email) where run_id is null;
alter table public.xray_followups enable row level security;
revoke all on public.xray_followups from public, anon, authenticated;
grant select, insert on public.xray_followups to service_role;

create or replace function public.xray_save_followup(p_domain text, p_run uuid, p_lead jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.xray_followups (run_id, domain, email, name, role, company, free_provider)
  values (p_run, p_domain, p_lead->>'email', p_lead->>'name', p_lead->>'role', p_lead->>'company',
    (p_lead->>'freeProvider')::boolean)
  on conflict do nothing;
  if not found then return false; end if;
  if p_run is not null then
    insert into public.conversion_events (run_id, type, consented_at)
    values (p_run, 'contact_requested', now());
  end if;
  return true;
end;
$$;
revoke execute on function public.xray_save_followup(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.xray_save_followup(text, uuid, jsonb) to service_role;
