// v1.3.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Falta de configuración: mejor un error claro en consola que una pantalla
// en blanco sin explicación.
export const isConfigured = Boolean(url && anonKey)

if (!isConfigured) {
  console.error('Falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Copia .env.example a .env.')
}

// La anon key viaja en el bundle a propósito. Lo que protege los teléfonos
// de los Mentees es el RLS del lado de Postgres, no el secreto de la llave.
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'anon', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
})

// Los RPC lanzan errores con la forma CODIGO: mensaje para el Peer.
// Aquí los volvemos algo que se pueda leer en pantalla.
const MESSAGES = {
  NOT_AUTHENTICATED: 'Tu sesión expiró. Vuelve a entrar.',
  DOMAIN_NOT_ALLOWED: 'Solo se permiten cuentas @tec.mx.',
  PROFILE_MISSING: 'No encontramos tu perfil. Vuelve a entrar.',
  PEER_PHONE_REQUIRED: 'Agrega tu teléfono en tu perfil antes de publicar.',
  INVALID_PHONE: 'El teléfono debe tener 10 dígitos.',
  INVALID_MENTEE_ID: 'La matrícula debe tener el formato A01803567.',
  INVALID_MENTEE_NAME: 'Escribe el nombre completo del Mentee.',
  INVALID_KIND: 'Indica si solicitas o compartes el contacto.',
  INVALID_COMMUNITY: 'Esa comunidad no existe.',
  DUPLICATE_LISTING: 'Ya publicaste a este Mentee en esa columna.',
  OPPOSITE_LISTING_EXISTS: 'Ya tienes una publicación contraria para este Mentee.',
  MATCH_NOT_FOUND: 'Ese cruce ya no existe.',
  MATCH_NOT_OPEN: 'Ese cruce ya se cerró.',
  NOT_A_PARTICIPANT: 'No formas parte de ese cruce.',
  ONLY_REQUESTER_CAN_REJECT: 'Solo quien solicitó el contacto puede marcarlo como incorrecto.',
  LISTING_NOT_FOUND: 'Esa publicación ya no existe.',
  NOT_LISTING_OWNER: 'Solo quien publicó puede modificarla.',
  LISTING_NOT_EDITABLE: 'Esa publicación ya se cruzó y no se puede modificar.',
  CANNOT_FLAG_OWN: 'No puedes reportar tu propia publicación.',
  ALREADY_FLAGGED: 'Ya reportaste esta publicación.',
}

export function readableError(error) {
  if (!error) return null
  const raw = error.message ?? String(error)
  const code = Object.keys(MESSAGES).find((key) => raw.includes(key))
  if (code) return MESSAGES[code]
  if (raw.includes('Failed to fetch')) return 'Sin conexión. Revisa tu internet.'

  // Lo que llega hasta aquí no lo puede arreglar el Peer: un RPC que falta en
  // la base, un permiso mal puesto. En pantalla va el mensaje de siempre,
  // pero el de verdad queda en la consola para poder rastrearlo.
  console.error('[MenteeMarket]', error)
  return 'Algo salió mal. Intenta de nuevo.'
}
