-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code
-- MenteeMarket -- tablas, restricciones e indices.

create extension if not exists pgcrypto;

-- Peers: un renglon por cuenta de Google @tec.mx.
-- id, uni_id, full_name y email los llena el trigger de auth.users; el Peer
-- solo puede escribir su telefono (y solo via RPC).
create table if not exists public.peers (
  id          uuid primary key references auth.users (id) on delete cascade,
  uni_id      text        not null unique,
  full_name   text        not null,
  email       text        not null unique,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint peers_email_tec check (lower(email) like '%@tec.mx')
);

-- Mentees: identidad compartida. El telefono NO vive aqui, vive en la oferta,
-- para que una oferta rechazada se lleve su telefono equivocado con ella.
create table if not exists public.mentees (
  uni_id      text        primary key,
  full_name   text        not null,
  created_at  timestamptz not null default now(),
  constraint mentees_uni_format check (uni_id ~ '^[A-Z]{1,2}[0-9]{6,10}$'),
  constraint mentees_name_len   check (char_length(btrim(full_name)) between 2 and 120)
);

-- Listings: un renglon por evento (peticion u oferta), no por Mentee.
create table if not exists public.listings (
  id             uuid        primary key default gen_random_uuid(),
  mentee_uni_id  text        not null references public.mentees (uni_id) on delete restrict,
  peer_id        uuid        not null references public.peers (id) on delete cascade,
  kind           text        not null check (kind in ('wanted', 'offered')),
  phone          text,
  status         text        not null default 'open' check (status in ('open', 'matched', 'closed')),
  created_at     timestamptz not null default now(),
  closed_at      timestamptz,
  -- el telefono existe si y solo si es una oferta
  constraint listings_phone_rule check (
    (kind = 'offered' and phone is not null and btrim(phone) <> '')
    or (kind = 'wanted' and phone is null)
  )
);

-- Un Peer no puede publicar dos veces lo mismo mientras siga vivo.
create unique index if not exists listings_live_uniq
  on public.listings (mentee_uni_id, peer_id, kind)
  where status <> 'closed';

create index if not exists listings_mentee_open_idx
  on public.listings (mentee_uni_id, kind, created_at)
  where status = 'open';

create index if not exists listings_feed_idx  on public.listings (kind, created_at desc);
create index if not exists listings_peer_idx  on public.listings (peer_id, kind, created_at desc);

-- Matches: el cruce entre una peticion y una oferta del mismo Mentee.
create table if not exists public.matches (
  id                  uuid        primary key default gen_random_uuid(),
  mentee_uni_id       text        not null references public.mentees (uni_id) on delete restrict,
  wanted_listing_id   uuid        not null references public.listings (id) on delete cascade,
  offered_listing_id  uuid        not null references public.listings (id) on delete cascade,
  status              text        not null default 'open' check (status in ('open', 'closed', 'rejected')),
  created_at          timestamptz not null default now(),
  closed_at           timestamptz,
  closed_by           uuid        references public.peers (id),
  constraint matches_distinct_listings check (wanted_listing_id <> offered_listing_id)
);

-- Un listing solo puede estar en un match VIVO. Los rechazados quedan como
-- historia y dejan al listing 'wanted' libre para volver a cruzarse.
create unique index if not exists matches_wanted_open_uniq
  on public.matches (wanted_listing_id) where status = 'open';
create unique index if not exists matches_offered_open_uniq
  on public.matches (offered_listing_id) where status = 'open';
create index if not exists matches_wanted_idx on public.matches (wanted_listing_id, created_at desc);

-- Notificaciones: una por Peer por evento.
create table if not exists public.notifications (
  id          uuid        primary key default gen_random_uuid(),
  peer_id     uuid        not null references public.peers (id) on delete cascade,
  match_id    uuid        not null references public.matches (id) on delete cascade,
  type        text        not null check (type in ('match', 'closed', 'rejected')),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_inbox_idx
  on public.notifications (peer_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (peer_id) where read_at is null;
