alter table public.xray_followups
  add column report_consent_at timestamptz,
  add column marketing_consent boolean not null default false,
  add column marketing_consent_at timestamptz,
  add column consent_version text,
  add column prospect_context jsonb,
  add column plan_delivery_status text check (plan_delivery_status in ('pending', 'sent', 'failed'));

alter table public.conversion_events drop constraint if exists conversion_events_type_check;
alter table public.conversion_events add constraint conversion_events_type_check check (
  type in ('report_unlocked', 'lead_submitted', 'contact_requested', 'report_email_requested', 'report_opened',
    'demo_opened', 'shared', 'report_email_sent', 'report_email_failed', 'plan_downloaded', 'marketing_consent_given')
  or type ~ '^booking_[a-z][a-z0-9_]*$'
);

create function public.xray_save_followup_v2(p_domain text, p_run uuid, p_lead jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_marketing boolean := coalesce((p_lead->>'marketingConsent')::boolean, false);
  v_now timestamptz := now();
begin
  if p_run is null or p_lead->>'consentVersion' is null or p_lead->>'receipt' is null then
    raise exception 'Missing report followup fields' using errcode = '22023';
  end if;

  insert into public.xray_followups (
    id, run_id, domain, email, name, role, company, free_provider, intent, report_consent_at,
    marketing_consent, marketing_consent_at, consent_version, prospect_context, plan_delivery_status
  )
  values ((p_lead->>'receipt')::uuid, p_run, p_domain, p_lead->>'email', p_lead->>'name', p_lead->>'role',
    p_lead->>'company', (p_lead->>'freeProvider')::boolean, 'report_email', v_now,
    v_marketing, case when v_marketing then v_now end, p_lead->>'consentVersion', p_lead->'prospectContext', 'pending')
  on conflict do nothing;
  if not found then return false; end if;

  insert into public.conversion_events (run_id, type, consented_at)
    values (p_run, 'report_email_requested', v_now);
  if v_marketing then
    insert into public.conversion_events (run_id, type, consented_at)
      values (p_run, 'marketing_consent_given', v_now);
  end if;
  return true;
end;
$$;

create function public.xray_finish_plan_delivery(p_run uuid, p_receipt uuid, p_status text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_status is null or p_status not in ('sent', 'failed') then
    raise exception 'Invalid plan delivery status' using errcode = '22023';
  end if;
  update public.xray_followups set plan_delivery_status = p_status
    where run_id = p_run and id = p_receipt and plan_delivery_status = 'pending';
  if found then
    insert into public.conversion_events (run_id, type)
      values (p_run, case when p_status = 'sent' then 'report_email_sent' else 'report_email_failed' end);
  end if;
end;
$$;

revoke execute on function public.xray_save_followup_v2(text, uuid, jsonb),
  public.xray_finish_plan_delivery(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.xray_save_followup_v2(text, uuid, jsonb),
  public.xray_finish_plan_delivery(uuid, uuid, text) to service_role;
grant update (plan_delivery_status) on public.xray_followups to service_role;

create view public.xray_prospects with (security_invoker = true) as
select followup.id, followup.run_id, followup.email, followup.name, followup.role,
  coalesce(followup.company, followup.prospect_context->>'company') as company,
  followup.domain, followup.intent, followup.consented_at, run.created_at as research_created_at,
  run.completed_at as research_completed_at, followup.report_consent_at, followup.marketing_consent,
  followup.marketing_consent_at, followup.consent_version, followup.prospect_context,
  last_event.type as last_conversion_event, last_event.created_at as last_conversion_at
from public.xray_followups as followup
left join public.research_runs as run on run.id = followup.run_id
left join lateral (
  select event.type, event.created_at
  from public.conversion_events as event
  where event.run_id = followup.run_id
  order by event.created_at desc, event.id desc
  limit 1
) as last_event on true;

revoke all on public.xray_prospects from public, anon, authenticated;
grant select on public.xray_prospects to service_role;
