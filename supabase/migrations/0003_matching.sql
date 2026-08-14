-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- cruce automatico y acciones sobre un match.
-- El cruce vive en Postgres, no en el cliente: asi es atomico, no se puede
-- saltar desde un cliente hostil, y el buscador lo hereda gratis porque
-- publicar desde el buscador es exactamente el mismo insert.

-- ------------------------------------------------------------- utilidades

create or replace function public.normalize_phone(p_phone text)
returns text
language sql
immutable
as $$
  select nullif(btrim(regexp_replace(coalesce(p_phone, ''), '\s+', ' ', 'g')), '')
$$;

create or replace function public.phone_digits(p_phone text)
returns text
language sql
immutable
as $$
  select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
$$;

create or replace function public.current_peer()
returns public.peers
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_peer public.peers;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if not public.is_tec() then
    raise exception 'DOMAIN_NOT_ALLOWED: solo se permiten cuentas @tec.mx';
  end if;

  select * into v_peer from public.peers where id = auth.uid();
  if not found then
    raise exception 'PROFILE_MISSING';
  end if;
  return v_peer;
end;
$$;

-- ------------------------------------------------------------------ perfil

create or replace function public.set_my_phone(p_phone text)
returns public.peers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer  public.peers := public.current_peer();
  v_clean text        := public.normalize_phone(p_phone);
begin
  if v_clean is null or char_length(public.phone_digits(v_clean)) not between 10 and 15 then
    raise exception 'INVALID_PHONE: el telefono debe tener entre 10 y 15 digitos';
  end if;

  update public.peers
     set phone = v_clean, updated_at = now()
   where id = v_peer.id
   returning * into v_peer;

  return v_peer;
end;
$$;

-- ------------------------------------------------------------------ cruce

create or replace function public.try_match(p_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_self     public.listings;
  v_other    public.listings;
  v_match_id uuid;
  v_wanted   uuid;
  v_offered  uuid;
begin
  select * into v_self from public.listings where id = p_listing_id;
  if not found then
    return null;
  end if;

  -- Serializa por Mentee: dos publicaciones simultaneas del mismo UNI ID se
  -- procesan una despues de la otra, nunca en paralelo. Sin esto, dos
  -- pestanas al mismo tiempo podrian crear dos matches o ninguno.
  perform pg_advisory_xact_lock(hashtext(v_self.mentee_uni_id));

  select * into v_self from public.listings where id = p_listing_id for update;
  if v_self.status <> 'open' then
    return null;
  end if;

  select * into v_other
    from public.listings
   where mentee_uni_id = v_self.mentee_uni_id
     and kind          = case when v_self.kind = 'wanted' then 'offered' else 'wanted' end
     and status        = 'open'
     and peer_id      <> v_self.peer_id
   order by created_at
   limit 1
     for update;

  if not found then
    return null;
  end if;

  if v_self.kind = 'wanted' then
    v_wanted := v_self.id;  v_offered := v_other.id;
  else
    v_wanted := v_other.id; v_offered := v_self.id;
  end if;

  insert into public.matches (mentee_uni_id, wanted_listing_id, offered_listing_id)
  values (v_self.mentee_uni_id, v_wanted, v_offered)
  returning id into v_match_id;

  update public.listings set status = 'matched' where id in (v_self.id, v_other.id);

  -- Los dos lados se enteran, con los datos del otro.
  insert into public.notifications (peer_id, match_id, type)
  values (v_self.peer_id, v_match_id, 'match'),
         (v_other.peer_id, v_match_id, 'match');

  return v_match_id;
end;
$$;

create or replace function public.listings_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.try_match(new.id);
  return null;
end;
$$;

drop trigger if exists listings_match_trigger on public.listings;
create trigger listings_match_trigger
  after insert on public.listings
  for each row execute function public.listings_after_insert();

-- ------------------------------------------------------------- publicacion

create or replace function public.create_listing(
  p_mentee_uni_id text,
  p_mentee_name   text,
  p_kind          text,
  p_phone         text default null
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

  if p_kind = 'offered' then
    if v_phone is null or char_length(public.phone_digits(v_phone)) not between 10 and 15 then
      raise exception 'INVALID_PHONE: el telefono debe tener entre 10 y 15 digitos';
    end if;
  else
    v_phone := null;
  end if;

  -- Si alguien mas ya registro al Mentee, gana el primer nombre: evita que
  -- una publicacion nueva reescriba el nombre que el otro Peer ya vio.
  insert into public.mentees (uni_id, full_name)
  values (v_uni, v_name)
  on conflict (uni_id) do nothing;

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

-- ------------------------------------------------------- cerrar / rechazar

create or replace function public.close_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer   public.peers := public.current_peer();
  v_match  public.matches;
  v_wanted public.listings;
  v_offer  public.listings;
  v_other  uuid;
begin
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'MATCH_NOT_FOUND';
  end if;
  if v_match.status <> 'open' then
    raise exception 'MATCH_NOT_OPEN';
  end if;

  select * into v_wanted from public.listings where id = v_match.wanted_listing_id;
  select * into v_offer  from public.listings where id = v_match.offered_listing_id;

  if v_peer.id not in (v_wanted.peer_id, v_offer.peer_id) then
    raise exception 'NOT_A_PARTICIPANT';
  end if;

  update public.matches
     set status = 'closed', closed_at = now(), closed_by = v_peer.id
   where id = v_match.id;

  update public.listings
     set status = 'closed', closed_at = now()
   where id in (v_wanted.id, v_offer.id);

  v_other := case when v_peer.id = v_wanted.peer_id then v_offer.peer_id else v_wanted.peer_id end;
  insert into public.notifications (peer_id, match_id, type) values (v_other, v_match.id, 'closed');
end;
$$;

-- Solo quien pidio al Mentee puede decir que el dato estaba mal: la oferta
-- se retira del market con su telefono equivocado, y la peticion vuelve a
-- quedar abierta y se intenta cruzar de nuevo de inmediato.
create or replace function public.reject_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer   public.peers := public.current_peer();
  v_match  public.matches;
  v_wanted public.listings;
  v_offer  public.listings;
begin
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'MATCH_NOT_FOUND';
  end if;
  if v_match.status <> 'open' then
    raise exception 'MATCH_NOT_OPEN';
  end if;

  select * into v_wanted from public.listings where id = v_match.wanted_listing_id;
  select * into v_offer  from public.listings where id = v_match.offered_listing_id;

  if v_peer.id <> v_wanted.peer_id then
    raise exception 'ONLY_REQUESTER_CAN_REJECT';
  end if;

  update public.matches
     set status = 'rejected', closed_at = now(), closed_by = v_peer.id
   where id = v_match.id;

  update public.listings
     set status = 'closed', closed_at = now()
   where id = v_offer.id;

  update public.listings
     set status = 'open', closed_at = null
   where id = v_wanted.id;

  insert into public.notifications (peer_id, match_id, type)
  values (v_offer.peer_id, v_match.id, 'rejected');

  perform public.try_match(v_wanted.id);
end;
$$;

-- --------------------------------------------------------- notificaciones

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_peer  public.peers := public.current_peer();
  v_count integer;
begin
  update public.notifications
     set read_at = now()
   where peer_id = v_peer.id
     and read_at is null
     and (p_ids is null or id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ------------------------------------------------------------------ grants

-- Las funciones nacen con EXECUTE para PUBLIC: hay que quitarselo a mano.
revoke all on function public.try_match(uuid)                           from public;
revoke all on function public.listings_after_insert()                   from public;
revoke all on function public.handle_new_user()                         from public;
revoke all on function public.current_peer()                            from public;
revoke all on function public.set_my_phone(text)                        from public;
revoke all on function public.create_listing(text, text, text, text)    from public;
revoke all on function public.close_match(uuid)                         from public;
revoke all on function public.reject_match(uuid)                        from public;
revoke all on function public.mark_notifications_read(uuid[])           from public;

grant execute on function public.set_my_phone(text)                       to authenticated;
grant execute on function public.create_listing(text, text, text, text)   to authenticated;
grant execute on function public.close_match(uuid)                        to authenticated;
grant execute on function public.reject_match(uuid)                       to authenticated;
grant execute on function public.mark_notifications_read(uuid[])          to authenticated;
grant execute on function public.is_tec()                                 to authenticated;
