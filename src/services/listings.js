// v2.1.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { supabase } from '../lib/supabase.js'

export const WANTED = 'wanted'
export const OFFERED = 'offered'

// Todo el market en una sola lectura; separar por columna en el cliente sale
// más barato que dos viajes, y ambas columnas se recargan juntas cuando
// Realtime avisa de un cambio.
export async function fetchMarket() {
  const { data, error } = await supabase
    .from('market_v')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchMyMentees() {
  const { data, error } = await supabase
    .from('my_mentees_v')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

// Única manera de publicar. Publicar desde el buscador es exactamente esta
// misma llamada, por eso el cruce y las notificaciones salen gratis.
export async function createListing({ menteeUniId, menteeName, kind, phone = null, community = null }) {
  const { data, error } = await supabase.rpc('create_listing', {
    p_mentee_uni_id: menteeUniId,
    p_mentee_name: menteeName,
    p_kind: kind,
    p_phone: phone,
    p_mentee_community: community || null,
  })
  if (error) throw error
  return data
}

export async function closeMatch(matchId) {
  const { error } = await supabase.rpc('close_match', { p_match_id: matchId })
  if (error) throw error
}

export async function rejectMatch(matchId) {
  const { error } = await supabase.rpc('reject_match', { p_match_id: matchId })
  if (error) throw error
}

// Editar, eliminar y reportar. Las tres solo funcionan mientras la
// publicación sigue abierta: en cuanto se cruza mandan closeMatch y
// rejectMatch, que sí saben avisarle a la contraparte.
export async function updateListing({ listingId, menteeName, community = null, phone = null }) {
  const { error } = await supabase.rpc('update_listing', {
    p_listing_id: listingId,
    p_mentee_name: menteeName,
    p_mentee_community: community || null,
    p_phone: phone || null,
  })
  if (error) throw error
}

export async function deleteListing(listingId) {
  const { error } = await supabase.rpc('delete_listing', { p_listing_id: listingId })
  if (error) throw error
}

export async function flagListing(listingId) {
  const { error } = await supabase.rpc('flag_listing', { p_listing_id: listingId })
  if (error) throw error
}
