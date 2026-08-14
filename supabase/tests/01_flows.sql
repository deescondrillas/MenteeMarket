\set QUIET on
\pset pager off

create or replace function pg_temp.expect_error(p_sql text, p_needle text) returns void
language plpgsql as $$
declare v_raised boolean := false;
begin
  begin
    execute p_sql;
  exception when others then
    v_raised := true;
    if position(p_needle in sqlerrm) = 0 then
      raise exception 'FALLO: esperaba "%" y llego: %', p_needle, sqlerrm;
    end if;
  end;
  if not v_raised then
    raise exception 'FALLO: esperaba "%" pero la operacion paso', p_needle;
  end if;
end $$;

create or replace function pg_temp.login(p_uid uuid, p_email text) returns void
language sql as $$
  select set_config('test.uid', p_uid::text, false),
         set_config('test.jwt', json_build_object('email', p_email)::text, false);
  select null::void;
$$;

create or replace function pg_temp.assert(p_cond boolean, p_msg text) returns void
language plpgsql as $$
begin
  if not p_cond then raise exception 'FALLO: %', p_msg; end if;
end $$;

\echo '== 1. alta de cuentas =='
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx', '{"full_name":"Ana Ruiz"}'),
  ('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx', '{"full_name":"Beto Lim"}'),
  ('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx', '{"full_name":"Caro Diaz"}');

select pg_temp.assert(
  (select count(*) = 3 from public.peers),
  'el trigger debio crear 3 peers');
select pg_temp.assert(
  (select uni_id = 'A01739410' from public.peers where email = 'a01739410@tec.mx'),
  'uni_id debe derivarse del correo');

\echo '== 2. dominio ajeno rechazado en el alta =='
select pg_temp.expect_error(
  $q$ insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444','alguien@gmail.com') $q$,
  'DOMAIN_NOT_ALLOWED');

\echo '== 3. publicar sin telefono en el perfil =='
select pg_temp.login('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx');
select pg_temp.expect_error(
  $q$ select public.create_listing('A01111111','Mentee Prueba','wanted') $q$,
  'PEER_PHONE_REQUIRED');

\echo '== 4. telefonos de perfil =='
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select public.set_my_phone('55 1111 1111');
select pg_temp.expect_error($q$ select public.set_my_phone('123') $q$, 'INVALID_PHONE');
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select public.set_my_phone('55 2222 2222');

\echo '== 5. validaciones al publicar =='
select pg_temp.expect_error($q$ select public.create_listing('no-es-matricula','X Y','wanted') $q$, 'INVALID_MENTEE_ID');
select pg_temp.expect_error($q$ select public.create_listing('A01234567','A','wanted') $q$, 'INVALID_MENTEE_NAME');
select pg_temp.expect_error($q$ select public.create_listing('A01234567','Nom Bre','offered','12') $q$, 'INVALID_PHONE');
select pg_temp.expect_error($q$ select public.create_listing('A01234567','Nom Bre','vendido') $q$, 'INVALID_KIND');

\echo '== 6. B pide un mentee, A lo ofrece -> match =='
select public.create_listing('A01234567', 'Dani Soto', 'wanted') as wanted_id \gset
select pg_temp.assert((select count(*) = 0 from public.matches), 'aun no debe haber match');

select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select public.create_listing('A01234567', 'Dani Soto', 'offered', '55 3333 3333') as offered_id \gset

select pg_temp.assert((select count(*) = 1 from public.matches where status = 'open'), 'debe existir 1 match abierto');
select pg_temp.assert((select count(*) = 2 from public.listings where status = 'matched'), 'ambos chips deben quedar en matched');
select pg_temp.assert((select count(*) = 2 from public.notifications where type = 'match'), 'ambos peers deben ser notificados');

\echo '== 7. la notificacion trae los datos del otro =='
select pg_temp.assert(
  (select counterpart_uni_id = 'A01755522' and counterpart_phone = '55 2222 2222'
          and mentee_phone = '55 3333 3333' and not i_am_requester
     from public.notifications_v),
  'A (que ofrece) debe ver al Peer que pedia');
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select pg_temp.assert(
  (select counterpart_uni_id = 'A01739410' and counterpart_phone = '55 1111 1111'
          and mentee_phone = '55 3333 3333' and i_am_requester
     from public.notifications_v),
  'B (que pedia) debe ver el telefono del Mentee');

\echo '== 8. duplicados y contrarios =='
select pg_temp.expect_error($q$ select public.create_listing('A01234567','Dani Soto','wanted') $q$, 'DUPLICATE_LISTING');
select pg_temp.expect_error($q$ select public.create_listing('A01234567','Dani Soto','offered','55 9999 9999') $q$, 'OPPOSITE_LISTING_EXISTS');

\echo '== 9. quien ofrece no puede rechazar; un extrano no puede cerrar =='
select id as match_id from public.matches where status = 'open' \gset
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select pg_temp.expect_error(format($q$ select public.reject_match(%L) $q$, :'match_id'), 'ONLY_REQUESTER_CAN_REJECT');
select pg_temp.login('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx');
select pg_temp.expect_error(format($q$ select public.close_match(%L) $q$, :'match_id'), 'NOT_A_PARTICIPANT');

\echo '== 10. B rechaza: la oferta se va, la peticion vuelve a abrirse =='
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select public.reject_match(:'match_id');
select pg_temp.assert((select status = 'rejected' from public.matches where id = :'match_id'), 'el match queda rechazado');
select pg_temp.assert((select status = 'closed' from public.listings where id = :'offered_id'), 'la oferta equivocada se retira');
select pg_temp.assert((select status = 'open' from public.listings where id = :'wanted_id'), 'la peticion vuelve a "sigo buscando"');
select pg_temp.assert((select count(*) = 1 from public.notifications where type = 'rejected'), 'se avisa a quien ofrecio');
select pg_temp.assert((select mentee_phone is null and match_status is null from public.my_mentees_v), 'mis mentees ya no muestra el telefono malo');

\echo '== 11. otro peer ofrece el dato correcto -> vuelve a cruzar =='
select pg_temp.login('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx');
select public.set_my_phone('55 4444 4444');
select public.create_listing('A01234567', 'Dani Soto', 'offered', '55 5555 5555');
select pg_temp.assert((select count(*) = 1 from public.matches where status = 'open'), 'debe cruzar de nuevo');

\echo '== 12. B cierra la interaccion =='
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select id as match2 from public.matches where status = 'open' \gset
select public.close_match(:'match2');
select pg_temp.assert((select count(*) = 0 from public.market_v where mentee_uni_id = 'A01234567'), 'los dos chips salen del market');
select pg_temp.assert(
  (select mentee_phone = '55 5555 5555' and listing_status = 'closed' and offer_peer_uni_id = 'A01900001'
     from public.my_mentees_v where mentee_uni_id = 'A01234567'),
  'mis mentees conserva el chip con el telefono para siempre');
select pg_temp.assert((select count(*) = 1 from public.notifications where type = 'closed'), 'se avisa al otro peer del cierre');
select pg_temp.expect_error(format($q$ select public.close_match(%L) $q$, :'match2'), 'MATCH_NOT_OPEN');

\echo '== 13. la campana =='
select pg_temp.assert((select count(*) > 0 from public.notifications_v where read_at is null), 'hay no leidas');
select public.mark_notifications_read();
select pg_temp.assert((select count(*) = 0 from public.notifications_v where read_at is null), 'ya no hay no leidas');

\echo '== 14. comunidad (opcional) =='
-- A: se pone la suya, se la quita y la vuelve a poner. Solo las siete valen.
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select public.set_my_community('Krei');
select pg_temp.assert((select community = 'Krei' from public.peers where id = auth.uid()), 'el peer guarda su comunidad');
select public.set_my_community(null);
select pg_temp.assert((select community is null from public.peers where id = auth.uid()), 'la comunidad se puede quitar');
select public.set_my_community('Ekvilibro');
select pg_temp.expect_error($q$ select public.set_my_community('Hufflepuff') $q$, 'INVALID_COMMUNITY');
select pg_temp.expect_error(
  $q$ select public.create_listing('A01888888','Comu Nidad','wanted',null,'Hufflepuff') $q$,
  'INVALID_COMMUNITY');

-- Publicar sin comunidad es valido: el Mentee se queda en null.
select public.create_listing('A01888888', 'Sin Comunidad', 'wanted');
select pg_temp.assert((select mentee_community is null from public.market_v where mentee_uni_id = 'A01888888'),
  'sin comunidad el mentee se queda en null');

-- Con comunidad viaja hasta la vista, junto a la del Peer que publica.
select public.create_listing('A01999999', 'Con Comunidad', 'wanted', null, 'Talenta');
select pg_temp.assert(
  (select mentee_community = 'Talenta' and peer_community = 'Ekvilibro'
     from public.market_v where mentee_uni_id = 'A01999999'),
  'la comunidad del mentee y la del peer llegan al market');

-- B: el primero que la traiga llena la que faltaba, pero nadie reescribe una
-- comunidad que el Mentee ya tenia.
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select public.create_listing('A01888888', 'Sin Comunidad', 'offered', '55 8888 8888', 'Pasio');
select pg_temp.assert((select community = 'Pasio' from public.mentees where uni_id = 'A01888888'),
  'una publicacion posterior llena la comunidad que faltaba');
select public.create_listing('A01999999', 'Con Comunidad', 'offered', '55 9999 9999', 'Krei');
select pg_temp.assert((select community = 'Talenta' from public.mentees where uni_id = 'A01999999'),
  'nadie reescribe la comunidad que ya tenia el mentee');

\echo '== 15. editar una publicacion propia =='
-- A publica con un dedazo y lo corrige. La matricula no se toca nunca.
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select public.create_listing('A01111222', 'Nombre Malo', 'wanted', null, 'Krei');
select id as edit1 from public.listings where mentee_uni_id = 'A01111222' \gset
select public.update_listing(:'edit1', 'Nombre Bueno', 'Talenta');
select pg_temp.assert(
  (select full_name = 'Nombre Bueno' and community = 'Talenta' from public.mentees where uni_id = 'A01111222'),
  'editar corrige el nombre y la comunidad del mentee');
select pg_temp.assert(
  (select mentee_name = 'Nombre Bueno' and mentee_phone is null
     from public.market_v where mentee_uni_id = 'A01111222'),
  'la correccion llega al market y una peticion sigue sin telefono');

-- En una oferta el telefono si se puede corregir, con las reglas de publicar.
select public.create_listing('A01333444', 'Tel Malo', 'offered', '55 0000 0001');
select id as edit2 from public.listings where mentee_uni_id = 'A01333444' \gset
select public.update_listing(:'edit2', 'Tel Bueno', null, '55 0000 0002');
select pg_temp.assert(
  (select mentee_phone = '55 0000 0002' from public.market_v where mentee_uni_id = 'A01333444'),
  'una oferta puede corregir su telefono');
select pg_temp.expect_error(format($q$ select public.update_listing(%L, 'Tel Bueno', null, '123') $q$, :'edit2'), 'INVALID_PHONE');
select pg_temp.expect_error(format($q$ select public.update_listing(%L, 'x', null, '55 0000 0002') $q$, :'edit2'), 'INVALID_MENTEE_NAME');
select pg_temp.expect_error(format($q$ select public.update_listing(%L, 'Tel Bueno', 'Hufflepuff', '55 0000 0002') $q$, :'edit2'), 'INVALID_COMMUNITY');

-- Ajeno, y ya cruzado: las dos puertas cerradas.
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select pg_temp.expect_error(format($q$ select public.update_listing(%L, 'Robo', null, null) $q$, :'edit1'), 'NOT_LISTING_OWNER');
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select id as cruzado from public.listings where mentee_uni_id = 'A01999999' and kind = 'wanted' \gset
select pg_temp.assert((select status = 'matched' from public.listings where id = :'cruzado'), 'ese chip si esta cruzado');
select pg_temp.expect_error(format($q$ select public.update_listing(%L, 'Con Comunidad', null, null) $q$, :'cruzado'), 'LISTING_NOT_EDITABLE');

\echo '== 16. reportar el dato de otro =='
-- B reporta la oferta de A. El aviso llega sin remitente.
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select public.flag_listing(:'edit2');
select pg_temp.assert((select flags_count = 1 from public.listings where id = :'edit2'), 'el reporte se cuenta');
select pg_temp.assert(
  (select count(*) = 1 from public.notifications
    where type = 'flagged' and listing_id = :'edit2'
      and peer_id = '11111111-1111-1111-1111-111111111111' and match_id is null),
  'se avisa al dueno, colgado del listing y no de un match');
select pg_temp.assert((select i_flagged from public.market_v where id = :'edit2'), 'quien reporto ve su propio reporte');
select pg_temp.expect_error(format($q$ select public.flag_listing(%L) $q$, :'edit2'), 'ALREADY_FLAGGED');

-- C tambien lo reporta; nadie ve el reporte del otro.
select pg_temp.login('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx');
select pg_temp.assert((select not i_flagged from public.market_v where id = :'edit2'), 'C no ve el reporte de B como suyo');
select public.flag_listing(:'edit2');
select pg_temp.assert((select flags_count = 2 from public.listings where id = :'edit2'), 'dos peers, dos reportes');
select pg_temp.expect_error(format($q$ select public.flag_listing(%L) $q$, :'cruzado'), 'LISTING_NOT_EDITABLE');

-- El dueno no puede reportarse, y en la campana el aviso no trae contraparte.
select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select pg_temp.expect_error(format($q$ select public.flag_listing(%L) $q$, :'edit2'), 'CANNOT_FLAG_OWN');
select pg_temp.assert(
  (select count(*) = 2 from public.notifications_v
    where type = 'flagged' and mentee_uni_id = 'A01333444'
      and mentee_name = 'Tel Bueno' and counterpart_uni_id is null),
  'la campana resuelve el aviso sin decir quien reporto');

-- Corregir el dato borra los reportes: ya no son sobre lo mismo.
select public.update_listing(:'edit2', 'Tel Bueno', null, '55 0000 0003');
select pg_temp.assert((select flags_count = 0 from public.listings where id = :'edit2'), 'editar limpia el contador');
select pg_temp.assert((select count(*) = 0 from public.listing_flags where listing_id = :'edit2'), 'y borra los reportes');

\echo '== 17. eliminar una publicacion propia =='
select public.create_listing('A01555666', 'Se Va', 'wanted');
select id as borrar from public.listings where mentee_uni_id = 'A01555666' \gset
select pg_temp.login('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx');
select pg_temp.expect_error(format($q$ select public.delete_listing(%L) $q$, :'borrar'), 'NOT_LISTING_OWNER');

select pg_temp.login('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx');
select public.delete_listing(:'borrar');
select pg_temp.assert((select count(*) = 0 from public.listings where id = :'borrar'), 'el listing se borra de verdad');
select pg_temp.assert((select count(*) = 0 from public.market_v where mentee_uni_id = 'A01555666'), 'y sale del market');
select pg_temp.assert((select count(*) = 0 from public.my_mentees_v where mentee_uni_id = 'A01555666'), 'sin dejar un chip fantasma en mis mentees');
select pg_temp.assert((select count(*) = 1 from public.mentees where uni_id = 'A01555666'), 'el mentee se queda: su identidad no es de quien publico');

-- Borrar libera el indice de publicacion viva: se puede volver a publicar.
select public.create_listing('A01555666', 'Se Va', 'wanted');
select pg_temp.assert((select count(*) = 1 from public.market_v where mentee_uni_id = 'A01555666'), 'y se puede volver a publicar');
select pg_temp.expect_error(format($q$ select public.delete_listing(%L) $q$, :'cruzado'), 'LISTING_NOT_EDITABLE');

\echo 'TODOS LOS FLUJOS OK'
