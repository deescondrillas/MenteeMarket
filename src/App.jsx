// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useCallback, useState } from 'react'

import { closeMatch } from './services/listings.js'
import { isConfigured } from './lib/supabase.js'
import { useAuth } from './hooks/useAuth.js'
import { useMarket } from './hooks/useMarket.js'
import { useNotifications } from './hooks/useNotifications.js'
import { useRealtime } from './hooks/useRealtime.js'

import Header from './components/Header/Header.jsx'
import Login from './components/Login/Login.jsx'
import Market from './components/Market/Market.jsx'
import MyMentees from './components/MyMentees/MyMentees.jsx'
import NotificationCenter from './components/NotificationCenter/NotificationCenter.jsx'
import Profile from './components/Profile/Profile.jsx'
import TabNav from './components/TabNav/TabNav.jsx'

export default function App() {
  const { status, session, profile, error, refreshProfile, clearError } = useAuth()
  const signedIn = status === 'ready'

  // Sin telefono no se puede publicar, asi que la primera vez el Peer entra
  // directo a su perfil en vez de a un Market donde todo le fallaria.
  const [tab, setTab] = useState('market')
  const [inbox, setInbox] = useState(false)

  const { market, myMentees, loading, error: marketError, reload } = useMarket(signedIn)
  const notifications = useNotifications(signedIn)

  const onListings = useCallback(() => { reload() }, [reload])
  const onNotification = useCallback(() => {
    notifications.reload()
    reload()
  }, [notifications, reload])

  useRealtime({ peerId: session?.user?.id, onListings, onNotification })

  const openInbox = () => {
    setInbox(true)
    notifications.markRead()
  }

  const handleCloseFromInbox = async (item) => {
    await closeMatch(item.match_id)
    setInbox(false)
    await Promise.all([reload(), notifications.reload()])
  }

  if (!isConfigured) {
    return (
      <main className="view-pad">
        <h1>MenteeMarket</h1>
        <p className="form-error">
          Falta configurar Supabase. Copia <strong>.env.example</strong> a{' '}
          <strong>.env</strong> y llena las dos variables.
        </p>
      </main>
    )
  }

  if (status === 'loading') {
    return <main className="empty-state">Cargando...</main>
  }

  if (!signedIn) {
    return <Login error={error} onClearError={clearError}/>
  }

  const needsPhone = !profile?.phone
  const activeTab = needsPhone ? 'profile' : tab

  return (
    <>
      <div className="sticky-top">
        <Header unread={notifications.unread} onOpenNotifications={openInbox}/>
        {!needsPhone && <TabNav active={activeTab} onChange={setTab}/>}
      </div>

      {needsPhone && (
        <p className="warning-banner" role="alert">
          Agrega tu telefono para poder publicar
        </p>
      )}

      <main className="app-view">
        {marketError && <p className="form-error view-pad">{marketError}</p>}

        {activeTab === 'market' && (
          <Market market={market} loading={loading} onChanged={reload}/>
        )}

        {activeTab === 'mentees' && (
          <MyMentees myMentees={myMentees} loading={loading} onChanged={reload}/>
        )}

        {activeTab === 'profile' && (
          <Profile profile={profile} onSaved={refreshProfile}/>
        )}

        <div className="scroll-tail"/>
      </main>

      <NotificationCenter
        open={inbox}
        items={notifications.items}
        onClose={() => setInbox(false)}
        onCloseMatch={handleCloseFromInbox}
      />
    </>
  )
}
