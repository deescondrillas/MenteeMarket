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

\echo 'TODOS LOS FLUJOS OK'
