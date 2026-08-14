-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- vistas de lectura.
-- Dos candados, no uno: security_invoker hace que las politicas de 0002
-- sigan aplicando dentro de la vista, y ademas cada vista repite is_tec()
-- en su WHERE. Si algun dia alguien recrea una vista sin security_invoker,
-- sigue sin filtrarse un solo telefono.

-- El market: publicaciones vivas de todos, con su Mentee y su Peer.
create or replace view public.market_v with (security_invoker = true) as
select
  l.id,
  l.mentee_uni_id,
  m.full_name  as mentee_name,
  l.kind,
  l.phone      as mentee_phone,
  l.status,
  l.created_at,
  l.peer_id,
  p.uni_id     as peer_uni_id,
  p.full_name  as peer_name,
  p.phone      as peer_phone,
  (l.peer_id = auth.uid()) as is_mine,
  -- Solo sale en los chips propios: un tercero ve el color del cruce, nunca
  -- su identificador. No depende del RLS de matches para no filtrarlo.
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

-- Mis mentees: todo Mentee que he pedido alguna vez. Nunca desaparece.
-- El telefono aparece cuando hay un match vivo o ya cerrado.
create or replace view public.my_mentees_v with (security_invoker = true) as
select
  w.id            as listing_id,
  w.mentee_uni_id,
  m.full_name     as mentee_name,
  w.status        as listing_status,
  w.created_at,
  mt.id           as match_id,
  mt.status       as match_status,
  o.phone         as mentee_phone,
  op.id           as offer_peer_id,
  op.uni_id       as offer_peer_uni_id,
  op.full_name    as offer_peer_name,
  op.phone        as offer_peer_phone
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

-- La campana: cada notificacion ya resuelta contra los datos del otro Peer.
create or replace view public.notifications_v with (security_invoker = true) as
select
  n.id,
  n.type,
  n.read_at,
  n.created_at,
  n.match_id,
  mt.mentee_uni_id,
  m.full_name  as mentee_name,
  mt.status    as match_status,
  o.phone      as mentee_phone,
  (w.peer_id = n.peer_id) as i_am_requester,
  cp.uni_id    as counterpart_uni_id,
  cp.full_name as counterpart_name,
  cp.phone     as counterpart_phone
from public.notifications n
join public.matches  mt on mt.id     = n.match_id
join public.mentees  m  on m.uni_id  = mt.mentee_uni_id
join public.listings w  on w.id      = mt.wanted_listing_id
join public.listings o  on o.id      = mt.offered_listing_id
join public.peers    cp on cp.id     = case when w.peer_id = n.peer_id then o.peer_id else w.peer_id end
where n.peer_id = auth.uid()
  and public.is_tec();

revoke all on public.market_v, public.my_mentees_v, public.notifications_v from anon, authenticated;
grant select on public.market_v, public.my_mentees_v, public.notifications_v to authenticated;
