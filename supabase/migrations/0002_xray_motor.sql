begin;

alter table public.research_runs drop constraint if exists research_runs_status_check;
alter table public.research_runs add constraint research_runs_status_check
  check (status in ('queued', 'running', 'completed', 'failed', 'budget_exhausted'));
alter table public.research_runs add column if not exists deadline_at timestamptz;
update public.research_runs set deadline_at = created_at + interval '240 seconds' where deadline_at is null;
alter table public.research_runs alter column deadline_at set not null;
alter table public.research_runs alter column cost_usd type numeric(18,12);
alter table public.research_stages add column if not exists owner text, add column if not exists searches int not null default 0;
alter table public.research_stages alter column cost_usd type numeric(18,12);
alter table public.sources add column if not exists excerpt text;
alter table public.leads add column if not exists name text, add column if not exists company text, add column if not exists role text,
  add column if not exists free_provider boolean not null default false;
alter table public.usage_events add column if not exists reserved_usd numeric(18,12) not null default 0,
  add column if not exists outcome text not null default 'ok' check (outcome in ('pending', 'ok', 'invalid', 'rejected', 'uncertain')),
  add column if not exists cost_reported boolean not null default true;
alter table public.usage_events alter column cost_usd type numeric(18,12);

create or replace function public.xray_spend_since(ts timestamptz)
returns numeric language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(case when cost_reported or outcome = 'rejected' then cost_usd else reserved_usd end), 0)
  from public.usage_events where created_at >= ts;
$$;

create or replace function public.xray_create_run(p jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_company uuid;
  v_run uuid;
  v_daily numeric;
  v_monthly numeric;
  v_active numeric;
  v_budget numeric := (p->>'budgetUsd')::numeric;
  v_day timestamptz := date_trunc('day', now(), 'UTC');
  v_month timestamptz := date_trunc('month', now(), 'UTC');
begin
  perform pg_advisory_xact_lock(781095230194);
  select public.xray_spend_since(v_day), public.xray_spend_since(v_month),
    (select coalesce(sum(greatest(0, r.budget_usd - coalesce((
      select sum(case when u.cost_reported or u.outcome = 'rejected' then u.cost_usd else u.reserved_usd end)
      from public.usage_events u where u.run_id = r.id
    ), 0))), 0)
     from public.research_runs r where r.status in ('queued', 'running') and r.deadline_at > now())
  into v_daily, v_monthly, v_active;
  if v_daily + v_active + v_budget > (p->>'dailyLimit')::numeric
      or v_monthly + v_active + v_budget > (p->>'monthlyLimit')::numeric then
    return null;
  end if;
  insert into public.companies (domain) values (p->>'domain') on conflict (domain) do nothing;
  select id into strict v_company from public.companies where domain = p->>'domain';
  insert into public.research_runs (company_id, slug, target_url, budget_usd, ip_hash, reused_from, deadline_at, expires_at)
    values (v_company, p->>'slug', p->>'targetUrl', v_budget, p->>'ipHash', (p->>'reusedFrom')::uuid,
      now() + make_interval(secs => (p->>'timeoutSeconds')::int), now() + make_interval(days => (p->>'cacheDays')::int))
    returning id into v_run;
  insert into public.research_stages (run_id, name)
    select v_run, name from unnest(array['validate','fetch_site','business','competitive','industry',
      'technology','opportunities','solutions','quality','compose']) as stages(name);
  return v_run;
end;
$$;

create or replace function public.xray_begin_stage(p_run uuid, p_stage text, p_owner text)
returns boolean language sql security invoker set search_path = '' as $$
  with claimed as (
    update public.research_stages s set status = 'running', started_at = coalesce(s.started_at, now()), owner = p_owner
      where s.run_id = p_run and s.name = p_stage and
        (s.status = 'pending' or (s.status = 'running' and s.owner = p_owner))
        and exists (select 1 from public.research_runs r where r.id = p_run and r.status = 'running')
      returning 1
  )
  select exists(select 1 from claimed);
$$;

create or replace function public.xray_save_stage(p_run uuid, p_stage jsonb, p_sources jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.research_runs where id = p_run for update;
  update public.research_stages set status = p_stage->>'status', output = p_stage->'output',
      completed_at = (p_stage->>'completedAt')::timestamptz, model = p_stage->>'model', provider = p_stage->>'provider',
      input_tokens = (p_stage->>'inputTokens')::int, output_tokens = (p_stage->>'outputTokens')::int,
      cost_usd = (p_stage->>'costUsd')::numeric, tools = p_stage->'tools', searches = (p_stage->>'searches')::int,
      duration_ms = (p_stage->>'durationMs')::int, attempts = (p_stage->>'attempts')::int, error = p_stage->>'error'
    where run_id = p_run and name = p_stage->>'name' and status = 'running';
  if not found then return; end if;
  insert into public.sources (run_id, id, url, title, origin, retrieved_at, excerpt)
    select p_run, item->>'id', item->>'url', item->>'title', item->>'origin', (item->>'retrievedAt')::timestamptz, item->>'excerpt'
    from jsonb_array_elements(p_sources) item
    on conflict (run_id, id) do update set url = excluded.url, title = excluded.title, origin = excluded.origin,
      retrieved_at = excluded.retrieved_at, excerpt = excluded.excerpt;
  if p_stage->>'name' = 'business' and p_stage->>'status' = 'done' then
    update public.research_runs set business_profile = p_stage->'output' where id = p_run;
  end if;
end;
$$;

create or replace function public.xray_reserve_attempt(p_run uuid, p_stage text, p_model text, p_amount numeric, p_cap numeric)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  r public.research_runs%rowtype;
  v_total numeric;
  v_stage numeric;
  v_count int;
  v_id uuid;
begin
  select * into strict r from public.research_runs where id = p_run for update;
  if r.status <> 'running' or r.deadline_at <= clock_timestamp() then return 'inactive'; end if;
  select coalesce(sum(charged), 0), coalesce(sum(charged) filter (where stage_name = p_stage), 0),
      count(*) filter (where stage_name = p_stage)
    into v_total, v_stage, v_count
    from (select stage_name, case when cost_reported or outcome = 'rejected' then cost_usd else reserved_usd end as charged
      from public.usage_events where run_id = p_run) u;
  if v_count >= 2 then return 'attempt_limit'; end if;
  if v_total + p_amount > r.budget_usd or v_stage + p_amount > p_cap then return 'budget'; end if;
  insert into public.usage_events (run_id, stage_name, model, provider, reserved_usd, cost_usd, cost_reported, outcome)
    values (p_run, p_stage, p_model, 'openrouter', p_amount, 0, false, 'pending') returning id into v_id;
  return v_id::text;
end;
$$;

create or replace function public.xray_settle_attempt(p_id uuid, p_use jsonb, p_outcome text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_run uuid;
  v_cost numeric := (p_use->>'costUsd')::numeric;
begin
  select run_id into strict v_run from public.usage_events where id = p_id;
  perform 1 from public.research_runs where id = v_run for update;
  update public.usage_events set model = p_use->>'model', provider_request_id = p_use->>'generationId',
      input_tokens = (p_use->>'inputTokens')::int, output_tokens = (p_use->>'outputTokens')::int,
      cost_usd = coalesce(v_cost, 0), cost_reported = v_cost is not null, outcome = p_outcome, details = p_use
    where id = p_id and outcome = 'pending';
  if found and v_cost is not null then
    update public.research_runs set cost_usd = cost_usd + v_cost where id = v_run;
  end if;
exception when unique_violation then
  update public.usage_events set outcome = 'rejected' where id = p_id and outcome = 'pending';
end;
$$;

create or replace function public.xray_finish_run(p_run uuid, p_status text, p_report jsonb, p_proto jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r public.research_runs%rowtype;
begin
  update public.research_runs set status = p_status, completed_at = now(), report = p_report,
    business_profile = coalesce(p_report->'business', business_profile)
    where id = p_run and status in ('queued', 'running') returning * into r;
  if not found then return; end if;
  update public.research_stages set status = 'skipped', completed_at = now(),
      error = case when p_status = 'budget_exhausted' then 'budget' else 'Run ended.' end
    where run_id = p_run and status in ('pending', 'running');
  if p_report is null then return; end if;

  insert into public.competitors (run_id, id, name, url, positioning, capabilities)
    select p_run, item->>'id', item->>'name', item->>'url', item->'positioning', item->'capabilities'
    from jsonb_array_elements(p_report->'competitors') item on conflict do nothing;
  insert into public.industry_findings (run_id, id, type, region, claim, source_ids)
    select p_run, item->>'id', item->>'type', item->>'region', item->'claim', item->'sourceIds'
    from jsonb_array_elements(p_report->'industry') item on conflict do nothing;
  insert into public.opportunities (run_id, id, title, problem, hypothesis, impact, effort, evidence, archetypes)
    select p_run, item->>'id', item->>'title', item->'problem', item->'hypothesis', (item->>'impact')::int,
      (item->>'effort')::int, item->'evidence', item->'archetypes'
    from jsonb_array_elements(p_report->'opportunities') item on conflict do nothing;
  insert into public.solution_concepts (run_id, id, title, opportunity_ids, flow, integrations, archetype)
    select p_run, item->>'id', item->>'title', item->'opportunityIds', item->'flow', item->'integrations', item->>'archetype'
    from jsonb_array_elements(p_report->'solutions') item on conflict do nothing;
  if p_proto is not null then
    insert into public.prototype_configs (run_id, config) values (p_run, p_proto) on conflict do nothing;
  end if;
  if r.reused_from is null then
    update public.companies set public_profile = (select output from public.research_stages
      where run_id = p_run and name = 'business' and status = 'done'), public_expires_at = r.expires_at,
      public_research = (select jsonb_object_agg(name, output) from public.research_stages where run_id = p_run
        and status = 'done' and name in ('business','competitive','industry','technology'))
      where id = r.company_id and (public_expires_at is null or public_expires_at <= r.expires_at);
  end if;
end;
$$;

create or replace function public.xray_save_lead(p_run uuid, p_lead jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_existing uuid;
  v_lead uuid;
begin
  select lead_id into strict v_existing from public.research_runs where id = p_run for update;
  if v_existing is not null then return false; end if;
  insert into public.leads (run_id, email, name, company, role, free_provider, consented_at)
    values (p_run, p_lead->>'email', p_lead->>'name', p_lead->>'company', p_lead->>'role',
      (p_lead->>'freeProvider')::boolean, now()) returning id into v_lead;
  update public.research_runs set lead_id = v_lead, unlocked_at = now() where id = p_run;
  insert into public.conversion_events (run_id, type, consented_at)
    values (p_run, 'lead_submitted', now()), (p_run, 'report_unlocked', now());
  return true;
end;
$$;

revoke execute on function public.xray_create_run(jsonb), public.xray_begin_stage(uuid,text,text),
  public.xray_save_stage(uuid,jsonb,jsonb), public.xray_reserve_attempt(uuid,text,text,numeric,numeric),
  public.xray_settle_attempt(uuid,jsonb,text),
  public.xray_finish_run(uuid,text,jsonb,jsonb), public.xray_save_lead(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.xray_create_run(jsonb), public.xray_begin_stage(uuid,text,text),
  public.xray_save_stage(uuid,jsonb,jsonb), public.xray_reserve_attempt(uuid,text,text,numeric,numeric),
  public.xray_settle_attempt(uuid,jsonb,text),
  public.xray_finish_run(uuid,text,jsonb,jsonb), public.xray_save_lead(uuid,jsonb) to service_role;

commit;
