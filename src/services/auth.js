// v2.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { supabase } from '../lib/supabase.js'

export const ALLOWED_DOMAIN = '@tec.mx'

export function isAllowedEmail(email) {
  return typeof email === 'string' && email.trim().toLowerCase().endsWith(ALLOWED_DOMAIN)
}

// hd le pide a Google que solo muestre cuentas del dominio. Es comodidad,
// no seguridad: el bloqueo real está en el trigger de auth.users y en el
// RLS. Con eso, un correo ajeno ni siquiera alcanza a existir.
export async function signInWithGoogle() {
  const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).href
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: { hd: 'tec.mx', prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function signOut() {
  await supabase.auth.signOut()
}

// Un Peer @tec.mx puede leer a todos los Peers (los necesita para ver de
// quién es cada chip), así que hay que filtrar por el propio id.
export async function getMyProfile(userId) {
  const { data, error } = await supabase
    .from('peers')
    .select('id, uni_id, full_name, email, phone, community')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function setMyPhone(phone) {
  const { data, error } = await supabase.rpc('set_my_phone', { p_phone: phone })
  if (error) throw error
  return data
}

// La comunidad es opcional: null la borra.
export async function setMyCommunity(community) {
  const { data, error } = await supabase.rpc('set_my_community', {
    p_community: community || null,
  })
  if (error) throw error
  return data
}
