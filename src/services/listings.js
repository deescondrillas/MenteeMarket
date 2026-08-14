// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { supabase } from '../lib/supabase.js'

export const WANTED = 'wanted'
export const OFFERED = 'offered'

// Todo el market en una sola lectura; separar por columna en el cliente sale
// mas barato que dos viajes, y ambas columnas se recargan juntas cuando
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

// Unica manera de publicar. Publicar desde el buscador es exactamente esta
// misma llamada, por eso el cruce y las notificaciones salen gratis.
export async function createListing({ menteeUniId, menteeName, kind, phone = null }) {
  const { data, error } = await supabase.rpc('create_listing', {
    p_mentee_uni_id: menteeUniId,
    p_mentee_name: menteeName,
    p_kind: kind,
    p_phone: phone,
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
