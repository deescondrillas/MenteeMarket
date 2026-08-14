// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useCallback, useEffect, useState } from 'react'

import { fetchNotifications, markAllRead } from '../services/notifications.js'

export function useNotifications(enabled) {
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    fetchNotifications()
      .then((data) => { if (alive) setItems(data) })
      .catch((err) => console.error(err))
    return () => { alive = false }
  }, [enabled])

  const reload = useCallback(async () => {
    if (!enabled) return
    try {
      setItems(await fetchNotifications())
    } catch (err) {
      console.error(err)
    }
  }, [enabled])

  const markRead = useCallback(async () => {
    // Optimista: la campana se apaga al abrirla, sin esperar al servidor.
    const now = new Date().toISOString()
    setItems((prev) => prev.map((item) => (item.read_at ? item : { ...item, read_at: now })))
    try {
      await markAllRead()
    } catch (err) {
      console.error(err)
      reload()
    }
  }, [reload])

  const unread = items.filter((item) => !item.read_at).length

  return { items, unread, reload, markRead }
}
