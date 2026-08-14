// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Falta de configuracion: mejor un error claro en consola que una pantalla
// en blanco sin explicacion.
export const isConfigured = Boolean(url && anonKey)

if (!isConfigured) {
  console.error('Falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Copia .env.example a .env.')
}

// La anon key viaja en el bundle a proposito. Lo que protege los telefonos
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
// Aqui los volvemos algo que se pueda leer en pantalla.
const MESSAGES = {
  NOT_AUTHENTICATED: 'Tu sesion expiro. Vuelve a entrar.',
  DOMAIN_NOT_ALLOWED: 'Solo se permiten cuentas @tec.mx.',
  PROFILE_MISSING: 'No encontramos tu perfil. Vuelve a entrar.',
  PEER_PHONE_REQUIRED: 'Agrega tu telefono en tu perfil antes de publicar.',
  INVALID_PHONE: 'El telefono debe tener entre 10 y 15 digitos.',
  INVALID_MENTEE_ID: 'La matricula debe ser como A01739410.',
  INVALID_MENTEE_NAME: 'Escribe el nombre completo del Mentee.',
  INVALID_KIND: 'Elige si lo buscas o lo ofreces.',
  DUPLICATE_LISTING: 'Ya publicaste a este Mentee en esa columna.',
  OPPOSITE_LISTING_EXISTS: 'Ya tienes una publicacion contraria para este Mentee.',
  MATCH_NOT_FOUND: 'Ese cruce ya no existe.',
  MATCH_NOT_OPEN: 'Ese cruce ya se cerro.',
  NOT_A_PARTICIPANT: 'No formas parte de ese cruce.',
  ONLY_REQUESTER_CAN_REJECT: 'Solo quien pidio al Mentee puede marcar el dato como incorrecto.',
}

export function readableError(error) {
  if (!error) return null
  const raw = error.message ?? String(error)
  const code = Object.keys(MESSAGES).find((key) => raw.includes(key))
  if (code) return MESSAGES[code]
  if (raw.includes('Failed to fetch')) return 'Sin conexion. Revisa tu internet.'
  return 'Algo salio mal. Intenta de nuevo.'
}
