// v1.0.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

// El teléfono es siempre un celular de México sin lada de país: diez dígitos
// pelones. Se guarda así, sin espacios, y solo se le da forma al mostrarlo.
export const PHONE_LENGTH = 10

// Lo que puede quedar escrito en un campo de teléfono. Las letras y los
// signos no dan error: se caen solos mientras se escribe.
export function toPhoneDigits(value) {
  return String(value ?? '').replace(/[^0-9]/g, '').slice(0, PHONE_LENGTH)
}

// Lo que ya estaba guardado cuando el campo aceptaba de 10 a 15 dígitos:
// los últimos diez son el número nacional en cualquiera de esos formatos,
// así que un "+52 55 1234 5678" viejo vuelve a editarse entero y no cortado.
export function fromStoredPhone(value) {
  const digits = String(value ?? '').replace(/[^0-9]/g, '')
  return digits.slice(-PHONE_LENGTH)
}

export function isPhoneComplete(value) {
  return toPhoneDigits(value).length === PHONE_LENGTH
}

// XXX XXX XXXX para leerlo. Un número viejo que no dé los diez dígitos se
// muestra tal como esté guardado, sin inventarle una forma que no tiene.
export function formatPhone(value) {
  const digits = String(value ?? '').replace(/[^0-9]/g, '')
  if (digits.length !== PHONE_LENGTH) return value ?? ''
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
}
