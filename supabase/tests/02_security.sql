\set QUIET on
\pset pager off

create or replace function pg_temp.expect_error(p_sql text, p_needle text) returns void
language plpgsql as $$
declare v_raised boolean := false;
begin
  begin execute p_sql;
  exception when others then
    v_raised := true;
    if position(p_needle in sqlerrm) = 0 then
      raise exception 'FALLO: esperaba "%" y llego: %', p_needle, sqlerrm;
    end if;
  end;
  if not v_raised then raise exception 'FALLO: esperaba "%" pero la operacion paso', p_needle; end if;
end $$;

create or replace function pg_temp.assert(p_cond boolean, p_msg text) returns void
language plpgsql as $$
begin if not p_cond then raise exception 'FALLO: %', p_msg; end if; end $$;

-- Este archivo se para solo: crea sus propias cuentas y su propio chip.
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a01739410@tec.mx', '{"full_name":"Ana Ruiz"}'),
  ('22222222-2222-2222-2222-222222222222', 'a01755522@tec.mx', '{"full_name":"Beto Lim"}'),
  ('33333333-3333-3333-3333-333333333333', 'a01900001@tec.mx', '{"full_name":"Caro Diaz"}')
on conflict (id) do nothing;

select set_config('test.uid', '11111111-1111-1111-1111-111111111111', false),
       set_config('test.jwt', '{"email":"a01739410@tec.mx"}', false);
select public.set_my_phone('55 1111 1111');

select set_config('test.uid', '33333333-3333-3333-3333-333333333333', false),
       set_config('test.jwt', '{"email":"a01900001@tec.mx"}', false);
select public.set_my_phone('55 4444 4444');

select set_config('test.uid', '22222222-2222-2222-2222-222222222222', false),
       set_config('test.jwt', '{"email":"a01755522@tec.mx"}', false);
select public.set_my_phone('55 2222 2222');
select public.create_listing('A01777777', 'Emi Cruz', 'wanted');

\echo '== A. sesion @tec.mx: lee el market =='
set role authenticated;
select pg_temp.assert((select count(*) > 0 from public.listings), 'un peer @tec.mx si ve las publicaciones');
select pg_temp.assert((select count(*) > 0 from public.mentees),  'un peer @tec.mx si ve a los mentees');
select pg_temp.assert((select count(*) > 0 from public.peers),    'un peer @tec.mx si ve a los peers');
reset role;

\echo '== B. sesion autenticada pero NO @tec.mx: no ve nada =='
select set_config('test.jwt', '{"email":"intruso@gmail.com"}', false);
set role authenticated;
select pg_temp.assert((select count(*) = 0 from public.listings), 'un correo ajeno no debe ver publicaciones');
select pg_temp.assert((select count(*) = 0 from public.mentees),  'un correo ajeno no debe ver mentees');
select pg_temp.assert((select count(*) = 0 from public.peers),    'un correo ajeno no debe ver peers');
select pg_temp.assert((select count(*) = 0 from public.market_v), 'ni a traves de la vista');
select pg_temp.expect_error($q$ select public.create_listing('A01888888','Fer Gil','wanted') $q$, 'DOMAIN_NOT_ALLOWED');
reset role;

\echo '== C. anonimo: ni siquiera tiene permiso de lectura =='
set role anon;
select pg_temp.expect_error($q$ select count(*) from public.listings $q$,      'permission denied');
select pg_temp.expect_error($q$ select count(*) from public.mentees $q$,       'permission denied');
select pg_temp.expect_error($q$ select count(*) from public.peers $q$,         'permission denied');
select pg_temp.expect_error($q$ select count(*) from public.market_v $q$,      'permission denied');
select pg_temp.expect_error($q$ select count(*) from public.listing_flags $q$, 'permission denied');
select pg_temp.expect_error($q$ select public.create_listing('A01888888','Fer Gil','wanted') $q$, 'permission denied');
reset role;

\echo '== D. nadie escribe directo en las tablas =='
select set_config('test.jwt', '{"email":"a01755522@tec.mx"}', false);
set role authenticated;
select pg_temp.expect_error($q$ insert into public.listings (mentee_uni_id, peer_id, kind) values ('A01777777','22222222-2222-2222-2222-222222222222','wanted') $q$, 'permission denied');
select pg_temp.expect_error($q$ update public.listings set status = 'closed' $q$, 'permission denied');
select pg_temp.expect_error($q$ delete from public.listings $q$,                  'permission denied');
select pg_temp.expect_error($q$ delete from public.mentees $q$,                   'permission denied');
select pg_temp.expect_error($q$ update public.peers set phone = '55 0000 0000' $q$, 'permission denied');
select pg_temp.expect_error($q$ insert into public.notifications (peer_id, match_id, type) values ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), 'match') $q$, 'permission denied');
select pg_temp.expect_error($q$ insert into public.listing_flags (listing_id, peer_id) values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222') $q$, 'permission denied');
select pg_temp.expect_error($q$ delete from public.listing_flags $q$,             'permission denied');
select pg_temp.expect_error($q$ update public.listings set flags_count = 99 $q$,  'permission denied');
reset role;

\echo '== E. no puedo publicar en nombre de otro =='
select set_config('test.uid', '11111111-1111-1111-1111-111111111111', false),
       set_config('test.jwt', '{"email":"a01739410@tec.mx"}', false);
set role authenticated;
select public.create_listing('A01777777', 'Emi Cruz', 'offered', '55 6666 6666');
reset role;
select pg_temp.assert(
  (select peer_id = '11111111-1111-1111-1111-111111111111'
     from public.listings where mentee_uni_id = 'A01777777' and kind = 'offered'),
  'la publicacion siempre queda a nombre de quien la hizo');

\echo '== F. las notificaciones y los matches son privados =='
select set_config('test.uid', '33333333-3333-3333-3333-333333333333', false),
       set_config('test.jwt', '{"email":"a01900001@tec.mx"}', false);
set role authenticated;
select pg_temp.assert((select count(*) = 0 from public.notifications_v), 'C no ve notificaciones ajenas');
select pg_temp.assert(
  (select count(*) = 0 from public.matches m
     join public.listings l on l.id = m.wanted_listing_id
    where l.mentee_uni_id = 'A01777777'),
  'C no ve un match del que no es parte');
select pg_temp.assert(
  (select count(*) = 2 from public.market_v where mentee_uni_id = 'A01777777'),
  'C si ve los dos chips en el market');
select pg_temp.assert(
  (select count(*) = 0 from public.market_v where mentee_uni_id = 'A01777777' and match_id is not null),
  'pero no ve el identificador del cruce, asi que no puede cerrarlo');
reset role;

select set_config('test.uid', '22222222-2222-2222-2222-222222222222', false),
       set_config('test.jwt', '{"email":"a01755522@tec.mx"}', false);
set role authenticated;
select pg_temp.assert((select count(*) > 0 from public.notifications_v), 'B si ve las suyas');
select pg_temp.assert((select count(*) > 0 from public.my_mentees_v where mentee_uni_id = 'A01777777'), 'B ve su chip en mis mentees');
select pg_temp.assert(
  (select count(*) = 1 from public.market_v where mentee_uni_id = 'A01777777' and match_id is not null and is_mine),
  'B si ve el identificador del cruce, y solo en su propio chip');
reset role;

\echo '== G. un reporte no dice quien lo hizo =='
-- C publica algo suelto (nadie lo pide, asi que no se cruza) y B lo reporta.
select set_config('test.uid', '33333333-3333-3333-3333-333333333333', false),
       set_config('test.jwt', '{"email":"a01900001@tec.mx"}', false);
select public.create_listing('A01666666', 'Rep Ortado', 'offered', '55 7777 7777');
select id as flagged from public.listings where mentee_uni_id = 'A01666666' \gset

select set_config('test.uid', '22222222-2222-2222-2222-222222222222', false),
       set_config('test.jwt', '{"email":"a01755522@tec.mx"}', false);
select public.flag_listing(:'flagged');

set role authenticated;
select pg_temp.assert((select count(*) = 1 from public.listing_flags), 'B ve su propio reporte');
select pg_temp.assert((select i_flagged from public.market_v where id = :'flagged'), 'y lo ve reflejado en su market');
reset role;

-- A no es parte de nada de esto: ve que la publicacion fue reportada, pero
-- no quien la reporto.
select set_config('test.uid', '11111111-1111-1111-1111-111111111111', false),
       set_config('test.jwt', '{"email":"a01739410@tec.mx"}', false);
set role authenticated;
select pg_temp.assert((select count(*) = 0 from public.listing_flags), 'A no ve reportes ajenos');
select pg_temp.assert(
  (select flags_count = 1 and not i_flagged from public.market_v where id = :'flagged'),
  'A si ve que hay un reporte, pero no como suyo');
reset role;

-- Ni siquiera el dueno alcanza a ver el renglon con el nombre de quien reporto.
select set_config('test.uid', '33333333-3333-3333-3333-333333333333', false),
       set_config('test.jwt', '{"email":"a01900001@tec.mx"}', false);
set role authenticated;
select pg_temp.assert((select count(*) = 0 from public.listing_flags), 'el dueno tampoco ve quien lo reporto');
select pg_temp.assert(
  (select count(*) = 1 from public.notifications_v where type = 'flagged' and counterpart_uni_id is null),
  'su aviso llega sin remitente');
reset role;

\echo 'TODA LA SEGURIDAD OK'
