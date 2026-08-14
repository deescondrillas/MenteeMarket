-- Simula lo que Supabase ya trae: roles anon/authenticated y el esquema auth.
create role anon nologin;
create role authenticated nologin;
grant usage on schema public to anon, authenticated;

create schema if not exists auth;
create table auth.users (
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb default '{}'::jsonb
);

-- auth.uid() / auth.jwt() leen de un GUC para poder cambiar de "sesion".
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid
$$;

create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb
$$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
