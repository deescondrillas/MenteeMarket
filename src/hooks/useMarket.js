// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useCallback, useEffect, useState } from 'react'

import { fetchMarket, fetchMyMentees } from '../services/listings.js'

// Market y "Mis mentees" se recargan juntos: cerrar un cruce mueve los dos,
// y traerlos en paralelo evita que una pantalla quede desfasada de la otra.
export function useMarket(enabled) {
  const [market, setMarket] = useState([])
  const [myMentees, setMyMentees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const apply = useCallback(([nextMarket, nextMine]) => {
    setMarket(nextMarket)
    setMyMentees(nextMine)
    setError(null)
  }, [])

  const fail = useCallback((err) => {
    console.error(err)
    setError('No pudimos cargar el market.')
  }, [])

  // Carga inicial. El guardia alive evita que una respuesta lenta pise a
  // una recarga posterior si el Peer cierra sesion mientras tanto.
  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    Promise.all([fetchMarket(), fetchMyMentees()])
      .then((data) => { if (alive) apply(data) })
      .catch((err) => { if (alive) fail(err) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [enabled, apply, fail])

  // Recarga a mano: despues de publicar, cerrar o rechazar, y cada vez que
  // Realtime avisa de un cambio.
  const reload = useCallback(async () => {
    if (!enabled) return
    try {
      apply(await Promise.all([fetchMarket(), fetchMyMentees()]))
    } catch (err) {
      fail(err)
    }
  }, [enabled, apply, fail])

  return { market, myMentees, loading, error, reload }
}
