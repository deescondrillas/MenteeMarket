// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useCallback, useEffect, useState } from 'react'

import { getMyProfile, isAllowedEmail, signOut } from '../services/auth.js'
import { supabase } from '../lib/supabase.js'

// Estados: 'loading' | 'anon' | 'rejected' | 'ready'
export function useAuth() {
  const [status, setStatus] = useState('loading')
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState(null)

  const loadProfile = useCallback(async (nextSession) => {
    if (!nextSession) {
      setSession(null)
      setProfile(null)
      setStatus('anon')
      return
    }

    // Segunda reja del lado del cliente. La de verdad está en Postgres: un
    // correo que no sea @tec.mx no alcanza a crear cuenta ni ve un renglón.
    if (!isAllowedEmail(nextSession.user?.email)) {
      await signOut()
      setSession(null)
      setProfile(null)
      setError('Esa cuenta no es @tec.mx. Entra con tu correo del Tec.')
      setStatus('rejected')
      return
    }

    try {
      const data = await getMyProfile(nextSession.user.id)
      setSession(nextSession)
      setProfile(data)
      setStatus('ready')
    } catch (err) {
      console.error(err)
      setError('No pudimos cargar tu perfil.')
      setStatus('rejected')
    }
  }, [])

  useEffect(() => {
    let alive = true

    supabase.auth.getSession().then(({ data }) => {
      if (alive) loadProfile(data.session)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) loadProfile(nextSession)
    })

    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const refreshProfile = useCallback(async () => {
    if (!session) return
    setProfile(await getMyProfile(session.user.id))
  }, [session])

  const clearError = useCallback(() => setError(null), [])

  return { status, session, profile, error, refreshProfile, clearError, setProfile }
}
