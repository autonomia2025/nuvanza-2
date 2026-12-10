begin;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique check (domain = lower(domain) and char_length(domain) between 3 and 253),
  public_profile jsonb check (jsonb_typeof(public_profile) = 'object'),
  public_research jsonb check (jsonb_typeof(public_research) = 'object'),
  public_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.research_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  slug text not null unique,
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed')),
  target_url text not null,
  budget_usd numeric(10,6) not null check (budget_usd >= 0),
  cost_usd numeric(10,6) not null default 0 check (cost_usd >= 0),
  ip_hash text,
  user_context jsonb not null default '{}'::jsonb check (jsonb_typeof(user_context) = 'object'),
  context_consented_at timestamptz,
  business_profile jsonb check (jsonb_typeof(business_profile) = 'object'),
  report jsonb check (jsonb_typeof(report) = 'object'),
  lead_id uuid,
  reused_from uuid,
  started_at timestamptz,
  completed_at timestamptz,
  unlocked_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, reused_from) references public.research_runs(company_id, id)
    on delete set null (reused_from),
  check (reused_from <> id)
);

create table if not exists public.research_stages (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.research_runs(id) on delete cascade,
  name text not null check (name in (
    'validate', 'fetch_site', 'business', 'competitive', 'industry',
    'technology', 'opportunities', 'solutions', 'quality', 'compose'
  )),
  status text not null default 'pending' check (status in (
    'pending', 'running', 'done', 'failed', 'skipped', 'skipped_budget'
  )),
  model text,
  provider text,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  cost_usd numeric(10,6) not null default 0 check (cost_usd >= 0),
  tools jsonb not null default '[]'::jsonb check (jsonb_typeof(tools) = 'array'),
  duration_ms integer check (duration_ms >= 0),
  attempts smallint not null default 0 check (attempts between 0 and 2),
  error text,
  output jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, name)
);

create table if not exists public.sources (
  run_id uuid not null references public.research_runs(id) on delete cascade,
  id text not null,
  url text not null,
  title text not null,
  origin text not null check (origin in ('site_fetch', 'web_search', 'competitor_fetch')),
  retrieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (run_id, id)
);

create table if not exists public.competitors (
  run_id uuid not null references public.research_runs(id) on delete cascade,
  id text not null,
  name text not null,
  url text not null,
  positioning jsonb not null check (jsonb_typeof(positioning) = 'object'),
  capabilities jsonb not null default '{}'::jsonb check (jsonb_typeof(capabilities) = 'object'),
  created_at timestamptz not null default now(),
  primary key (run_id, id)
);

create table if not exists public.industry_findings (
  run_id uuid not null references public.research_runs(id) on delete cascade,
  id text not null,
  type text not null check (type in ('trend', 'case', 'automation')),
  region text not null,
  claim jsonb not null check (jsonb_typeof(claim) = 'object'),
  source_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(source_ids) = 'array'),
  created_at timestamptz not null default now(),
  primary key (run_id, id)
);

create table if not exists public.opportunities (
  run_id uuid not null references public.research_runs(id) on delete cascade,
  id text not null,
  title text not null,
  problem jsonb not null check (jsonb_typeof(problem) = 'object'),
  kind text generated always as (problem ->> 'kind') stored not null check (
    kind in ('observed', 'user_provided', 'documented_trend', 'ai_hypothesis', 'unknown')
  ),
  hypothesis jsonb not null check (
    jsonb_typeof(hypothesis) = 'object' and hypothesis ->> 'kind' is not distinct from 'ai_hypothesis'
  ),
  impact smallint not null check (impact between 1 and 5),
  effort smallint not null check (effort between 1 and 5),
  evidence jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence) = 'array'),
  archetypes jsonb not null check (jsonb_typeof(archetypes) = 'array'),
  created_at timestamptz not null default now(),
  primary key (run_id, id)
);

create table if not exists public.solution_concepts (
  run_id uuid not null references public.research_runs(id) on delete cascade,
  id text not null,
  title text not null,
  opportunity_ids jsonb not null check (jsonb_typeof(opportunity_ids) = 'array'),
  flow jsonb not null check (jsonb_typeof(flow) = 'array'),
  integrations jsonb not null default '[]'::jsonb check (jsonb_typeof(integrations) = 'array'),
  archetype text not null check (archetype in (
    'commercial_management', 'document_management', 'operations_logistics',
    'business_intelligence', 'ai_agents', 'automation'
  )),
  created_at timestamptz not null default now(),
  primary key (run_id, id)
);

create table if not exists public.prototype_configs (
  run_id uuid primary key references public.research_runs(id) on delete cascade,
  schema_version smallint not null default 1 check (schema_version = 1),
  config jsonb not null check (
    jsonb_typeof(config) = 'object' and config -> 'schemaVersion' is not distinct from '1'::jsonb
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.research_runs(id) on delete cascade,
  email text not null,
  commercial_status text not null default 'new' check (
    commercial_status in ('new', 'contacted', 'qualified', 'meeting_booked', 'won', 'lost')
  ),
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, id)
);

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.research_runs'::regclass and conname = 'research_runs_lead_fkey'
  ) then
    alter table public.research_runs add constraint research_runs_lead_fkey
      foreign key (id, lead_id) references public.leads(run_id, id) on delete set null (lead_id);
  end if;
end;
$migration$;

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.research_runs(id) on delete set null,
  stage_name text check (stage_name in (
    'validate', 'fetch_site', 'business', 'competitive', 'industry',
    'technology', 'opportunities', 'solutions', 'quality', 'compose'
  )),
  provider text not null,
  provider_request_id text,
  model text not null,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  cost_usd numeric(10,6) not null check (cost_usd >= 0),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  unique (provider, provider_request_id)
);

create table if not exists public.conversion_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.research_runs(id) on delete cascade,
  type text not null check (
    type in ('report_unlocked', 'lead_submitted', 'contact_requested') or type ~ '^booking_[a-z][a-z0-9_]*$'
  ),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  consented_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  key text primary key check (char_length(key) between 1 and 256),
  window_started_at timestamptz not null default now(),
  hits integer not null check (hits > 0),
  created_at timestamptz not null default now()
);

create index if not exists research_runs_company_created_idx on public.research_runs (company_id, created_at desc);
create index if not exists research_runs_created_idx on public.research_runs (created_at);
create index if not exists research_runs_reused_idx on public.research_runs (company_id, reused_from);
create index if not exists usage_events_created_idx on public.usage_events (created_at);
create index if not exists usage_events_run_idx on public.usage_events (run_id);
create index if not exists conversion_events_run_created_idx on public.conversion_events (run_id, created_at);
create index if not exists rate_limits_window_started_idx on public.rate_limits (window_started_at);

alter table public.companies enable row level security;
alter table public.research_runs enable row level security;
alter table public.research_stages enable row level security;
alter table public.sources enable row level security;
alter table public.competitors enable row level security;
alter table public.industry_findings enable row level security;
alter table public.opportunities enable row level security;
alter table public.solution_concepts enable row level security;
alter table public.prototype_configs enable row level security;
alter table public.leads enable row level security;
alter table public.usage_events enable row level security;
alter table public.conversion_events enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.companies, public.research_runs, public.research_stages, public.sources,
  public.competitors, public.industry_findings, public.opportunities, public.solution_concepts,
  public.prototype_configs, public.leads, public.usage_events, public.conversion_events, public.rate_limits
  from public, anon, authenticated;

grant select, insert, update, delete on public.companies, public.research_runs, public.research_stages,
  public.sources, public.competitors, public.industry_findings, public.opportunities, public.solution_concepts,
  public.prototype_configs, public.leads, public.usage_events, public.conversion_events, public.rate_limits
  to service_role;

create or replace function public.xray_spend_since(ts timestamptz)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $function$
  select coalesce(sum(cost_usd), 0) from public.usage_events where created_at >= ts;
$function$;

-- A limit of N permits the first N hits in a window anchored on the first hit.
create or replace function public.xray_rate_hit(key text, window_seconds int, max int)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  hit_at timestamptz := clock_timestamp();
  window_length interval;
begin
  if key is null or char_length(btrim(key)) not between 1 and 256
      or window_seconds is null or window_seconds < 1 or max is null or max < 1 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;
  window_length := make_interval(secs => window_seconds);

  insert into public.rate_limits as counter (key, window_started_at, hits)
    values (key, hit_at, 1)
    on conflict on constraint rate_limits_pkey do update
    set window_started_at = case
          when counter.window_started_at <= hit_at - window_length then hit_at
          else counter.window_started_at
        end,
        hits = case
          when counter.window_started_at <= hit_at - window_length then 1
          else counter.hits + 1
        end
    where counter.window_started_at <= hit_at - window_length or counter.hits < max;

  return found;
end;
$function$;

revoke execute on function public.xray_spend_since(timestamptz) from public, anon, authenticated;
revoke execute on function public.xray_rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.xray_spend_since(timestamptz) to service_role;
grant execute on function public.xray_rate_hit(text, int, int) to service_role;

create or replace view public.sofia_context with (security_invoker = true) as
select
  company.id as company_id,
  company.domain,
  run.id as run_id,
  run.status as run_status,
  coalesce(run.business_profile, company.public_profile) as profile,
  coalesce(competitors.items, '[]'::jsonb) as competitors,
  coalesce(opportunities.items, '[]'::jsonb) as opportunities,
  coalesce(solutions.items, '[]'::jsonb) as solutions,
  lead.id as lead_id,
  lead.commercial_status,
  case when lead.consented_at is not null then lead.email end as lead_email,
  case when run.context_consented_at is not null then run.user_context end as user_context,
  coalesce(events.interactions, '[]'::jsonb) as interactions,
  coalesce(events.meetings, '[]'::jsonb) as meetings,
  coalesce(history.items, '[]'::jsonb) as run_history
from public.companies as company
left join public.research_runs as run on run.company_id = company.id
left join public.leads as lead on lead.run_id = run.id and lead.id = run.lead_id
left join lateral (
  select jsonb_agg(to_jsonb(item) - 'run_id' order by item.created_at, item.id) as items
  from public.competitors as item where item.run_id = run.id
) as competitors on true
left join lateral (
  select jsonb_agg(to_jsonb(item) - 'run_id' order by item.created_at, item.id) as items
  from public.opportunities as item where item.run_id = run.id
) as opportunities on true
left join lateral (
  select jsonb_agg(to_jsonb(item) - 'run_id' order by item.created_at, item.id) as items
  from public.solution_concepts as item where item.run_id = run.id
) as solutions on true
left join lateral (
  select
    jsonb_agg(event order by created_at, id) as interactions,
    jsonb_agg(event order by created_at, id) filter (where type ~ '^booking_') as meetings
  from (
    select id, type, created_at, jsonb_build_object(
      'type', type, 'createdAt', created_at, 'payload', payload
    ) as event
    from public.conversion_events where run_id = run.id and consented_at is not null
  ) as authorized
) as events on true
left join lateral (
  select jsonb_agg(jsonb_build_object(
    'id', previous.id, 'status', previous.status, 'createdAt', previous.created_at,
    'completedAt', previous.completed_at, 'reusedFrom', previous.reused_from
  ) order by previous.created_at desc, previous.id) as items
  from public.research_runs as previous where previous.company_id = company.id
) as history on true;

revoke all on public.sofia_context from public, anon, authenticated;
grant select on public.sofia_context to service_role;

commit;
