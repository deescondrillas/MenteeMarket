-- v1.0.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- un Peer de mentira con sus publicaciones, para ver el
-- Market como se ve de verdad: con chips ajenos al lado de los propios.
--
-- Esto NO es una migracion. Es dato de prueba, va aparte y se corre a mano
-- en el SQL Editor de Supabase (o con psql, como el rol postgres: las
-- inserciones de aqui saltan el RLS a proposito, cosa que la app nunca hace).
--
-- Es idempotente: correrlo dos veces no duplica nada. Al final viene el
-- bloque para borrarlo todo cuando ya no haga falta.

-- El uuid va fijo, no gen_random_uuid(): asi el "on conflict do nothing" de
-- abajo funciona y el bloque de limpieza sabe a quien borrar.
-- La matricula sale del correo, igual que con un Peer real: el trigger
-- on_auth_user_created de 0002 crea el renglon en public.peers solo.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values (
  'deadbeef-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'a01700001@tec.mx',
  '{"provider": "google", "providers": ["google"]}'::jsonb,
  '{"full_name": "Renata Villasenor Aguilar"}'::jsonb,
  now(),
  now()
)
on conflict (id) do nothing;

-- El telefono y la comunidad no los pone el trigger: en la app los escribe
-- el Peer en su perfil (set_my_phone / set_my_community). Aqui se ponen a
-- mano porque create_listing exige telefono para dejar publicar.
update public.peers
   set phone     = '5512345678',
       community = 'Krei',
       full_name = 'Renata Villasenor Aguilar'
 where id = 'deadbeef-0000-4000-8000-000000000001';

-- Los dos Mentees. El nombre y la comunidad son identidad compartida: viven
-- en la tabla, no en la publicacion.
insert into public.mentees (uni_id, full_name, community) values
  ('A01749215', 'Bruno Cardoso Lira',    'Energio'),
  ('A01755038', 'Ximena Beltran Ocana',  'Spirita')
on conflict (uni_id) do nothing;

-- Una oferta y una peticion, una en cada columna del Market, las dos de
-- Renata. Desde tu sesion salen sin el lapiz: llevan el sello de reportar.
--   * A01749215 cae en 'Disponibles' -> puedes Solicitar contacto
--   * A01755038 cae en 'Solicitados' -> puedes Compartir contacto
-- El telefono existe solo en la oferta, como manda listings_phone_rule: tu
-- no lo ves hasta que se cruzan.
insert into public.listings (mentee_uni_id, peer_id, kind, phone)
select 'A01749215', 'deadbeef-0000-4000-8000-000000000001', 'offered', '5598765432'
where not exists (
  select 1 from public.listings
   where mentee_uni_id = 'A01749215'
     and peer_id = 'deadbeef-0000-4000-8000-000000000001'
     and kind   = 'offered'
     and status <> 'closed'
);

insert into public.listings (mentee_uni_id, peer_id, kind)
select 'A01755038', 'deadbeef-0000-4000-8000-000000000001', 'wanted'
where not exists (
  select 1 from public.listings
   where mentee_uni_id = 'A01755038'
     and peer_id = 'deadbeef-0000-4000-8000-000000000001'
     and kind   = 'wanted'
     and status <> 'closed'
);

-- Comprobacion: deben salir dos renglones, uno 'offered' y uno 'wanted'.
select l.kind, l.mentee_uni_id, m.full_name, m.community, l.phone, l.status
  from public.listings l
  join public.mentees m on m.uni_id = l.mentee_uni_id
 where l.peer_id = 'deadbeef-0000-4000-8000-000000000001'
 order by l.kind;


-- ------------------------------------------------------------------ limpiar

-- Para quitar el Peer de mentira y todo lo suyo. Descomenta y corre.
-- Borrar la cuenta de auth arrastra en cascada al Peer, sus publicaciones,
-- sus matches y sus notificaciones. Los Mentees se quedan (on delete
-- restrict), asi que van aparte y solo si ya nadie mas los publica.

-- delete from auth.users where id = 'deadbeef-0000-4000-8000-000000000001';

-- delete from public.mentees m
--  where m.uni_id in ('A01749215', 'A01755038')
--    and not exists (select 1 from public.listings l where l.mentee_uni_id = m.uni_id);
