// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { supabase } from '../lib/supabase.js'

export async function fetchNotifications() {
  const { data, error } = await supabase
    .from('notifications_v')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data ?? []
}

export async function markAllRead() {
  const { error } = await supabase.rpc('mark_notifications_read', { p_ids: null })
  if (error) throw error
}
