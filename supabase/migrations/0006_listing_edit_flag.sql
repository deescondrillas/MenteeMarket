-- v1.0.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- editar, eliminar y reportar una publicacion.
-- Las tres acciones se abren solo mientras el listing sigue 'open': en cuanto
-- se cruza, quien manda es el flujo de cerrar/rechazar de 0003, que ya sabe
-- avisarle a la contraparte. Aqui no se duplica esa logica.

-- --------------------------------------------------------------- reportes

-- El contador vive desnormalizado en el listing para que el market pueda
-- pintar el aviso sin que nadie tenga que leer quien reporto a quien.
alter table public.listings
  add column if not exists flags_count integer not null default 0;

create table if not exists public.listing_flags (
  id          uuid        primary key default gen_random_uuid(),
  listing_id  uuid        not null references public.listings (id) on delete cascade,
  peer_id     uuid        not null references public.peers (id)    on delete cascade,
  created_at  timestamptz not null default now(),
  -- Un Peer, un reporte: sin esto el contador se infla solo.
  constraint listing_flags_once unique (listing_id, peer_id)
);

alter table public.listing_flags enable row level security;

revoke all on public.listing_flags from anon, authenticated;
grant select on public.listing_flags to authenticated;

-- Solo los propios. El resto del mundo se entera por flags_count, que no
-- dice quien: el aviso sirve para corregir el dato, no para senalar a nadie.
drop policy if exists listing_flags_select on public.listing_flags;
create policy listing_flags_select on public.listing_flags for select to authenticated
using (public.is_tec() and peer_id = auth.uid());

-- ---------------------------------------------------- notificaciones (0001)

-- Un reporte cuelga de un listing, no de un match: hasta ahora toda
-- notificacion nacia de un cruce y por eso match_id era obligatorio.
alter table public.notifications alter column match_id drop not null;
alter table public.notifications
  add column if not exists listing_id uuid references public.listings (id) on delete cascade;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in ('match', 'closed', 'rejected', 'flagged'));

-- Cada tipo cuelga de una sola cosa, y siempre trae esa cosa.
alter table public.notifications drop constraint if exists notifications_target_rule;
alter table public.notifications
  add constraint notifications_target_rule check (
    (type =  'flagged' and listing_id is not null and match_id is null)
    or
    (type <> 'flagged' and match_id is not null and listing_id is null)
  );

-- ------------------------------------------------------------------ editar

-- La matricula no se toca: es la llave del Mentee y la comparten todos los
-- Peers. Para corregirla hay que eliminar y volver a publicar.
create or replace function public.update_listing(
  p_listing_id       uuid,
  p_mentee_name      text,
  p_mentee_community text default null,
  p_phone            text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer    public.peers := public.current_peer();
  v_listing public.listings;
  v_name    text := btrim(regexp_replace(coalesce(p_mentee_name, ''), '\s+', ' ', 'g'));
  v_comm    text := nullif(btrim(coalesce(p_mentee_community, '')), '');
  v_phone   text := public.normalize_phone(p_phone);
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    raise exception 'LISTING_NOT_FOUND';
  end if;
  if v_listing.peer_id <> v_peer.id then
    raise exception 'NOT_LISTING_OWNER';
  end if;
  if v_listing.status <> 'open' then
    raise exception 'LISTING_NOT_EDITABLE: la publicacion ya esta cruzada o cerrada';
  end if;

  -- Las mismas reglas que create_listing, para que editar no sea una puerta
  -- trasera que deje pasar lo que publicar rechaza.
  if char_length(v_name) < 2 then
    raise exception 'INVALID_MENTEE_NAME: escribe el nombre completo del Mentee';
  end if;
  if not public.is_community(v_comm) then
    raise exception 'INVALID_COMMUNITY: esa comunidad no existe';
  end if;

  if v_listing.kind = 'offered' then
    if v_phone is null or char_length(public.phone_digits(v_phone)) not between 10 and 15 then
      raise exception 'INVALID_PHONE: el telefono debe tener entre 10 y 15 digitos';
    end if;
  else
    v_phone := null;
  end if;

  -- El Mentee es una identidad compartida: corregir aqui su nombre lo corrige
  -- para todos. Es el precio de poder arreglar un dedazo, y a diferencia de
  -- create_listing (donde gana el primero) esto es una correccion explicita.
  update public.mentees
     set full_name = v_name,
         community = v_comm
   where uni_id = v_listing.mentee_uni_id;

  -- Los datos que se reportaron ya no son los mismos, asi que el aviso se va.
  delete from public.listing_flags where listing_id = v_listing.id;

  update public.listings
     set phone = v_phone,
         flags_count = 0
   where id = v_listing.id;
end;
$$;

-- ---------------------------------------------------------------- eliminar

-- El unico borrado de verdad en todo el esquema. 'open' garantiza que ningun
-- match lo referencia, y dejarlo como 'closed' solo serviria para que a su
-- dueno le quedara un chip fantasma en Mis Mentees.
create or replace function public.delete_listing(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer    public.peers := public.current_peer();
  v_listing public.listings;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    raise exception 'LISTING_NOT_FOUND';
  end if;
  if v_listing.peer_id <> v_peer.id then
    raise exception 'NOT_LISTING_OWNER';
  end if;
  if v_listing.status <> 'open' then
    raise exception 'LISTING_NOT_EDITABLE: la publicacion ya esta cruzada o cerrada';
  end if;

  -- El Mentee se queda: otras publicaciones lo referencian con on delete
  -- restrict, y su identidad no es de quien publico.
  delete from public.listings where id = v_listing.id;
end;
$$;

-- ---------------------------------------------------------------- reportar

create or replace function public.flag_listing(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer    public.peers := public.current_peer();
  v_listing public.listings;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    raise exception 'LISTING_NOT_FOUND';
  end if;
  if v_listing.peer_id = v_peer.id then
    raise exception 'CANNOT_FLAG_OWN: no puedes reportar tu propia publicacion';
  end if;
  -- Solo se reporta lo que su dueno todavia puede corregir. Un listing ya
  -- cruzado se resuelve por reject_match, que si sabe deshacer el cruce.
  if v_listing.status <> 'open' then
    raise exception 'LISTING_NOT_EDITABLE: la publicacion ya esta cruzada o cerrada';
  end if;

  begin
    insert into public.listing_flags (listing_id, peer_id)
    values (v_listing.id, v_peer.id);
  exception
    when unique_violation then
      raise exception 'ALREADY_FLAGGED: ya reportaste esta publicacion';
  end;

  update public.listings
     set flags_count = flags_count + 1
   where id = v_listing.id;

  -- Sin remitente: al dueno le sirve saber que revise el dato, no con quien
  -- discutirlo.
  insert into public.notifications (peer_id, listing_id, type)
  values (v_listing.peer_id, v_listing.id, 'flagged');
end;
$$;

-- ------------------------------------------------------------------ vistas

-- market_v gana el contador de reportes y el estado del propio reporte.
-- Van con drop y no con "create or replace" por la misma razon que en 0005.
drop view if exists public.market_v;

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
  mt.id        as match_id,
  l.flags_count,
  -- El RLS de listing_flags ya limita el join a los reportes propios, asi que
  -- esto solo puede ser true para quien reporto.
  (fl.id is not null) as i_flagged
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
left join public.listing_flags fl
       on fl.listing_id = l.id
      and fl.peer_id    = auth.uid()
where l.status in ('open', 'matched')
  and public.is_tec();

-- notifications_v tenia los joins en INNER porque toda notificacion nacia de
-- un match. Un reporte no tiene match, asi que ahora van en LEFT y los datos
-- del Mentee salen de donde haya: del cruce o del listing reportado.
drop view if exists public.notifications_v;

create view public.notifications_v with (security_invoker = true) as
select
  n.id,
  n.type,
  n.read_at,
  n.created_at,
  n.match_id,
  n.listing_id,
  coalesce(mt.mentee_uni_id, fl.mentee_uni_id) as mentee_uni_id,
  m.full_name                as mentee_name,
  m.community                as mentee_community,
  mt.status                  as match_status,
  coalesce(o.phone, fl.phone) as mentee_phone,
  coalesce(w.peer_id = n.peer_id, false) as i_am_requester,
  cp.uni_id                  as counterpart_uni_id,
  cp.full_name               as counterpart_name,
  cp.phone                   as counterpart_phone,
  cp.community               as counterpart_community
from public.notifications n
left join public.matches  mt on mt.id     = n.match_id
left join public.listings fl on fl.id     = n.listing_id
left join public.mentees  m  on m.uni_id  = coalesce(mt.mentee_uni_id, fl.mentee_uni_id)
left join public.listings w  on w.id      = mt.wanted_listing_id
left join public.listings o  on o.id      = mt.offered_listing_id
left join public.peers    cp on cp.id     = case when w.peer_id = n.peer_id then o.peer_id else w.peer_id end
where n.peer_id = auth.uid()
  and public.is_tec();

revoke all on public.market_v, public.notifications_v from anon, authenticated;
grant select on public.market_v, public.notifications_v to authenticated;

-- --------------------------------------------------------------- permisos

revoke all on function public.update_listing(uuid, text, text, text) from public;
revoke all on function public.delete_listing(uuid)                   from public;
revoke all on function public.flag_listing(uuid)                     from public;

grant execute on function public.update_listing(uuid, text, text, text) to authenticated;
grant execute on function public.delete_listing(uuid)                   to authenticated;
grant execute on function public.flag_listing(uuid)                     to authenticated;
