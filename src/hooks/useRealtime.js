// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useEffect } from 'react'

import { supabase } from '../lib/supabase.js'

// Un solo canal para todo. listings mueve los colores de los chips para
// cualquiera que este mirando; notifications enciende la campana del Peer
// que corresponde. El RLS ya limita notifications a las propias, así que el
// filtro por peer_id es para ahorrar tráfico, no para ocultar nada.
export function useRealtime({ peerId, onListings, onNotification }) {
  useEffect(() => {
    if (!peerId) return

    const channel = supabase
      .channel('menteemarket')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listings' }, () => {
        onListings?.()
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `peer_id=eq.${peerId}` },
        () => { onNotification?.() },
      )
      .subscribe()

    // Volver a la pestaña después de un rato: recarga por si el socket se
    // durmió mientras la pantalla estaba apagada.
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        onListings?.()
        onNotification?.()
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [peerId, onListings, onNotification])
}
