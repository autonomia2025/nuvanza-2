-- Requests sent from the landing contact form ("Conversemos sobre tu proyecto").
create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  company text not null check (char_length(company) between 1 and 120),
  email text not null check (char_length(email) between 3 and 120),
  message text not null check (char_length(message) between 1 and 2000),
  free_provider boolean not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'meeting_booked', 'won', 'lost', 'spam')),
  created_at timestamptz not null default now()
);

create index if not exists contact_requests_created_idx on public.contact_requests (created_at desc);
alter table public.contact_requests enable row level security;
revoke all on public.contact_requests from public, anon, authenticated;
grant select, insert, update on public.contact_requests to service_role;
