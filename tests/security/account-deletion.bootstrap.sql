-- Disposable database only.
\set ON_ERROR_STOP on
create schema auth;
create table auth.users(id uuid primary key);
create table public.user_data(id bigint generated always as identity primary key,user_id uuid not null,tool text not null,data jsonb not null,unique(user_id,tool));
create table public.moving_transport_events(id bigint generated always as identity primary key,owner_id uuid not null);
insert into auth.users values('a0000000-0000-4000-8000-000000000001'),('a0000000-0000-4000-8000-000000000002');
insert into public.user_data(user_id,tool,data) select id,'haushaltsbuch','{}' from auth.users;
insert into public.moving_transport_events(owner_id) select id from auth.users;
-- A row left behind by an account that was deleted earlier.
insert into public.user_data(user_id,tool,data) values('a0000000-0000-4000-8000-000000000009','haushaltsbuch','{}');
