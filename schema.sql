create table if not exists public.enquiries (
 id uuid primary key default gen_random_uuid(),
 created timestamptz not null default now(),
 name text not null,
 contact text not null,
 email text not null default '',
 service text not null,
 date date not null,
 location text not null,
 message text not null default '',
 consent boolean not null check (consent),
 status text not null default 'New' check (status in ('New','Contacted','Confirmed','Completed','Cancelled'))
);

create table if not exists public.portfolio (
 id uuid primary key default gen_random_uuid(),
 created timestamptz not null default now(),
 title text not null,
 category text not null,
 kind text not null check (kind in ('image','video')),
 url text not null,
 object_path text
);

alter table public.enquiries enable row level security;
alter table public.portfolio enable row level security;
revoke all on public.enquiries, public.portfolio from anon, authenticated;
grant select, insert, update, delete on public.enquiries, public.portfolio to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portfolio','portfolio',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
