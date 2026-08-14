-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- identidad, RLS y permisos.
-- Regla de oro: los datos de los Mentees solo son legibles por una sesion
-- autenticada cuyo correo termina en @tec.mx. Se valida aqui, en Postgres,
-- no en el cliente.

-- ---------------------------------------------------------------- identidad

create or replace function public.is_tec()
returns boolean
language sql
stable
set search_path = public, auth
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) like '%@tec.mx'
$$;

-- A01739410 se deriva de a01739410@tec.mx. El Peer nunca lo escribe.
create or replace function public.uni_id_from_email(p_email text)
returns text
language sql
immutable
as $$
  select upper(btrim(split_part(lower(coalesce(p_email, '')), '@', 1)))
$$;

-- Bloqueo duro de dominio: si el correo no es @tec.mx, el alta falla y la
-- cuenta jamas llega a existir en auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_uni   text;
begin
  if v_email not like '%@tec.mx' then
    raise exception 'DOMAIN_NOT_ALLOWED: solo se permiten cuentas @tec.mx';
  end if;

  v_uni := public.uni_id_from_email(v_email);

  insert into public.peers (id, uni_id, full_name, email)
  values (
    new.id,
    v_uni,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      v_uni
    ),
    v_email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------------------------------- RLS

alter table public.peers          enable row level security;
alter table public.mentees        enable row level security;
alter table public.listings       enable row level security;
alter table public.matches        enable row level security;
alter table public.notifications  enable row level security;

-- Nadie escribe directo. Toda mutacion pasa por los RPC de 0003.
revoke all on public.peers, public.mentees, public.listings,
              public.matches, public.notifications
  from anon, authenticated;

grant select on public.peers, public.mentees, public.listings,
                public.matches, public.notifications
  to authenticated;

-- Lectura: cualquier sesion @tec.mx.
drop policy if exists peers_select    on public.peers;
drop policy if exists mentees_select  on public.mentees;
drop policy if exists listings_select on public.listings;

create policy peers_select    on public.peers          for select to authenticated using (public.is_tec());
create policy mentees_select  on public.mentees        for select to authenticated using (public.is_tec());
create policy listings_select on public.listings       for select to authenticated using (public.is_tec());

-- Un match solo lo ven sus dos participantes.
drop policy if exists matches_select on public.matches;
create policy matches_select on public.matches for select to authenticated
using (
  public.is_tec()
  and exists (
    select 1 from public.listings l
    where l.id in (matches.wanted_listing_id, matches.offered_listing_id)
      and l.peer_id = auth.uid()
  )
);

-- Las notificaciones son estrictamente propias.
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
using (public.is_tec() and peer_id = auth.uid());

-- Sin politicas de INSERT / UPDATE / DELETE: nada se borra nunca y todo
-- cambio de estado ocurre dentro de una funcion que valida al llamante.

-- ---------------------------------------------------------------- realtime

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.listings;
    alter publication supabase_realtime add table public.notifications;
  end if;
exception
  when duplicate_object then null;
end;
$$;
