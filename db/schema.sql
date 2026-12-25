-- Safe to run more than once.
create table if not exists users (
  id    uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name  text not null
);

create table if not exists documents (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references users (id),
  title      text not null,
  content    jsonb not null,
  version    int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists document_shares (
  document_id uuid not null references documents (id) on delete cascade,
  user_id     uuid not null references users (id),
  created_at  timestamptz not null default now(),
  primary key (document_id, user_id)
);

create index if not exists documents_owner_id_idx on documents (owner_id);
create index if not exists document_shares_user_id_idx on document_shares (user_id);

-- Row level security with no policies: Supabase's public (anon) key can read nothing.
-- The app connects as the table owner, from the server only, and is not subject to it.
alter table users enable row level security;
alter table documents enable row level security;
alter table document_shares enable row level security;

insert into users (id, email, name) values
  ('00000000-0000-4000-8000-000000000001', 'olivia@example.com', 'Olivia Owner'),
  ('00000000-0000-4000-8000-000000000002', 'cam@example.com',    'Cam Collaborator'),
  ('00000000-0000-4000-8000-000000000003', 'nora@example.com',   'Nora Noaccess')
on conflict do nothing;
