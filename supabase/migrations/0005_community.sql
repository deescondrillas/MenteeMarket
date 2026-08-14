-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- comunidad (opcional) en Peers y Mentees.
-- Los renglones que ya existen se quedan en null y se pintan neutros: no hay
-- backfill que inventar, nadie sabe a que comunidad pertenecian.

-- Una sola definicion de la lista, para que las dos tablas no se separen.
create or replace function public.is_community(p_name text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_name is null or p_name in
    ('Talenta', 'Spirita', 'Pasio', 'Energio', 'Reflekto', 'Ekvilibro', 'Krei');
$$;

alter table public.peers   add column if not exists community text;
alter table public.mentees add column if not exists community text;

alter table public.peers   drop constraint if exists peers_community_valid;
alter table public.mentees drop constraint if exists mentees_community_valid;

alter table public.peers
  add constraint peers_community_valid check (public.is_community(community));
alter table public.mentees
  add constraint mentees_community_valid check (public.is_community(community));

-- ------------------------------------------------ la comunidad del propio Peer

-- Igual que set_my_phone: el Peer solo puede tocar su propio renglon, y solo
-- por aqui. null es valido, la comunidad es opcional.
create or replace function public.set_my_community(p_community text)
returns public.peers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer  public.peers := public.current_peer();
  v_clean text        := nullif(btrim(coalesce(p_community, '')), '');
begin
  if not public.is_community(v_clean) then
    raise exception 'INVALID_COMMUNITY: esa comunidad no existe';
  end if;

  update public.peers
     set community = v_clean, updated_at = now()
   where id = v_peer.id
   returning * into v_peer;

  return v_peer;
end;
$$;

-- ------------------------------------------------------------- publicacion

-- create_listing gana un quinto argumento. La firma de cuatro se va: dejarla
-- viva permitiria publicar por la ruta anterior y perder la comunidad sin
-- que nadie se entere.
drop function if exists public.create_listing(text, text, text, text);

create or replace function public.create_listing(
  p_mentee_uni_id   text,
  p_mentee_name     text,
  p_kind            text,
  p_phone           text default null,
  p_mentee_community text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer   public.peers := public.current_peer();
  v_uni    text := upper(btrim(coalesce(p_mentee_uni_id, '')));
  v_name   text := btrim(regexp_replace(coalesce(p_mentee_name, ''), '\s+', ' ', 'g'));
  v_phone  text := public.normalize_phone(p_phone);
  v_comm   text := nullif(btrim(coalesce(p_mentee_community, '')), '');
  v_id     uuid;
begin
  if v_peer.phone is null then
    raise exception 'PEER_PHONE_REQUIRED: agrega tu telefono en tu perfil antes de publicar';
  end if;
  if p_kind not in ('wanted', 'offered') then
    raise exception 'INVALID_KIND';
  end if;
  if v_uni !~ '^[A-Z]{1,2}[0-9]{6,10}$' then
    raise exception 'INVALID_MENTEE_ID: la matricula debe ser como A01739410';
  end if;
  if char_length(v_name) < 2 then
    raise exception 'INVALID_MENTEE_NAME: escribe el nombre completo del Mentee';
  end if;
  if not public.is_community(v_comm) then
    raise exception 'INVALID_COMMUNITY: esa comunidad no existe';
  end if;

  if p_kind = 'offered' then
    if v_phone is null or char_length(public.phone_digits(v_phone)) not between 10 and 15 then
      raise exception 'INVALID_PHONE: el telefono debe tener entre 10 y 15 digitos';
    end if;
  else
    v_phone := null;
  end if;

  -- Si alguien mas ya registro al Mentee, gana el primer nombre: evita que
  -- una publicacion nueva reescriba el nombre que el otro Peer ya vio.
  insert into public.mentees (uni_id, full_name, community)
  values (v_uni, v_name, v_comm)
  on conflict (uni_id) do nothing;

  -- La comunidad es la excepcion: si el Mentee ya existia sin ella, la primera
  -- publicacion que si la traiga la llena. Nunca la sobreescribe.
  update public.mentees
     set community = v_comm
   where uni_id = v_uni
     and community is null
     and v_comm is not null;

  -- Pedir y ofrecer al mismo Mentee al mismo tiempo no tiene sentido.
  if exists (
    select 1 from public.listings
     where mentee_uni_id = v_uni
       and peer_id       = v_peer.id
       and kind         <> p_kind
       and status       <> 'closed'
  ) then
    raise exception 'OPPOSITE_LISTING_EXISTS: ya tienes una publicacion contraria para este Mentee';
  end if;

  begin
    insert into public.listings (mentee_uni_id, peer_id, kind, phone)
    values (v_uni, v_peer.id, p_kind, v_phone)
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'DUPLICATE_LISTING: ya publicaste este Mentee en esa columna';
  end;

  return v_id;
end;
$$;

-- ------------------------------------------------------------------ vistas

-- Se recrean tal cual las dejo 0004, solo con las columnas de comunidad de
-- mas. Los dos candados siguen: security_invoker y is_tec() en cada WHERE.
--
-- Van con drop y no con "create or replace": replace solo sabe agregar
-- columnas al final, y aqui la comunidad va junto al nombre. Nadie depende
-- de estas dos vistas (notifications_v se lee sola), asi que no hace falta
-- cascade.
drop view if exists public.market_v;
drop view if exists public.my_mentees_v;

create view public.market_v with (security_invoker = true) as
select
  l.id,
  l.mentee_uni_id,
  m.full_name  as mentee_name,
  m.community  as mentee_community,
  l.kind,
  l.phone      as mentee_phone,
  l.status,
  l.created_at,
  l.peer_id,
  p.uni_id     as peer_uni_id,
  p.full_name  as peer_name,
  p.phone      as peer_phone,
  p.community  as peer_community,
  (l.peer_id = auth.uid()) as is_mine,
  mt.id        as match_id
from public.listings l
join public.mentees m on m.uni_id = l.mentee_uni_id
join public.peers   p on p.id     = l.peer_id
left join lateral (
  select mt.id
    from public.matches mt
   where mt.status = 'open'
     and l.peer_id = auth.uid()
     and l.id in (mt.wanted_listing_id, mt.offered_listing_id)
   limit 1
) mt on true
where l.status in ('open', 'matched')
  and public.is_tec();

create view public.my_mentees_v with (security_invoker = true) as
select
  w.id            as listing_id,
  w.mentee_uni_id,
  m.full_name     as mentee_name,
  m.community     as mentee_community,
  w.status        as listing_status,
  w.created_at,
  mt.id           as match_id,
  mt.status       as match_status,
  o.phone         as mentee_phone,
  op.id           as offer_peer_id,
  op.uni_id       as offer_peer_uni_id,
  op.full_name    as offer_peer_name,
  op.phone        as offer_peer_phone,
  op.community    as offer_peer_community
from public.listings w
join public.mentees m on m.uni_id = w.mentee_uni_id
left join lateral (
  select mt.*
    from public.matches mt
   where mt.wanted_listing_id = w.id
     and mt.status <> 'rejected'
   order by mt.created_at desc
   limit 1
) mt on true
left join public.listings o  on o.id  = mt.offered_listing_id
left join public.peers    op on op.id = o.peer_id
where w.kind = 'wanted'
  and w.peer_id = auth.uid()
  and public.is_tec();

revoke all on public.market_v, public.my_mentees_v from anon, authenticated;
grant select on public.market_v, public.my_mentees_v to authenticated;

-- -------------------------------------------------------------- permisos

revoke all on function public.set_my_community(text)                          from public;
revoke all on function public.create_listing(text, text, text, text, text)    from public;
revoke all on function public.is_community(text)                              from public;

grant execute on function public.set_my_community(text)                       to authenticated;
grant execute on function public.create_listing(text, text, text, text, text) to authenticated;
grant execute on function public.is_community(text)                           to authenticated;
