// v1.1.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

// Las siete comunidades y su color. Es la única copia: el mismo orden lo usan
// el selector del formulario, el del perfil y el check de la migración 0005.
// (El JSON de diseño traía "FFD917" sin el gato; aquí ya va corregido.)
export const COMMUNITIES = {
  Talenta: '#FF0E93',
  Spirita: '#4E0C7B',
  Pasio: '#C40606',
  Energio: '#EE651C',
  Reflekto: '#FFD917',
  Ekvilibro: '#60C73E',
  Krei: '#6C757E',
}

export const COMMUNITY_NAMES = Object.keys(COMMUNITIES)

// El color crudo nunca se usa como texto: Spirita y Pasio no alcanzan 4.5:1
// sobre el grafito. El CSS lo aclara con color-mix a partir de --c, así que
// aquí solo hay que soltar la variable.
export function communityStyle(name) {
  const color = COMMUNITIES[name]
  return color ? { '--c': color } : undefined
}

// El acento de la app (el azul de siempre) sale de la comunidad del Peer. El
// color crudo no sirve para eso: --accent se usa a la vez como texto sobre el
// grafito Y como relleno de botón, y Spirita (#4E0C7B) o Pasio (#C40606) son
// demasiado oscuros para lo primero, y Reflekto (#FFD917) demasiado neón para
// lo segundo. Así que cada acento es el MISMO tono llevado a la lightness de
// oklch del azul original (L 0.73), con la croma recortada donde el tono
// pegaba de más. Los siete quedan entre 7.4:1 y 12.5:1 sobre el fondo, con el
// azul (8.1:1) justo en medio, así que ninguno se siente más fuerte que otro.
// Amarillo y verde suben de L: a 0.73 el amarillo se vuelve mostaza.
export const COMMUNITY_ACCENTS = {
  Talenta: '#FF6FAB',
  Spirita: '#C28FF8',
  Pasio: '#F98070',
  Energio: '#FF8E5E',
  Reflekto: '#ECD05A',
  Ekvilibro: '#86D171',
  // Krei es gris de origen (#6C757E) y un acento neutro dejaba el botón
  // primario con cara de deshabilitado: lleva un poco de croma de más para
  // que se lea como control vivo, sin salirse del acero de la comunidad.
  Krei: '#9DB4CD',
}

// Sin comunidad el acento se queda en el azul de la base (index.css).
export const DEFAULT_ACCENT = '#5DADFF'

export function communityAccent(name) {
  return COMMUNITY_ACCENTS[name] ?? DEFAULT_ACCENT
}
